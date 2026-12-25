import { expect, type Page } from '@playwright/test';
import { changeSheep, enter, seedRoom, washFirst } from './seed';
import { test } from './test';

const SHOTS = 'screenshots';
const SIZES = [
  ['phone', 390, 844],
  ['short', 390, 664],
  ['pc', 1440, 810],
] as const;

/** 창이 다 올라온 다음에 찍는다. 창은 화면 안에 다 들어와야 한다 */
async function shot(page: Page, name: string) {
  const sheet = page.locator('dialog[open]');
  if (await sheet.count()) {
    await sheet.evaluate((dialog) =>
      Promise.all(dialog.getAnimations().map(({ finished }) => finished)),
    );
    const { y, height } = (await sheet.boundingBox())!;
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y + height).toBeLessThanOrEqual(page.viewportSize()!.height);
  }
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

async function openSettings(page: Page) {
  const pc = page.viewportSize()!.width > 1000;
  if (!pc) await page.getByRole('button', { name: '메뉴' }).click();
  await page.getByRole('button', { name: /^설정/ }).click();
}

for (const [name, width, height] of SIZES) {
  test.describe(name, () => {
    test.use({ viewport: { width, height } });

    test('예전 쿠키로 들어갔다 오면 방 목록이 나오고, 나가면 사라진다', async ({
      page,
    }) => {
      const [first, second] = [await seedRoom(2, true, 1), await seedRoom(2)];
      // 예전 경로에 심은 쿠키는 첫 화면에서 못 읽는다
      for (const room of [first, second]) {
        await enter(page, room);
        await page.goto(`/r/${room.code}`);
        await expect(
          page.getByRole('button', { name: '오늘 했어요' }),
        ).toBeVisible();
      }
      const paths = (await page.context().cookies()).map(({ path }) => path);
      expect(paths).toEqual(['/api', '/api']);

      await page.goto('/');
      await expect(page.getByText('내 양이 있는 방')).toBeVisible();
      const links = page.locator('.my-rooms a');
      await expect(links).toHaveCount(2);
      await expect(links.first()).toHaveAttribute('href', `/r/${second.code}`);
      await page.waitForLoadState('networkidle');
      await shot(page, `rooms-${name}`);

      await links.first().click();
      await openSettings(page);
      await page.getByRole('button', { name: '방에서 나가기' }).click();
      await shot(page, `leave-${name}`);
      await page.getByRole('button', { name: '나가기', exact: true }).click();
      await expect(links).toHaveCount(1);

      await page.goto(`/r/${second.code}#key=${second.token}`);
      await expect(page.getByText('이미 떠난 양이에요')).toBeVisible();
    });

    test('오래 안 온 친구를 쉬게 하고, 그 친구가 오면 돌아온다', async ({
      page,
      browser,
    }) => {
      const room = await seedRoom(4, false, 0);
      const old = "last_seen_at = now() - interval '8 days'";
      await changeSheep(room.code, '민수1', old);
      await enter(page, room);
      await page.goto(`/r/${room.code}`);
      await openSettings(page);
      await expect(page.getByText('민수1, 8일째 안 왔어요')).toBeVisible();
      await shot(page, `settings-${name}`);
      await page.getByRole('button', { name: '민수1 양 쉬게 하기' }).click();
      await shot(page, `rest-${name}`);
      await page
        .getByRole('button', { name: '쉬게 하기', exact: true })
        .click();
      await expect(page.getByText('푹 쉬고 와~')).toBeVisible();
      await expect(page.locator('.actor')).toHaveCount(3);

      // 민수1의 토큰은 모르니 내 양을 쉬게 해서 주인이 돌아오는 것을 본다
      await changeSheep(room.code, '지은0', 'resting_at = now()');
      const friend = await browser.newContext({ viewport: { width, height } });
      const other = await friend.newPage();
      await other.goto(`/r/${room.code}#key=${room.token}`);
      await expect(
        other.getByRole('button', { name: /^내 양 지은0/ }),
      ).toBeVisible();
      await friend.close();
    });

    test('누르고 5초 안에 취소한다', async ({ page }) => {
      const room = await seedRoom(4, false, 1);
      await enter(page, room);
      await page.goto(`/r/${room.code}`);
      await page.getByRole('button', { name: '오늘 했어요' }).click();
      const undo = page.getByRole('button', { name: '오늘 했어요 취소' });
      await expect(undo).toBeVisible();
      await shot(page, `undo-${name}`);
      await undo.click();
      await expect(page.getByText('앗, 아직이야?')).toBeVisible();
      await expect(
        page.getByRole('button', { name: /^내 양 민수1.*먼지/ }),
      ).toBeVisible();
      await page.reload();
      await expect(
        page.getByRole('button', { name: '오늘 했어요', exact: true }),
      ).toBeEnabled();
    });

    test('문지르는 사이에 친구가 먼저 씻겼다', async ({ page }) => {
      const room = await seedRoom(3);
      await enter(page, room);
      await page.goto(`/r/${room.code}`);
      const dirty = page.getByRole('button', { name: /^서연2.*꼬질/ });
      await dirty.focus();
      await page.keyboard.press('Enter');
      const sheep = page.getByRole('button', { name: '양 문질러 씻기기' });
      await sheep.focus();
      await washFirst(room.code, '서연2', '민수1');
      for (let i = 0; i < 5; i++) await page.keyboard.press('Enter');
      await expect(
        page.getByText('방금 민수1님이 먼저 씻겨줬어요'),
      ).toBeVisible();
      await page.waitForTimeout(400);
      await shot(page, `late-${name}`);
      await page.getByRole('button', { name: '들판으로 돌아가기' }).click();
      await expect(page.getByText('민수1님이 씻겨줬어!')).toBeVisible();
    });

    test('쉬다가 왔는데 자리가 없거나 이름이 겹친다', async ({ page }) => {
      const full = await seedRoom(6);
      await changeSheep(full.code, '지은0', 'resting_at = now()');
      await enter(page, full);
      await page.goto(`/r/${full.code}`);
      await expect(page.getByText('지금은 자리가 없어요')).toBeVisible();
      await shot(page, `no-seat-${name}`);

      const room = await seedRoom(3);
      await changeSheep(room.code, '지은0', 'resting_at = now()');
      await changeSheep(room.code, '민수1', "nickname = '지은0'");
      await enter(page, room);
      await page.goto(`/r/${room.code}`);
      await expect(page.getByText('이름만 새로 정해요')).toBeVisible();
      await page.getByLabel('이름').fill('지은');
      await shot(page, `rename-${name}`);
      await page.getByRole('button', { name: '들판으로 돌아가기' }).click();
      await expect(
        page.getByRole('button', { name: /^내 양 지은,? / }),
      ).toBeVisible();
    });
  });
}
