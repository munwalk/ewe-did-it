import type { BadgeKey } from '../api';
import { medalImage } from './badge';

interface MedalImageProps {
  badge: BadgeKey;
  tier: number;
  /** 받은 메달인지. 아니면 흐리게 보인다 */
  won: boolean;
  label?: string;
}

export const MedalImage = ({
  badge,
  tier,
  won,
  label = '',
}: MedalImageProps) => (
  <img
    className="medal"
    data-won={won}
    src={medalImage(badge, tier)}
    alt={label}
  />
);
