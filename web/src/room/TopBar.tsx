import { useSyncExternalStore } from 'react';
import type { RoomView } from '../api';
import type { Stage } from '../meadow/stage';
import { REDUCED_MOTION, useMedia } from '../ui/useMedia';
import { headText } from './headText';

interface TopBarProps {
  stage: Stage;
  view: RoomView;
  onMenu?: () => void;
}

export function TopBar({ stage, view, onMenu }: TopBarProps) {
  useSyncExternalStore(stage.subscribe, stage.getVersion);
  const calm = useMedia(REDUCED_MOTION);
  const { room, sheep } = view;
  const done = sheep.filter(({ checkedInToday }) => checkedInToday).length;
  const gathered = stage.flock.mode === 'line';
  // 삐진 양만 있으면 불러도 아무도 움직이지 않는다
  const canPlay = sheep.some(({ state }) => state !== 'sulky');
  return (
    <header className="top-bar">
      <div className="top-title">
        <h1>{room.name}</h1>
        <p role="status">{stage.hint() ?? headText(sheep.length, done)}</p>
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
          aria-label="메뉴"
          onClick={onMenu}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      )}
    </header>
  );
}
