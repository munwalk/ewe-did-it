import { expect, it } from 'vitest';
import { daysText, EVERY_DAY, MON_WED_FRI, toggleDay } from './days';

it.each([
  [EVERY_DAY, null],
  [MON_WED_FRI, '월수금'],
  [31, '평일'],
  [96, '주말'],
  [64, '일'],
  [63, '월화수목금토'],
])('요일 %i → %s', (days, text) => {
  expect(daysText(days)).toBe(text);
});

it('요일을 켜고 끄되 마지막 하나는 끌 수 없다', () => {
  expect(toggleDay(MON_WED_FRI, 1)).toBe(MON_WED_FRI + 2);
  expect(toggleDay(MON_WED_FRI, 0)).toBe(4 + 16);
  expect(toggleDay(4, 2)).toBe(4);
  expect(toggleDay(63, 6)).toBe(EVERY_DAY);
});
