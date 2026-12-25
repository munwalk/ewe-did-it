import { type CSSProperties, useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import type { SheepState } from '../api';
import { SheepSprite } from '../sheep/SheepSprite';
import type { Item, SpritePose } from '../sheep/sprites';
import { MakeRoom } from './MakeRoom';

interface HomeSheep {
  state: SheepState;
  wearing: Item[];
  pose?: SpritePose;
  /** 폰 자리와 PC 자리(wide). 띠 대비 %다 */
  place: Record<string, string>;
}

/** 뒤쪽을 천천히 지나가는 양 */
const WALKER: HomeSheep = {
  state: 'dusty',
  wearing: [{ kind: 'hat', color: 'green' }],
  pose: { type: 'walk', cycle: 900 },
  place: {
    '--top': '27.5%',
    '--width': '34.9%',
    '--wide-top': '33.5%',
    '--wide-width': '42%',
  },
};

const STANDING: HomeSheep[] = [
  {
    state: 'dirty',
    wearing: [],
    place: {
      '--left': '50.3%',
      '--top': '38.2%',
      '--width': '54.4%',
      '--wide-left': '99.7%',
      '--wide-top': '40.6%',
      '--wide-width': '66%',
    },
  },
  {
    state: 'fluffy',
    wearing: [{ kind: 'scarf', color: 'navy' }],
    place: {
      '--left': '-3.6%',
      '--top': '40.3%',
      '--width': '64.1%',
      '--wide-left': '-72.5%',
      '--wide-top': '40.6%',
      '--wide-width': '74%',
    },
  },
  {
    state: 'sulky',
    wearing: [
      { kind: 'socks', color: 'mustard' },
      { kind: 'hat', color: 'mustard' },
    ],
    place: {
      '--left': '33.3%',
      '--top': '57.1%',
      '--width': '61.5%',
      '--wide-left': '33.5%',
      '--wide-top': '48.1%',
      '--wide-width': '74%',
    },
  },
];

export function HomePage() {
  // 꽉 찬 방에서 "새 방 만들기"를 누르면 바로 방 만들기로 온다
  const { state } = useLocation() as { state: { making?: boolean } | null };
  const [making, setMaking] = useState(state?.making ?? false);

  useEffect(() => {
    document.title = '우리 양떼';
  }, []);

  if (making) return <MakeRoom onBack={() => setMaking(false)} />;

  return (
    <main className="screen home">
      <div className="scene">
        <div
          className="home-lane"
          style={WALKER.place as unknown as CSSProperties}
        >
          <div className="home-sheep home-walker">
            <SheepSprite {...WALKER} />
          </div>
        </div>
        {STANDING.map(({ state, wearing, place }, i) => (
          <div
            key={state}
            className="home-sheep"
            style={
              { ...place, animationDelay: `${-i}s` } as unknown as CSSProperties
            }
          >
            <SheepSprite state={state} wearing={wearing} delay={i * 1.7} />
          </div>
        ))}
      </div>
      <header className="home-title">
        <h1>우리 양떼</h1>
        <p>안 지키면 내 양만 꼬질꼬질해진다</p>
      </header>
      <div className="actions home-actions">
        <button
          type="button"
          className="button primary"
          onClick={() => setMaking(true)}
        >
          양떼 방 만들기
        </button>
        <p>가입 없이 링크만 보내면 끝</p>
      </div>
    </main>
  );
}
