import {
  type AlbumSheep,
  albumYear,
  bestMonth,
  countTogetherDays,
  MIN_CHECKINS,
  topWasher,
} from './album-rule.js';

describe('앨범을 볼 수 있는 때', () => {
  it.each([
    ['2027-12-19', null],
    ['2027-12-20', 2027],
    ['2027-12-31', 2027],
    ['2028-01-01', 2027],
    ['2028-01-31', 2027],
    ['2028-02-01', null],
    ['2027-07-01', null],
  ])('%s에는 %s년 앨범이다', (today, year) => {
    expect(albumYear(today)).toBe(year);
  });

  it('10번 넘게 해야 한다', () => {
    expect(MIN_CHECKINS).toBe(11);
  });
});

describe('제일 열심히 한 달', () => {
  it('인증이 가장 많은 달. 같으면 먼저 온 달이다', () => {
    expect(bestMonth(['2027-03-01', '2027-09-01', '2027-09-02'])).toBe(9);
    expect(bestMonth(['2027-10-01', '2027-03-01'])).toBe(3);
  });
});

describe('제일 많이 씻겨준 친구', () => {
  const wash = (washerId: string, minute: number) => ({
    washerId,
    createdAt: new Date(Date.UTC(2027, 0, 1, 0, minute)),
  });

  it('가장 많이 씻겨준 친구. 같으면 먼저 씻겨준 친구다', () => {
    expect(topWasher([wash('a', 1), wash('b', 2), wash('b', 3)])).toEqual({
      washerId: 'b',
      count: 2,
    });
    expect(
      topWasher([wash('a', 5), wash('b', 2), wash('b', 9), wash('a', 6)]),
    ).toEqual({ washerId: 'b', count: 2 });
  });

  it('한 번도 없으면 null이다', () => {
    expect(topWasher([])).toBeNull();
  });
});

describe('다 같이 한 날', () => {
  const sheep = (
    id: string,
    joinedOn: string,
    goneOn: string | null = null,
  ): AlbumSheep => ({ id, joinedOn, goneOn });
  const did = (doneOn: string, ...ids: string[]) =>
    ids.map((sheepId) => ({ sheepId, doneOn }));
  const range = ['2027-01-01', '2027-12-31'] as const;

  it('그날까지 들어와 있던 양이 모두 한 날만 센다', () => {
    const flock = [sheep('me', '2027-01-01'), sheep('a', '2027-01-03')];
    const checkins = [
      // 혼자였던 날은 다 같이가 아니다
      ...did('2027-01-01', 'me'),
      ...did('2027-01-03', 'me', 'a'),
      ...did('2027-01-04', 'me'),
      ...did('2027-01-05', 'a'),
      ...did('2027-01-06', 'me', 'a'),
    ];
    expect(countTogetherDays('me', flock, checkins, range)).toBe(2);
  });

  it('나가거나 쉬러 간 양은 그날부터 뺀다', () => {
    const flock = [
      sheep('me', '2027-01-01'),
      sheep('a', '2027-01-01'),
      sheep('b', '2027-01-01', '2027-01-03'),
    ];
    const checkins = [
      ...did('2027-01-02', 'me', 'a'),
      ...did('2027-01-03', 'me', 'a'),
      ...did('2027-01-04', 'me', 'a'),
    ];
    expect(countTogetherDays('me', flock, checkins, range)).toBe(2);
  });

  it('내가 들어오기 전과 다른 해는 세지 않는다', () => {
    const flock = [
      sheep('a', '2026-12-01'),
      sheep('b', '2026-12-01'),
      sheep('me', '2026-12-30'),
    ];
    const all = ['a', 'b', 'me'];
    const checkins = [
      ...did('2026-12-31', ...all),
      ...did('2027-01-01', ...all),
      ...did('2028-01-01', ...all),
    ];
    expect(countTogetherDays('me', flock, checkins, range)).toBe(1);
    const late = [...flock.slice(0, 2), sheep('me', '2027-01-02')];
    expect(
      countTogetherDays('me', late, did('2027-01-01', 'a', 'b'), range),
    ).toBe(0);
  });
});
