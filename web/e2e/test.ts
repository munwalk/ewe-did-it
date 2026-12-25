import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { test as base } from '@playwright/test';

const CACHE = 'node_modules/.cache/e2e-fonts';

/**
 * 구글 글꼴을 한 번만 받아 나눠 쓴다.
 * 화면마다 새로 받으면 느리고, 동시에 몰리면 멈출 때가 있다.
 */
export const test = base.extend<{ fonts: void }>({
  fonts: [
    async ({ context }, use) => {
      await context.route(
        /^https:\/\/fonts\.(googleapis|gstatic)\.com\//,
        async (route) => {
          const url = route.request().url();
          const file = `${CACHE}/${createHash('sha256').update(url).digest('hex')}`;
          let body = await readFile(file).catch(() => undefined);
          if (!body) {
            const response = await fetch(url, {
              headers: {
                'user-agent': route.request().headers()['user-agent'],
              },
              signal: AbortSignal.timeout(10_000),
            });
            if (!response.ok)
              throw new Error(`글꼴 ${response.status}: ${url}`);
            body = Buffer.from(await response.arrayBuffer());
            await mkdir(CACHE, { recursive: true });
            // 다른 테스트가 쓰다 만 파일을 읽지 않게 한다
            const temp = `${file}.${process.pid}.${Math.random()}`;
            await writeFile(temp, body);
            await rename(temp, file).catch(() => undefined);
          }
          await route.fulfill({
            body,
            contentType: url.includes('googleapis') ? 'text/css' : 'font/woff2',
            headers: { 'access-control-allow-origin': '*' },
          });
        },
      );
      await use();
    },
    { auto: true },
  ],
});
