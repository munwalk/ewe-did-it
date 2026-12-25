import { expect, it } from 'vitest';
import { medalImage, nextMedal, progress } from './badge';

const wash = { key: 'wash_friend', steps: [10, 20, 30] } as const;
const of = (count: number, tier: number) => ({
  ...wash,
  steps: [...wash.steps],
  count,
  tier,
});

it('다음 메달까지 얼마나 남았는지 알려준다', () => {
  expect([progress(of(9, 0)), nextMedal(of(9, 0))]).toEqual([
    '9/10번',
    '동메달까지 1번',
  ]);
  expect([progress(of(10, 1)), nextMedal(of(10, 1))]).toEqual([
    '10/20번',
    '은메달까지 10번',
  ]);
});

it('금까지 받으면 다 모은 것이다', () => {
  expect([progress(of(31, 3)), nextMedal(of(31, 3))]).toEqual([
    '다 모았어요',
    '31번 했어요',
  ]);
});

it('메달 그림 이름을 고른다', () => {
  expect(medalImage('wash_friend', 1)).toBe('/badges/wash_friend_bronze.webp');
  expect(medalImage('pet', 3)).toBe('/badges/pet_gold.webp');
});
