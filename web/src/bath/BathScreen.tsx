import {
  type CSSProperties,
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { SheepState } from '../api';
import { who } from '../ui/korean';
import { useDialog } from '../ui/useDialog';
import { REDUCED_MOTION, useMedia } from '../ui/useMedia';
import { useOnce } from '../ui/useOnce';
import {
  AFTER_WASH,
  type Cleaned,
  cleanness,
  isDone,
  maskOf,
  scrub,
  scrubAll,
  unwashed,
} from './scrub';

export interface Bather {
  id: string;
  nickname: string;
  /** 욕조에 들어올 때의 상태 */
  state: SheepState;
  mine: boolean;
}

export interface Washed {
  state: SheepState;
  /** 문지르는 동안 먼저 씻겨준 친구의 이름 */
  first?: string;
}

interface BathScreenProps {
  bather: Bather;
  /** 다 문질렀을 때. 서버에 있는 상태를 돌려준다. 실패하면 부모가 욕탕을 닫는다 */
  onClean: () => Promise<Washed | undefined>;
  onLeave: () => void;
}

const ROWS: SheepState[] = ['fluffy', 'dusty', 'dirty', 'sulky'];
const MAX_LEAN = 4;
const BUBBLES = 14;

interface Bubble {
  id: number;
  x: number;
  y: number;
  size: number;
  drift: number;
}

const picture = (state: SheepState, pose: number) => ({
  backgroundPosition: `${pose * 50}% ${(ROWS.indexOf(state) / 3) * 100}%`,
});

export function BathScreen({ bather, onClean, onLeave }: BathScreenProps) {
  const dialog = useDialog(onLeave);
  const calm = useMedia(REDUCED_MOTION);
  const [cleaned, setCleaned] = useState<Cleaned>(unwashed);
  const [lean, setLean] = useState(0);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [result, setResult] = useState<Washed>();
  const hand = useRef<{ x: number; y: number; far: number }>(undefined);
  const count = useRef(0);

  const target =
    result?.state ??
    (bather.mine ? 'fluffy' : (AFTER_WASH[bather.state] ?? 'fluffy'));
  const finished = isDone(cleaned);

  const [finish] = useOnce(
    useCallback(async () => {
      const washed = await onClean();
      if (washed) setResult(washed);
      return 'done';
    }, [onClean]),
  );
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- 서버 응답이 온 뒤에 바뀐다
    if (finished) void finish();
  }, [finished, finish]);

  /** 그림을 480px로 봤을 때의 자리 */
  const at = (event: PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    const scale = 480 / box.width;
    return {
      x: (event.clientX - box.left) * scale,
      y: (event.clientY - box.top) * scale,
    };
  };

  const blow = (x: number, y: number) => {
    if (calm) return;
    const id = ++count.current;
    setBubbles((shown) => [
      ...shown.slice(1 - BUBBLES),
      {
        id,
        x: x / 4.8,
        y: y / 4.8,
        size: 16 + Math.random() * 22,
        drift: Math.random() * 90 - 45,
      },
    ]);
  };

  const move = (event: PointerEvent) => {
    const last = hand.current;
    if (!last || finished) return;
    const { x, y } = at(event);
    const dx = x - last.x;
    const far = Math.min(60, Math.hypot(dx, y - last.y));
    if (far < 1) return;
    hand.current = { x, y, far: last.far + far };
    setCleaned((before) => scrub(before, { x: x / 4.8, y: y / 4.8 }, far));
    if (!calm) setLean(Math.max(-MAX_LEAN, Math.min(MAX_LEAN, dx * 0.5)));
    if (hand.current.far > 34) {
      hand.current.far = 0;
      blow(x, y);
    }
  };

  const letGo = () => {
    hand.current = undefined;
    setLean(0);
  };

  const { nickname, mine } = bather;
  const percent = finished ? 100 : Math.round(cleanness(cleaned) * 100);
  const title = !result
    ? `${nickname} 양 씻겨주는 중`
    : result.first
      ? `방금 ${who(result.first)} 먼저 씻겨줬어요`
      : result.state === 'fluffy'
        ? `${nickname} 양이 뽀송해졌어요`
        : '한결 깨끗해졌어요';
  let note = '조금만 더!';
  if (result) {
    note = mine
      ? '오늘은 끝!'
      : result.first
        ? '한결 깨끗해졌어요'
        : result.state === 'fluffy'
          ? `${nickname}에게 소식이 갔어요`
          : '이제 주인이 와야 더 깨끗해져요';
  } else if (percent < 5) note = '손으로 양을 문질러 주세요';
  else if (percent < 60) note = '아 시원해';

  const pose = finished || Math.abs(lean) <= 1.2 ? 0 : lean > 0 ? 1 : 2;
  const mask = maskOf(cleaned);
  return (
    <dialog {...dialog} className="bath" aria-label={title}>
      <button
        type="button"
        className="bath-sheep"
        aria-label="양 문질러 씻기기"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture?.(event.pointerId);
          hand.current = { ...at(event), far: 0 };
        }}
        onPointerMove={move}
        onPointerUp={letGo}
        onPointerCancel={letGo}
        onContextMenu={(event) => event.preventDefault()}
        onClick={(event) => {
          // 키보드로 누르면 detail이 0이다
          if (event.detail === 0 && !finished) setCleaned(scrubAll);
        }}
      >
        <span
          className="bath-lean"
          style={{ transform: `rotate(${finished ? 0 : lean}deg)` }}
        >
          <span className="bath-picture" style={picture(bather.state, pose)} />
          <span
            className="bath-picture"
            style={{
              ...picture(target, pose),
              ...(finished ? {} : { maskImage: mask, WebkitMaskImage: mask }),
            }}
          />
        </span>
        {bubbles.map(({ id, x, y, size, drift }) => (
          <span
            key={id}
            className="bubble-foam"
            style={
              {
                left: `${x}%`,
                top: `${y}%`,
                width: size,
                height: size,
                '--dx': `${drift}px`,
              } as CSSProperties
            }
          />
        ))}
      </button>
      <div className="bath-title" role="status">
        <h2>{title}</h2>
        <p>{note}</p>
      </div>
      <button
        type="button"
        className="small-button bath-quit"
        onClick={onLeave}
      >
        {result ? '닫기' : '그만'}
      </button>
      <div className="bath-bottom">
        {result ? (
          <button type="button" className="button blue" onClick={onLeave}>
            들판으로 돌아가기
          </button>
        ) : (
          <>
            <p className="bath-percent">
              <span>때 빠진 정도</span>
              <span>{percent}%</span>
            </p>
            <div className="bath-bar">
              <div style={{ width: `${percent}%` }} />
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
