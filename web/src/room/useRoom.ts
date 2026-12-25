import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, type RoomView } from '../api';
import type { Stage } from '../meadow/stage';
import { loadSheepInfo, type SheepInfo } from '../sheep/info';

export interface RoomData {
  view: RoomView;
  info: SheepInfo;
}

/**
 * 방 정보를 받아서 들고 있는다. 양을 들고 있거나 욕탕에 있을 때 온 정보는
 * 끝난 다음에 반영한다.
 */
export function useRoom(code: string, stage: Stage) {
  const [data, setData] = useState<RoomData>();
  /** 마지막으로 받을 때 생긴 문제. 받으면 사라진다 */
  const [error, setError] = useState<ApiError>();
  const turn = useRef(0);
  const waiting = useRef<RoomData>(undefined);
  const away = useRef(false);

  const show = useCallback(() => {
    if (!waiting.current || away.current || stage.hand.held) return;
    setData(waiting.current);
    waiting.current = undefined;
  }, [stage]);
  useEffect(() => stage.subscribe(show), [stage, show]);

  const load = useCallback(async () => {
    const mine = ++turn.current;
    try {
      const [view, info] = await Promise.all([
        api.getRoom(code),
        loadSheepInfo(),
      ]);
      // 늦게 도착한 예전 응답이 새 응답을 덮지 않게 한다
      if (mine !== turn.current) return;
      waiting.current = { view, info };
      show();
      setError(undefined);
    } catch (cause) {
      if (mine !== turn.current) return;
      setError(
        cause instanceof ApiError
          ? cause
          : new ApiError('NETWORK', '들판을 불러오지 못했어요'),
      );
    }
  }, [code, show]);

  /** 서버에 다시 묻지 않고 화면을 먼저 바꾼다. 그 전에 물어본 답은 버린다 */
  const change = useCallback((update: (view: RoomView) => RoomView) => {
    turn.current++;
    waiting.current = undefined;
    setData((now) => now && { ...now, view: update(now.view) });
  }, []);

  /** 욕탕이나 뜨개방에 들어가고 나올 때 */
  const setAway = useCallback(
    (isAway: boolean) => {
      away.current = isAway;
      show();
    },
    [show],
  );

  return { data, error, load, change, setAway };
}

export type Room = ReturnType<typeof useRoom>;
