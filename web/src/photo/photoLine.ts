import type { Sheep } from '../api';
import { countToday } from '../room/headText';

type Did = Pick<Sheep, 'nickname' | 'checkedInToday' | 'restingToday'>;

/** 사진 아래 한 줄. 쉬는 양은 화면 위 숫자처럼 빼고 센다 */
export function photoLine(sheep: Did[]): string {
  const { total, done, resting } = countToday(sheep);
  if (total === 1) {
    if (done) return '오늘도 했다!';
    return resting ? '오늘은 쉬는 날' : '오늘은 아직...';
  }
  if (resting === total) return '오늘은 다 같이 쉬는 날';
  if (done === 0) return '아직 아무도 안 했다...';
  const left = sheep.filter((one) => !one.checkedInToday && !one.restingToday);
  // 나머지가 다 쉬어서 혼자 했으면 다 같이 한 것은 아니다
  if (left.length === 0 && done > 1) return '오늘은 다 같이 했다!';
  if (left.length === 1) return `${left[0].nickname}만 빼고 다 했다`;
  return `오늘은 ${done}명 했다`;
}

export function dateText(date: string) {
  const [year, month, day] = date.split('-').map(Number);
  return `${year}년 ${month}월 ${day}일`;
}
