import { dressOrder, type Item, type ItemColor } from '../sheep/sprites';
import {
  chairImage,
  chairItemImage,
  iconImage,
  type RoomState,
} from './closet';

interface ChairProps {
  state: RoomState;
  wearing: Item[];
  /** 뜨고 있는 색 */
  color: ItemColor;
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
            style={{ backgroundImage: `url(${chairItemImage(state, item)})` }}
          />
        ))}
      </div>
      {made && <img className="made" src={iconImage(made)} alt="" />}
    </>
  );
}
