import { expect, it } from 'vitest';
import { headText } from './headText';

it.each([
  [0, 0, '아직 아무도 없어요'],
  [1, 0, '친구를 기다리는 중이에요'],
  [1, 1, '오늘 할 일을 했어요'],
  [4, 0, '네 명 중 아직 아무도 안 했어요'],
  [4, 2, '네 명 중 두 명 했어요'],
  [5, 5, '오늘은 다 같이 했어요!'],
  [7, 6, '7명 중 6명 했어요'],
])('%i명 중 %i명 → %s', (total, done, expected) => {
  expect(headText(total, done)).toBe(expected);
});
