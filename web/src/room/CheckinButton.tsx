import { useEffect, useRef } from 'react';

interface CheckinButtonProps {
  done: boolean;
  /** 오늘은 쉬는 날. 그래도 했으면 안에 있는 "했어요"를 누른다 */
  resting: boolean;
  pending: boolean;
  /** 방금 눌러서 취소할 수 있다 */
  undoable: boolean;
  onCheckin: () => void;
  onUndo: () => void;
  /** 다 같이 했으면 단체사진을 찍을 수 있다 */
  onPhoto?: () => void;
}

/** "했어요"를 두 번 누르면 같은 자리에 나온 "취소"가 눌린다. 그때만 잠깐 막는다 */
const DOUBLE_TAP_MS = 600;

/** "오늘 했어요". 누르고 5초 동안은 안에 "취소"가 있다 */
export function CheckinButton(props: CheckinButtonProps) {
  const { done, resting, pending, undoable, onCheckin, onUndo } = props;
  const onPhoto = undoable ? undefined : props.onPhoto;
  const main = useRef<HTMLButtonElement>(null);
  const insideFocused = useRef(false);
  const didAt = useRef(0);

  useEffect(() => {
    if (undoable && didAt.current) didAt.current = Date.now();
    // 안쪽 버튼에 있던 초점이 버튼과 함께 사라지지 않게 한다
    if (!insideFocused.current) return;
    insideFocused.current = false;
    main.current?.focus();
  }, [undoable, resting]);

  const inside = {
    type: 'button',
    onFocus: () => (insideFocused.current = true),
    onBlur: () => (insideFocused.current = false),
  } as const;

  return (
    <div className="checkin">
      <button
        ref={main}
        type="button"
        className="button primary"
        // disabled로 하면 초점을 잃어서 키보드로 "취소"에 갈 수 없다
        aria-disabled={!onPhoto && (pending || done || resting)}
        data-done={done && !onPhoto}
        data-resting={resting && !onPhoto}
        onClick={() => {
          if (onPhoto) onPhoto();
          else if (!pending && !done && !resting) onCheckin();
        }}
      >
        {onPhoto
          ? '단체사진 찍기'
          : done
            ? '오늘은 끝!'
            : resting
              ? '오늘은 쉬는 날'
              : '오늘 했어요'}
      </button>
      {resting && !onPhoto && (
        <button
          key="did"
          {...inside}
          className="inside did"
          aria-label="쉬는 날이지만 했어요"
          aria-disabled={pending}
          onClick={() => {
            if (pending) return;
            didAt.current = Date.now();
            onCheckin();
          }}
        >
          했어요
        </button>
      )}
      {undoable && (
        <button
          key="undo"
          {...inside}
          className="inside"
          aria-label="오늘 했어요 취소"
          onClick={() => {
            if (Date.now() - didAt.current < DOUBLE_TAP_MS) return;
            didAt.current = 0;
            onUndo();
          }}
        >
          취소
        </button>
      )}
      <span className="only-read" role="status">
        {undoable && '잘못 눌렀으면 5초 안에 취소할 수 있어요'}
      </span>
    </div>
  );
}
