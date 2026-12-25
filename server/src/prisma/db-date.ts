import { type DateString, formatDate, parseDate } from '../sheep/seoul-date.js';

/**
 * Prisma는 date 컬럼을 UTC 자정의 Date로 주고받는다.
 * 'YYYY-MM-DD'와 서로 바꾸는 일은 이 파일에서만 한다.
 */
export function toDbDate(date: DateString): Date {
  return new Date(parseDate(date));
}

export function fromDbDate(date: Date): DateString {
  return formatDate(date.getTime());
}
