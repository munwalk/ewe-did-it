import { checkinsUntilShear } from './shear-rule.js';

it.each([
  [0, 0, 7],
  [1, 0, 6],
  [6, 0, 1],
  // 일곱 칸이 차면 깎을 때까지 0이다
  [7, 0, 0],
  [8, 0, 0],
  [7, 1, 7],
  [8, 1, 6],
  // 두 번 깎을 만큼 모았고 한 번만 깎았다
  [15, 1, 0],
  [15, 2, 6],
])('인증 %i번, 깎기 %i번이면 %i번 더 하면 된다', (checkins, shears, left) => {
  expect(checkinsUntilShear(checkins, shears)).toBe(left);
});
