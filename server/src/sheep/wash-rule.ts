import { addDays, type DateString } from './seoul-date.js';
import { getSheepState, type SheepState } from './sheep-state.js';

export type WashRejection = 'OTHER_ROOM' | 'OWN_SHEEP' | 'ALREADY_FLUFFY';

export type WashResult =
  { ok: true; cleanOn: DateString } | { ok: false; reason: WashRejection };

interface WashInput {
  washer: { id: string; roomId: string };
  target: { id: string; roomId: string; cleanOn: DateString };
  today: DateString;
}

/** 씻긴 뒤의 clean_on은 오늘에서 며칠 전인가. 한 단계만 깨끗해지는 값이다. */
const CLEAN_ON_DAYS_AGO: Record<Exclude<SheepState, 'fluffy'>, number> = {
  sulky: 4,
  dirty: 2,
  dusty: 1,
};

/**
 * 씻길 수 있는지 보고, 되면 새 clean_on을 돌려준다.
 * 하루 한 번 규칙은 여기서 보지 않는다. DB 유니크 제약이 막는다.
 */
export function checkWash({ washer, target, today }: WashInput): WashResult {
  if (washer.roomId !== target.roomId) {
    return { ok: false, reason: 'OTHER_ROOM' };
  }
  if (washer.id === target.id) {
    return { ok: false, reason: 'OWN_SHEEP' };
  }
  const state = getSheepState(target.cleanOn, today);
  if (state === 'fluffy') {
    return { ok: false, reason: 'ALREADY_FLUFFY' };
  }
  return { ok: true, cleanOn: addDays(today, -CLEAN_ON_DAYS_AGO[state]) };
}
