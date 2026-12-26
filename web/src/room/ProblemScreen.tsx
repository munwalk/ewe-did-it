import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { SheepState } from '../api';
import { Backdrop } from '../season/Backdrop';
import { SheepSprite } from '../sheep/SheepSprite';
import type { Item } from '../sheep/sprites';

interface PosedSheep {
  state: SheepState;
  wearing?: Item[];
  /** 390x844 화면에서의 자리(px) */
  left: number;
  top: number;
  size: number;
}

interface ProblemScreenProps {
  sheep: PosedSheep[];
  /** 양이 하는 말. x, y는 390x844 화면에서 말풍선의 위쪽 가운데다 */
  say: { text: string; x: number; y: number };
  title: string;
  text: string;
  /** 누를 버튼 */
  children: ReactNode;
}

const percent = (x: number, y: number) => ({
  left: `${x / 3.9}%`,
  top: `${y / 8.44}%`,
});

export function ProblemScreen(props: ProblemScreenProps) {
  const { sheep, say, title, text, children } = props;
  return (
    <main className="screen">
      <div className="scene">
        <Backdrop />
        {sheep.map(({ state, wearing, left, top, size }, i) => (
          <div
            key={`${left} ${top}`}
            className="posed-sheep"
            style={{
              ...percent(left, top),
              width: `${size / 3.9}%`,
              animationDelay: `${-0.9 * i - 0.4}s`,
            }}
          >
            <SheepSprite
              state={state}
              wearing={wearing}
              delay={i * 1.4 + 0.7}
            />
          </div>
        ))}
        <p className="posed-say" style={percent(say.x, say.y)}>
          {say.text}
        </p>
      </div>
      <section className="card problem">
        <h1>{title}</h1>
        <p>{text}</p>
        {children}
      </section>
    </main>
  );
}

const MakeNewRoom = () => (
  <Link className="button primary" to="/" state={{ making: true }}>
    새 방 만들기
  </Link>
);

const FULL: PosedSheep[] = [
  {
    state: 'fluffy',
    wearing: [{ kind: 'hat', color: 'green' }],
    left: -22,
    top: 250,
    size: 205,
  },
  { state: 'dusty', left: 205, top: 246, size: 205 },
  {
    state: 'fluffy',
    wearing: [{ kind: 'scarf', color: 'navy' }],
    left: -34,
    top: 350,
    size: 240,
  },
  {
    state: 'dirty',
    wearing: [{ kind: 'hat', color: 'mustard' }],
    left: 186,
    top: 346,
    size: 240,
  },
  {
    state: 'fluffy',
    wearing: [{ kind: 'hat', color: 'navy' }],
    left: 62,
    top: 392,
    size: 270,
  },
];

/** 자리가 없는 방의 링크를 열었을 때 */
export const FullScreen = () => (
  <ProblemScreen
    sheep={FULL}
    say={{ text: '미안, 꽉 찼어!', x: 200, y: 236 }}
    title="방이 꽉 찼어요"
    text="다섯 마리가 다 모였어요. 새 방을 만들어서 다른 친구들과 키울 수 있어요"
  >
    <MakeNewRoom />
  </ProblemScreen>
);

export const ALONE: PosedSheep[] = [
  { state: 'dusty', left: 45, top: 250, size: 300 },
];

/** 없는 방 코드일 때 */
export const LostScreen = () => (
  <ProblemScreen
    sheep={ALONE}
    say={{ text: '여기가 아닌가?', x: 190, y: 240 }}
    title="방을 못 찾았어요"
    text="링크가 잘렸을 수 있어요. 친구한테 링크를 다시 받아보세요"
  >
    <MakeNewRoom />
  </ProblemScreen>
);

/** 들판을 한 번도 못 불러왔을 때 */
export const TroubleScreen = ({ onRetry }: { onRetry: () => void }) => (
  <ProblemScreen
    sheep={ALONE}
    say={{ text: '어? 안 들려...', x: 190, y: 240 }}
    title="잠깐 문제가 생겼어요"
    text="인터넷이 되는지 보고 다시 해보세요"
  >
    <button type="button" className="button primary" onClick={onRetry}>
      다시 해보기
    </button>
  </ProblemScreen>
);
