import type { RoomView } from '../api';
import { flockSummary, maxPlaces, placeSheep, type SheepInfo } from './layout';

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
          const { foot, ...box } = placeSheep(info, index, placed.length);
          const { src, label } = info.states[state];
          return (
            <li key={id}>
              <img
                className="sheep"
                src={src}
                alt={`${label} 양`}
                style={{
                  left: `${box.left}%`,
                  top: `${box.top}%`,
                  width: `${box.width}%`,
                }}
              />
              <p
                className="tag"
                style={{ left: `${foot.x}%`, top: `${foot.y}%` }}
              >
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
