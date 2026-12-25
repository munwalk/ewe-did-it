import { expect, it } from 'vitest';
import {
  cleanness,
  isDone,
  maskOf,
  scrub,
  scrubAll,
  SPOTS,
  unwashed,
} from './scrub';

it('손이 지나간 자리만 깨끗해진다', () => {
  const cleaned = scrub(unwashed(), { x: 24, y: 45 }, 60);
  SPOTS.forEach(({ x, y }, i) => {
    const near = Math.hypot(x - 24, y - 45) <= 13;
    expect(cleaned[i] > 0).toBe(near);
  });
  expect(maskOf(cleaned)).toContain('at 24% 44.5%');
  expect(maskOf(unwashed())).not.toContain('radial');
});

it('좌우로 12번쯤 문지르면 끝난다', () => {
  let cleaned = unwashed();
  let strokes = 0;
  while (!isDone(cleaned) && strokes < 40) {
    // 위에서 아래로 내려가며 한 번씩 지나간다
    const y = 19 + (strokes % 5) * 8.5;
    for (let x = 20; x <= 82; x += 4) cleaned = scrub(cleaned, { x, y }, 19.2);
    strokes++;
  }
  expect(strokes).toBeGreaterThanOrEqual(5);
  expect(strokes).toBeLessThanOrEqual(15);
});

it('키보드로는 다섯 번이면 끝난다', () => {
  let cleaned = unwashed();
  for (let i = 0; i < 4; i++) cleaned = scrubAll(cleaned);
  expect(isDone(cleaned)).toBe(false);
  cleaned = scrubAll(cleaned);
  expect(isDone(cleaned)).toBe(true);
  expect(cleanness(cleaned)).toBeCloseTo(1);
});
