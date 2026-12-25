import { addDays } from './seoul-date.js';
import { getSheepState } from './sheep-state.js';

const today = '2027-01-03';

describe('getSheepState', () => {
  it.each([
    [-1, 'fluffy'],
    [0, 'fluffy'],
    [1, 'dusty'],
    [2, 'dusty'],
    [3, 'dirty'],
    [6, 'dirty'],
    [7, 'sulky'],
    [30, 'sulky'],
  ])('빠진 날이 %i일이면 %s', (missedDays, expected) => {
    // 빠진 날 = 오늘 - clean_on - 1
    const cleanOn = addDays(today, -missedDays - 1);
    expect(getSheepState(cleanOn, today)).toBe(expected);
  });

  it('오늘 인증하면 모레부터 먼지가 묻는다', () => {
    const cleanOn = '2026-12-31';
    expect(getSheepState(cleanOn, '2026-12-31')).toBe('fluffy');
    expect(getSheepState(cleanOn, '2027-01-01')).toBe('fluffy');
    expect(getSheepState(cleanOn, '2027-01-02')).toBe('dusty');
  });
});
