import { useSyncExternalStore } from 'react';
import type { RoomView } from '../api';
import type { Stage } from '../meadow/stage';
import { MenuIcon } from '../ui/icons';
import { REDUCED_MOTION, useMedia } from '../ui/useMedia';
import { countToday, headText } from './headText';

interface TopBarProps {
  stage: Stage;
  view: RoomView;
  onMenu?: () => void;
  hasNews: boolean;
  /** 아직 안 열어본 앨범이 있다 */
  newAlbum: boolean;
}

export function TopBar(props: TopBarProps) {
  const { stage, view, onMenu, hasNews, newAlbum } = props;
  useSyncExternalStore(stage.subscribe, stage.getVersion);
  const calm = useMedia(REDUCED_MOTION);
  const { room, sheep } = view;
  const gathered = stage.flock.mode === 'line';
  // 삐진 양만 있으면 불러도 아무도 움직이지 않는다
  const canPlay = sheep.some(({ state }) => state !== 'sulky');
  return (
    <header className="top-bar">
      <div className="top-title">
        <h1>{room.name}</h1>
        <p role="status">{stage.hint() ?? headText(countToday(sheep))}</p>
      </div>
      {!calm && canPlay && (
        <button
          type="button"
          className="call-button"
          onClick={() => stage.toggle()}
        >
          {gathered ? '놀아!' : sheep.length === 1 ? '이리 와!' : '모여!'}
        </button>
      )}
      {onMenu && (
        <button
          type="button"
          className="round-button"
          aria-label={`메뉴${hasNews ? ', 새 소식이 있어요' : ''}${newAlbum ? ', 앨범이 나왔어요' : ''}`}
          onClick={onMenu}
        >
          <MenuIcon />
          {(hasNews || newAlbum) && <span className="red-dot" />}
        </button>
      )}
    </header>
  );
}
