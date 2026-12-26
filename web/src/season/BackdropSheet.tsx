import { useEffect, useState } from 'react';
import { Sheet } from '../ui/Sheet';
import { REDUCED_MOTION, useMedia } from '../ui/useMedia';
import {
  type Amount,
  AMOUNTS,
  BACKDROPS,
  LOOKS,
  SEASON_NAME,
  SEASONS,
  thumbImage,
} from './backdrops';
import type { Season } from './sky';
import { useSky } from './SkyProvider';

const FALLING_NAME: Record<Season, string> = {
  spring: '꽃잎 날리기',
  summer: '나비와 민들레 씨',
  autumn: '낙엽 날리기',
  winter: '눈 날리기',
};
const AMOUNT_NAME: Record<Amount, string> = {
  none: '없음',
  some: '조금',
  more: '보통',
};

/** 고르면 뒤의 들판이 바로 바뀌고 바로 저장된다 */
export function BackdropSheet({ onClose }: { onClose: () => void }) {
  const { season: now, choice, preview, choose, setAmount } = useSky();
  const calm = useMedia(REDUCED_MOTION);
  const [season, setSeason] = useState(now);

  useEffect(() => preview(season), [preview, season]);
  // 창을 닫으면 지금 계절로 돌아온다
  useEffect(() => () => preview(undefined), [preview]);

  return (
    <Sheet title="배경" clear onDismiss={onClose}>
      <div className="tabs" role="group" aria-label="계절">
        {SEASONS.map((one) => (
          <button
            key={one}
            type="button"
            className="choice"
            aria-pressed={one === season}
            onClick={() => setSeason(one)}
          >
            {SEASON_NAME[one]}
          </button>
        ))}
      </div>
      <div
        className="looks"
        role="group"
        aria-label={`${SEASON_NAME[season]} 배경`}
      >
        {LOOKS.map((look) => (
          <button
            key={look}
            type="button"
            className="look"
            aria-pressed={look === choice.looks[season]}
            onClick={() => choose(season, look)}
          >
            <img src={thumbImage(season, look)} alt="" />
            <span>{BACKDROPS[season][look].name}</span>
          </button>
        ))}
      </div>
      {!calm && (
        <div className="amounts" role="group" aria-label={FALLING_NAME[season]}>
          <p>{FALLING_NAME[season]}</p>
          <div className="tabs">
            {AMOUNTS.map((one) => (
              <button
                key={one}
                type="button"
                className="choice"
                aria-pressed={one === choice.amount}
                onClick={() => setAmount(one)}
              >
                {AMOUNT_NAME[one]}
              </button>
            ))}
          </div>
        </div>
      )}
    </Sheet>
  );
}
