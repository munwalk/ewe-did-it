/** 양이 설 자리. [발 x, 발 y, 양 그림 너비]이고 사진 칸 대비 %다 */
export const SPOTS: Record<number, [number, number, number][]> = {
  1: [[50, 87, 74]],
  2: [
    [69, 88, 56],
    [30, 86, 52],
  ],
  3: [
    [50, 92, 56],
    [22, 75, 42],
    [78, 75, 42],
  ],
  4: [
    [76, 92, 47],
    [32, 93, 45],
    [19, 68, 37],
    [54, 67, 37],
  ],
  5: [
    [71, 93, 47],
    [29, 93, 45],
    [20, 69, 36],
    [50, 65, 36],
    [80, 69, 36],
  ],
};
/** 이보다 아래에 서면 앞줄이다 */
const FRONT = 80;

/** 양마다 몇 번째 자리에 서는지. 첫 번째 양이 나다 */
export const firstSeats = (count: number) =>
  Array.from({ length: count }, (_, i) => i);

/** 앞과 다르게 섞는다. 나는 늘 앞줄이다 */
export function shuffleSeats(before: number[], random = Math.random): number[] {
  const count = before.length;
  if (count < 2) return before;
  const pick = (from: number[]) => from[Math.floor(random() * from.length)];
  const front = firstSeats(count).filter((i) => SPOTS[count][i][1] > FRONT);
  for (;;) {
    const mine = pick(front);
    const seats = [mine];
    const left = firstSeats(count).filter((i) => i !== mine);
    while (left.length > 0) {
      const next = pick(left);
      left.splice(left.indexOf(next), 1);
      seats.push(next);
    }
    if (seats.some((seat, i) => seat !== before[i])) return seats;
  }
}
