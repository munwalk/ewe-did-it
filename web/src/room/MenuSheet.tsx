import { Sheet } from '../ui/Sheet';

export interface MenuItem {
  name: string;
  note: string;
  image: string;
  onOpen: () => void;
}

interface MenuSheetProps {
  items: MenuItem[];
  onClose: () => void;
}

export function MenuSheet({ items, onClose }: MenuSheetProps) {
  return (
    <Sheet title="메뉴" onDismiss={onClose}>
      <ul className="menu">
        {items.map(({ name, note, image, onOpen }) => (
          <li key={name}>
            <button
              type="button"
              className="menu-item"
              aria-label={`${name}, ${note}`}
              onClick={onOpen}
            >
              <img src={image} alt="" />
              <span>
                <b>{name}</b>
                <small>{note}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
