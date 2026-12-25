import type { DateString } from './seoul-date.js';
import { getSheepState } from './sheep-state.js';

export const FUR_PER_SHEAR = 7;

/** 털이 자란 칸. 인증 1번에 1칸 자라고 깎으면 7칸 줄어든다. 쉬어도 줄지 않는다. */
export function getFur(checkins: number, shears: number): number {
  return checkins - shears * FUR_PER_SHEAR;
}

export type ShearRejection =
  'ALREADY_SHEARED' | 'NOT_FLUFFY' | 'NOT_ENOUGH_FUR';

/** 양 행을 잠근 뒤에 읽은 값이어야 한다. */
export function checkShear(input: {
  cleanOn: DateString;
  lastShearedOn: DateString | null;
  fur: number;
  today: DateString;
}): { ok: true } | { ok: false; reason: ShearRejection } {
  const { cleanOn, lastShearedOn, fur, today } = input;
  if (lastShearedOn === today) return { ok: false, reason: 'ALREADY_SHEARED' };
  if (getSheepState(cleanOn, today) !== 'fluffy') {
    return { ok: false, reason: 'NOT_FLUFFY' };
  }
  if (fur < FUR_PER_SHEAR) return { ok: false, reason: 'NOT_ENOUGH_FUR' };
  return { ok: true };
}
