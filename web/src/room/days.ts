/** 하는 요일. 월=1, 화=2, 수=4, 목=8, 금=16, 토=32, 일=64를 더한 값 */
export const EVERY_DAY = 127;
export const MON_WED_FRI = 1 + 4 + 16;
const WEEKDAYS = 1 + 2 + 4 + 8 + 16;
const WEEKEND = 32 + 64;

export const DAY_NAMES = ['월', '화', '수', '목', '금', '토', '일'];

export const hasDay = (days: number, day: number) => ((days >> day) & 1) === 1;

/** 하나를 켜거나 끈다. 마지막 하나는 끌 수 없다 */
export const toggleDay = (days: number, day: number) =>
  days ^ (1 << day) || days;

/** 양 아래에 적는 요일. 매일이면 null */
export function daysText(days: number): string | null {
  if (days === EVERY_DAY) return null;
  if (days === WEEKDAYS) return '평일';
  if (days === WEEKEND) return '주말';
  return DAY_NAMES.filter((_, day) => hasDay(days, day)).join('');
}
