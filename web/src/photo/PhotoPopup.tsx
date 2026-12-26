import { useState } from 'react';
import type { RoomView } from '../api';
import { useDialog, useDismissOutside } from '../ui/useDialog';
import { REDUCED_MOTION, useMedia } from '../ui/useMedia';
import { PhotoCard } from './PhotoCard';
import { usePhoto } from './usePhoto';

interface PhotoPopupProps {
  view: RoomView;
  onClose: () => void;
}

/** 하얗게 번쩍인 다음 가운데에 뜨는 사진 */
export function PhotoPopup({ view, onClose }: PhotoPopupProps) {
  const dialog = useDialog(onClose);
  useDismissOutside(dialog.ref, onClose);
  const calm = useMedia(REDUCED_MOTION);
  const [shots, setShots] = useState(1);
  const { photo, failed, said, again, send } = usePhoto(view);
  return (
    <dialog {...dialog} className="photo-popup" aria-label="단체사진">
      <PhotoCard photo={photo} failed={failed} />
      <p className="photo-said" role="status">
        {said}
      </p>
      <div className="row">
        <button
          type="button"
          className="button yellow"
          disabled={!photo && !failed}
          onClick={() => {
            setShots(shots + 1);
            again();
          }}
        >
          다시 찍기
        </button>
        <button
          type="button"
          className="button primary"
          disabled={!photo}
          onClick={() => void send()}
        >
          보내기
        </button>
      </div>
      <button type="button" className="small-button" onClick={onClose}>
        닫기
      </button>
      {!calm && <span key={shots} className="flash" aria-hidden="true" />}
    </dialog>
  );
}
