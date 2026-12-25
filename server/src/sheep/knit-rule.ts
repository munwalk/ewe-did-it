export const KNIT_KINDS = ['scarf', 'hat', 'socks'] as const;
export const KNIT_COLORS = ['navy', 'mustard', 'green'] as const;

export type KnitKind = (typeof KNIT_KINDS)[number];
export type KnitColor = (typeof KNIT_COLORS)[number];

/** 뜨는 데 드는 양털 */
export const WOOL_COST: Record<KnitKind, number> = {
  scarf: 1,
  hat: 2,
  socks: 3,
};

/** 남은 양털. 선물한 것도 내가 떴으면 양털을 쓴 것이다 */
export function getWool(shears: number, knitted: KnitKind[]): number {
  return knitted.reduce((wool, kind) => wool - WOOL_COST[kind], shears);
}
