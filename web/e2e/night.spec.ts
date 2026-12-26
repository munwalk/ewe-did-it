import { expect } from '@playwright/test';
import { enter, seedRoom } from './seed';
import { test } from './test';

test.describe('겨울밤', () => {
  test.use({ seoul: '2027-01-14T21:00:00' });

  test('밤이면 들판이 어두워지고 오늘 했어요를 누르면 잔다', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const room = await seedRoom(2);
    await enter(page, room);
    await page.goto(`/r/${room.code}`);
    await expect(page.locator('html')).toHaveAttribute('data-night', 'true');
    await expect(page.locator('.backdrop > span').last()).toHaveCSS(
      'background-image',
      /\/meadow\/winter_b_night\.webp/,
    );
    const asleep = page.getByRole('button', { name: /^내 양 .*자는 중/ });
    await expect(asleep).toHaveCount(0);
    await page.getByRole('button', { name: '오늘 했어요' }).click();
    await expect(asleep).toBeVisible({ timeout: 15_000 });
  });
});

test.describe('밤이 되는 순간', () => {
  test.use({ seoul: '2027-07-14T19:59:52' });

  test('보고 있는 사이에 8시가 되면 저절로 밤이 된다', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const night = page.locator('html[data-night="true"]');
    await expect(night).toHaveCount(0);
    await expect(night).toHaveCount(1, { timeout: 15_000 });
    await expect(page.locator('.backdrop > span').last()).toHaveCSS(
      'background-image',
      /\/meadow\/summer_c_night\.webp/,
    );
  });
});
