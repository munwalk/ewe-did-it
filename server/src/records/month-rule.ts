import { type DateString, todayInSeoul } from '../sheep/seoul-date.js';

/** 'YYYY-MM' 형식의 한국 달. 글자로 비교해도 순서가 맞는다 */
export type MonthString = string;

export const isMonth = (text: string): boolean =>
  /^\d{4}-(0[1-9]|1[0-2])$/.test(text);

/** 한국 시각으로 몇 월인지 */
export const monthOf = (at: Date): MonthString => todayInSeoul(at).slice(0, 7);

/** 그 달의 첫날과 다음 달 첫날 */
export function monthRange(month: MonthString): [DateString, DateString] {
  const [year, number] = month.split('-').map(Number);
  const next =
    number === 12
      ? `${year + 1}-01`
      : `${year}-${String(number + 1).padStart(2, '0')}`;
  return [`${month}-01`, `${next}-01`];
}

export const daysInMonth = (dates: DateString[]): number[] =>
  dates.map((date) => Number(date.slice(8)));
