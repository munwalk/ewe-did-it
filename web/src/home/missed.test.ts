import { expect, it } from 'vitest';
import { missedText } from './missed';

it.each([
  [true, false, 0, '오늘은 끝!'],
  [false, true, 0, '오늘은 쉬는 날'],
  [false, false, 0, '오늘 아직 안 했어요'],
  [false, false, 1, '하루 빼먹었어요'],
  [false, false, 3, '사흘째 안 했어요'],
  [false, false, 7, '일주일째 안 했어요'],
  [false, false, 12, '12일째 안 했어요'],
])(
  '했음 %s, 쉬는 날 %s, 밀린 날 %i → %s',
  (checkedInToday, restingToday, missedDays, text) => {
    expect(missedText({ checkedInToday, restingToday, missedDays })).toBe(text);
  },
);
