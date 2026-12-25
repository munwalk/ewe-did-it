import { useRef } from 'react';
import type { SheepInfo } from '../sheep/info';
import { NameTag } from '../sheep/SheepSprite';
import { dressOrder, type Item } from '../sheep/sprites';
import { type RoomState, spinImage, spinItemImage } from './closet';

/** 한 바퀴의 컷 수. 0번이 정면이다 */
export const FRAMES = 24;
const DRAG_PER_FRAME = 12;

interface MirrorProps {
  info: SheepInfo;
  name: string;
  state: RoomState;
  wearing: Item[];
  frame: number;
  /** 위에서 떨어지는 옷 */
  dropping?: Item['kind'];
  onTurn: (frames: number) => void;
}

/** 거울 앞에 선 양. 좌우로 끌면 돌아간다 */
export function Mirror(props: MirrorProps) {
  const { onTurn, dropping, ...sheep } = props;
  const drag = useRef<{ x: number; rest: number }>(undefined);
  const letGo = () => {
    drag.current = undefined;
  };
  return (
    <>
      <div className="mirror" role="img" aria-label="거울에 비친 내 양">
        <div className="mirror-sheep">
          <SpinSheep
            {...sheep}
            frame={(sheep.frame + FRAMES / 2) % FRAMES}
            flipped
          />
        </div>
        <span className="mirror-shine" />
      </div>
      <button
        type="button"
        className="turn-sheep"
        aria-label="내 양 돌려보기. 좌우 화살표로 돌려요"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture?.(event.pointerId);
          drag.current = { x: event.clientX, rest: 0 };
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          const moved = drag.current.rest + event.clientX - drag.current.x;
          const frames = Math.trunc(moved / DRAG_PER_FRAME);
          drag.current = {
            x: event.clientX,
            rest: moved - frames * DRAG_PER_FRAME,
          };
          if (frames) onTurn(frames);
        }}
        onPointerUp={letGo}
        onPointerCancel={letGo}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft') onTurn(-1);
          if (event.key === 'ArrowRight') onTurn(1);
        }}
      >
        <span className="turn-body">
          <SpinSheep {...sheep} dropping={dropping} />
        </span>
      </button>
    </>
  );
}

function SpinSheep(props: Omit<MirrorProps, 'onTurn'> & { flipped?: boolean }) {
  const { info, name, state, wearing, frame, dropping, flipped } = props;
  const cell = {
    backgroundPosition: `${(frame % 6) * 20}% ${(Math.floor(frame / 6) / 3) * 100}%`,
  };
  return (
    <span className="sprites" aria-hidden="true">
      <span
        className="spin"
        style={{ backgroundImage: `url(${spinImage(state)})`, ...cell }}
      />
      <NameTag
        name={name}
        spot={info.tag.spin[state][frame]}
        flipped={flipped}
      />
      {dressOrder(wearing).map((item) => (
        <span
          key={`${item.kind}-${item.color}`}
          className="spin"
          data-dropping={item.kind === dropping}
          style={{
            backgroundImage: `url(${spinItemImage(state, item)})`,
            ...cell,
          }}
        />
      ))}
    </span>
  );
}
