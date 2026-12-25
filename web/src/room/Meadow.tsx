import type { CSSProperties } from 'react';
import type { RoomView } from '../api';
import {
  flockSummary,
  maxPlaces,
  placeSheep,
  type SheepInfo,
  slotsFor,
} from './layout';

/** 폰 자리와 PC 자리를 함께 넘긴다. 어느 쪽을 쓸지는 styles.css가 고른다 */
function placeStyles(info: SheepInfo, index: number, count: number) {
  const phone = placeSheep(slotsFor(info.slots, count)[index], info.footAnchor);
  const wide = placeSheep(
    slotsFor(info.slotsWide, count)[index],
    info.footAnchor,
  );
  return {
    sheep: {
      '--left': `${phone.left}%`,
      '--top': `${phone.top}%`,
      '--width': `${phone.width}%`,
      '--wide-left': `${wide.left}%`,
      '--wide-top': `${wide.top}%`,
      '--wide-width': `${wide.width}%`,
    } as CSSProperties,
    tag: {
      '--left': `${phone.foot.x}%`,
      '--top': `${phone.foot.y}%`,
      '--wide-left': `${wide.foot.x}%`,
      '--wide-top': `${wide.foot.y}%`,
    } as CSSProperties,
  };
}

export function Meadow({ view, info }: { view: RoomView; info: SheepInfo }) {
  const { room, sheep, me } = view;
  // 5명으로 줄이기 전에 만든 방은 자리보다 양이 많을 수 있다
  const placed = sheep.slice(0, maxPlaces(info));
  return (
    <div className="scene">
      <header className="room-title">
        <h1>{room.name}</h1>
        <p>{flockSummary(sheep.map(({ state }) => state))}</p>
      </header>
      <ul className="flock">
        {placed.map(({ id, nickname, goal, state }, index) => {
          const styles = placeStyles(info, index, placed.length);
          const { src, label } = info.states[state];
          return (
            <li key={id}>
              <img
                className="sheep"
                src={src}
                alt={`${label} 양`}
                style={styles.sheep}
              />
              <p className="tag" style={styles.tag}>
                <b>{id === me?.sheepId ? '나' : nickname}</b>{' '}
                <span>{goal}</span>
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
