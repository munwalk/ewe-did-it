import { useCallback, useEffect, useState } from 'react';
import { api, type News, type Sheep } from '../api';
import type { SheepInfo } from '../sheep/info';
import { itemName } from '../sheep/sprites';
import { object, who } from '../ui/korean';
import { Sheet } from '../ui/Sheet';
import { PC, useMedia } from '../ui/useMedia';
import { useOnce } from '../ui/useOnce';
import { SheepRow } from './SheepRow';

interface NewsSheetProps {
  code: string;
  info: SheepInfo;
  sheep: Sheep[];
  /** 창에 소식이 떴다. 이제 빨간 점을 지운다 */
  onSeen: () => void;
  onWear: (knitId: string) => Promise<void>;
  onClose: () => void;
}

const daysText = (days: number) =>
  days <= 0 ? '오늘' : days === 1 ? '어제' : `${days}일 전`;

const newsText = ({ from, knit }: News) =>
  knit
    ? `${who(from.nickname)} ${object(itemName(knit))} 떠줬어요`
    : `${who(from.nickname)} 내 양을 씻겨줬어요`;

export function NewsSheet(props: NewsSheetProps) {
  const { code, info, sheep, onSeen, onWear, onClose } = props;
  const pc = useMedia(PC);
  const [news, setNews] = useState<News[]>();
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const found = (await api.news(code)).news;
      setNews(found);
      const ids = found.filter(({ seen }) => !seen).map(({ id }) => id);
      if (ids.length > 0) await api.markNewsSeen(code, ids);
      onSeen();
    } catch (cause) {
      setError((cause as Error).message);
    }
  }, [code, onSeen]);
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- 서버 응답이 온 뒤에 바뀐다
    void load();
  }, [load]);

  const [wear, wearing] = useOnce(onWear);

  return (
    <Sheet title={pc ? '우체통' : '소식'} onDismiss={onClose}>
      {news ? (
        <p className="card-text">
          {news.length > 0
            ? '내가 없는 동안 있었던 일'
            : '아직 소식이 없어요. 친구가 씻겨주거나 옷을 선물하면 여기에 떠요'}
        </p>
      ) : error ? (
        <>
          <p className="card-text" role="alert">
            {error}
          </p>
          <button
            type="button"
            className="button primary"
            onClick={() => void load()}
          >
            다시 해보기
          </button>
        </>
      ) : (
        <p className="card-text">소식을 가져오는 중이에요</p>
      )}
      {news && news.length > 0 && (
        <ul className="rows">
          {news.map((one) => {
            const friend = sheep.find(({ id }) => id === one.from.id);
            return (
              <SheepRow
                key={one.id}
                info={info}
                sheep={{
                  nickname: one.from.nickname,
                  state: friend?.state ?? 'fluffy',
                  wearing: friend?.wearing ?? [],
                }}
                title={newsText(one)}
                note={daysText(one.daysAgo)}
              >
                {one.knit && !one.knit.worn && (
                  <button
                    type="button"
                    className="small-button yellow"
                    disabled={wearing}
                    onClick={() => void wear(one.id)}
                  >
                    입어보기
                  </button>
                )}
              </SheepRow>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}
