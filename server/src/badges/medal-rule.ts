/** 배지마다 동, 은, 금을 받는 횟수. 바꾸려면 여기만 고친다 */
export const MEDAL_STEPS = {
  checkin: [10, 20, 30],
  wash_friend: [10, 20, 30],
  bath: [3, 6, 10],
  shear: [1, 3, 5],
  pet: [10, 20, 30],
  knit: [1, 3, 5],
  gift: [1, 3, 5],
  shake: [10, 20, 30],
} as const satisfies Record<string, readonly [number, number, number]>;

export type BadgeKey = keyof typeof MEDAL_STEPS;
export const BADGE_KEYS = Object.keys(MEDAL_STEPS) as BadgeKey[];

export type BadgeCounts = Record<BadgeKey, number>;
/** 배지마다 어디까지 축하를 봤는지. 0은 없음, 3은 금 */
export type SeenMedals = Partial<Record<BadgeKey, number>>;

/** 받은 메달 수. 0은 없음, 1은 동, 2는 은, 3은 금 */
export function getTier(key: BadgeKey, count: number): number {
  return MEDAL_STEPS[key].filter((step) => count >= step).length;
}

/** 배지마다 받은 단계. 나무에 사과를 달 때 쓴다 */
export const getTiers = (counts: BadgeCounts) =>
  Object.fromEntries(
    BADGE_KEYS.map((key) => [key, getTier(key, counts[key])]),
  ) as Record<BadgeKey, number>;

/** 배지를 통틀어 받은 메달 수. 새 색도 이 수로 열린다 */
export const countMedals = (counts: BadgeCounts) =>
  BADGE_KEYS.reduce((sum, key) => sum + getTier(key, counts[key]), 0);

/** 받았는데 아직 축하를 안 본 메달 */
export function getNewMedals(counts: BadgeCounts, seen: SeenMedals) {
  return BADGE_KEYS.flatMap((key) => {
    const tier = getTier(key, counts[key]);
    return MEDAL_STEPS[key]
      .slice(0, tier)
      .map((step, i) => ({ key, tier: i + 1, step }))
      .filter((medal) => medal.tier > (seen[key] ?? 0));
  });
}

/** 받지 않은 메달까지 봤다고 하지 않게 하고, 본 것은 줄이지 않는다. */
export function mergeSeen(
  counts: BadgeCounts,
  before: SeenMedals,
  sent: SeenMedals,
): SeenMedals {
  return Object.fromEntries(
    BADGE_KEYS.map((key) => [
      key,
      Math.max(
        before[key] ?? 0,
        Math.min(sent[key] ?? 0, getTier(key, counts[key])),
      ),
    ]),
  );
}
