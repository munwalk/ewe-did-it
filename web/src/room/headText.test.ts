import { expect, it } from 'vitest';
import { countToday, headText, isTogether } from './headText';

it.each([
  [0, 0, 0, '아직 아무도 없어요'],
  [1, 0, 0, '친구를 기다리는 중이에요'],
  [1, 0, 1, '친구를 기다리는 중이에요'],
  [1, 1, 0, '오늘 할 일을 했어요'],
  [4, 0, 0, '네 명 중 아직 아무도 안 했어요'],
  [4, 2, 0, '네 명 중 두 명 했어요'],
  [4, 1, 1, '네 명 중 한 명 했어요. 한 명은 쉬는 날'],
  [4, 0, 2, '네 명 중 아직 아무도 안 했어요. 두 명은 쉬는 날'],
  [4, 0, 4, '오늘은 다 같이 쉬는 날'],
  [5, 5, 0, '오늘은 다 같이 했어요!'],
  [7, 6, 0, '7명 중 6명 했어요'],
])('%i명 중 %i명 했고 %i명 쉼 → %s', (total, done, resting, expected) => {
  expect(headText({ total, done, resting })).toBe(expected);
});

it.each([
  ['모두 했다', 'OO', true],
  ['쉬는 친구를 빼고 모두 했다', 'OO-', true],
  ['쉬는 친구가 있고 한 명만 했다', 'O--', false],
  ['모두 쉰다', '---', false],
  ['아직 안 한 친구가 있다', 'OO-X', false],
  ['혼자 했다', 'O', false],
])('다 같이 한 날: %s', (_name, flock, together) => {
  const sheep = [...flock].map((one) => ({
    checkedInToday: one === 'O',
    restingToday: one === '-',
  }));
  expect(isTogether(countToday(sheep))).toBe(together);
});
