const CHECKINS_PER_SHEAR = 7;

/**
 * 털을 깎으려면 인증을 몇 번 더 해야 하는지. 지금 깎을 수 있으면 0이다.
 * 전체 인증 수로 세기 때문에 쉬어도 칸은 줄지 않는다.
 */
export function checkinsUntilShear(checkins: number, shears: number): number {
  return Math.max(0, (shears + 1) * CHECKINS_PER_SHEAR - checkins);
}
