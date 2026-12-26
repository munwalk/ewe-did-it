import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  type Amount,
  type Choice,
  loadChoice,
  type LookKey,
  saveChoice,
} from './backdrops';
import { type Season, type SeoulTime, seoulTime, skyAt } from './sky';

interface SkyValue {
  /** 지금 계절. 다른 계절을 미리 보는 중에도 바뀌지 않는다 */
  season: Season;
  night: boolean;
  /** 화면에 보여줄 계절과 배경 */
  shown: { season: Season; look: LookKey };
  choice: Choice;
  /** 배경을 고르는 중이다. 고르면 천천히 바꾸지 않고 바로 바꾼다 */
  choosing: boolean;
  /** 서버가 준 시각으로 맞춘다 */
  setTime: (time: SeoulTime) => void;
  /** 고르는 창에서 보고 있는 계절. 창을 닫으면 undefined */
  preview: (season?: Season) => void;
  choose: (season: Season, look: LookKey) => void;
  setAmount: (amount: Amount) => void;
}

const SkyContext = createContext<SkyValue | undefined>(undefined);

export function useSky() {
  const sky = useContext(SkyContext);
  if (!sky) throw new Error('SkyProvider 안에서만 쓴다');
  return sky;
}

/** 시각을 받은 때를 같이 적어두고, 그 뒤로 지난 시간만 폰 시계로 잰다 */
const received = (time: SeoulTime) => ({ ...time, at: Date.now() });

/** 서울의 계절과 밤, 이 기기에서 고른 배경 */
export function SkyProvider({ children }: { children: ReactNode }) {
  // 방 정보를 받기 전에는 폰 시각을 서울 시각으로 바꿔 쓴다
  const [time, saveTime] = useState(() => received(seoulTime(Date.now())));
  const [now, setNow] = useState(time.at);
  const [choice, setChoice] = useState(loadChoice);
  const [previewing, preview] = useState<Season>();
  const { season, night, changesIn } = skyAt(time, now - time.at);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    // 타이머가 조금 일찍 울려도 지난 다음이게 한다
    const timer = setTimeout(tick, changesIn + 50);
    // 다른 앱에 가 있으면 타이머가 늦는다
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [now, changesIn]);

  const setTime = useCallback((next: SeoulTime) => {
    const saved = received(next);
    saveTime(saved);
    setNow(saved.at);
  }, []);

  const change = useCallback((update: (choice: Choice) => Choice) => {
    setChoice((before) => {
      const next = update(before);
      saveChoice(next);
      return next;
    });
  }, []);
  const choose = useCallback(
    (of: Season, look: LookKey) =>
      change((it) => ({ ...it, looks: { ...it.looks, [of]: look } })),
    [change],
  );
  const setAmount = useCallback(
    (amount: Amount) => change((it) => ({ ...it, amount })),
    [change],
  );

  const value = useMemo(() => {
    const showing = previewing ?? season;
    return {
      season,
      night,
      shown: { season: showing, look: choice.looks[showing] },
      choice,
      choosing: previewing !== undefined,
      setTime,
      preview,
      choose,
      setAmount,
    };
  }, [season, night, choice, previewing, setTime, choose, setAmount]);

  return <SkyContext value={value}>{children}</SkyContext>;
}
