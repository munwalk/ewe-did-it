import { expect, type Page } from '@playwright/test';
import { addHistory, changeSheep, dress, enter, seedRoom } from './seed';
import { test } from './test';

test.use({ seoul: '2027-12-20T14:00:00' });

/** 언제 돌려도 앨범이 나오게 서버의 답을 바꾼다 */
async function openRoom(page: Page, more: object = {}) {
  const room = await seedRoom(5);
  await dress(room.code, [
    { kind: 'hat', color: 'pink', pattern: 'stripe', accent: 'sky' },
    { kind: 'scarf', color: 'rainbow' },
  ]);
  await changeSheep(room.code, '민수1', "nickname = '가나다라마바사아자차'");
  // 옷 때문에 뜨는 메달 알림을 본 것으로 한다
  await addHistory(room.code, { checkins: 0, shears: 0 });
  await enter(page, room);
  await page.route(`**/api/rooms/${room.code}`, async (route) => {
    const response = await route.fetch();
    const view = await response.json();
    view.me.album = 2027;
    await route.fulfill({ response, json: view });
  });
  await page.route('**/me/album?year=2027', async (route) => {
    const view = await (
      await page.request.get(`/api/rooms/${room.code}`)
    ).json();
    const friend = view.sheep[1];
    const item = { pattern: null, accent: null };
    await route.fulfill({
      json: {
        year: 2027,
        checkins: 241,
        bestMonth: 9,
        washer: { sheepId: friend.id, nickname: friend.nickname, count: 18 },
        knits: {
          total: 8,
          gifted: 3,
          items: ['navy', 'mustard', 'green', 'pink', 'sky', 'purple']
            .map((color) => ({ ...item, kind: 'hat', color }))
            .concat([
              { ...item, kind: 'socks', color: 'rainbow' },
              { ...item, kind: 'scarf', color: 'navy' },
            ]),
        },
        togetherDays: 57,
        ...more,
      },
    });
  });
  await page.goto(`/r/${room.code}`);
}

for (const [name, width, height] of [
  ['폰', 390, 844],
  ['짧은 폰', 375, 667],
  ['PC', 1440, 810],
] as const) {
  test(`앨범을 처음부터 끝까지 넘긴다 ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openRoom(page);
    if (name === 'PC') {
      await page.getByRole('button', { name: '앨범, 새로 나왔어요' }).click();
    } else {
      // 저절로 뜨지 않고 빨간 점만 있다
      await page.getByRole('button', { name: '메뉴, 앨범이 나왔어요' }).click();
      const first = page.locator('.menu-item').first();
      await expect(first).toContainText('올해 우리 양떼 돌아보기');
      await first.click();
    }
    const next = page.getByRole('button', { name: '다음 장' });
    const big = page.locator('.album-big');
    for (const [i, text] of [
      '241번',
      '가나다라마바사아자차',
      '8벌',
      '57일',
    ].entries()) {
      await expect(big).toHaveText(text);
      // 글과 양이 화면 밖으로 나가지 않는다
      const out = await page.locator('.album-page :is(h2, p, li)').evaluateAll(
        (all) =>
          all.filter((one) => {
            const box = one.getBoundingClientRect();
            return box.bottom > innerHeight + 1 || box.top < 0;
          }).length,
      );
      expect(out).toBe(0);
      await page.waitForTimeout(400);
      await page.screenshot({
        path: `screenshots/album-${width}-${i + 1}.png`,
      });
      // 양 그림 위를 눌러도 오른쪽이면 넘어간다
      if (i === 0) await page.mouse.click(width * 0.6, height * 0.6);
      else if (i === 1) await page.keyboard.press('ArrowRight');
      else await next.click({ position: { x: 10, y: 60 } });
    }
    await expect(page.getByText('내년에도 같이 하자')).toBeVisible();
    await expect(next).toHaveAttribute('aria-disabled', 'true');
    const send = page.getByRole('button', { name: '보내기' });
    await expect(send).toBeEnabled({ timeout: 15_000 });
    await expect(send).toBeInViewport({ ratio: 1 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `screenshots/album-${width}-5.png` });

    await page.keyboard.press('ArrowLeft');
    await expect(big).toHaveText('57일');
    await page.keyboard.press('Escape');
    await expect(page.locator('.album')).toHaveCount(0);
    // 한 번 열면 빨간 점이 없다. 새로고침해도 그대로다
    await page.reload();
    await expect(page.locator('.actor')).toHaveCount(5);
    await expect(page.locator('.top-bar .red-dot')).toHaveCount(0);
  });
}

test.describe('1월', () => {
  test.use({ seoul: '2028-01-05T14:00:00' });
  test('지난해 앨범이라고 한다', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openRoom(page, { washer: null, togetherDays: 0 });
    await page.getByRole('button', { name: '메뉴, 앨범이 나왔어요' }).click();
    const first = page.locator('.menu-item').first();
    await expect(first).toContainText('2027 앨범');
    await expect(first).toContainText('지난해 우리 양떼 돌아보기');
    await first.click();
    const title = page.locator('.album-page h2');
    for (const text of [/^지난해 /, '지난해 뜬 옷은', '올해도 같이 하자']) {
      await expect(title).toHaveText(text);
      await page.keyboard.press('ArrowRight');
    }
  });
});

test('빠지는 장이 있으면 위쪽 칸도 준다', async ({ page }) => {
  await openRoom(page, {
    washer: null,
    knits: { total: 0, gifted: 0, items: [] },
  });
  await page.getByRole('button', { name: /^앨범/ }).click();
  await expect(page.locator('.album-steps li')).toHaveCount(3);
});
