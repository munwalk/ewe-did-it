import type { ReactNode } from 'react';
import { Sheet } from '../ui/Sheet';

export interface MenuItem {
  name: string;
  note: string;
  /** 그림이 없는 것은 icon을 쓴다 */
  image?: string;
  icon?: ReactNode;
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
        {items.map(({ name, note, image, icon, onOpen }) => (
          <li key={name}>
            <button
              type="button"
              className="menu-item"
              aria-label={`${name}, ${note}`}
              onClick={onOpen}
            >
              {image ? <img src={image} alt="" /> : icon}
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
