import { addDays } from './seoul-date.js';
import { getSheepLook, getSheepState } from './sheep-state.js';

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
  ])('밀린 날이 %i일이면 %s', (missedDays, expected) => {
    // 밀린 날 = 오늘 - due_on
    const dueOn = addDays(today, -missedDays);
    expect(getSheepState(dueOn, today)).toBe(expected);
  });

  it('해야 하는 날까지는 뽀송하고 다음 날부터 먼지가 묻는다', () => {
    const dueOn = '2027-01-01';
    expect(getSheepState(dueOn, '2026-12-31')).toBe('fluffy');
    expect(getSheepState(dueOn, '2027-01-01')).toBe('fluffy');
    expect(getSheepState(dueOn, '2027-01-02')).toBe('dusty');
  });
});

it('털을 깎은 날만 깎은 모습이고, 다음 날부터 원래 계산대로다', () => {
  expect(getSheepLook('2027-01-04', '2027-01-03', '2027-01-03')).toBe('shorn');
  expect(getSheepLook('2027-01-04', '2027-01-03', '2027-01-04')).toBe('fluffy');
  expect(getSheepLook('2027-01-04', '2027-01-03', '2027-01-05')).toBe('dusty');
  expect(getSheepLook('2027-01-04', null, '2027-01-03')).toBe('fluffy');
});
