import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { api, type MyRoom, type SheepState } from '../api';
import { Backdrop } from '../season/Backdrop';
import { Falling, headOf } from '../season/Falling';
import { loadSheepInfo, type SheepInfo } from '../sheep/info';
import { SheepSprite } from '../sheep/SheepSprite';
import type { Item, SpritePose } from '../sheep/sprites';
import { MakeRoom } from './MakeRoom';
import { MyRooms } from './MyRooms';
import { sortRecent } from './recentRooms';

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

/** 방 목록 창 위로 보이는 양. PC에서는 창 양옆에 있다 */
const ABOVE_ROOMS: HomeSheep[] = [
  {
    ...STANDING[0],
    place: {
      ...STANDING[0].place,
      '--left': '52.6%',
      '--top': '31.8%',
      '--width': '52.6%',
    },
  },
  {
    ...STANDING[1],
    place: {
      ...STANDING[1].place,
      '--left': '-2.1%',
      '--top': '31.8%',
      '--width': '60.3%',
    },
  },
];

interface Mine {
  rooms: MyRoom[];
  info: SheepInfo;
}

/** 이 기기에 내 양이 있는 방. 아직 모르면 undefined, 없거나 못 받으면 null */
function useMyRooms(): Mine | null | undefined {
  const [mine, setMine] = useState<Mine | null>();
  useEffect(() => {
    let closed = false;
    const show = (found: Mine | null) => {
      if (!closed) setMine(found);
    };
    Promise.all([api.myRooms(), loadSheepInfo()]).then(
      ([{ rooms }, info]) =>
        show(rooms.length > 0 ? { rooms: sortRecent(rooms), info } : null),
      () => show(null),
    );
    return () => {
      closed = true;
    };
  }, []);
  return mine;
}

export function HomePage() {
  // 꽉 찬 방에서 "새 방 만들기"를 누르면 바로 방 만들기로 온다
  const { state } = useLocation() as { state: { making?: boolean } | null };
  const [making, setMaking] = useState(state?.making ?? false);

  useEffect(() => {
    document.title = '우리 양떼';
  }, []);

  const mine = useMyRooms();
  // 목록이 있는지 알기 전에는 지나가는 양만 보여준다
  const standing = mine === undefined ? [] : mine ? ABOVE_ROOMS : STANDING;

  // 나비는 뽀송한 양의 머리에 앉는다
  const fluffy = useRef<HTMLDivElement>(null);

  if (making) return <MakeRoom onBack={() => setMaking(false)} />;

  return (
    <main className="screen home">
      <div className="scene">
        <Backdrop home />
        <Falling
          perch={() => fluffy.current && headOf(fluffy.current, false)}
        />
        <div
          className="home-lane"
          style={WALKER.place as unknown as CSSProperties}
        >
          <div className="home-sheep home-walker">
            <SheepSprite {...WALKER} />
          </div>
        </div>
        {standing.map(({ state, wearing, place }, i) => (
          <div
            key={state}
            ref={state === 'fluffy' ? fluffy : undefined}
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
        {mine === null && <p>안 지키면 내 양만 꼬질꼬질해진다</p>}
      </header>
      {mine && <MyRooms {...mine} onMake={() => setMaking(true)} />}
      {mine === null && (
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
      )}
    </main>
  );
}
