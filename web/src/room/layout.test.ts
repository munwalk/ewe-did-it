import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { SheepState } from '../api';
import {
  flockSummary,
  placeSheep,
  seatOrder,
  type SheepInfo,
  slotsFor,
} from './layout';

const info = JSON.parse(
  readFileSync('public/sheep/sheep.json', 'utf8'),
) as SheepInfo;

it.each([
  [1, 'upTo1'],
  [2, 'upTo2'],
  [3, 'upTo3'],
  [4, 'upTo4'],
  [5, 'upTo5'],
])('%i마리면 %s 자리를 쓴다', (count, key) => {
  for (const slots of [info.slots, info.slotsWide]) {
    expect(slotsFor(slots, count)).toBe(slots[key]);
    expect(slots[key].length).toBeGreaterThanOrEqual(count);
  }
});

const flock = ['a', 'b', 'c'].map((id) => ({ id }));
const ids = (mine?: string) => seatOrder(flock, mine).map(({ id }) => id);

it('첫 번째 자리는 내 양이고 나머지는 입장한 순서다', () => {
  expect(ids('a')).toEqual(['a', 'b', 'c']);
  expect(ids('b')).toEqual(['b', 'a', 'c']);
  expect(ids('c')).toEqual(['c', 'a', 'b']);
});

it('내 양이 없으면 모두 입장한 순서다', () => {
  expect(ids()).toEqual(['a', 'b', 'c']);
  expect(ids('없는 양')).toEqual(['a', 'b', 'c']);
});

it('양의 발이 자리의 x, y에 온다', () => {
  for (const slots of [info.slots, info.slotsWide]) {
    for (const slot of Object.values(slots).flat()) {
      const { left, top, width } = placeSheep(slot, info.footAnchor);
      const { x, y, size } = slot;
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

it.each<[SheepState[], string]>([
  [[], '아직 아무도 없어요'],
  [['fluffy'], '모두 뽀송해요'],
  [['fluffy', 'fluffy'], '모두 뽀송해요'],
  [['sulky'], '아무도 안 뽀송해요'],
  [['fluffy', 'fluffy', 'dusty', 'dirty', 'sulky'], '다섯 중 둘만 뽀송해요'],
  [['fluffy', 'fluffy', 'fluffy', 'dusty'], '넷 중 셋만 뽀송해요'],
])('%j → %s', (states, expected) => {
  expect(flockSummary(states)).toBe(expected);
});
