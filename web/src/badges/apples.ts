import type { BadgeKey, Medal } from '../api';

export interface Apple {
  key: BadgeKey;
  /** 1은 동사과, 2는 은사과, 3은 금사과 */
  tier: number;
}

/** 배지마다 사과가 달리는 자리. 나무 그림 대비 %이고 사과의 가운데다 */
export const APPLE_SPOTS: Record<BadgeKey, { x: number; y: number }> = {
  checkin: { x: 46.5, y: 18.8 },
  wash_friend: { x: 30.9, y: 27.3 },
  bath: { x: 62.1, y: 27 },
  shear: { x: 23.8, y: 41.8 },
  pet: { x: 40, y: 34.8 },
  knit: { x: 55.5, y: 39.1 },
  gift: { x: 68.8, y: 43.4 },
  shake: { x: 46.1, y: 52 },
};

const TIERS = ['bronze', 'silver', 'gold'];
const APPLES = ['동사과', '은사과', '금사과'];

export const appleName = (tier: number) => APPLES[tier - 1];
export const appleImage = (tier: number) =>
  `/objects/apple_${TIERS[tier - 1]}.webp`;

/**
 * 나무에 달 사과. 배지마다 가장 높은 메달 하나만 단다.
 * 아직 축하를 안 본 메달은 빼 두었다가 축하 창을 닫으면 단다
 */
export function applesOn(
  tiers: Record<BadgeKey, number>,
  waiting: Medal[],
): Apple[] {
  return (Object.keys(APPLE_SPOTS) as BadgeKey[]).flatMap((key) => {
    const hidden = waiting
      .filter((medal) => medal.key === key)
      .map(({ tier }) => tier - 1);
    const tier = Math.min(tiers[key], ...hidden);
    return tier > 0 ? [{ key, tier }] : [];
  });
}
