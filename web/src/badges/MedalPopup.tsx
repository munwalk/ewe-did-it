import { useLayoutEffect, useRef } from 'react';
import type { Medal } from '../api';
import { type BaseColor, COLOR_NAME } from '../sheep/sprites';
import { useDialog, useDismissOutside } from '../ui/useDialog';
import { appleName } from './apples';
import { BADGES, medalName } from './badge';
import { MedalImage } from './MedalImage';

interface MedalPopupProps {
  /** 두 개 이상이면 한 번에 알린다 */
  medals: Medal[];
  /** 이 메달로 새로 열린 색 */
  opened: BaseColor[];
  onShowAll: () => void;
  onClose: () => void;
}

/** 메달을 받았을 때 가운데에 크게 */
export function MedalPopup(props: MedalPopupProps) {
  const { medals, opened, onShowAll, onClose } = props;
  const dialog = useDialog(onClose);
  useDismissOutside(dialog.ref, onClose);
  const good = useRef<HTMLButtonElement>(null);
  // 창은 첫 번째 버튼에 초점을 준다. 열린 다음에 옮긴다
  useLayoutEffect(() => good.current?.focus(), []);
  // 여러 개면 가장 좋은 메달을 보여준다
  const best = medals.reduce((a, b) => (b.tier > a.tier ? b : a));
  const { rule, unit } = BADGES[best.key];
  return (
    <dialog
      {...dialog}
      className="card sheet medal-popup"
      aria-labelledby="medal-title"
    >
      <MedalImage badge={best.key} tier={best.tier} won />
      <h2 id="medal-title">
        {medals.length > 1
          ? `메달 ${medals.length}개를 받았어요!`
          : `${medalName(best.tier)}을 받았어요!`}
      </h2>
      <p>
        {medals.length > 1
          ? '그동안 한 것도 다 세어뒀어요'
          : `${rule} ${best.step}${unit}`}
      </p>
      <p>
        {medals.length > 1
          ? '나무에 사과가 열렸어요!'
          : `나무에 ${appleName(best.tier)}가 열렸어요!`}
      </p>
      {opened.length > 0 && (
        <p>
          <b>
            {opened.map((color) => COLOR_NAME[color]).join(', ')} 실이 열렸어요!
          </b>
        </p>
      )}
      <div className="row">
        <button type="button" className="button" onClick={onShowAll}>
          배지 보기
        </button>
        <button
          ref={good}
          type="button"
          className="button primary"
          onClick={onClose}
        >
          좋아!
        </button>
      </div>
    </dialog>
  );
}
