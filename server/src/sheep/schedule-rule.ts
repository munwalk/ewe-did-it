import { addDays, type DateString, parseDate } from './seoul-date.js';
import { getSheepState } from './sheep-state.js';

/** 하는 요일. 월=1, 화=2, 수=4, 목=8, 금=16, 토=32, 일=64를 더한 값 */
export type Days = number;

export const EVERY_DAY: Days = 127;

function isWorkday(date: DateString, days: Days): boolean {
  // getUTCDay는 일요일이 0이다
  const fromMonday = (new Date(parseDate(date)).getUTCDay() + 6) % 7;
  return ((days >> fromMonday) & 1) === 1;
}

/** date부터 봤을 때 첫 하는 날. date도 들어간다 */
export function firstDayFrom(date: DateString, days: Days): DateString {
  for (let i = 0; i < 7; i++) {
    const day = addDays(date, i);
    if (isWorkday(day, days)) return day;
  }
  throw new RangeError(`하는 요일이 없다: ${days}`);
}

/** 입장하거나 "오늘 했어요"를 누른 뒤의 due_on. 쉬는 날에 해도 같다 */
export const dueAfterCheckin = (today: DateString, days: Days): DateString =>
  firstDayFrom(addDays(today, 1), days);

interface Schedule {
  dueOn: DateString;
  days: Days;
  checkedInToday: boolean;
}

/** 밀렸으면 쉬는 요일이어도 쉬는 날이 아니다. 자리를 비운 양의 resting_at과 다르다 */
export const isRestingToday = (
  { dueOn, days, checkedInToday }: Schedule,
  today: DateString,
): boolean =>
  !checkedInToday &&
  !isWorkday(today, days) &&
  getSheepState(dueOn, today) === 'fluffy';

/** 설정에서 요일을 바꾼 뒤의 due_on. 이미 더러우면 그대로라서 깨끗해질 수 없다 */
export function dueAfterChange(
  {
    dueOn,
    checkedInToday,
    joinedToday,
  }: Omit<Schedule, 'days'> & { joinedToday: boolean },
  days: Days,
  today: DateString,
): DateString {
  // 입장한 날은 안 해도 된다. 요일을 바꿔도 같다
  if (checkedInToday || joinedToday) return dueAfterCheckin(today, days);
  if (getSheepState(dueOn, today) !== 'fluffy') return dueOn;
  return firstDayFrom(today, days);
}
