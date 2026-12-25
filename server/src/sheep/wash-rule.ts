import { type Days, firstDayFrom } from './schedule-rule.js';
import { addDays, type DateString } from './seoul-date.js';
import { getSheepState, type SheepState } from './sheep-state.js';

export type WashRejection =
  'OTHER_ROOM' | 'OWN_SHEEP' | 'ALREADY_WASHED' | 'ALREADY_FLUFFY';

export type WashResult =
  { ok: true; dueOn: DateString } | { ok: false; reason: WashRejection };

interface WashInput {
  washer: { id: string; roomId: string };
  target: {
    id: string;
    roomId: string;
    dueOn: DateString;
    days: Days;
    lastCheckinOn: DateString | null;
    lastWashedOn: DateString | null;
  };
  today: DateString;
}

/** 씻긴 뒤에도 밀려 있는 날 수. 한 단계만 깨끗해지는 값이다. */
const STILL_MISSED: Record<Exclude<SheepState, 'fluffy'>, number> = {
  sulky: 3,
  dirty: 1,
  dusty: 0,
};

/** 한 번 씻겨주면 주인이 다시 인증할 때까지 누구도 못 씻긴다. */
function washedSinceCheckin({
  lastCheckinOn,
  lastWashedOn,
}: WashInput['target']): boolean {
  if (lastWashedOn === null) return false;
  // 인증한 적이 없으면 입장한 날부터 본다. 씻긴 기록은 모두 입장한 뒤의 것이다
  if (lastCheckinOn === null) return true;
  // 'YYYY-MM-DD'라서 글자 순서가 날짜 순서다
  return lastWashedOn > lastCheckinOn;
}

/**
 * 씻길 수 있는지 보고, 되면 새 due_on을 돌려준다.
 * target은 양 행을 잠근 뒤에 읽은 값이어야 한다.
 */
export function checkWash({ washer, target, today }: WashInput): WashResult {
  if (washer.roomId !== target.roomId) {
    return { ok: false, reason: 'OTHER_ROOM' };
  }
  if (washer.id === target.id) {
    return { ok: false, reason: 'OWN_SHEEP' };
  }
  if (washedSinceCheckin(target)) {
    return { ok: false, reason: 'ALREADY_WASHED' };
  }
  const state = getSheepState(target.dueOn, today);
  if (state === 'fluffy') {
    return { ok: false, reason: 'ALREADY_FLUFFY' };
  }
  const missed = STILL_MISSED[state];
  return {
    ok: true,
    dueOn:
      missed === 0 ? firstDayFrom(today, target.days) : addDays(today, -missed),
  };
}
