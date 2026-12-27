import { expect, type Locator, type Page } from '@playwright/test';
import { addHistory, addSheep, dress, enter, seedRoom } from './seed';
import { test } from './test';

const SHOTS = 'screenshots';

test.use({ viewport: { width: 390, height: 844 } });

async function openHut(page: Page) {
  const pc = page.viewportSize()!.width > 1000;
  // PC에서는 들판의 집을 바로 누른다
  if (!pc) await page.getByRole('button', { name: '메뉴' }).click();
  await page.getByRole('button', { name: /^뜨개방/ }).click();
}

async function join(page: Page) {
  await page.getByLabel('이름').fill('선장');
  await page.getByLabel('목표').fill('운동');
  await page.getByRole('button', { name: '양 데려오기' }).dblclick();
  await expect(
    page.getByRole('heading', { name: '내 양이 생겼어요' }),
  ).toBeVisible();
}

test('방 만들기부터 되찾기까지', async ({ page, browser }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '양떼 방 만들기' }).click();
  await page.getByLabel('방 이름').fill('새해 방');
  await expect(page.locator('.sign-text')).toHaveText('새해 방');
  await page.screenshot({ path: `${SHOTS}/make-room.png` });
  await page.getByRole('button', { name: '다음' }).dblclick();

  await page.getByRole('button', { name: '이미 양이 있어요' }).click();
  await page.screenshot({ path: `${SHOTS}/join.png` });
  const roomUrl = page.url();
  expect(roomUrl).toMatch(/\/r\/[A-Za-z0-9]{12}$/);
  await join(page);
  await page.screenshot({ path: `${SHOTS}/link.png` });
  await page.getByRole('button', { name: '되찾기 링크 복사' }).click();
  await expect(page.getByText(/나만 보는 링크예요/)).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link.startsWith(`${roomUrl}#key=`)).toBe(true);
  await page.getByRole('button', { name: '들판으로 가기' }).click();
  await expect(page.getByRole('heading', { name: '새해 방' })).toBeVisible();

  // 버튼이 비활성화되기 전에 연달아 누른다
  let checkins = 0;
  page.on('request', (request) => {
    if (request.url().endsWith('/checkin')) checkins++;
  });
  await page
    .getByRole('button', { name: '오늘 했어요' })
    .evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
    });
  await expect(page.getByRole('button', { name: '오늘은 끝!' })).toBeDisabled();
  expect(checkins).toBe(1);
  await page.screenshot({ path: `${SHOTS}/checked-in.png` });
  await page.reload();
  await expect(page.getByRole('button', { name: '오늘은 끝!' })).toBeDisabled();

  // 쿠키가 없는 다른 브라우저
  const other = await browser.newContext();
  const phone = await other.newPage();
  await phone.goto(roomUrl);
  await expect(
    phone.getByRole('button', { name: '양 데려오기' }),
  ).toBeVisible();
  // 이미 방을 보고 있는 탭에 되찾기 링크를 넣는다
  await phone.goto(link);
  await expect(phone.getByRole('button', { name: '오늘은 끝!' })).toBeVisible();
  expect(phone.url()).toBe(roomUrl);
  await other.close();
});

test('다른 양이 있으면 바꿀지 물어본다', async ({ page }) => {
  const { code, token } = await seedRoom(3);
  await page.goto(`/r/${code}`);
  await join(page);
  await page.getByRole('button', { name: '들판으로 가기' }).click();
  await expect(page.getByRole('button', { name: /^내 양 선장/ })).toBeVisible();

  await page.goto(`/r/${code}#key=${token}`);
  await expect(page.getByText('지금 양 대신 바꿀까요?')).toBeVisible();
  expect(page.url()).not.toContain('#');
  await page.screenshot({ path: `${SHOTS}/replace.png` });
  await page.getByRole('button', { name: '그대로 둘게요' }).click();
  await expect(page.getByRole('button', { name: /^내 양 선장/ })).toBeVisible();

  await page.goto(`/r/${code}#key=${token}`);
  await page.getByRole('button', { name: '바꿀게요' }).click();
  await expect(
    page.getByRole('button', { name: /^내 양 지은0/ }),
  ).toBeVisible();
});

test('없는 방', async ({ page }) => {
  await page.goto('/r/nope');
  await expect(page.getByText('방을 못 찾았어요')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/no-room.png` });
});

test('꽉 찬 방의 링크를 열면 바로 새 방으로 이어준다', async ({ page }) => {
  const { code } = await seedRoom(5);
  await page.goto(`/r/${code}`);
  await expect(page.getByText('방이 꽉 찼어요')).toBeVisible();
  await page.getByRole('link', { name: '새 방 만들기' }).click();
  await expect(page.getByLabel('방 이름')).toBeVisible();
});

test('혼자 있다가 친구가 걸어 들어오고, 끊겼다가 돌아온다', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const room = await seedRoom(1);
  await enter(page, room);
  await page.goto(`/r/${room.code}`);
  await expect(page.getByRole('button', { name: '친구 부르기' })).toBeVisible();
  await expect(page.locator('.actor')).toHaveCount(1);
  await addSheep(room.code);
  await page.evaluate(() =>
    document.dispatchEvent(new Event('visibilitychange')),
  );
  await expect(page.getByText('왔다!')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: '친구 부르기' })).toHaveCount(
    0,
  );

  const offline = page.getByText('인터넷이 끊겼어요');
  await page.context().setOffline(true);
  await expect(offline).toBeVisible();
  await page.getByRole('button', { name: '오늘 했어요' }).click();
  await expect(page.getByText('잠깐만, 아직 안 돼!')).toBeVisible();
  await page.context().setOffline(false);
  await expect(offline).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByRole('button', { name: '오늘 했어요' })).toBeEnabled();
});

/** 양의 등 한가운데 */
async function back(sheep: Locator) {
  const box = (await sheep.locator('.touch').boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height * 0.4 };
}

test('톡, 문지르기, 들기, 놓기', async ({ page }) => {
  const room = await seedRoom(3);
  // '나 꾹 눌러봐' 안내가 말풍선을 덮지 않게 이미 들어본 것으로 한다
  await page.addInitScript(() => localStorage.setItem('ewe:held', '1'));
  await enter(page, room);
  await page.goto(`/r/${room.code}`);
  const mine = page.getByRole('button', { name: /^내 양/ });
  await mine.click();
  await expect(page.getByText('왔어?')).toBeVisible();

  const from = await back(mine);
  // 280ms 안에 움직여야 문지르기라서 기다리지 않고 이어서 보낸다. 늦었으면 떼고 다시 한다
  await expect(async () => {
    await page.mouse.up();
    await page.mouse.move(from.x, from.y);
    await Promise.all([
      page.mouse.down(),
      page.mouse.move(from.x + 30, from.y, { steps: 4 }),
    ]);
    await expect(page.getByText('거기 좋아~')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 10_000 });
  await expect(mine.locator('.sprite-pet').first()).toBeVisible();
  await page.mouse.up();
  await expect(mine.locator('.sprite-pet')).toHaveCount(0);

  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await expect(page.getByText('집에 데려가면 옷을 입혀요')).toBeVisible();
  await page.mouse.move(from.x - 60, from.y + 20, { steps: 8 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/held.png` });
  await page.mouse.up();
  await expect(mine.locator('.sprite-lift')).toHaveCount(0);
  const to = await back(mine);
  expect(to.x).toBeLessThan(from.x - 30);
  // 놓을 때 톡이 같이 실행되면 안 된다
  await expect(page.getByText('메에~')).toHaveCount(0);
});

test('키보드로 양에게 말을 건다', async ({ page }) => {
  const room = await seedRoom(2);
  await enter(page, room);
  await page.goto(`/r/${room.code}`);
  await page.getByRole('button', { name: /^내 양/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('왔어?')).toBeVisible();
});

test('PC에서는 들판의 물건과 메뉴 버튼으로 연다', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 810 });
  const room = await seedRoom(4);
  await enter(page, room);
  await page.goto(`/r/${room.code}`);
  await expect(page.locator('.thing')).toHaveCount(4);
  await expect(page.locator('.round-button')).toHaveCount(1);

  for (const [thing, title] of [
    ['우체통', '우체통'],
    ['친구 부르기', '친구 부르기'],
    ['설정', '설정'],
  ]) {
    if (thing === '우체통') {
      await page.getByRole('button', { name: thing, exact: true }).click();
    } else {
      await page.getByRole('button', { name: '메뉴' }).click();
      await page
        .getByRole('button', { name: new RegExp(`^${thing},`) })
        .click();
    }
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  await page.getByRole('button', { name: '목욕통' }).click();
  await expect(page.getByText('하루 빼먹었어요')).toBeVisible();
  await page.getByRole('button', { name: '민수1 씻기기' }).click();
  await expect(
    page.getByRole('button', { name: '양 문질러 씻기기' }),
  ).toBeVisible();
});

for (const height of [844, 664]) {
  test(`긴 방 이름과 놀아! 버튼이 겹치지 않는다 ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height });
    const room = await seedRoom(2, true);
    await enter(page, room);
    await page.goto(`/r/${room.code}`);
    const call = page.getByRole('button', { name: '놀아!' });
    await expect(call).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const title = (await page.locator('.top-title').boundingBox())!;
    const button = (await call.boundingBox())!;
    expect(
      title.y + title.height <= button.y || title.x + title.width <= button.x,
    ).toBe(true);
  });
}

for (const [name, width, height] of [
  ['폰', 390, 844],
  ['짧은 폰', 390, 664],
  ['PC', 1440, 810],
] as const) {
  test(`친구 양을 욕조에 넣고 문질러서 씻겨준다 ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const room = await seedRoom(3);
    await enter(page, room);
    await page.goto(`/r/${room.code}`);
    const friend = page.getByRole('button', { name: /^서연2.*꼬질/ });
    const from = await back(friend);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await expect(page.getByText('욕조에 넣어보세요')).toBeVisible();
    const tub = (await page.locator('.thing[data-kind="tub"]').boundingBox())!;
    await page.mouse.move(tub.x + tub.width * 0.45, tub.y + tub.height * 0.45, {
      steps: 10,
    });
    await expect(page.getByText('놓으면 씻겨요')).toBeVisible();
    await page.mouse.up();

    const sheep = page.getByRole('button', { name: '양 문질러 씻기기' });
    const box = (await sheep.boundingBox())!;
    const done = page.getByRole('button', { name: '들판으로 돌아가기' });
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.2);
    await page.mouse.down();
    for (let i = 0; i < 15 && !(await done.isVisible()); i++) {
      const y = box.y + box.height * (0.19 + (i % 5) * 0.085);
      await page.mouse.move(box.x + box.width * (i % 2 ? 0.2 : 0.82), y, {
        steps: 14,
      });
    }
    await page.mouse.up();
    await expect(page.getByText('한결 깨끗해졌어요')).toBeVisible();
    await done.click();
    await expect(
      page.getByRole('button', { name: /^서연2.*먼지/ }),
    ).toBeVisible();
  });
}

for (const [name, width, height] of [
  ['폰', 390, 844],
  ['짧은 폰', 390, 664],
  ['PC', 1440, 810],
] as const) {
  test(`털을 깎고, 떠서 입고, 선물한다 ${name}`, async ({ page }) => {
    // 뜨는 데 몇 초씩 걸린다
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height });
    const room = await seedRoom(4);
    await addHistory(room.code, { checkins: 15, shears: 1 });
    await enter(page, room);
    const heavy: string[] = [];
    page.on('request', (request) => {
      const url = request.url();
      if (/\/(room|items\/(spin|chair|icon))\//.test(url)) heavy.push(url);
    });
    await page.goto(`/r/${room.code}`);
    await page.getByRole('button', { name: /^내 양/ }).waitFor();
    await page.waitForLoadState('networkidle');
    // 뜨개방 그림은 크니까 들어갈 때 받는다
    expect(heavy).toEqual([]);

    await openHut(page);
    await page.getByRole('button', { name: '털 깎기' }).click();
    await expect(page.getByText('양털 2뭉치')).toBeVisible();
    for (const done of ['내가 입기', '선물하기']) {
      await page.getByRole('button', { name: '목도리 뜨기' }).click();
      await page.getByRole('button', { name: done }).click({ timeout: 20_000 });
      if (done === '선물하기') break;
      await expect(page.getByText('어때, 잘 어울려?')).toBeVisible();
      await page.getByRole('button', { name: '뜨기', exact: true }).click();
    }
    const say = (await page.locator('.hut-say').boundingBox())!;
    const title = (await page.locator('.hut-title').boundingBox())!;
    expect(
      say.y >= title.y + title.height || say.x >= title.x + title.width,
    ).toBe(true);
    await page.screenshot({ path: `${SHOTS}/gift-${width}x${height}.png` });
    await page.getByRole('button', { name: '민수1', exact: true }).click();
    // 가끔 무지개가 나온다
    await expect(
      page.getByText(/^민수1에게 (겨자|무지개) 목도리 선물!$/),
    ).toBeVisible();
    await expect(page.getByText('양털 0뭉치')).toBeVisible();
  });
}

for (const [width, height] of [
  [390, 844],
  [375, 667],
  [375, 568],
]) {
  test(`두 번째 색까지 골라도 얼굴과 뜨기 버튼이 다 보인다 ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    // 흔들의자가 흔들리면 얼굴 자리를 잴 수 없다
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const room = await seedRoom(2);
    // 털 깎기 5번이면 메달 3개라 분홍이 열린다
    await addHistory(room.code, { checkins: 35, shears: 5 });
    await enter(page, room);
    await page.goto(`/r/${room.code}`);
    await openHut(page);
    await page.getByRole('button', { name: '분홍', exact: true }).click();
    await page.getByRole('button', { name: '눈꽃' }).click();
    const accents = page.getByRole('group', { name: '두 번째 색' });
    await accents.getByRole('button', { name: '남색' }).click();

    for (const color of await page.locator('.color').all()) {
      const box = (await color.boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    }
    const knit = page.getByRole('button', { name: '목도리 뜨기' });
    await expect(knit).toBeInViewport({ ratio: 1 });
    const chair = (await page.locator('.chair').boundingBox())!;
    const panel = (await page.locator('.hut-panel').boundingBox())!;
    // 턱은 의자 그림의 위에서 39%쯤에 있다
    expect(panel.y).toBeGreaterThan(chair.y + chair.height * 0.39 - 6);
    await page.screenshot({ path: `${SHOTS}/knit-${width}x${height}.png` });

    const sent = page.waitForRequest((request) =>
      request.url().endsWith('/me/knits'),
    );
    await knit.click();
    expect((await sent).postDataJSON()).toEqual({
      kind: 'scarf',
      color: 'pink',
      pattern: 'snow',
      accent: 'navy',
    });
    // 가끔 무지개가 나온다
    await expect(
      page.getByText(/^(분홍 남색 눈꽃 목도리 완성!|어\? 무지개색이다!)$/),
    ).toBeVisible();
  });
}

test('깔맞춤을 맞추면 옷장과 들판에서 자랑한다', async ({ page }) => {
  const room = await seedRoom(2);
  await page.addInitScript(() => localStorage.setItem('ewe:held', '1'));
  const look = { color: 'navy', pattern: 'stripe', accent: 'mustard' };
  await dress(room.code, [
    { kind: 'socks', ...look },
    { kind: 'hat', ...look },
    { kind: 'scarf', ...look, worn: false },
  ]);
  await addHistory(room.code, { checkins: 7, shears: 1 });
  await enter(page, room);
  await page.goto(`/r/${room.code}`);
  await openHut(page);
  await page.getByRole('button', { name: '내 옷장' }).click();
  await page.getByRole('button', { name: '남색 겨자 줄무늬 목도리' }).click();
  await expect(page.getByText('깔맞춤 완성!')).toBeVisible();
  await page.getByRole('button', { name: '나가기' }).click();
  await expect(
    page.locator('.bubble', { hasText: '깔맞춤 완성!' }),
  ).toBeVisible();

  // 바탕과 무늬가 같은 요소에 있어서 자세가 바뀌어도 어긋나지 않는다
  const layers = await page
    .getByRole('button', { name: /^내 양/ })
    .locator('.sprite')
    .evaluateAll((sprites) =>
      sprites.map((one) => getComputedStyle(one).backgroundImage),
    );
  expect(layers).toHaveLength(4);
  for (const [i, kind] of ['socks', 'scarf', 'hat'].entries()) {
    expect(layers[i + 1]).toMatch(
      new RegExp(`${kind}\\S*_stripe-mustard.*${kind}\\S*_solid-navy`),
    );
  }
});
