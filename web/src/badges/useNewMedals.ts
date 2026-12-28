import { useCallback, useEffect, useState } from 'react';
import { api, type BadgeKey, type Me, type Medal } from '../api';
import type { Stage } from '../meadow/stage';
import { type Apple, applesOn } from './apples';
import type { TreeApple } from './AppleTree';

const DELAY_MS = 1500;
const nameOf = ({ key, tier }: Apple) => `${key} ${tier}`;

/**
 * 아직 축하를 안 본 메달을 하나씩 준다. ready일 때 잠깐 뒤에 나온다.
 * 배지가 처음 생긴 날에는 받은 메달을 한 번에 준다.
 * 세 번째 값은 지금 보여주는 메달까지 센 수다. 뒤에 기다리는 메달은 뺀다.
 * 네 번째 값은 나무에 단 사과다. 축하 창을 닫아야 달린다.
 */
export function useNewMedals(
  code: string,
  stage: Stage,
  me: Me | null,
  ready: boolean,
) {
  // 본 것으로 저장하기 전에 온 응답에 또 들어 있을 수 있다
  const [closed, setClosed] = useState<string[]>([]);
  const [shown, setShown] = useState<Medal[]>();

  const left = (me?.newMedals ?? []).filter(
    (medal) => !closed.includes(nameOf(medal)),
  );
  const next = me?.firstMedals && closed.length === 0 ? left : left.slice(0, 1);
  const key = next.map(nameOf).join();
  useEffect(() => {
    if (!ready || !key) return;
    let timer: ReturnType<typeof setTimeout>;
    const show = () => {
      // 양을 들고 있으면 놓을 때까지 기다린다
      if (stage.hand.held) timer = setTimeout(show, 300);
      else setShown(next);
    };
    timer = setTimeout(show, DELAY_MS);
    return () => clearTimeout(timer);
    // oxlint-disable-next-line react/exhaustive-deps -- next는 매번 새로 만든다. 내용은 key와 같다
  }, [stage, ready, key]);

  const close = useCallback(() => {
    if (!shown) return;
    const tiers: Partial<Record<BadgeKey, number>> = {};
    for (const { key: badge, tier } of shown) {
      tiers[badge] = Math.max(tiers[badge] ?? 0, tier);
    }
    // 실패하면 다음에 들어왔을 때 한 번 더 나온다
    api.markMedalsSeen(code, tiers).catch(() => {});
    setClosed((before) => [...before, ...shown.map(nameOf)]);
    setShown(undefined);
  }, [code, shown]);

  const names = shown?.map(nameOf) ?? [];
  const waiting = left.filter((medal) => !names.includes(nameOf(medal)));
  const apples: TreeApple[] = me
    ? applesOn(me.tiers, left).map((apple) => ({
        ...apple,
        fresh: closed.includes(nameOf(apple)),
      }))
    : [];
  return [shown, close, (me?.medals ?? 0) - waiting.length, apples] as const;
}
