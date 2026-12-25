import { useEffect, useRef } from 'react';
import { api, type Play } from '../api';
import type { Stage } from '../meadow/stage';

const seoulDay = () =>
  new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });

/**
 * 쓰다듬기와 흔들기를 하루에 한 번만 서버에 알린다. 실패하면 조용히 넘어가고
 * 다음에 할 때 다시 보낸다.
 */
export function usePlays(
  code: string,
  stage: Stage,
  joined: boolean,
  onCounted: () => void,
) {
  const sent = useRef(new Map<Play, string>());
  useEffect(() => {
    stage.whenPlayed((kind) => {
      const today = seoulDay();
      if (!joined || sent.current.get(kind) === today) return;
      sent.current.set(kind, today);
      api.play(code, kind).then(onCounted, () => sent.current.delete(kind));
    });
  }, [code, stage, joined, onCounted]);
}
