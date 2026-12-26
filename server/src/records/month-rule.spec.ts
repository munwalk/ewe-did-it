import { daysInMonth, isMonth, monthOf, monthRange } from './month-rule.js';

describe('달', () => {
  it.each([
    ['2027-01', true],
    ['2027-12', true],
    ['2027-00', false],
    ['2027-13', false],
    ['2027-1', false],
    ['2027-01-01', false],
    ['27-01', false],
    ['', false],
  ])('%s은 달 형식이 %s', (month, ok) => {
    expect(isMonth(month)).toBe(ok);
  });

  it('첫날부터 다음 달 첫날 전까지다. 해와 윤년을 넘긴다', () => {
    expect(monthRange('2027-01')).toEqual(['2027-01-01', '2027-02-01']);
    expect(monthRange('2027-12')).toEqual(['2027-12-01', '2028-01-01']);
    expect(monthRange('2028-02')).toEqual(['2028-02-01', '2028-03-01']);
  });

  it('들어온 달은 한국 시각으로 정한다', () => {
    expect(monthOf(new Date('2027-01-31T14:59:59Z'))).toBe('2027-01');
    expect(monthOf(new Date('2027-01-31T15:00:00Z'))).toBe('2027-02');
  });

  it('날짜에서 며칠인지만 뽑는다', () => {
    expect(daysInMonth(['2027-01-01', '2027-01-09', '2027-01-31'])).toEqual([
      1, 9, 31,
    ]);
  });
});
