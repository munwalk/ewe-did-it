import type { DateString } from './seoul-date.js';

/** 화면에는 5초 동안 보인다. 느린 인터넷을 생각해서 더 받아준다 */
const UNDO_MS = 10_000;

interface LastCheckin {
  doneAt: Date;
  bathed: boolean;
  /** 누르기 전의 clean_on. 취소를 만들기 전의 기록에는 없다 */
  prevCleanOn: DateString | null;
  lastShearedAt: Date | null;
}

export function canUndo(
  { doneAt, bathed, prevCleanOn, lastShearedAt }: LastCheckin,
  now: Date,
): boolean {
  // 욕탕에서는 "오늘 할 일 했어?"로 이미 물어봤다
  if (bathed || prevCleanOn === null) return false;
  if (now.getTime() - doneAt.getTime() > UNDO_MS) return false;
  return lastShearedAt === null || lastShearedAt < doneAt;
}
