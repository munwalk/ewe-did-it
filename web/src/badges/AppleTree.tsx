import { APPLE_SPOTS, type Apple, appleImage } from './apples';

/** 이번에 새로 달린 사과는 톡 하고 나타난다 */
export type TreeApple = Apple & { fresh: boolean };

/** 받은 메달만큼 사과가 달린 나무 */
export function AppleTree({ apples }: { apples: TreeApple[] }) {
  return (
    <span className="apple-tree">
      <img src="/objects/badge_tree.webp" alt="" draggable={false} />
      {apples.map(({ key, tier, fresh }) => (
        <img
          key={`${key} ${tier}`}
          className="apple"
          data-fresh={fresh}
          src={appleImage(tier)}
          alt=""
          draggable={false}
          style={{
            left: `${APPLE_SPOTS[key].x}%`,
            top: `${APPLE_SPOTS[key].y}%`,
          }}
        />
      ))}
    </span>
  );
}
