import { expect, it } from 'vitest';
import { missedText } from './missed';

it.each([
  [true, 0, '오늘은 끝!'],
  [false, 0, '오늘 아직 안 했어요'],
  [false, 1, '하루 빼먹었어요'],
  [false, 3, '사흘째 안 했어요'],
  [false, 7, '일주일째 안 했어요'],
  [false, 12, '12일째 안 했어요'],
])('했음 %s, 빠진 날 %i → %s', (done, days, text) => {
  expect(missedText(done, days)).toBe(text);
});
