import { expect } from '@playwright/test';
import { addHistory, enter, seedRoom } from './seed';
import { test } from './test';

for (const [name, width, height] of [
  ['폰', 390, 844],
  ['짧은 폰', 375, 667],
  ['PC', 1440, 810],
] as const) {
  test(`도장과 메달을 본다 ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const room = await seedRoom(2);
    await addHistory(room.code, { checkins: 3, shears: 0 });
    await enter(page, room);
    await page.goto(`/r/${room.code}`);
    const done = page.waitForResponse(
      (response) =>
        response.url().endsWith('/me/checkin') && response.status() === 200,
    );
    await page.getByRole('button', { name: '오늘 했어요' }).click();
    await done;

    if (name === 'PC') {
      await page.getByRole('button', { name: '내 기록' }).click();
    } else {
      await page.getByRole('button', { name: '메뉴' }).click();
      await page.getByRole('button', { name: /^내 기록, 이번 달/ }).click();
    }
    // 방금 한 것도 바로 찍혀 있다
    await expect(
      page.getByRole('listitem', { name: /오늘, 도장$/ }),
    ).toBeVisible();
    await expect(
      page.getByText(/^이번 달 \d번 도장을 찍었어요$/),
    ).toBeInViewport();
    // 오늘 만든 방이라 지난달도 다음 달도 없다
    for (const label of ['이전 달', '다음 달']) {
      await expect(page.getByRole('button', { name: label })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
    }
    await page.screenshot({ path: `screenshots/stamps-${width}.png` });
    await page.getByRole('button', { name: '메달', exact: true }).click();
    await expect(page.getByRole('heading', { level: 3 })).toBeVisible();
    await page.screenshot({ path: `screenshots/medals-${width}.png` });
  });
}
