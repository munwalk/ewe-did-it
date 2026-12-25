import type { Badge, BadgeKey } from '../api';

interface BadgeText {
  name: string;
  /** 메달을 받는 조건 */
  rule: string;
  unit: string;
}

export const BADGES: Record<BadgeKey, BadgeText> = {
  checkin: { name: '오늘 했어요', rule: '오늘 했어요 누르기', unit: '번' },
  wash_friend: { name: '목욕 도우미', rule: '친구 양 씻겨주기', unit: '번' },
  bath: { name: '뽀득뽀득', rule: '내 양 목욕시키기', unit: '번' },
  shear: { name: '시원한 양', rule: '내 양 털 깎기', unit: '번' },
  pet: { name: '쓰담쓰담', rule: '쓰다듬기, 하루 한 번', unit: '일' },
  knit: { name: '손재주', rule: '옷 뜨기', unit: '벌' },
  gift: { name: '마음씨', rule: '친구에게 선물하기', unit: '번' },
  shake: { name: '장난꾸러기', rule: '친구 양 흔들기, 하루 한 번', unit: '일' },
};

const TIERS = ['bronze', 'silver', 'gold'];
const MEDALS = ['동메달', '은메달', '금메달'];

/** tier는 1이 동, 3이 금 */
export const medalName = (tier: number) => MEDALS[tier - 1];
export const medalImage = (key: BadgeKey, tier: number) =>
  `/badges/${key}_${TIERS[tier - 1]}.webp`;

/** "9/10번", 금까지 받았으면 "다 모았어요" */
export function progress({ key, count, steps, tier }: Badge): string {
  const next = steps[tier];
  return next ? `${count}/${next}${BADGES[key].unit}` : '다 모았어요';
}

/** "은메달까지 3번" */
export function nextMedal({ key, count, steps, tier }: Badge): string {
  const { unit } = BADGES[key];
  const next = steps[tier];
  return next
    ? `${medalName(tier + 1)}까지 ${next - count}${unit}`
    : `${count}${unit} 했어요`;
}
