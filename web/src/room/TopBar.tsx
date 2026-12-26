import { useSyncExternalStore } from 'react';
import type { RoomView } from '../api';
import type { Stage } from '../meadow/stage';
import { AlbumIcon, CameraIcon, GearIcon, MenuIcon } from '../ui/icons';
import { PC, REDUCED_MOTION, useMedia } from '../ui/useMedia';
import { countToday, headText } from './headText';

interface TopBarProps {
  stage: Stage;
  view: RoomView;
  /** 폰의 메뉴 버튼 */
  onMenu?: () => void;
  /** PC의 설정 버튼. PC에서는 들판의 물건이 메뉴다 */
  onSettings?: () => void;
  /** PC의 단체사진 버튼 */
  onPhoto?: () => void;
  hasNews: boolean;
  /** PC의 앨범 버튼. 볼 수 있을 때만 있다 */
  onAlbum?: () => void;
  /** 아직 안 열어본 앨범이 있다 */
  newAlbum: boolean;
}

export function TopBar(props: TopBarProps) {
  const { stage, view, onMenu, onSettings, onPhoto, hasNews } = props;
  const { onAlbum, newAlbum } = props;
  useSyncExternalStore(stage.subscribe, stage.getVersion);
  const pc = useMedia(PC);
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
      {pc && onAlbum && (
        <button
          type="button"
          className="round-button third"
          aria-label={newAlbum ? '앨범, 새로 나왔어요' : '앨범'}
          title="앨범"
          onClick={onAlbum}
        >
          <AlbumIcon />
          {newAlbum && <span className="red-dot" />}
        </button>
      )}
      {pc && onPhoto && (
        <button
          type="button"
          className="round-button second"
          aria-label="단체사진"
          title="단체사진"
          onClick={onPhoto}
        >
          <CameraIcon />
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
