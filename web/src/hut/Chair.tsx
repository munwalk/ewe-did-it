import { type BaseColor, dressOrder, type Item, stack } from '../sheep/sprites';
import {
  chairImage,
  chairItemImages,
  iconImages,
  type RoomState,
} from './closet';

interface ChairProps {
  state: RoomState;
  wearing: Item[];
  /** 뜨고 있는 색 */
  color: BaseColor;
  /** 뜬 길이. 0~3 */
  length: number;
  busy: boolean;
  /** 다 뜬 옷 */
  made?: Item;
}

/** 흔들의자에 앉아 뜨개질하는 양 */
export function Chair(props: ChairProps) {
  const { state, wearing, color, length, busy, made } = props;
  return (
    <>
      <div
        className="chair"
        data-busy={busy}
        role="img"
        aria-label="흔들의자에 앉아 뜨개질하는 내 양"
      >
        <span
          className="chair-sheep"
          style={{
            backgroundImage: `url(${chairImage(state, color)})`,
            backgroundPositionY: `${(length / 3) * 100}%`,
          }}
        />
        {dressOrder(wearing).map((item) => (
          <span
            key={item.kind}
            className="sprite"
            style={stack(chairItemImages(state, item))}
          />
        ))}
      </div>
      {made && <span className="made" style={stack(iconImages(made))} />}
    </>
  );
}
