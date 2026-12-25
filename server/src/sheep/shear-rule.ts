export const FUR_PER_SHEAR = 7;

/** 털이 자란 칸. 인증 1번에 1칸 자라고 깎으면 7칸 줄어든다. 쉬어도 줄지 않는다. */
export function getFur(checkins: number, shears: number): number {
  return checkins - shears * FUR_PER_SHEAR;
}
