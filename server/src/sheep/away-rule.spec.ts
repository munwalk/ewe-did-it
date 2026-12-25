import { canRest, daysAway } from './away-rule.js';

const today = '2027-01-10';

describe('오래 안 온 친구', () => {
  it('마지막으로 방을 연 한국 날짜부터 센다', () => {
    expect(daysAway(new Date('2027-01-09T14:59:59Z'), today)).toBe(1);
    expect(daysAway(new Date('2027-01-09T15:00:00Z'), today)).toBe(0);
  });

  it.each([
    ['2027-01-03T03:00:00Z', 7, false],
    ['2027-01-02T03:00:00Z', 8, true],
  ])('%s에 왔으면 %i일째고, 7일이 넘어야 쉬게 할 수 있다', (at, days, ok) => {
    expect(daysAway(new Date(at), today)).toBe(days);
    expect(canRest(new Date(at), today)).toBe(ok);
  });
});
