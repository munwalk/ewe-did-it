import type { CSSProperties } from 'react';
import type { RoomView } from '../api';
import {
  flockSummary,
  maxPlaces,
  placeSheep,
  seatOrder,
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
      // 발이 아래에 있는 양이 앞이다
      '--z': Math.round(phone.foot.y),
      '--wide-left': `${wide.left}%`,
      '--wide-top': `${wide.top}%`,
      '--wide-width': `${wide.width}%`,
      '--wide-z': Math.round(wide.foot.y),
    } as CSSProperties,
    tag: {
      '--left': `${phone.foot.x}%`,
      '--top': `${phone.foot.y}%`,
      '--reach': reach(phone.foot.x),
      '--wide-left': `${wide.foot.x}%`,
      '--wide-top': `${wide.foot.y}%`,
      '--wide-reach': reach(wide.foot.x),
    } as CSSProperties,
  };
}

/** 가운데에서 이 양까지 거리의 두 배. 이름표가 화면 끝을 넘지 않게 너비에서 뺀다 */
const reach = (x: number) => `${Math.abs(x - 50) * 2}%`;

export function Meadow({ view, info }: { view: RoomView; info: SheepInfo }) {
  const { room, sheep, me } = view;
  // 5명으로 줄이기 전에 만든 방은 자리보다 양이 많을 수 있다
  const seats = seatOrder(sheep, me?.sheepId).slice(0, maxPlaces(info));
  // 태그 순서는 그대로 둔다. 순서가 바뀌면 옮겨가는 움직임이 끊긴다
  const placed = sheep.filter((one) => seats.includes(one));
  return (
    <div className="scene">
      <header className="room-title">
        <h1>{room.name}</h1>
        <p>{flockSummary(sheep.map(({ state }) => state))}</p>
      </header>
      <ul className="flock">
        {placed.map((one) => {
          const { id, nickname, goal, state } = one;
          const styles = placeStyles(info, seats.indexOf(one), seats.length);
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
