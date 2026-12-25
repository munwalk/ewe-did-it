import { useMedia, PC } from '../ui/useMedia';
import type { DropThing } from './hand';
import { GROUND, THINGS, type ThingKind, UNIT } from './geometry';
import type { Stage } from './stage';

const IMAGES: Record<ThingKind, string> = {
  tree: '/objects/badge_tree.webp',
  mailbox: '/objects/mailbox.webp',
  cottage: '/objects/cottage.webp',
  tub: '/objects/tub.webp',
  sign: '/objects/sign.webp',
};

/** 들판의 물건. 폰에서는 양을 들었을 때 데려갈 곳만 나타난다 */
export function Things({ stage }: { stage: Stage }) {
  const layout = useMedia(PC) ? 'pc' : 'phone';
  const { held } = stage.hand;
  const goal = held ? stage.thingFor(held.id) : null;
  return (
    goal && <Goal kind={goal} layout={layout} over={held?.over === goal} />
  );
}

function Goal(props: {
  kind: DropThing;
  layout: 'phone' | 'pc';
  over: boolean;
}) {
  const { kind, layout, over } = props;
  const at = GROUND[layout].things[kind]!;
  const { scale, ax, ay, z } = THINGS[kind];
  const width = at.size * scale;
  return (
    <span
      className="thing"
      data-kind={kind}
      data-over={over}
      style={{
        left: `${at.x - (width * ax) / UNIT.x}%`,
        top: `${at.y - (width * ay) / UNIT.y}%`,
        width: `${width / UNIT.x}%`,
        zIndex: z,
      }}
    >
      <img src={IMAGES[kind]} alt="" draggable={false} />
    </span>
  );
}
