import { getFur } from './shear-rule.js';

it.each([
  [0, 0, 0],
  [6, 0, 6],
  [7, 0, 7],
  // 못 깎고 지나간 칸은 계속 쌓인다
  [15, 0, 15],
  [15, 1, 8],
  [15, 2, 1],
])('인증 %i번, 깎기 %i번이면 %i칸이다', (checkins, shears, fur) => {
  expect(getFur(checkins, shears)).toBe(fur);
});
