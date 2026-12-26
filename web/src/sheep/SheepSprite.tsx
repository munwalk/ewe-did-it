import type { CSSProperties } from 'react';
import type { SheepState } from '../api';
import type { SheepInfo, TagSpot } from './info';
import {
  bodyImage,
  dressOrder,
  type Item,
  itemImage,
  type SpritePose,
  stack,
} from './sprites';

interface SheepSpriteProps {
  state: SheepState;
  pose?: SpritePose;
  wearing?: Item[];
  /** 목에 건 이름표에 적는다 */
  name?: string;
  tag?: SheepInfo['tag'];
  /** 부모가 그림을 뒤집었으면 글자를 다시 뒤집는다 */
  flipped?: boolean;
  /** 양마다 다르게 줘서 동시에 깜빡이지 않게 한다 */
  delay?: number;
}

const COLUMNS = { stand: 3, turn: 7, walk: 6, pet: 3, lift: 3 };
/** 자는 양의 모자는 쓰다듬을 때 그림의 첫 컷이다 */
const SLEEPING_HAT = { type: 'pet', cell: 0 } as const;

function cellStyle(pose: SpritePose, delay: number): CSSProperties {
  if (pose.type === 'sleep') return {};
  const columns = COLUMNS[pose.type];
  if (pose.type === 'walk') {
    return { '--cycle': `${pose.cycle}ms` } as CSSProperties;
  }
  const cell =
    pose.type === 'stand' ? 0 : pose.type === 'turn' ? pose.frame : pose.cell;
  return {
    backgroundSize: `${columns * 100}% 100%`,
    backgroundPositionX: `${(cell / (columns - 1)) * 100}%`,
    animationDelay: pose.type === 'stand' ? `${-delay}s` : undefined,
  };
}

function tagSpot(tag: SheepInfo['tag'], state: SheepState, pose: SpritePose) {
  if (state === 'sulky' || pose.type === 'lift') return null;
  if (pose.type === 'walk') return tag.walk;
  if (pose.type === 'turn') return tag.turn[pose.frame];
  return tag.stand[state];
}

/** 부모를 가득 채운다. 그리는 순서는 양 → 이름 → 양말 → 목도리 → 모자다 */
export function SheepSprite(props: SheepSpriteProps) {
  const { state, wearing = [], name, tag, flipped = false, delay = 0 } = props;
  const pose = props.pose ?? { type: 'stand' };
  const className = `sprite sprite-${pose.type}`;
  const cells = cellStyle(pose, delay);
  const itemCells =
    pose.type === 'sleep' ? cellStyle(SLEEPING_HAT, delay) : cells;
  return (
    <span className="sprites" aria-hidden="true">
      <span
        className={className}
        style={{
          backgroundImage: `url(${bodyImage(state, pose.type)})`,
          ...cells,
        }}
      />
      {name && tag && (
        <NameTag
          name={name}
          spot={tagSpot(tag, state, pose)}
          flipped={flipped}
        />
      )}
      {dressOrder(wearing).map((item) => {
        const { srcs, still } = itemImage(item, state, pose.type);
        const image = stack(srcs);
        return still ? (
          <span key={item.kind} className="sprite" style={image} />
        ) : (
          <span
            key={item.kind}
            className={className}
            style={{ ...image, ...itemCells }}
          />
        );
      })}
    </span>
  );
}

const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' });

export function NameTag(props: {
  name: string;
  spot: TagSpot | null;
  flipped?: boolean;
}) {
  const { name, spot, flipped } = props;
  if (!spot) return null;
  const letters = Math.max(2, [...segmenter.segment(name)].length);
  const lean = spot.rotate
    ? `rotate(${spot.rotate}deg)`
    : `skewY(${spot.skew ?? 0}deg)`;
  return (
    <span
      className="name-tag"
      style={{
        left: `${spot.x}%`,
        top: `${spot.y}%`,
        // 양 그림 너비 대비 크기. 긴 이름은 이름표 안에 들어가게 줄인다
        fontSize: `min(7cqw, ${17.2 / (letters * 0.92)}cqw)`,
        transform: `translate(-50%, -50%) ${lean} scaleX(${flipped ? -spot.scaleX : spot.scaleX})`,
      }}
    >
      {name}
    </span>
  );
}
