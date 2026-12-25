import type { SheepState } from '../api';

/** 양 몸 위에 깔아둔 점. 그림 대비 % */
export const SPOTS: { x: number; y: number }[] = [];
for (let y = 19; y < 56; y += 8.5) {
  for (let x = 24; x < 80; x += 9) {
    // 몸이 없는 모서리
    if ((y < 24 && x > 60) || (y < 20 && x < 30)) continue;
    SPOTS.push({ x, y });
  }
}

/** 점마다 깨끗해진 정도. 0~1 */
export type Cleaned = number[];

const REACH = 13;
const DONE = 0.93;

export const unwashed = (): Cleaned => SPOTS.map(() => 0);

/** 손이 지나간 곳. far는 움직인 거리로, 그림을 480px로 봤을 때다 */
export function scrub(
  cleaned: Cleaned,
  at: { x: number; y: number },
  far: number,
): Cleaned {
  return cleaned.map((amount, i) => {
    const away = Math.hypot(SPOTS[i].x - at.x, SPOTS[i].y - at.y);
    if (away > REACH) return amount;
    return Math.min(1, amount + (far / 150) * (1.15 - away / REACH));
  });
}

/** 키보드로 문지르기 한 번 */
export const scrubAll = (cleaned: Cleaned): Cleaned =>
  cleaned.map((amount) => Math.min(1, amount + 0.2));

export const cleanness = (cleaned: Cleaned) =>
  cleaned.reduce((sum, amount) => sum + amount, 0) / cleaned.length;

export const isDone = (cleaned: Cleaned) => cleanness(cleaned) >= DONE;

/** 문지른 자리만 씻긴 그림이 보이게 하는 mask */
export function maskOf(cleaned: Cleaned): string {
  const holes = cleaned.flatMap((amount, i) =>
    amount > 0
      ? [
          `radial-gradient(circle 12.9cqw at ${SPOTS[i].x}% ${SPOTS[i].y}%, rgb(0 0 0 / ${amount.toFixed(2)}) 45%, transparent)`,
        ]
      : [],
  );
  return holes.join(', ') || 'linear-gradient(transparent, transparent)';
}

/** 씻겨주면 한 단계 깨끗해진다 */
export const AFTER_WASH: Partial<Record<SheepState, SheepState>> = {
  sulky: 'dirty',
  dirty: 'dusty',
  dusty: 'fluffy',
};
