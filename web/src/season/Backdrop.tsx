import {
  type CSSProperties,
  useEffect,
  useLayoutEffect,
  useState,
} from 'react';
import { PC, REDUCED_MOTION, useMedia } from '../ui/useMedia';
import { BACKDROPS, backdropImage, type BackdropSize } from './backdrops';
import { Clouds } from './Clouds';
import { useSky } from './SkyProvider';

const RETRY_MS = 5000;

/** 그림을 다 받을 때까지 기다린다. 못 받으면 실패한다 */
async function download(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode?.();
}

/** .scene 맨 뒤에 깔리는 들판. 첫 화면은 PC에서 물건 놓을 자리가 없는 그림을 쓴다 */
export function Backdrop({ home = false }: { home?: boolean }) {
  const pc = useMedia(PC);
  const size = pc ? (home ? '_wide' : '_open') : '';
  // 폰과 PC는 모양이 달라서 이어서 바꾸지 않는다
  return <Layers key={size} size={size} />;
}

/** 새 그림을 다 받은 다음에 겹쳐서 천천히 바꾼다 */
function Layers({ size }: { size: BackdropSize }) {
  const { shown: wanted, night, choosing } = useSky();
  const calm = useMedia(REDUCED_MOTION);
  const { season, look } = wanted;
  const src = backdropImage(season, look, night, size);
  const [now, setNow] = useState({ src, season, look, night });
  const [before, setBefore] = useState<string>();

  useEffect(() => {
    if (src === now.src) return;
    let closed = false;
    let timer: ReturnType<typeof setTimeout>;
    const change = () =>
      download(src).then(
        () => {
          if (closed) return;
          setBefore(calm ? undefined : now.src);
          setNow({ src, season, look, night });
        },
        () => {
          // 못 받으면 있던 배경을 그대로 둔다
          if (!closed) timer = setTimeout(() => void change(), RETRY_MS);
        },
      );
    void change();
    return () => {
      closed = true;
      clearTimeout(timer);
    };
  }, [src, season, look, night, calm, now.src]);

  // 글자색, 양의 어두운 정도, 풀색은 배경 그림과 같이 바뀐다
  useLayoutEffect(() => {
    const root = document.documentElement;
    const { grass, grassNight } = BACKDROPS[now.season][now.look];
    root.style.setProperty('--grass', now.night ? grassNight : grass);
    root.dataset.night = String(now.night);
  }, [now]);
  useLayoutEffect(() => {
    document.documentElement.style.setProperty(
      '--sky-ms',
      choosing ? '200ms' : '1s',
    );
  }, [choosing]);

  const picture = (image: string): CSSProperties => ({
    backgroundImage: `url(${image})`,
  });
  return (
    <div className="backdrop" aria-hidden="true">
      {before && <span style={picture(before)} />}
      <span
        key={now.src}
        data-new={before !== undefined}
        style={picture(now.src)}
        onAnimationEnd={() => setBefore(undefined)}
      />
      {now.season === 'summer' && now.look === 'c' && (
        <Clouds night={now.night} />
      )}
    </div>
  );
}
