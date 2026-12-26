import { expect, it } from 'vitest';
import { isNight, minuteOf, seasonOf, seoulTime, skyAt } from './sky';

const minute = (time: string) => {
  const [hour, min] = time.split(':').map(Number);
  return hour * 60 + min;
};
/** 서버가 준 자정까지 남은 시간 */
const until = (time: string) => (24 * 60 - minute(time)) * 60_000;

it('달로 계절을 정한다', () => {
  const seasons = Array.from({ length: 12 }, (_, i) =>
    seasonOf(`2027-${String(i + 1).padStart(2, '0')}-15`),
  );
  expect(seasons).toEqual([
    ...['winter', 'winter'],
    ...['spring', 'spring', 'spring'],
    ...['summer', 'summer', 'summer'],
    ...['autumn', 'autumn', 'autumn'],
    'winter',
  ]);
});

it('2월 말과 11월 말까지는 그 계절이다', () => {
  expect(seasonOf('2027-02-28')).toBe('winter');
  expect(seasonOf('2028-02-29')).toBe('winter');
  expect(seasonOf('2027-03-01')).toBe('spring');
  expect(seasonOf('2027-11-30')).toBe('autumn');
  expect(seasonOf('2027-12-01')).toBe('winter');
});

it('저녁 8시부터 아침 6시 전까지 밤이다', () => {
  const night = ['0:00', '5:59', '6:00', '12:00', '19:59', '20:00', '23:59'];
  expect(night.map((time) => isNight(minute(time)))).toEqual([
    true,
    true,
    false,
    false,
    false,
    true,
    true,
  ]);
});

it('자정까지 남은 시간으로 지금 시각을 안다', () => {
  expect(minuteOf(until('5:59'))).toBe(minute('5:59'));
  // 1ms라도 모자라면 아직 8시가 아니다
  expect(isNight(minuteOf(until('20:00') + 1))).toBe(false);
  expect(isNight(minuteOf(until('20:00')))).toBe(true);
});

it('폰이 어느 나라 시각이든 서울 시각으로 바꾼다', () => {
  expect(seoulTime(Date.parse('2027-02-28T15:00:00Z'))).toEqual({
    today: '2027-03-01',
    untilTomorrow: until('0:00'),
  });
  expect(seoulTime(Date.parse('2027-01-14T11:00:00Z'))).toEqual({
    today: '2027-01-14',
    untilTomorrow: until('20:00'),
  });
});

it('켜둔 채 저녁 8시, 자정, 아침 6시를 넘기면 바뀐다', () => {
  const from = { today: '2027-02-28', untilTomorrow: until('19:59') };
  const at = (minutes: number) => {
    const { season, night, changesIn } = skyAt(from, minutes * 60_000);
    return [season, night, changesIn / 60_000];
  };
  expect(at(0)).toEqual(['winter', false, 1]);
  expect(at(1)).toEqual(['winter', true, 4 * 60]);
  expect(at(4 * 60)).toEqual(['winter', true, 1]);
  expect(at(4 * 60 + 1)).toEqual(['spring', true, 6 * 60]);
  expect(at(10 * 60)).toEqual(['spring', true, 1]);
  expect(at(10 * 60 + 1)).toEqual(['spring', false, 14 * 60]);
});

it('며칠을 켜둬도 날짜가 맞다', () => {
  const from = { today: '2027-05-30', untilTomorrow: until('12:00') };
  expect(skyAt(from, 0).season).toBe('spring');
  expect(skyAt(from, 48 * 60 * 60_000).season).toBe('summer');
});

it('폰 시계가 뒤로 가도 처음 받은 시각보다 앞으로 가지 않는다', () => {
  const from = { today: '2027-03-01', untilTomorrow: until('6:00') };
  expect(skyAt(from, -60_000)).toMatchObject({
    season: 'spring',
    night: false,
  });
});
