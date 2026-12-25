import type { MyRoom } from '../api';

const DAYS = ['', '하루', '이틀', '사흘', '나흘', '닷새', '엿새', '일주일'];

/** 내 방 목록에서 방 이름 아래에 적는 글 */
export function missedText({
  checkedInToday,
  restingToday,
  missedDays,
}: Pick<MyRoom, 'checkedInToday' | 'restingToday' | 'missedDays'>) {
  if (checkedInToday) return '오늘은 끝!';
  if (restingToday) return '오늘은 쉬는 날';
  if (missedDays < 1) return '오늘 아직 안 했어요';
  if (missedDays === 1) return '하루 빼먹었어요';
  return `${DAYS[missedDays] ?? `${missedDays}일`}째 안 했어요`;
}
