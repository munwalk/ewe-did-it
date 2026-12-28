import { expect, it } from 'vitest';
import type { BadgeKey } from '../api';
import { applesOn } from './apples';

const tiers = (some: Partial<Record<BadgeKey, number>>) => ({
  checkin: 0,
  wash_friend: 0,
  bath: 0,
  shear: 0,
  pet: 0,
  knit: 0,
  gift: 0,
  shake: 0,
  ...some,
});

it('받은 배지만 가장 높은 것 하나씩 단다', () => {
  expect(applesOn(tiers({}), [])).toEqual([]);
  expect(applesOn(tiers({ checkin: 3, knit: 1 }), [])).toEqual([
    { key: 'checkin', tier: 3 },
    { key: 'knit', tier: 1 },
  ]);
});

it('축하를 안 본 메달은 아직 달지 않는다', () => {
  expect(
    applesOn(tiers({ checkin: 3, knit: 1 }), [
      { key: 'checkin', tier: 2, step: 20 },
      { key: 'checkin', tier: 3, step: 30 },
      { key: 'knit', tier: 1, step: 1 },
    ]),
  ).toEqual([{ key: 'checkin', tier: 1 }]);
});
