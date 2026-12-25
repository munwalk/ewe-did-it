import { useSyncExternalStore } from 'react';
import type { RoomView } from '../api';
import type { Stage } from '../meadow/stage';
import { GearIcon, MenuIcon } from '../ui/icons';
import { PC, REDUCED_MOTION, useMedia } from '../ui/useMedia';
import { headText } from './headText';

interface TopBarProps {
  stage: Stage;
  view: RoomView;
  /** 폰의 메뉴 버튼 */
  onMenu?: () => void;
  /** PC의 설정 버튼. PC에서는 들판의 물건이 메뉴다 */
  onSettings?: () => void;
  hasNews: boolean;
}

export function TopBar(props: TopBarProps) {
  const { stage, view, onMenu, onSettings, hasNews } = props;
  useSyncExternalStore(stage.subscribe, stage.getVersion);
  const pc = useMedia(PC);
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
      {pc && onSettings && (
        <button
          type="button"
          className="round-button"
          aria-label="설정"
          onClick={onSettings}
        >
          <GearIcon />
        </button>
      )}
      {!pc && onMenu && (
        <button
          type="button"
          className="round-button"
          aria-label={hasNews ? '메뉴, 새 소식이 있어요' : '메뉴'}
          onClick={onMenu}
        >
          <MenuIcon />
          {hasNews && <span className="red-dot" />}
        </button>
      )}
    </header>
  );
}
