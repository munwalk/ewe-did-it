import { useCallback, useEffect, useState } from 'react';
import { type Album, api, type RoomView, type Sheep } from '../api';
import { iconImages } from '../hut/closet';
import { PhotoCard } from '../photo/PhotoCard';
import { usePhoto } from '../photo/usePhoto';
import { seatOrder } from '../room/seatOrder';
import type { SheepInfo } from '../sheep/info';
import { SheepSprite } from '../sheep/SheepSprite';
import { type Item, stack } from '../sheep/sprites';
import { Loading } from '../ui/Loading';
import { useDialog } from '../ui/useDialog';
import { albumPages } from './album';

interface AlbumScreenProps {
  code: string;
  year: number;
  view: RoomView;
  info: SheepInfo;
  onClose: () => void;
}

/** 화면을 꽉 채운 빨간 앨범. 저절로 넘어가지 않는다 */
export function AlbumScreen(props: AlbumScreenProps) {
  const { code, year, view, info, onClose } = props;
  const dialog = useDialog(onClose);
  const [album, setAlbum] = useState<Album>();
  const [error, setError] = useState('');
  const [at, setAt] = useState(0);
  // 마지막 장에서 바로 보낼 수 있게 미리 찍어둔다
  const shot = usePhoto(view, `${year}년, 우리 다 같이`);

  const load = useCallback(async () => {
    setError('');
    try {
      setAlbum(await api.album(code, year));
    } catch (cause) {
      setError((cause as Error).message);
    }
  }, [code, year]);
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- 서버 응답이 온 뒤에 바뀐다
    void load();
  }, [load]);

  const flock = seatOrder(view.sheep, view.me?.sheepId);
  const [mine, ...friends] = flock;
  const pages = album
    ? albumPages(
        album,
        mine.nickname,
        friends.map(({ id }) => id),
        view.today,
      )
    : [];
  // 보는 사이에 친구가 나가면 장 수가 줄 수 있다
  const now = Math.min(at, Math.max(0, pages.length - 1));
  const page = pages.at(now);
  const go = (by: number) =>
    setAt(Math.max(0, Math.min(pages.length - 1, now + by)));

  return (
    <dialog
      {...dialog}
      className="album"
      aria-label={`${year} 앨범`}
      onKeyDown={({ key }) => {
        if (key === 'ArrowRight') go(1);
        if (key === 'ArrowLeft') go(-1);
      }}
    >
      {page && (
        <>
          <button
            type="button"
            className="album-side"
            aria-label="이전 장"
            aria-disabled={now === 0}
            onClick={() => go(-1)}
          />
          <button
            type="button"
            className="album-side next"
            aria-label="다음 장"
            aria-disabled={now === pages.length - 1}
            onClick={() => go(1)}
          />
        </>
      )}
      <header>
        <ol
          className="album-steps"
          aria-label={page && `${pages.length}장 중 ${now + 1}장`}
        >
          {pages.map(({ kind }, i) => (
            <li key={kind} data-on={i <= now} />
          ))}
        </ol>
        <button type="button" className="small-button" onClick={onClose}>
          닫기
        </button>
      </header>
      {!page || !album ? (
        <div className="album-loading">
          <Loading error={error} onRetry={() => void load()}>
            앨범을 넘기는 중이에요
          </Loading>
        </div>
      ) : (
        <section key={page.kind} className="album-page" data-kind={page.kind}>
          <div aria-live="polite">
            <h2>{page.title}</h2>
            {page.big && (
              <p className="album-big" data-long={[...page.big].length > 5}>
                {page.big}
              </p>
            )}
            {page.below && <p>{page.below}</p>}
          </div>
          {page.kind === 'checkins' && <Flock sheep={[mine]} info={info} />}
          {page.kind === 'washer' && (
            <Flock
              sheep={flock.filter(
                ({ id }) => id === mine.id || id === album.washer?.sheepId,
              )}
              info={info}
            />
          )}
          {page.kind === 'knits' && <Knits items={album.knits.items} />}
          {page.kind === 'together' && <Flock sheep={flock} info={info} />}
          {page.kind === 'photo' && (
            <>
              <PhotoCard photo={shot.photo} failed={shot.failed} />
              <p className="photo-said" role="status">
                {shot.said}
              </p>
              {shot.failed ? (
                <button
                  type="button"
                  className="button yellow"
                  onClick={shot.again}
                >
                  다시 찍기
                </button>
              ) : (
                <button
                  type="button"
                  className="button yellow"
                  disabled={!shot.photo}
                  onClick={() => void shot.send()}
                >
                  보내기
                </button>
              )}
            </>
          )}
        </section>
      )}
    </dialog>
  );
}

function Flock({ sheep, info }: { sheep: Sheep[]; info: SheepInfo }) {
  return (
    <ul className="album-flock" data-count={sheep.length}>
      {sheep.map(({ id, nickname, state, wearing }, i) => (
        <li key={id}>
          <SheepSprite
            state={state}
            wearing={wearing}
            name={nickname}
            tag={info.tag}
            delay={i * 1.7}
          />
        </li>
      ))}
    </ul>
  );
}

function Knits({ items }: { items: Item[] }) {
  return (
    <ul className="album-knits" aria-hidden="true">
      {items.map((item, i) => (
        <li key={i} style={stack(iconImages(item))} />
      ))}
    </ul>
  );
}
