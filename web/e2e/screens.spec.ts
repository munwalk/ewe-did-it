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
    for (const long of [false, true]) {
      const name = `meadow-${width}-${count}${long ? '-long' : ''}`;
      test(name, async ({ page }) => {
        const wide = watchWide(page);
        await page.setViewportSize({ width, height });
        const { code, token } = await seedRoom(count, long);
        // 긴 글자는 구경하는 화면으로 본다. "나"로 줄지 않아 가장 길다
        await page.goto(`/r/${code}${long ? '' : `#key=${token}`}`);
        await expect(page.locator('.tag')).toHaveCount(count);
        // 되찾았다는 알림이 없는 평소 화면을 본다
        if (!long) await page.reload();
        await expect(page.locator('.tag')).toHaveCount(count);
        await ready(page);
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
  [1440, 810, 1, 2, 3, 5],
  [1920, 1080, 1, 2, 3, 5],
  [1024, 768, 1, 2, 3, 5],
  // 아주 넓은 화면, 1.2배에 딱 맞는 화면, 낮은 화면
  [2560, 720, 3, 5],
  [960, 800, 3, 5],
  [600, 500, 3, 5],
  [1280, 500, 3, 5],
  [1280, 600, 3, 5],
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
    for (const long of [false, true]) {
      const name = `pc-${size}-${count}${long ? '-long' : ''}`;
      test(name, async ({ page }) => {
        const meadows = watchMeadow(page);
        await page.setViewportSize({ width, height });
        const { code } = await seedRoom(count, long);
        await page.goto(`/r/${code}`);
        await expect(page.locator('.tag')).toHaveCount(count);
        await ready(page);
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
