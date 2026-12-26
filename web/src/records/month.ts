/** 달은 모두 '2027-01' 모양이다 */
const split = (month: string) => month.split('-').map(Number);

/** 월요일부터 시작하는 달력에서 1일 앞의 빈칸과 마지막 날 */
export function monthDays(month: string) {
  const [year, number] = split(month);
  return {
    blanks: (new Date(Date.UTC(year, number - 1, 1)).getUTCDay() + 6) % 7,
    last: new Date(Date.UTC(year, number, 0)).getUTCDate(),
  };
}

export function shiftMonth(month: string, by: number): string {
  const [year, number] = split(month);
  return new Date(Date.UTC(year, number - 1 + by, 1)).toISOString().slice(0, 7);
}

export function monthName(month: string) {
  const [year, number] = split(month);
  return `${year}년 ${number}월`;
}

export function stampText(month: string, count: number, now: boolean) {
  const number = split(month)[1];
  if (now) {
    return count > 0
      ? `이번 달 ${count}번 도장을 찍었어요`
      : '첫 도장을 찍어볼까요?';
  }
  return count > 0
    ? `${number}월에 ${count}번 도장을 찍었어요`
    : `${number}월에는 도장이 없어요`;
}
