import { useMedia, PC } from '../ui/useMedia';
import {
  GROUND,
  type Place,
  signPlace,
  THINGS,
  type ThingKind,
  UNIT,
} from './geometry';
import type { Stage } from './stage';

const IMAGES: Record<ThingKind, string> = {
  tree: '/objects/badge_tree.webp',
  mailbox: '/objects/mailbox.webp',
  cottage: '/objects/cottage.webp',
  tub: '/objects/tub.webp',
  sign: '/objects/sign.webp',
};

const KINDS: ThingKind[] = ['cottage', 'mailbox', 'tree', 'tub', 'sign'];

/** PC에서 물건을 눌렀을 때 할 일. 없는 물건은 그림만 보인다 */
export type ThingMenu = Partial<
  Record<ThingKind, { label: string; onOpen: () => void }>
>;

interface ThingsProps {
  stage: Stage;
  /** 양이 몇 마리인지. 팻말 자리가 달라진다 */
  count: number;
  menu: ThingMenu;
  hasNews: boolean;
}

/**
 * 들판의 물건. PC에서는 늘 보이고 이것이 메뉴다.
 * 폰에서는 양을 들었을 때 데려갈 곳만 나타난다
 */
export function Things({ stage, count, menu, hasNews }: ThingsProps) {
  const pc = useMedia(PC);
  const { held } = stage.hand;
  const over = held?.over;
  if (!pc) {
    const goal = held ? stage.thingFor(held.id) : null;
    const at = goal && GROUND.phone.things[goal];
    return (
      at && (
        <span
          className="thing thing-goal"
          data-kind={goal}
          data-over={over === goal}
          style={placeOf(goal, at)}
        >
          <img src={IMAGES[goal]} alt="" draggable={false} />
        </span>
      )
    );
  }
  return KINDS.map((kind) => {
    const at = kind === 'sign' ? signPlace(count) : GROUND.pc.things[kind];
    if (!at) return null;
    const news = kind === 'mailbox' && hasNews;
    const props = {
      className: 'thing',
      'data-kind': kind,
      'data-over': over === kind,
      'data-news': news,
      style: placeOf(kind, at),
    };
    const picture = (
      <>
        <img
          src={news ? '/objects/mailbox_new.webp' : IMAGES[kind]}
          alt=""
          draggable={false}
        />
        {kind === 'sign' && <span className="sign-text">친구 부르기</span>}
      </>
    );
    const item = menu[kind];
    if (!item) {
      return (
        <span key={kind} {...props} aria-hidden="true">
          {picture}
        </span>
      );
    }
    return (
      <button
        key={kind}
        type="button"
        {...props}
        aria-label={item.label}
        onClick={item.onOpen}
      >
        {picture}
        <span className="touch" />
      </button>
    );
  });
}

function placeOf(kind: ThingKind, at: Place) {
  const { scale, ax, ay, z } = THINGS[kind];
  const width = at.size * scale;
  return {
    left: `${at.x - (width * ax) / UNIT.x}%`,
    top: `${at.y - (width * ay) / UNIT.y}%`,
    width: `${width / UNIT.x}%`,
    zIndex: z,
  };
}
