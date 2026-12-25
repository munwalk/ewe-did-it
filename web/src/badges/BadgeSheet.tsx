import { useCallback, useEffect, useState } from 'react';
import { api, type Badge, type BadgeKey } from '../api';
import { Loading } from '../ui/Loading';
import { Sheet } from '../ui/Sheet';
import { PC, useMedia } from '../ui/useMedia';
import { BADGES, medalName, nextMedal, progress } from './badge';
import { MedalImage } from './MedalImage';

interface BadgeSheetProps {
  code: string;
  /** 처음에 골라둘 배지 */
  start: BadgeKey;
  onClose: () => void;
}

export function BadgeSheet({ code, start, onClose }: BadgeSheetProps) {
  const pc = useMedia(PC);
  const [badges, setBadges] = useState<Badge[]>();
  const [picked, setPicked] = useState(start);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setBadges((await api.badges(code)).badges);
    } catch (cause) {
      setError((cause as Error).message);
    }
  }, [code]);
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- 서버 응답이 온 뒤에 바뀐다
    void load();
  }, [load]);

  const badge = badges?.find(({ key }) => key === picked);
  return (
    <Sheet title={pc ? '배지 나무' : '배지'} onDismiss={onClose}>
      {!badges || !badge ? (
        <Loading error={error} onRetry={() => void load()}>
          메달을 꺼내는 중이에요
        </Loading>
      ) : (
        <>
          <section className="badge-detail" aria-live="polite">
            <h3>{BADGES[picked].rule}</h3>
            <p>{nextMedal(badge)}</p>
            <ul>
              {badge.steps.map((step, i) => (
                <li key={step}>
                  <MedalImage
                    badge={picked}
                    tier={i + 1}
                    won={i < badge.tier}
                    label={`${medalName(i + 1)}, ${i < badge.tier ? '받았어요' : '아직이에요'}`}
                  />
                  {step}
                  {BADGES[picked].unit}
                </li>
              ))}
            </ul>
          </section>
          <ul className="badges">
            {badges.map((one) => (
              <li key={one.key}>
                <button
                  type="button"
                  className="badge"
                  aria-pressed={one.key === picked}
                  onClick={() => setPicked(one.key)}
                >
                  <MedalImage
                    badge={one.key}
                    tier={Math.max(1, one.tier)}
                    won={one.tier > 0}
                  />
                  <b>{BADGES[one.key].name}</b>
                  <small>{progress(one)}</small>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Sheet>
  );
}
