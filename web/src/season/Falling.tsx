import { useEffect, useRef } from 'react';
import { PC, REDUCED_MOTION, useMedia } from '../ui/useMedia';
import { type Spot, startFalling } from './drifting';
import { useSky } from './SkyProvider';

/** 양의 머리 위. 양 그림 상자 대비 비율이다 */
export interface Head {
  box: Element;
  x: number;
  y: number;
}

/** 모자가 있으면 방울 위에 앉는다 */
export const headOf = (box: Element, hat: boolean, flipped = false): Head => ({
  box,
  x: flipped ? 0.55 : 0.45,
  y: hat ? 0.115 : 0.22,
});

interface FallingProps {
  /** 나비가 앉을 머리. 서 있는 양이 없으면 null */
  perch: () => Head | null;
  onSit?: () => void;
}

/** 양 뒤에 한 겹, 양 앞에 한 겹. .scene 안에 둔다 */
export function Falling({ perch, onSit }: FallingProps) {
  const { shown, night, choice } = useSky();
  const calm = useMedia(REDUCED_MOTION);
  const pc = useMedia(PC);
  const back = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const { season, look } = shown;
  const { amount } = choice;

  // 밤이 되거나 양이 움직여도 처음부터 다시 날리지 않는다
  const latest = useRef({ night, perch, onSit });
  useEffect(() => {
    latest.current = { night, perch, onSit };
  });

  useEffect(() => {
    if (calm) return;
    const canvas = back.current!;
    return startFalling({
      back: canvas,
      front: front.current!,
      season,
      look,
      amount,
      isNight: () => latest.current.night,
      perch: () => {
        const head = latest.current.perch();
        return head && spotIn(canvas, head);
      },
      onSit: () => latest.current.onSit?.(),
    });
  }, [season, look, amount, calm, pc]);

  if (calm) return null;
  return (
    <>
      <canvas ref={back} className="falling" aria-hidden="true" />
      <canvas ref={front} className="falling front" aria-hidden="true" />
    </>
  );
}

function spotIn(canvas: Element, { box, x, y }: Head): Spot {
  const from = canvas.getBoundingClientRect();
  const rect = box.getBoundingClientRect();
  return {
    x: rect.x - from.x + rect.width * x,
    y: rect.y - from.y + rect.height * y,
  };
}
