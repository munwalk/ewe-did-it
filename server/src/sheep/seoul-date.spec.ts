import {
  addDays,
  daysBetween,
  msUntilTomorrow,
  todayInSeoul,
} from './seoul-date.js';

describe('todayInSeoul', () => {
  it.each([
    ['한국 자정 직전', '2026-12-25T14:59:59.999Z', '2026-12-25'],
    ['한국 자정', '2026-12-25T15:00:00.000Z', '2026-12-26'],
    ['월말', '2027-01-31T15:00:00.000Z', '2027-02-01'],
    ['연말', '2026-12-31T15:00:00.000Z', '2027-01-01'],
    ['윤년 2월', '2028-02-28T15:00:00.000Z', '2028-02-29'],
  ])('%s: %s → %s', (_name, now, expected) => {
    expect(todayInSeoul(new Date(now))).toBe(expected);
  });
});

describe('addDays', () => {
  it.each([
    ['2026-12-25', 0, '2026-12-25'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2027-01-02', -4, '2026-12-29'],
    ['2027-03-01', -1, '2027-02-28'],
    ['2028-03-01', -1, '2028-02-29'],
  ])('%s에 %i일을 더하면 %s', (date, days, expected) => {
    expect(addDays(date, days)).toBe(expected);
  });
});

describe('daysBetween', () => {
  it.each([
    ['2026-12-25', '2026-12-25', 0],
    ['2026-12-31', '2027-01-01', 1],
    ['2028-02-28', '2028-03-01', 2],
    ['2026-12-26', '2026-12-25', -1],
  ])('%s부터 %s까지 %i일', (from, to, expected) => {
    expect(daysBetween(from, to)).toBe(expected);
  });
});

describe('자정까지 남은 시간', () => {
  it.each([
    ['2027-01-03T14:59:59.000Z', 1000],
    ['2027-01-03T15:00:00.000Z', 24 * 60 * 60 * 1000],
    ['2027-01-03T03:00:00.000Z', 12 * 60 * 60 * 1000],
  ])('%s에는 %ims 남았다', (now, ms) => {
    expect(msUntilTomorrow(new Date(now))).toBe(ms);
  });
});

describe('잘못된 날짜', () => {
  it.each(['', '2026-1-5', '2026-02-30', '2026-13-01', '2026-12-25T00:00:00Z'])(
    '"%s"는 받지 않는다',
    (date) => {
      expect(() => addDays(date, 1)).toThrow(RangeError);
      expect(() => daysBetween(date, '2026-12-25')).toThrow(RangeError);
      expect(() => daysBetween('2026-12-25', date)).toThrow(RangeError);
    },
  );
});
