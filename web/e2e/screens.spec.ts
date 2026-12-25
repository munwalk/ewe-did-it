import { expect, type Page } from '@playwright/test';
import { addSheep, seedRoom } from './seed';
import { test } from './test';

const SHOTS = 'screenshots';

async function ready(page: Page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((image) => image.decode()));
  });
}

/** 넓은 배경을 내려받은 기록 */
function watchWide(page: Page) {
  const urls: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('meadow_wide')) urls.push(request.url());
  });
  return urls;
}

type Who = 'me' | 'guest' | 'long';

/**
 * me는 마지막에 입장한 내 양이 있는 화면, guest는 내 양이 없는 화면,
 * long은 내 양이 없고 글자가 가장 긴 화면이다
 */
async function openMeadow(page: Page, count: number, who: Who) {
  const { code, token } = await seedRoom(count, who === 'long', count - 1);
  if (who === 'me') {
    // 되찾기는 10분에 20번까지라 쿠키를 바로 넣는다
    await page.context().addCookies([
      {
        name: `ewe_${code}`,
        value: token,
        domain: '127.0.0.1',
        path: `/api/rooms/${code}`,
        httpOnly: true,
        sameSite: 'Lax',
      },
    ]);
  }
  await page.goto(`/r/${code}`);
  await expect(page.locator('.tag')).toHaveCount(count);
  await expect(page.locator('.tag b', { hasText: /^나$/ })).toHaveCount(
    who === 'me' ? 1 : 0,
  );
  await ready(page);
}

type Slot = [x: number, y: number, size: number];

const PHONE: Slot[][] = [
  [[50, 72, 100]],
  [
    [28, 71, 76],
    [74, 67, 71],
  ],
  [
    [50, 81, 78],
    [24, 54, 57],
    [76, 54, 57],
  ],
  [
    [50, 82.5, 74],
    [21, 60, 50],
    [79, 60, 50],
    [50, 43.5, 46],
  ],
  [
    [50, 83.5, 71],
    [24, 42, 44],
    [76, 42, 44],
    [21, 61, 50],
    [79, 61, 50],
  ],
];
const PC: Slot[][] = [
  [[50, 75, 102]],
  [
    [8, 74, 88],
    [94, 71, 82],
  ],
  [
    [50, 81, 90],
    [-26, 62, 68],
    [126, 62, 68],
  ],
  [
    [50, 82.5, 88],
    [-36, 64, 66],
    [136, 64, 66],
    [50, 50.5, 54],
  ],
  [
    [50, 82.5, 88],
    [-46, 67, 68],
    [146, 67, 68],
    [-2, 49.5, 55],
    [102, 49.5, 55],
  ],
];

/** 화면에 그려진 양의 자리를 재서 정해둔 자리와 앞뒤 순서를 확인한다 */
async function expectSeats(page: Page, slots: Slot[], who: Who) {
  const found = await page.evaluate(() => {
    const scene = document.querySelector('.scene')!.getBoundingClientRect();
    return [...document.querySelectorAll('.flock li')].map((li) => {
      const sheep = li.querySelector('.sheep')!;
      const tag = li.querySelector('.tag')!;
      const box = sheep.getBoundingClientRect();
      return {
        seat: [
          ((box.x + box.width * 0.52 - scene.x) / scene.width) * 100,
          ((box.y + box.height * 0.8 - scene.y) / scene.height) * 100,
          (box.width / scene.width) * 100,
        ],
        z: Number(getComputedStyle(sheep).zIndex),
        tagZ: Number(getComputedStyle(tag).zIndex),
      };
    });
  });
  // 내 양은 마지막에 입장했으니 첫 번째 자리로 온다
  const expected = who === 'me' ? [...slots.slice(1), slots[0]] : slots;
  expect(found).toHaveLength(expected.length);
  found.forEach(({ seat, z, tagZ }, i) => {
    seat.forEach((value, k) =>
      expect(Math.abs(value - expected[i][k])).toBeLessThan(0.3),
    );
    found.forEach((other, j) => {
      expect(tagZ).toBeGreaterThan(other.z);
      if (expected[i][1] > expected[j][1]) expect(z).toBeGreaterThan(other.z);
    });
  });
}

/** 겹치거나 화면 밖으로 나간 글자를 찾는다. 스크롤을 끝까지 내린 상태에서 잰다 */
async function layoutProblems(page: Page) {
  return page.evaluate(() => {
    const problems: string[] = [];
    window.scrollTo(0, document.body.scrollHeight);
    const box = (element: Element) => element.getBoundingClientRect();
    const column = box(document.querySelector('.scene')!);
    const wide = matchMedia(
      '(min-aspect-ratio: 6/5) and (min-height: 500px)',
    ).matches;
    // PC용은 띠 바깥에도 양이 있어서 화면 끝을 본다
    const edge = wide ? { left: 0, right: window.innerWidth } : column;
    if (wide && document.documentElement.scrollHeight > window.innerHeight)
      problems.push('세로 스크롤');
    if (wide && box(document.querySelector('.room-title')!).top < 0)
      problems.push('방 이름 잘림');
    const actions = box(document.querySelector('.actions .row')!);
    const tags = [...document.querySelectorAll('.tag')].map((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return { text: element.textContent, rect: range.getBoundingClientRect() };
    });
    if (document.documentElement.scrollWidth > window.innerWidth)
      problems.push('가로 스크롤');
    if (Math.abs(column.width / column.height - 1170 / 2532) > 0.002)
      problems.push('배경 비율');
    tags.forEach(({ text, rect }, i) => {
      if (rect.left < edge.left || rect.right > edge.right)
        problems.push(`잘림: ${text}`);
      if (rect.bottom > actions.top) problems.push(`버튼에 가림: ${text}`);
      for (const other of tags.slice(i + 1)) {
        if (
          rect.left < other.rect.right &&
          other.rect.left < rect.right &&
          rect.top < other.rect.bottom &&
          other.rect.top < rect.bottom
        )
          problems.push(`겹침: ${text} / ${other.text}`);
      }
    });
    const title = document.querySelector('.room-title h1')!;
    const line = parseFloat(getComputedStyle(title).lineHeight);
    if (box(title).height > line * 1.5) problems.push('방 이름이 두 줄');
    window.scrollTo(0, 0);
    return problems;
  });
}

for (const [width, height] of [
  [390, 844],
  [360, 780],
]) {
  test(`첫 화면 ${width}px`, async ({ page }) => {
    const wide = watchWide(page);
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await ready(page);
    expect(wide).toEqual([]);
    await page.screenshot({ path: `${SHOTS}/home-${width}.png` });
  });

  for (const count of [1, 2, 3, 4, 5]) {
    for (const who of ['me', 'guest', 'long'] as const) {
      const name = `meadow-${width}-${count}-${who}`;
      test(name, async ({ page }) => {
        const wide = watchWide(page);
        await page.setViewportSize({ width, height });
        await openMeadow(page, count, who);
        await expectSeats(page, PHONE[count - 1], who);
        expect(await layoutProblems(page)).toEqual([]);
        expect(wide).toEqual([]);
        await page.screenshot({ path: `${SHOTS}/${name}.png` });
      });
    }
  }
}

test('짧은 화면은 스크롤되고 버튼은 아래에 붙어 있다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  const { code } = await seedRoom(5, true);
  await page.goto(`/r/${code}`);
  await expect(page.locator('.tag')).toHaveCount(5);
  await ready(page);
  const size = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(size).toBe(844);
  expect(await layoutProblems(page)).toEqual([]);
  await page.screenshot({ path: `${SHOTS}/short-top.png` });
  await page.evaluate(() => window.scrollTo(0, 9999));
  await page.screenshot({ path: `${SHOTS}/short-bottom.png` });
});

/** PC용 배경만 내려받는지 본다 */
function watchMeadow(page: Page) {
  const names = new Set<string>();
  page.on('request', (request) => {
    const name = request.url().split('/').pop()!;
    if (/^meadow.*\.webp$/.test(name)) names.add(name);
  });
  return names;
}

for (const [width, height, ...counts] of [
  [1440, 810, 1, 2, 3, 4, 5],
  [1920, 1080, 1, 2, 3, 4, 5],
  [1024, 768, 1, 2, 3, 4, 5],
  // 아주 넓은 화면, 1.2배에 딱 맞는 화면, 낮은 화면
  [2560, 720, 3, 4, 5],
  [960, 800, 3, 4, 5],
  [600, 500, 3, 4, 5],
  [1280, 500, 3, 4, 5],
  [1280, 600, 3, 4, 5],
]) {
  const size = `${width}x${height}`;

  test(`PC 첫 화면 ${size}`, async ({ page }) => {
    const meadows = watchMeadow(page);
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('.home-sheep')).toHaveCount(4);
    await ready(page);
    expect([...meadows]).toEqual(['meadow_wide.webp']);
    expect(
      await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,
      ]),
    ).toEqual([width, height]);
    await page.screenshot({ path: `${SHOTS}/pc-${size}-home.png` });
  });

  for (const count of counts) {
    for (const who of ['me', 'guest', 'long'] as const) {
      const name = `pc-${size}-${count}-${who}`;
      test(name, async ({ page }) => {
        const meadows = watchMeadow(page);
        await page.setViewportSize({ width, height });
        await openMeadow(page, count, who);
        await expectSeats(page, PC[count - 1], who);
        expect(await layoutProblems(page)).toEqual([]);
        expect([...meadows]).toEqual(['meadow_wide.webp']);
        const scene = (await page.locator('.scene').boundingBox())!;
        const actions = (await page.locator('.actions').boundingBox())!;
        expect(scene.height).toBeCloseTo(
          Math.max(height, (width * 1266) / 3510),
          0,
        );
        expect(scene.x + scene.width / 2).toBeCloseTo(width / 2, 0);
        expect([actions.x, actions.width]).toEqual([width / 2 - 195, 390]);
        await page.screenshot({ path: `${SHOTS}/${name}.png` });
      });
    }
  }
}

test('가로로 눕힌 폰은 넓은 배경을 내려받지 않는다', async ({ page }) => {
  const wide = watchWide(page);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');
  await ready(page);
  expect(wide).toEqual([]);
});

test('가로가 세로의 1.2배보다 좁으면 가운데에 폰 너비로 보인다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 1000 });
  const { code } = await seedRoom(5);
  await page.goto(`/r/${code}`);
  await expect(page.locator('.tag')).toHaveCount(5);
  await ready(page);
  const scene = (await page.locator('.scene').boundingBox())!;
  const actions = (await page.locator('.actions').boundingBox())!;
  expect([scene.x, scene.width]).toEqual([355, 390]);
  expect([actions.x, actions.width]).toEqual([355, 390]);
  await page.screenshot({ path: `${SHOTS}/strip.png` });
});

for (const width of [390, 360, 1100, 1101]) {
  test(`띠 오른쪽 끝에 초록색 줄이 없다 ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 600 ? 844 : 1000 });
    await page.goto('/');
    await ready(page);
    const scene = (await page.locator('.scene').boundingBox())!;
    const right = Math.min(width, Math.ceil(scene.x + scene.width));
    // 하늘이 있는 높이에서 띠 끝의 몇 픽셀을 본다
    const shot = await page.screenshot({
      clip: { x: right - 4, y: 60, width: 4, height: 1 },
    });
    const pixels = await page.evaluate(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      return [...context.getImageData(0, 0, image.width, 1).data];
    }, shot.toString('base64'));
    // 하늘은 파랑이 초록만큼 세고, 풀색은 파랑이 훨씬 약하다
    for (let i = 0; i < pixels.length; i += 4)
      expect(pixels[i + 1] - pixels[i + 2]).toBeLessThan(25);
  });
}

test('배치가 바뀌면 순간이동하지 않고 옮겨간다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { code } = await seedRoom(3);
  await page.goto(`/r/${code}`);
  await expect(page.locator('.tag')).toHaveCount(3);
  await ready(page);

  const first = page.locator('.flock li').first().locator('img');
  const left = async () => (await first.boundingBox())!.x;
  const before = await left();
  await addSheep(code);
  // 화면이 매번 그려질 때의 위치를 모은다
  const path = await first.evaluate(async (image) => {
    const places: number[] = [];
    document.dispatchEvent(new Event('visibilitychange'));
    const end = performance.now() + 2500;
    while (performance.now() < end) {
      await new Promise(requestAnimationFrame);
      places.push(image.getBoundingClientRect().x);
    }
    return places;
  });
  await expect(page.locator('.tag')).toHaveCount(4);
  const after = await left();
  expect(Math.abs(after - before)).toBeGreaterThan(3);
  const between = path.filter(
    (x) =>
      Math.min(before, after) + 0.5 < x && x < Math.max(before, after) - 0.5,
  );
  expect(new Set(between).size).toBeGreaterThan(5);
});

test('움직임 줄이기를 켜면 바로 옮긴다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { code } = await seedRoom(1);
  await page.goto(`/r/${code}`);
  await expect(page.locator('.tag')).toHaveCount(1);
  for (const selector of ['.sheep', '.tag'])
    await expect(page.locator(selector)).toHaveCSS('transition-duration', '0s');
});
