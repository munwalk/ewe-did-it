const COUNT = ['', '한', '두', '세', '네', '다섯'];
const people = (count: number) =>
  COUNT[count] ? `${COUNT[count]} 명` : `${count}명`;

/** 들판 위쪽 글. "네 명 중 두 명 했어요" */
export function headText(total: number, done: number): string {
  if (total === 0) return '아직 아무도 없어요';
  if (total === 1) {
    return done ? '오늘 할 일을 했어요' : '친구를 기다리는 중이에요';
  }
  if (done === total) return '오늘은 다 같이 했어요!';
  const result =
    done === 0 ? '아직 아무도 안 했어요' : `${people(done)} 했어요`;
  return `${people(total)} 중 ${result}`;
}
