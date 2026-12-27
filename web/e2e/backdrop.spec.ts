import { expect } from '@playwright/test';
import { enter, seedRoom } from './seed';
import { test } from './test';

test.use({ seoul: '2027-01-14T14:00:00' });

test('배경을 고르면 바로 바뀌고 이 기기에 남는다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const room = await seedRoom(2);
  await enter(page, room);
  await page.goto(`/r/${room.code}`);
  const field = page.locator('.backdrop > span').last();
  const shows = (name: string) =>
    expect(field).toHaveCSS('background-image', new RegExp(`/${name}\\.webp`));
  await shows('winter_b_day');

  await page.getByRole('button', { name: /메뉴/ }).click();
  await page.getByRole('button', { name: /^설정/ }).click();
  await page.getByLabel('이름').fill('고치던이름');
  const row = page.getByRole('button', { name: /^배경/ });
  await expect(row).toContainText('겨울, 하얀 눈꽃 나무');
  await row.click();

  await page.getByRole('button', { name: '크리스마스 트리' }).click();
  await shows('winter_c_day');
  // 다른 계절은 미리 보기만 한다
  await page.getByRole('button', { name: '가을' }).click();
  await page.getByRole('button', { name: '노란 은행' }).click();
  await shows('autumn_c_day');
  await expect(page.getByText('낙엽 날리기')).toBeVisible();
  await page.getByRole('button', { name: '없음' }).click();

  await page.getByRole('button', { name: '닫기' }).click();
  await shows('winter_c_day');
  await expect(row).toBeFocused();
  await expect(row).toContainText('겨울, 크리스마스 트리');
  await expect(page.getByLabel('이름')).toHaveValue('고치던이름');

  await page.reload();
  await shows('winter_c_day');
});

test('움직임 줄이기면 날리지 않고 정도도 고르지 않는다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const room = await seedRoom(1);
  await enter(page, room);
  await page.goto(`/r/${room.code}`);
  await expect(page.locator('.actor')).toHaveCount(1);
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.getByRole('button', { name: '메뉴' }).click();
  await page.getByRole('button', { name: /^설정/ }).click();
  await page.getByRole('button', { name: /^배경/ }).click();
  await expect(page.getByRole('button', { name: '봄' })).toBeVisible();
  await expect(page.getByText('눈 날리기')).toHaveCount(0);
});
