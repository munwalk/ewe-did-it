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

/** 화면에 보이는 모습. 털을 깎은 날은 상태와 상관없이 shorn이다. */
export type SheepLook = SheepState | 'shorn';

export function getSheepLook(
  cleanOn: DateString,
  lastShearedOn: DateString | null,
  today: DateString,
): SheepLook {
  return lastShearedOn === today ? 'shorn' : getSheepState(cleanOn, today);
}
