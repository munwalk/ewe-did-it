export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

/** 서버가 답할 때의 서울 날짜와 자정까지 남은 시간(ms) */
export interface SeoulTime {
  today: string;
  untilTomorrow: number;
}

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** 한국은 서머타임이 없어 항상 UTC+9다 */
const SEOUL_OFFSET = 9 * 60 * MINUTE;
const MORNING = 6 * 60;
const EVENING = 20 * 60;

const BY_MONTH: Season[] = [
  'winter',
  'winter',
  'spring',
  'spring',
  'spring',
  'summer',
  'summer',
  'summer',
  'autumn',
  'autumn',
  'autumn',
  'winter',
];

/** date는 'YYYY-MM-DD' */
export const seasonOf = (date: string): Season =>
  BY_MONTH[Number(date.slice(5, 7)) - 1];

/** minute는 서울의 0시부터 센 분 */
export const isNight = (minute: number) =>
  minute < MORNING || minute >= EVENING;

export const minuteOf = (untilTomorrow: number) =>
  Math.floor((DAY - untilTomorrow) / MINUTE);

const formatDate = (utc: number) => new Date(utc).toISOString().slice(0, 10);

/** 방 정보가 없는 첫 화면에서만 쓴다. 폰의 시각을 서울 시각으로 바꾼다 */
export function seoulTime(now: number): SeoulTime {
  const seoul = now + SEOUL_OFFSET;
  return { today: formatDate(seoul), untilTomorrow: DAY - (seoul % DAY) };
}

export interface Sky {
  season: Season;
  night: boolean;
  /** 저녁 8시, 자정, 아침 6시 가운데 다음 것까지 남은 시간(ms) */
  changesIn: number;
}

/** 시각을 받고 나서 passed(ms)만큼 지났을 때의 하늘 */
export function skyAt(time: SeoulTime, passed: number): Sky {
  const clock = DAY - time.untilTomorrow + Math.max(0, passed);
  const days = Math.floor(clock / DAY);
  const inDay = clock - days * DAY;
  const next = [MORNING * MINUTE, EVENING * MINUTE, DAY].find(
    (at) => at > inDay,
  )!;
  return {
    season: seasonOf(formatDate(Date.parse(time.today) + days * DAY)),
    night: isNight(minuteOf(DAY - inDay)),
    changesIn: next - inDay,
  };
}
