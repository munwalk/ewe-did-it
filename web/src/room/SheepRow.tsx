import type { ReactNode } from 'react';
import type { Sheep } from '../api';
import type { SheepInfo } from '../sheep/info';
import { SheepSprite } from '../sheep/SheepSprite';

interface SheepRowProps {
  info: SheepInfo;
  sheep: Pick<Sheep, 'nickname' | 'state' | 'wearing'>;
  title: string;
  note: string;
  children?: ReactNode;
}

/** 양 그림이 있는 줄 */
export function SheepRow(props: SheepRowProps) {
  const { info, sheep, title, note, children } = props;
  return (
    <li className="sheep-row">
      <span className="small-sheep">
        <SheepSprite
          state={sheep.state}
          name={sheep.nickname}
          tag={info.tag}
          wearing={sheep.wearing}
        />
      </span>
      <span className="row-text">
        <b>{title}</b>
        <small>{note}</small>
      </span>
      {children}
    </li>
  );
}
