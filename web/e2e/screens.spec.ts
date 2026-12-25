import { expect, type Page, test } from '@playwright/test';
import { addSheep, seedRoom } from './seed';

const SHOTS = 'screenshots';

async function ready(page: Page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((image) => image.decode()));
  });
}

/** 겹치거나 화면 밖으로 나간 글자를 찾는다. 스크롤을 끝까지 내린 상태에서 잰다 */
async function layoutProblems(page: Page) {
  return page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
    const box = (element: Element) => element.getBoundingClientRect();
    const column = box(document.querySelector('.scene')!);
    const actions = box(document.querySelector('.actions .row')!);
    const tags = [...document.querySelectorAll('.tag')].map((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return { text: element.textContent, rect: range.getBoundingClientRect() };
    });
    const problems: string[] = [];
    if (document.documentElement.scrollWidth > window.innerWidth)
      problems.push('가로 스크롤');
    if (Math.abs(column.width / column.height - 1170 / 2532) > 0.002)
      problems.push('배경 비율');
    tags.forEach(({ text, rect }, i) => {
      if (rect.left < column.left || rect.right > column.right)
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
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await ready(page);
    await page.screenshot({ path: `${SHOTS}/home-${width}.png` });
  });

  for (const count of [1, 2, 3, 5, 10]) {
    for (const long of [false, true]) {
      const name = `meadow-${width}-${count}${long ? '-long' : ''}`;
      test(name, async ({ page }) => {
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
        await page.screenshot({ path: `${SHOTS}/${name}.png` });
      });
    }
  }
}

test('짧은 화면은 스크롤되고 버튼은 아래에 붙어 있다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  const { code } = await seedRoom(10, true);
  await page.goto(`/r/${code}`);
  await expect(page.locator('.tag')).toHaveCount(10);
  await ready(page);
  const size = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(size).toBe(844);
  expect(await layoutProblems(page)).toEqual([]);
  await page.screenshot({ path: `${SHOTS}/short-top.png` });
  await page.evaluate(() => window.scrollTo(0, 9999));
  await page.screenshot({ path: `${SHOTS}/short-bottom.png` });
});

test('PC에서는 가운데에 폰 너비로 보인다', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const { code } = await seedRoom(5);
  await page.goto(`/r/${code}`);
  await expect(page.locator('.tag')).toHaveCount(5);
  await ready(page);
  const scene = (await page.locator('.scene').boundingBox())!;
  const actions = (await page.locator('.actions').boundingBox())!;
  expect([scene.x, scene.width]).toEqual([525, 390]);
  expect([actions.x, actions.width]).toEqual([525, 390]);
  await page.screenshot({ path: `${SHOTS}/pc.png` });
});

test('배치가 바뀌면 순간이동하지 않고 옮겨간다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { code } = await seedRoom(5);
  await page.goto(`/r/${code}`);
  await expect(page.locator('.tag')).toHaveCount(5);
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
  await expect(page.locator('.tag')).toHaveCount(6);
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
