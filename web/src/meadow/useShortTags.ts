import { type RefObject, useEffect, useLayoutEffect, useState } from 'react';
import type { RoomView } from '../api';
import { type Box, crowded } from './crowded';
import { UNIT } from './geometry';
import { roomAt } from './Meadow';
import type { Stage } from './stage';

/** 글꼴을 다 받으면 바뀐다. 글자 너비를 다시 재야 한다 */
function useFontsReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let gone = false;
    void document.fonts?.ready.then(() => {
      if (!gone) setReady(true);
    });
    return () => {
      gone = true;
    };
  }, []);
  return ready;
}

/**
 * 모여 섰을 때 글자가 겹쳐서 요일을 빼야 하는 양.
 * 걸어오는 중에 재도 되도록 지금 자리가 아니라 설 자리에서 잰다.
 */
export function useShortTags(
  scene: RefObject<HTMLElement | null>,
  stage: Stage,
  view: RoomView,
  scale: number,
): ReadonlySet<string> {
  const [short, setShort] = useState<ReadonlySet<string>>(new Set());
  const gathered = stage.flock.mode === 'line';
  const seats = stage.seats();
  const fonts = useFontsReady();
  const seatKey = [...seats].map(([id, { x, y }]) => `${id}:${x}:${y}`).join();

  useLayoutEffect(() => {
    if (!gathered) return;
    const boxes: Box[] = [];
    for (const tag of scene.current!.querySelectorAll<HTMLElement>('.tag')) {
      const id = tag.dataset.id!;
      const seat = stage.seats().get(id);
      if (!seat) continue;
      const { short: before } = tag.dataset;
      const room = tag.style.getPropertyValue('--room');
      tag.dataset.short = 'false';
      tag.style.setProperty('--room', roomAt(seat.x, scale));
      const { offsetWidth: width, offsetHeight: height, offsetTop } = tag;
      tag.dataset.short = before;
      tag.style.setProperty('--room', room);
      const left = seat.x * UNIT.x * scale - width / 2;
      const top = seat.y * UNIT.y * scale + offsetTop;
      boxes.push({ id, left, top, width, height });
    }
    const next = crowded(boxes);
    // oxlint-disable-next-line react/set-state-in-effect -- 그려봐야 너비를 안다
    setShort((now) =>
      now.size === next.length && next.every((id) => now.has(id))
        ? now
        : new Set(next),
    );
  }, [scene, stage, view.sheep, scale, gathered, fonts, seatKey]);

  return short;
}
