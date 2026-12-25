import { type DateString, daysBetween } from './seoul-date.js';

export type SheepState = 'fluffy' | 'dusty' | 'dirty' | 'sulky';

/** 다음에 해야 하는 날(due_on)에서 며칠 밀렸는지. 안 밀렸으면 0 */
export const getMissedDays = (dueOn: DateString, today: DateString): number =>
  Math.max(0, daysBetween(dueOn, today));

export function getSheepState(
  dueOn: DateString,
  today: DateString,
): SheepState {
  const missedDays = getMissedDays(dueOn, today);
  if (missedDays === 0) return 'fluffy';
  if (missedDays <= 2) return 'dusty';
  if (missedDays <= 6) return 'dirty';
  return 'sulky';
}

/** 화면에 보이는 모습. 털을 깎은 날은 상태와 상관없이 shorn이다. */
export type SheepLook = SheepState | 'shorn';

export function getSheepLook(
  dueOn: DateString,
  lastShearedOn: DateString | null,
  today: DateString,
): SheepLook {
  return lastShearedOn === today ? 'shorn' : getSheepState(dueOn, today);
}
