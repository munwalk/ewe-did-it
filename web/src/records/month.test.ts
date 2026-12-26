import { expect, it } from 'vitest';
import { monthDays, monthName, shiftMonth, stampText } from './month';

it('월요일부터 시작하고 앞은 비운다', () => {
  // 2027년 1월 1일은 금요일
  expect(monthDays('2027-01')).toEqual({ blanks: 4, last: 31 });
  // 월요일과 일요일에 시작하는 달
  expect(monthDays('2027-02')).toEqual({ blanks: 0, last: 28 });
  expect(monthDays('2027-08')).toEqual({ blanks: 6, last: 31 });
  expect(monthDays('2028-02').last).toBe(29);
});

it('해를 넘겨서 달을 옮긴다', () => {
  expect(shiftMonth('2027-01', -1)).toBe('2026-12');
  expect(shiftMonth('2026-12', 1)).toBe('2027-01');
  expect(shiftMonth('2027-09', 1)).toBe('2027-10');
});

it('달 이름과 도장 수', () => {
  expect(monthName('2027-01')).toBe('2027년 1월');
  expect(stampText('2027-01', 12, true)).toBe('이번 달 12번 도장을 찍었어요');
  expect(stampText('2027-01', 0, true)).toBe('첫 도장을 찍어볼까요?');
  expect(stampText('2026-12', 3, false)).toBe('12월에 3번 도장을 찍었어요');
  expect(stampText('2026-12', 0, false)).toBe('12월에는 도장이 없어요');
});
