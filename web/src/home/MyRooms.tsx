import { Link } from 'react-router';
import type { MyRoom } from '../api';
import type { SheepInfo } from '../sheep/info';
import { SheepSprite } from '../sheep/SheepSprite';
import { NextIcon } from '../ui/icons';
import { missedText } from './missed';

interface MyRoomsProps {
  rooms: MyRoom[];
  info: SheepInfo;
  onMake: () => void;
}

/** 첫 화면에서 보여주는, 이 기기에 내 양이 있는 방 */
export const MyRooms = ({ rooms, info, onMake }: MyRoomsProps) => (
  <section className="card my-rooms">
    <h2>내 양이 있는 방</h2>
    <ul>
      {rooms.map((room) => (
        <li key={room.code}>
          <Link className="sheep-row" to={`/r/${room.code}`}>
            <span className="small-sheep">
              <SheepSprite
                state={room.state}
                name={room.nickname}
                tag={info.tag}
                wearing={room.wearing}
              />
            </span>
            <span className="row-text">
              <b>{room.name}</b>
              <small>{missedText(room.checkedInToday, room.missedDays)}</small>
            </span>
            <NextIcon />
          </Link>
        </li>
      ))}
    </ul>
    <button type="button" className="button yellow" onClick={onMake}>
      새 방 만들기
    </button>
  </section>
);
