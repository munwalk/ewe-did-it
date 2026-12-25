/** 한국 날짜. 'YYYY-MM-DD' 형식이고 시각과 시간대가 없다. */
export type DateString = string;

const DAY_MS = 24 * 60 * 60 * 1000;
// 한국은 서머타임이 없어 항상 UTC+9다
const SEOUL_OFFSET_MS = 9 * 60 * 60 * 1000;

export function todayInSeoul(now: Date): DateString {
  return formatDate(now.getTime() + SEOUL_OFFSET_MS);
}

/** 한국의 다음 자정까지 남은 시간(ms) */
export const msUntilTomorrow = (now: Date): number =>
  DAY_MS - ((now.getTime() + SEOUL_OFFSET_MS) % DAY_MS);

export function addDays(date: DateString, days: number): DateString {
  return formatDate(parseDate(date) + days * DAY_MS);
}

/** from에서 to까지의 일수. to가 더 이르면 음수다. */
export function daysBetween(from: DateString, to: DateString): number {
  return (parseDate(to) - parseDate(from)) / DAY_MS;
}

export function formatDate(utcMs: number): DateString {
  return new Date(utcMs).toISOString().slice(0, 10);
}

export function parseDate(date: DateString): number {
  const utcMs = /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? Date.parse(`${date}T00:00:00Z`)
    : NaN;
  // 2월 30일처럼 없는 날짜가 다음 달로 넘어가는 것도 막는다
  if (Number.isNaN(utcMs) || formatDate(utcMs) !== date) {
    throw new RangeError(`YYYY-MM-DD 형식의 날짜가 아니다: ${date}`);
  }
  return utcMs;
}
