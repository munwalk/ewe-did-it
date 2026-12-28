import {
  type CSSProperties,
  type PointerEvent,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { RoomView, Sheep } from '../api';
import { seatOrder } from '../room/seatOrder';
import { maxPlaces, type SheepInfo, slotsFor } from '../sheep/info';
import { SheepSprite } from '../sheep/SheepSprite';
import { meadowImages, type SpritePose } from '../sheep/sprites';
import type { Actor } from './flock';
import { UNIT } from './geometry';
import { Backdrop } from '../season/Backdrop';
import { Falling, headOf } from '../season/Falling';
import { useSky } from '../season/SkyProvider';
import { PC, REDUCED_MOTION, useMedia } from '../ui/useMedia';
import { daysText } from '../room/days';
import { useShortTags } from './useShortTags';
import { isSleepy } from './sleep';
import type { Move, Stage } from './stage';
import type { TreeApple } from '../badges/AppleTree';
import { type ThingMenu, Things } from './Things';

interface MeadowProps {
  stage: Stage;
  info: SheepInfo;
  view: RoomView;
  /** 욕탕이나 뜨개방에 가려져 있다 */
  covered: boolean;
  /** PC에서 들판의 물건을 눌렀을 때 */
  menu: ThingMenu;
  /** 나무에 달린 사과 */
  apples: TreeApple[];
}

/** 양 그림을 놓는 상자의 너비. 실제 크기는 scale로 맞춘다 */
const BOX = 300;

/** 띠 너비가 390px의 몇 배인지 */
function useScale() {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const scene = ref.current!;
    const measure = () => setScale((scene.offsetWidth || 390) / 390);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scene);
    return () => observer.disconnect();
  }, []);
  return [ref, scale] as const;
}

const MOVES: Record<Move, { frames: Keyframe[]; ms: number }> = {
  hop: {
    ms: 600,
    frames: [
      { transform: 'none' },
      { transform: 'scale(1.08, 0.86)', offset: 0.18 },
      { transform: 'translateY(-16%) scale(0.95, 1.06)', offset: 0.48 },
      { transform: 'scale(1.07, 0.9)', offset: 0.78 },
      { transform: 'none' },
    ],
  },
  hum: {
    ms: 600,
    frames: [
      { transform: 'none' },
      { transform: 'rotate(-2deg)' },
      { transform: 'rotate(2deg) scale(1.02, 0.97)' },
      { transform: 'rotate(-2deg)' },
      { transform: 'none' },
    ],
  },
  puff: {
    ms: 800,
    frames: [
      { transform: 'scale(0.86, 0.8)' },
      { transform: 'scale(1.16, 1.18)', offset: 0.45 },
      { transform: 'scale(0.97, 0.95)', offset: 0.7 },
      { transform: 'none' },
    ],
  },
};

/** 걷는 그림을 끊지 않고 몸통만 움직인다. 연달아 누르면 처음부터 다시 한다 */
function useMove(
  body: RefObject<HTMLElement | null>,
  act: { move: Move; id: number } | undefined,
) {
  const move = act?.move;
  const id = act?.id;
  useEffect(() => {
    if (!move) return;
    const { frames, ms } = MOVES[move];
    const animation = body.current?.animate?.(frames, {
      duration: ms,
      easing: 'ease-in-out',
    });
    return () => animation?.cancel();
  }, [body, move, id]);
}

export function Meadow(props: MeadowProps) {
  const { stage, info, view, covered, menu, apples } = props;
  useSyncExternalStore(stage.subscribe, stage.getVersion);
  const [scene, scale] = useScale();
  const layout = useMedia(PC) ? 'pc' : 'phone';
  const calm = useMedia(REDUCED_MOTION);
  const { night } = useSky();
  const myId = view.me?.sheepId;

  useLayoutEffect(() => {
    // 5명으로 줄이기 전에 만든 방은 자리보다 양이 많을 수 있다
    const sheep = seatOrder(view.sheep, myId).slice(0, maxPlaces(info));
    const slots = layout === 'pc' ? info.slotsWide : info.slots;
    stage.update({
      sheep,
      myId,
      slots: slotsFor(slots, sheep.length),
      layout,
      calm,
      night,
    });
  }, [stage, info, view, myId, layout, calm, night]);

  useEffect(() => {
    stage.enter();
    return () => stage.leave();
  }, [stage]);

  useEffect(() => {
    const watch = () => {
      if (document.visibilityState === 'visible' && !covered) {
        stage.flock.resume();
      } else stage.flock.pause();
    };
    watch();
    document.addEventListener('visibilitychange', watch);
    return () => document.removeEventListener('visibilitychange', watch);
  }, [stage, covered]);

  const short = useShortTags(scene, stage, view, scale);

  const shown = stage.flock.actors.flatMap((actor) => {
    const one = view.sheep.find(({ id }) => id === actor.id);
    return one ? [{ actor, one }] : [];
  });
  const images = new Set(
    shown.flatMap(({ one }) =>
      meadowImages(one.state, one.wearing, isSleepy(one, night)),
    ),
  );

  /** 나비가 앉을 내 양의 머리. 가만히 서 있을 때만 앉는다 */
  const myHead = () => {
    const box = scene.current?.querySelector('.actor[data-mine="true"]');
    const mine = shown.find(({ one }) => one.id === myId);
    if (!box || !mine || !stage.isStill(mine.one.id)) return null;
    const hat = mine.one.wearing.some(({ kind }) => kind === 'hat');
    return headOf(box, hat, mine.actor.flipped);
  };

  return (
    <div className="scene" ref={scene}>
      <Backdrop />
      {!covered && (
        <Falling perch={myHead} onSit={() => stage.butterflySat()} />
      )}
      <div className="preload" aria-hidden="true">
        {[...images].map((src) => (
          <span key={src} style={{ backgroundImage: `url(${src})` }} />
        ))}
      </div>
      <Things
        stage={stage}
        menu={menu}
        apples={apples}
        hasNews={view.me !== null && view.me.unseenNews > 0}
      />
      <ul className="flock">
        {shown.map(({ actor, one }, i) => (
          <MeadowSheep
            key={one.id}
            stage={stage}
            info={info}
            actor={actor}
            sheep={one}
            mine={one.id === myId}
            scale={scale}
            delay={i * 1.7 + 0.4}
          />
        ))}
      </ul>
      {shown.map(({ actor, one }) => (
        <Caption
          key={one.id}
          stage={stage}
          actor={actor}
          sheep={one}
          scale={scale}
          short={short.has(one.id)}
        />
      ))}
      {stage.bits.map((bit) => (
        <span
          key={bit.id}
          className={`bit bit-${bit.kind}`}
          aria-hidden="true"
          style={
            {
              left: `${bit.x}%`,
              top: `${bit.y}%`,
              width: bit.size,
              height: bit.size,
              '--dx': `${bit.drift}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** 발이 있는 곳으로 옮긴다. 걷는 동안에는 브라우저가 이어서 움직인다 */
function moveTo({ shown, pose }: Actor, scale: number) {
  const x = shown.x * UNIT.x * scale;
  const y = shown.y * UNIT.y * scale;
  return {
    transform: `translate(${x}px, ${y}px)`,
    transition: shown.ms
      ? `transform ${shown.ms}ms ${pose.type === 'walk' ? 'linear' : 'ease-in'}`
      : 'none',
  };
}

function MeadowSheep(props: {
  stage: Stage;
  info: SheepInfo;
  actor: Actor;
  sheep: Sheep;
  mine: boolean;
  scale: number;
  delay: number;
}) {
  const { stage, info, actor, sheep, mine, scale, delay } = props;
  const { id, nickname, goal, state, wearing } = sheep;
  const days = daysText(sheep.days);
  const { hand } = stage;
  const held = hand.held?.id === id ? hand.held : undefined;
  const petting = hand.petting?.id === id ? hand.petting : undefined;
  const body = useRef<HTMLSpanElement>(null);
  useMove(body, stage.moves.get(id));

  const asleep = stage.isAsleep(id);
  let pose: SpritePose = asleep ? { type: 'sleep' } : actor.pose;
  if (held) {
    pose = { type: 'lift', cell: held.tilt > 7 ? 0 : held.tilt < -7 ? 2 : 1 };
  } else if (petting) {
    pose = { type: 'pet', cell: petting.cell };
  }

  const at = (event: PointerEvent) => {
    const scene = event.currentTarget.closest('.scene')!;
    const box = scene.getBoundingClientRect();
    return {
      x: ((event.clientX - box.left) / box.width) * 100,
      y: ((event.clientY - box.top) / box.height) * 100,
    };
  };

  const place = moveTo(actor, scale);
  const size = (actor.shown.size * UNIT.x * scale) / BOX;
  const y = stage.flock.where(actor).y;
  return (
    <li>
      {held && (
        <span
          className="lift-shadow"
          style={{
            transform: `${place.transform} translateY(${34 * scale}px) scale(${size * 2.2})`,
          }}
        />
      )}
      <div
        className="actor"
        data-mine={mine}
        style={{
          ...place,
          transform: `${place.transform} scale(${size})`,
          zIndex: held ? 130 : Math.round(y * 1.5),
        }}
      >
        <div
          className="sway"
          style={{
            transform: held
              ? `rotate(${held.tilt}deg)`
              : actor.flipped
                ? 'scaleX(-1)'
                : undefined,
            transformOrigin: held ? '50% 24%' : undefined,
          }}
        >
          <button
            type="button"
            className="sheep"
            data-held={held !== undefined}
            aria-label={`${mine ? '내 양 ' : ''}${nickname}, ${goal}, ${days ? `${days}, ` : ''}${info.states[state].label}${asleep ? ', 자는 중' : ''}`}
            onPointerDown={(event) => {
              if (event.button > 0) return;
              // 손가락이 양 밖으로 나가도 계속 받는다
              event.currentTarget.setPointerCapture?.(event.pointerId);
              hand.down(id, at(event));
            }}
            onPointerMove={(event) => hand.move(id, at(event))}
            onPointerUp={() => hand.up(id)}
            onPointerCancel={() => hand.up(id)}
            onContextMenu={(event) => event.preventDefault()}
            onClick={(event) => {
              // 키보드로 누르면 detail이 0이다
              if (event.detail === 0) stage.press(id);
              else if (hand.isTap()) stage.tap(id);
            }}
          >
            <span
              ref={body}
              className="sheep-body"
              data-pose={pose.type}
              data-cell={petting?.cell}
              style={{ animationDelay: `${-delay}s` }}
            >
              <SheepSprite
                state={state}
                pose={pose}
                wearing={wearing}
                name={nickname}
                tag={info.tag}
                flipped={actor.flipped && !held}
                delay={delay}
              />
            </span>
            <span className="touch" />
          </button>
        </div>
      </div>
    </li>
  );
}

/** 가운데에서 이 양까지 거리의 두 배를 빼면 양옆으로 남는 자리다 */
export const roomAt = (x: number, scale: number) =>
  `calc(var(--column) - ${Math.abs(x - 50) * 2 * UNIT.x * scale}px)`;

/** 양 아래 글자와 말풍선. 모든 양보다 위에 있다 */
function Caption(props: {
  stage: Stage;
  actor: Actor;
  sheep: Sheep;
  scale: number;
  /** 다른 글자와 겹쳐서 요일을 뺀다 */
  short: boolean;
}) {
  const { stage, actor, sheep, scale, short } = props;
  const days = daysText(sheep.days);
  const said = stage.says.get(sheep.id);
  const held = stage.hand.held?.id === sheep.id;
  const { x, size } = actor.shown;
  return (
    <div className="caption" style={{ ...moveTo(actor, scale) }}>
      {!held && (
        <p
          className="tag"
          data-id={sheep.id}
          data-short={short}
          style={{ '--room': roomAt(x, scale) } as CSSProperties}
        >
          <b>{sheep.nickname}</b>
          {stage.flock.mode === 'line' && (
            <>
              {' '}
              <span>
                {sheep.goal}
                {days && <span className="tag-days">, {days}</span>}
              </span>
            </>
          )}
        </p>
      )}
      <div
        className="bubble-place"
        role="status"
        style={
          {
            top: -size * UNIT.x * scale * 0.67,
            '--x': `${x * UNIT.x * scale}px`,
          } as CSSProperties
        }
      >
        {said && (
          <p key={said.id} className="bubble">
            {said.text}
          </p>
        )}
      </div>
    </div>
  );
}
