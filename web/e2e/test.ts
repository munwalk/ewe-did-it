import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { type BrowserContext, test as base } from '@playwright/test';

const CACHE = 'node_modules/.cache/e2e-fonts';

/**
 * 서버가 준 시각과 폰 시계를 바꿔서 원하는 때의 화면을 본다. 컴퓨터 시계는 그대로다.
 * time은 '21:00'이나 '2027-06-10T21:00:00' 같은 서울 시각이다
 */
export const setSeoul = (context: BrowserContext, time: string) =>
  context.addInitScript((wanted) => {
    const DAY = 24 * 60 * 60 * 1000;
    const real = Date.now.bind(Date);
    const today = new Date(real() + 9 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const full = wanted.includes('T') ? wanted : `${today}T${wanted}`;
    const shift = Date.parse(`${full}+09:00`) - real();
    Date.now = () => real() + shift;
    const ask = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const response = await ask(input, init);
      const room = /\/api\/rooms\/[^/]+$/.test(String(input));
      if (!room || !response.ok || (init?.method ?? 'GET') !== 'GET') {
        return response;
      }
      const seoul = Date.now() + 9 * 60 * 60 * 1000;
      const view = {
        ...(await response.json()),
        untilTomorrow: DAY - (seoul % DAY),
        ...(wanted.includes('T') && {
          today: new Date(seoul).toISOString().slice(0, 10),
        }),
      };
      return new Response(JSON.stringify(view), { status: response.status });
    };
  }, time);

/**
 * 구글 글꼴을 한 번만 받아 나눠 쓴다.
 * 화면마다 새로 받으면 느리고, 동시에 몰리면 멈출 때가 있다.
 */
export const test = base.extend<{ seoul: string; clock: void; fonts: void }>({
  /** 밤에 돌려도 낮에 돌린 것과 같게 한다 */
  seoul: ['12:00', { option: true }],
  clock: [
    async ({ context, seoul }, use) => {
      await setSeoul(context, seoul);
      await use();
    },
    { auto: true },
  ],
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
