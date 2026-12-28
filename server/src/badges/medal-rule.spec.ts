import {
  type BadgeCounts,
  countMedals,
  getNewMedals,
  getTier,
  getTiers,
  mergeSeen,
} from './medal-rule.js';

const none: BadgeCounts = {
  checkin: 0,
  wash_friend: 0,
  bath: 0,
  shear: 0,
  pet: 0,
  knit: 0,
  gift: 0,
  shake: 0,
};

it.each([
  [0, 0],
  [9, 0],
  [10, 1],
  [19, 1],
  [20, 2],
  [30, 3],
  [99, 3],
])('오늘 했어요 %i번이면 메달 %i개', (count, tier) => {
  expect(getTier('checkin', count)).toBe(tier);
});

it('배지마다 받은 단계를 알려준다', () => {
  expect(getTiers({ ...none, checkin: 21, knit: 5 })).toEqual({
    ...none,
    checkin: 2,
    knit: 3,
  });
});

it('안 본 메달만 알려준다', () => {
  const counts = { ...none, checkin: 21, knit: 1 };
  expect(getNewMedals(counts, {})).toEqual([
    { key: 'checkin', tier: 1, step: 10 },
    { key: 'checkin', tier: 2, step: 20 },
    { key: 'knit', tier: 1, step: 1 },
  ]);
  expect(getNewMedals(counts, { checkin: 1, knit: 1 })).toEqual([
    { key: 'checkin', tier: 2, step: 20 },
  ]);
});

it('안 받은 메달은 봤다고 할 수 없고, 본 것은 줄지 않는다', () => {
  const counts = { ...none, checkin: 10, knit: 3 };
  expect(mergeSeen(counts, { knit: 2 }, { checkin: 3, knit: 1 })).toMatchObject(
    { checkin: 1, knit: 2, gift: 0 },
  );
});

it('메달 수는 배지마다 받은 단계를 더한 것이다', () => {
  expect(countMedals(none)).toBe(0);
  expect(countMedals({ ...none, checkin: 21, knit: 5, gift: 1 })).toBe(6);
});
