import { useCallback, useEffect, useState } from 'react';
import type { Stage } from '../meadow/stage';

const DELAY_MS = 700;
const PARTY_MS = 2700;
const keyOf = (code: string) => `ewe:party:${code}`;

function lastParty(code: string) {
  try {
    return localStorage.getItem(keyOf(code));
  } catch {
    return null;
  }
}

function remember(code: string, day: string) {
  try {
    localStorage.setItem(keyOf(code), day);
  } catch {
    // 저장이 막힌 브라우저에서는 들어올 때마다 축하한다
  }
}

function forget(code: string) {
  try {
    localStorage.removeItem(keyOf(code));
  } catch {
    // 저장이 막힌 브라우저에는 지울 것도 없다
  }
}

/**
 * 모두 오늘 할 일을 했으면 하루에 한 번 축하한다. ready가 되면 시작한다.
 * partying은 축하가 남았거나 하는 중이라는 뜻이다. 인증을 취소하면 again을
 * 불러서 다시 축하할 수 있게 한다.
 */
export function useParty(
  code: string,
  stage: Stage,
  today: string,
  allDone: boolean,
  ready: boolean,
) {
  const [day, setDay] = useState(() => lastParty(code));
  const [running, setRunning] = useState(false);
  const due = allDone && day !== today;

  useEffect(() => {
    if (!due || !ready) return;
    const timer = setTimeout(() => {
      remember(code, today);
      setDay(today);
      setRunning(true);
      stage.party();
    }, DELAY_MS);
    return () => clearTimeout(timer);
  }, [code, stage, due, ready, today]);

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setRunning(false), PARTY_MS);
    return () => clearTimeout(timer);
  }, [running]);

  const again = useCallback(() => {
    forget(code);
    setDay(null);
  }, [code]);

  return { partying: due || running, again };
}
