import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import { addSheep, enter, seedRoom } from './seed';
import { test } from './test';

const SHOTS = 'screenshots';

interface Slot {
  x: number;
  y: number;
  size: number;
}

const info = JSON.parse(
  readFileSync(new URL('../public/sheep/sheep.json', import.meta.url), 'utf8'),
) as { slots: Record<string, Slot[]>; slotsWide: Record<string, Slot[]> };

async function ready(page: Page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
}

/** 낮에는 폰 그림 한 장만 받는다 */
const PHONE_DAY = /^(spring|summer|autumn|winter)_[a-d]_day\.webp$/;
const WIDE_DAY = /^(spring|summer|autumn|winter)_[a-d]_day_wide\.webp$/;

/** 내려받은 배경 그림 */
function watchMeadow(page: Page) {
  const names = new Set<string>();
  page.on('request', (request) => {
    const [, name] = request.url().match(/\/meadow\/([^/]+\.webp)$/) ?? [];
    if (name) names.add(name);
  });
  return names;
}

type Who = 'me' | 'guest' | 'long';
/** 꽉 찬 방은 구경할 수 없다 */
const whoFor = (count: number): Who[] =>
  count < 5 ? ['me', 'guest', 'long'] : ['me', 'long'];

/**
 * me는 마지막에 입장한 내 양이 있는 화면, guest는 내 양이 없는 화면,
 * long은 글자가 가장 긴 화면이다. 움직임을 줄여서 모여 있는 자리를 본다
 */
async function openMeadow(page: Page, count: number, who: Who) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const room = await seedRoom(count, who === 'long', count - 1);
  if (who !== 'guest') await enter(page, room);
  await page.goto(`/r/${room.code}`);
  if (who === 'guest') {
    await page.getByRole('button', { name: '구경만 할래요' }).click();
  }
  await expect(page.locator('.actor')).toHaveCount(count);
  await ready(page);
}

/** 화면에 그려진 양의 자리와 앞뒤 순서를 확인한다 */
async function expectSeats(page: Page, slots: Slot[]) {
  const found = await page.evaluate(() => {
    const scene = document.querySelector('.scene')!.getBoundingClientRect();
    return [...document.querySelectorAll('.actor')].map((actor) => {
      const box = actor.getBoundingClientRect();
      return {
        x: ((box.x + box.width * 0.52 - scene.x) / scene.width) * 100,
        y: ((box.y + box.height * 0.8 - scene.y) / scene.height) * 100,
        size: (box.width / scene.width) * 100,
        z: Number(getComputedStyle(actor).zIndex),
      };
    });
  });
  expect(found).toHaveLength(slots.length);
  found.forEach((sheep, i) => {
    for (const key of ['x', 'y', 'size'] as const)
      expect(Math.abs(sheep[key] - slots[i][key])).toBeLessThan(0.3);
    found.forEach((other, j) => {
      if (slots[i].y > slots[j].y) expect(sheep.z).toBeGreaterThan(other.z);
    });
  });
}

/** 겹치거나 화면 밖으로 나간 글자를 찾는다 */
async function layoutProblems(page: Page) {
  return page.evaluate(() => {
    const problems: string[] = [];
    const text = (element: Element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return range.getBoundingClientRect();
    };
    const hits = (a: DOMRect, b: DOMRect) =>
      a.left < b.right &&
      b.left < a.right &&
      a.top < b.bottom &&
      b.top < a.bottom;
    const page = document.documentElement;
    if (page.scrollWidth > window.innerWidth) problems.push('가로 스크롤');
    if (page.scrollHeight > window.innerHeight) problems.push('세로 스크롤');
    const screen = document.querySelector('.screen')!.getBoundingClientRect();
    const buttons = [...document.querySelectorAll('.actions .button')].map(
      (button) => button.getBoundingClientRect(),
    );
    const tags = [...document.querySelectorAll('.tag')].map((tag) => ({
      name: tag.textContent,
      rect: text(tag),
    }));
    tags.forEach(({ name, rect }, i) => {
      if (rect.left < screen.left || rect.right > screen.right)
        problems.push(`잘림: ${name}`);
      if (buttons.some((button) => hits(rect, button)))
        problems.push(`버튼에 가림: ${name}`);
      for (const other of tags.slice(i + 1))
        if (hits(rect, other.rect))
          problems.push(`겹침: ${name} / ${other.name}`);
    });
    const title = text(document.querySelector('.top-title h1')!);
    const status = text(document.querySelector('.top-title p')!);
    for (const control of document.querySelectorAll('.top-bar button')) {
      const box = control.getBoundingClientRect();
      if (hits(title, box) || hits(status, box))
        problems.push(`제목과 버튼이 겹침: ${control.textContent}`);
    }
    if (title.top < 0) problems.push('방 이름 잘림');
    return problems;
  });
}

for (const [width, height] of [
  [390, 844],
  [360, 780],
  [390, 664],
  [430, 932],
]) {
  const size = `${width}x${height}`;
  test(`첫 화면 ${size}`, async ({ page }) => {
    const meadows = watchMeadow(page);
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await ready(page);
    expect([...meadows]).toEqual([expect.stringMatching(PHONE_DAY)]);
    await page.screenshot({ path: `${SHOTS}/home-${size}.png` });
  });

  const small = width !== 390 || height !== 844;
  // 그림과 글꼴을 다시 받지 않게 한 페이지에서 이어서 본다
  test(`들판 ${size}`, async ({ page }) => {
    test.setTimeout(90_000);
    const meadows = watchMeadow(page);
    await page.setViewportSize({ width, height });
    for (const count of small ? [1, 5] : [1, 2, 3, 4, 5]) {
      for (const who of whoFor(count)) {
        const name = `meadow-${size}-${count}-${who}`;
        await openMeadow(page, count, who);
        await page.screenshot({ path: `${SHOTS}/${name}.png` });
        await expectSeats(page, info.slots[`upTo${count}`]);
        expect.soft(await layoutProblems(page), name).toEqual([]);
      }
    }
    expect([...meadows]).toEqual([expect.stringMatching(PHONE_DAY)]);
  });
}

for (const [width, height, ...counts] of [
  [1440, 810, 1, 2, 3, 4, 5],
  [1920, 1080, 5],
  [1024, 768, 5],
  // 아주 넓은 화면, 1.2배에 딱 맞는 화면, 낮은 화면
  [2560, 720, 5],
  [960, 800, 5],
  [600, 500, 5],
  [1280, 500, 5],
]) {
  const size = `${width}x${height}`;

  test(`PC 첫 화면 ${size}`, async ({ page }) => {
    const meadows = watchMeadow(page);
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('.home-sheep')).toHaveCount(4);
    await ready(page);
    expect([...meadows]).toEqual([expect.stringMatching(WIDE_DAY)]);
    expect(
      await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,
      ]),
    ).toEqual([width, height]);
    await page.screenshot({ path: `${SHOTS}/pc-${size}-home.png` });
  });

  test(`PC 들판 ${size}`, async ({ page }) => {
    test.setTimeout(90_000);
    const meadows = watchMeadow(page);
    await page.setViewportSize({ width, height });
    for (const count of counts) {
      for (const who of whoFor(count)) {
        const name = `pc-${size}-${count}-${who}`;
        await openMeadow(page, count, who);
        await page.screenshot({ path: `${SHOTS}/${name}.png` });
        await expectSeats(page, info.slotsWide[`upTo${count}`]);
        expect.soft(await layoutProblems(page), name).toEqual([]);
        const scene = (await page.locator('.scene').boundingBox())!;
        expect(scene.height).toBeCloseTo(
          Math.max(height, (width * 1266) / 3510),
          0,
        );
        expect(scene.x + scene.width / 2).toBeCloseTo(width / 2, 0);
      }
    }
    expect([...meadows].filter((name) => PHONE_DAY.test(name))).toEqual([]);
  });
}

test('아주 짧은 화면은 스크롤된다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 500 });
  await openMeadow(page, 5, 'me');
  const size = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(Math.abs(size - 844 * 0.72)).toBeLessThan(2);
});

test('가로로 눕힌 폰은 넓은 배경을 내려받지 않는다', async ({ page }) => {
  const meadows = watchMeadow(page);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');
  await ready(page);
  expect([...meadows]).toEqual([expect.stringMatching(PHONE_DAY)]);
});

test('가로가 세로의 1.2배보다 좁으면 가운데에 폰 너비로 보인다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 1000 });
  await openMeadow(page, 5, 'me');
  for (const selector of ['.scene', '.actions']) {
    const box = (await page.locator(selector).boundingBox())!;
    expect([box.x, box.width]).toEqual([355, 390]);
  }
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

test('배치가 바뀌면 순간이동하지 않고 걸어간다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const room = await seedRoom(2);
  await enter(page, room);
  await page.goto(`/r/${room.code}`);
  await expect(page.locator('.actor')).toHaveCount(2);
  await ready(page);

  const friend = page.locator('.actor').nth(1);
  const top = async () => (await friend.boundingBox())!.y;
  const before = await top();
  await addSheep(room.code);
  // 화면이 그려질 때마다 위치를 모은다
  const path = await friend.evaluate(async (sheep) => {
    const places: number[] = [];
    document.dispatchEvent(new Event('visibilitychange'));
    const end = performance.now() + 3000;
    while (performance.now() < end) {
      await new Promise(requestAnimationFrame);
      places.push(sheep.getBoundingClientRect().y);
    }
    return places;
  });
  await expect(page.locator('.actor')).toHaveCount(3);
  expect(Math.abs((await top()) - before)).toBeGreaterThan(10);
  const jumps = path.slice(1).map((y, i) => Math.abs(y - path[i]));
  expect(Math.max(...jumps)).toBeLessThan(20);
});
