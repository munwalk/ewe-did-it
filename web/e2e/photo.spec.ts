import { readFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import { enter, seedRoom } from './seed';
import { test } from './test';

/** none은 공유 창이 없는 브라우저, closed는 공유 창을 그냥 닫은 사람이다 */
const setShare = (share: string) => {
  Object.assign(window, { shared: [] });
  Object.defineProperty(navigator, 'canShare', {
    configurable: true,
    value: () => share !== 'none',
  });
  Object.defineProperty(navigator, 'share', {
    configurable: true,
    value: async ({ files }: { files: File[] }) => {
      (window as unknown as { shared: string[] }).shared.push(files[0].type);
      if (share === 'closed') throw new DOMException('', 'AbortError');
    },
  });
};

test('PC: 메뉴에서 찍고, 다시 찍고, 내려받는다', async ({ page }) => {
  await page.addInitScript(setShare, 'none');
  const room = await seedRoom(5, true);
  await enter(page, room);
  await page.goto(`/r/${room.code}`);
  await page.getByRole('button', { name: /^메뉴/ }).click();
  await page.getByRole('button', { name: /^단체사진/ }).click();
  const photo = page.getByRole('img', { name: '단체사진' });
  await expect(photo).toBeVisible({ timeout: 15_000 });
  const size = await photo.evaluate((image: HTMLImageElement) => [
    image.naturalWidth,
    image.naturalHeight,
  ]);
  expect(size).toEqual([1080, 1350]);

  const before = await photo.getAttribute('src');
  await page.getByRole('button', { name: '다시 찍기' }).click();
  await expect(photo).not.toHaveAttribute('src', before!, { timeout: 15_000 });

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: '보내기' }).click();
  const file = await readFile(await (await downloading).path());
  expect(file.subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]));
  await expect(page.getByText('사진을 내려받았어요')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(photo).toHaveCount(0);
});

for (const share of ['ok', 'closed', 'none'] as const) {
  test.describe(`폰 ${share}`, () => {
    test.use({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    test('메뉴에서 찍어서 보낸다', async ({ page }) => {
      await page.addInitScript(setShare, share);
      const room = await seedRoom(2);
      await enter(page, room);
      await page.goto(`/r/${room.code}`);
      await page.getByRole('button', { name: '메뉴' }).click();
      await page.getByRole('button', { name: /^단체사진/ }).click();
      const send = page.getByRole('button', { name: '보내기' });
      await expect(send).toBeEnabled({ timeout: 15_000 });
      await send.click();
      const hold = page.getByText('사진을 꾹 눌러서 저장하세요');
      if (share === 'none') {
        await expect(hold).toBeVisible();
        return;
      }
      await expect
        .poll(() =>
          page.evaluate(
            () => (window as unknown as { shared: string[] }).shared,
          ),
        )
        .toEqual(['image/jpeg']);
      // 그냥 닫아도 아무 말도 하지 않는다
      await expect(hold).toHaveCount(0);
      await expect(page.locator('.photo-said')).toHaveText('');
    });
  });
}

test('글꼴이 안 와도 사진은 나온다', async ({ page, context }) => {
  await context.route(/^https:\/\/fonts\./, (route) => route.abort());
  const room = await seedRoom(3);
  await enter(page, room);
  await page.goto(`/r/${room.code}`);
  await page.getByRole('button', { name: /^메뉴/ }).click();
  await page.getByRole('button', { name: /^단체사진/ }).click();
  await expect(page.getByRole('img', { name: '단체사진' })).toBeVisible({
    timeout: 15_000,
  });
});
