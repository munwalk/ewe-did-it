import { expect, type Page } from '@playwright/test';
import { addHistory, enter, seedRoom } from './seed';
import { test } from './test';

const TIERS = {
  checkin: 3,
  wash_friend: 2,
  bath: 3,
  shear: 1,
  pet: 1,
  knit: 3,
  gift: 2,
  shake: 3,
};

/** 방 응답의 내 정보를 바꿔서, 오래 걸려 받는 메달도 바로 본다 */
async function patchMe(page: Page, code: string, me: object) {
  await page.route(`**/api/rooms/${code}`, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    Object.assign(body.me, me);
    await route.fulfill({ response, json: body });
  });
}

for (const [name, width, height] of [
  ['폰', 390, 844],
  ['PC', 1440, 810],
] as const) {
  test(`받은 메달만큼 나무에 사과가 달린다 ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const room = await seedRoom(4);
    // 스무 번 했으니 은, 다섯 번 깎았으니 금이다
    await addHistory(room.code, { checkins: 20, shears: 5 });
    await enter(page, room);
    await page.goto(`/r/${room.code}`);
    await expect(page.locator('.sheep').first()).toBeVisible({
      timeout: 20_000,
    });
    if (name === '폰') await page.getByRole('button', { name: '메뉴' }).click();
    const apples = page.locator('.apple');
    await expect(apples).toHaveCount(2);
    await expect(apples.nth(0)).toHaveAttribute('src', /apple_silver/);
    await expect(apples.nth(1)).toHaveAttribute('src', /apple_gold/);
  });
}

test('새 메달의 사과는 축하 창을 닫으면 달린다', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 810 });
  const room = await seedRoom(3);
  await enter(page, room);
  await patchMe(page, room.code, {
    tiers: TIERS,
    firstMedals: false,
    newMedals: [{ key: 'checkin', tier: 3, step: 30 }],
  });
  await page.goto(`/r/${room.code}`);
  const first = page.locator('.apple').first();
  await expect(first).toHaveAttribute('src', /apple_silver/);
  await expect(page.getByText('나무에 금사과가 열렸어요!')).toBeVisible();
  await page.screenshot({ path: 'screenshots/apples-popup.png' });
  await page.getByRole('button', { name: '좋아!' }).click();
  await expect(first).toHaveAttribute('src', /apple_gold/);
  await expect(page.locator('.apple')).toHaveCount(8);
});

for (const [name, width, height, seoul] of [
  ['PC 낮', 1440, 810, '14:00'],
  ['PC 밤', 1440, 810, '21:00'],
  ['폰', 390, 844, '14:00'],
] as const) {
  test.describe(name, () => {
    test.use({ seoul });

    test('새 소식이 있으면 우체통에 우편물이 있다', async ({ page }) => {
      await page.setViewportSize({ width, height });
      const room = await seedRoom(4);
      await enter(page, room);
      await patchMe(page, room.code, {
        tiers: TIERS,
        newMedals: [],
        unseenNews: 2,
      });
      await page.goto(`/r/${room.code}`);
      if (name === '폰') {
        await page.getByRole('button', { name: /^메뉴/ }).click();
      }
      await expect(page.locator('img[src*="mailbox_letter"]')).toBeVisible();
      await expect(page.locator('.apple')).toHaveCount(8);
      await page.waitForLoadState('networkidle');
      const time = seoul.slice(0, 2);
      await page.screenshot({
        path: `screenshots/apples-${width}-${time}.png`,
      });
    });
  });
}
