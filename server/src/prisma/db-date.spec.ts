import { fromDbDate, toDbDate } from './db-date.js';

describe('DB 날짜 변환', () => {
  it('문자열을 UTC 자정 Date로 바꾼다', () => {
    expect(toDbDate('2027-01-01')).toEqual(new Date('2027-01-01T00:00:00Z'));
  });

  it('Date를 문자열로 바꾼다', () => {
    expect(fromDbDate(new Date('2027-01-01T00:00:00Z'))).toBe('2027-01-01');
  });

  it('없는 날짜는 저장하지 않는다', () => {
    expect(() => toDbDate('2027-02-30')).toThrow(RangeError);
  });
});
