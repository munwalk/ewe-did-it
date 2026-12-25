import { type DateString, daysBetween } from './seoul-date.js';

export type SheepState = 'fluffy' | 'dusty' | 'dirty' | 'sulky';

export function getSheepState(
  cleanOn: DateString,
  today: DateString,
): SheepState {
  const missedDays = daysBetween(cleanOn, today) - 1;
  if (missedDays <= 0) return 'fluffy';
  if (missedDays <= 2) return 'dusty';
  if (missedDays <= 6) return 'dirty';
  return 'sulky';
}
