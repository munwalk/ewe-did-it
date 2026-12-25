import { expect, type Page } from '@playwright/test';
import { changeSheep, enter, seedRoom } from './seed';
import { test } from './test';

const SHOTS = 'screenshots';
const SIZES = [
  ['phone', 390, 844],
  ['short', 375, 667],
  ['pc', 1440, 810],
] as const;

/** 한국의 오늘을 뺀 요일. 오늘이 쉬는 날이 된다 */
const seoul = new Date(Date.now() + 9 * 60 * 60 * 1000);
const REST_TODAY = 127 - (1 << ((seoul.getUTCDay() + 6) % 7));

const pressed = (page: Page, name: string) =>
  page.getByRole('button', { name, pressed: true });

/** 서로 겹치거나 버튼에 가린 글자 */
const tagProblems = (page: Page) =>
  page.evaluate(() => {
    const boxes = [...document.querySelectorAll('.tag, .actions .button')].map(
      (one) => {
        const range = document.createRange();
        range.selectNodeContents(one);
        const box = one.matches('.tag')
          ? range.getBoundingClientRect()
          : one.getBoundingClientRect();
        return { name: one.textContent, box };
      },
    );
    return boxes.flatMap(({ name, box: a }, i) =>
      boxes
        .slice(i + 1)
        .filter(
          ({ box: b }) =>
            a.left < b.right &&
            b.left < a.right &&
            a.top < b.bottom &&
            b.top < a.bottom,
        )
        .map((other) => `${name} / ${other.name}`),
    );
  });

for (const [name, width, height] of SIZES) {
  test.describe(name, () => {
    test.use({ viewport: { width, height } });

    test('양을 만들 때 요일을 고른다', async ({ page }) => {
      const room = await seedRoom(1);
      await page.goto(`/r/${room.code}`);
      await page.getByLabel('이름').fill('도요');
      await page.getByLabel('목표').fill('헬스');
      await page.getByRole('button', { name: '요일 고르기' }).click();
      await expect(pressed(page, '수요일')).toBeVisible();
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.fonts.ready);
      // 창이 다 올라온 다음에 잰다
      await page
        .locator('.card')
        .evaluate((card) =>
          Promise.all(card.getAnimations().map(({ finished }) => finished)),
        );
      // 창이 길어져도 양의 얼굴이 창 위로 보인다
      const card = (await page.locator('.card').boundingBox())!;
      const sheep = (await page.locator('.new-sheep').boundingBox())!;
      expect(card.y).toBeGreaterThan(130);
      expect(card.y + card.height).toBeLessThanOrEqual(height);
      expect(sheep.y + sheep.height * 0.25).toBeGreaterThanOrEqual(0);
      expect(sheep.y + sheep.height).toBeLessThanOrEqual(card.y + 1);
      expect(sheep.height).toBeGreaterThan(200);
      await page.screenshot({ path: `${SHOTS}/week-${name}.png` });
      await page.getByRole('button', { name: '양 데려오기' }).click();
      await page.getByRole('button', { name: '들판으로 가기' }).click();
      await expect(
        page.getByRole('button', { name: /도요, 헬스, 월수금/ }),
      ).toBeVisible();
    });

    test('쉬는 날의 들판에서 했다가 취소하고, 설정에서 바꾼다', async ({
      page,
    }) => {
      const room = await seedRoom(4);
      await changeSheep(room.code, '지은0', `days = ${REST_TODAY}`);
      // 처음 온 사람에게 하는 말이 먼저 나오지 않게 한다
      await page.addInitScript(() => localStorage.setItem('ewe:held', '1'));
      await enter(page, room);
      await page.goto(`/r/${room.code}`);
      await expect(page.getByText('오늘은 쉬는 날~')).toBeVisible();
      await expect(page.getByText(/한 명은 쉬는 날/)).toBeVisible();
      await page.waitForLoadState('networkidle');
      expect(await tagProblems(page)).toEqual([]);
      await page.screenshot({ path: `${SHOTS}/weekrest-${name}.png` });

      await page
        .getByRole('button', { name: '쉬는 날이지만 했어요' })
        .dblclick();
      await expect(
        page.getByRole('button', { name: '오늘은 끝!' }),
      ).toBeVisible();
      await page.waitForTimeout(700);
      await page.getByRole('button', { name: '오늘 했어요 취소' }).click();
      await expect(
        page.getByRole('button', { name: '오늘은 쉬는 날', exact: true }),
      ).toBeVisible();

      await changeSheep(
        room.code,
        '민수1',
        "last_seen_at = now() - interval '9 days'",
      );
      await page.reload();
      if (name !== 'pc')
        await page.getByRole('button', { name: '메뉴' }).click();
      await page.getByRole('button', { name: /^설정/ }).click();
      const sheet = page.locator('dialog[open]');
      await expect(sheet.getByText('쉬는 날에는 안 해도')).toBeVisible();
      await sheet.evaluate((dialog) =>
        Promise.all(dialog.getAnimations().map(({ finished }) => finished)),
      );
      const box = (await sheet.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
      await page.screenshot({ path: `${SHOTS}/weekgear-${name}.png` });
      await sheet.getByRole('button', { name: '매일' }).click();
      await sheet.getByRole('button', { name: '저장' }).click();
      await expect(
        page.getByRole('button', { name: '오늘 했어요', exact: true }),
      ).toBeVisible();
    });

    test('요일 때문에 글자가 겹치면 요일을 뺀다', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      for (const long of [false, true]) {
        const room = await seedRoom(5, long, 4, 63);
        await enter(page, room);
        await page.goto(`/r/${room.code}`);
        await expect(page.locator('.actor')).toHaveCount(5);
        await page.waitForLoadState('networkidle');
        await page.evaluate(() => document.fonts.ready);
        await expect.poll(() => tagProblems(page)).toEqual([]);
        await page.screenshot({
          path: `${SHOTS}/week-tags-${long ? 'long-' : ''}${name}.png`,
        });
      }
    });
  });
}
