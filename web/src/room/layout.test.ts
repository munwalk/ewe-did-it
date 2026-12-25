import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { flockSummary, placeSheep, type SheepInfo } from './layout';

const info = JSON.parse(
  readFileSync('public/sheep/sheep.json', 'utf8'),
) as SheepInfo;

it('양의 발이 자리의 x, y에 온다', () => {
  for (const count of [1, 5, 6, 10]) {
    const slots = count <= 5 ? info.slots.upTo5 : info.slots.upTo10;
    for (let i = 0; i < count; i++) {
      const { left, top, width } = placeSheep(info, i, count);
      const { x, y, size } = slots[i];
      expect(width).toBe(size);
      // 폭 390인 배경에서 발의 위치를 픽셀로 되짚는다
      const W = 390;
      const H = (W * 2532) / 1170;
      const px = (width / 100) * W;
      expect((left / 100) * W + px * 0.52).toBeCloseTo((x / 100) * W);
      expect((top / 100) * H + px * 0.8).toBeCloseTo((y / 100) * H);
    }
  }
});

it.each([
  [[], '아직 아무도 없어요'],
  [['fluffy'], '모두 뽀송해요'],
  [['fluffy', 'fluffy'], '모두 뽀송해요'],
  [['sulky'], '아무도 안 뽀송해요'],
  [['fluffy', 'fluffy', 'dusty', 'dirty', 'sulky'], '다섯 중 둘만 뽀송해요'],
  [Array(9).fill('fluffy').concat('dusty'), '열 중 아홉만 뽀송해요'],
])('%j → %s', (states, expected) => {
  expect(flockSummary(states)).toBe(expected);
});
