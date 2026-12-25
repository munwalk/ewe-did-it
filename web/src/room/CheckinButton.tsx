import { useEffect, useRef } from 'react';

interface CheckinButtonProps {
  done: boolean;
  pending: boolean;
  /** 방금 눌러서 취소할 수 있다 */
  undoable: boolean;
  onCheckin: () => void;
  onUndo: () => void;
}

/** "오늘 했어요". 누르고 5초 동안은 안에 "취소"가 있다 */
export function CheckinButton(props: CheckinButtonProps) {
  const { done, pending, undoable, onCheckin, onUndo } = props;
  const main = useRef<HTMLButtonElement>(null);
  const undoFocused = useRef(false);

  useEffect(() => {
    // "취소"에 있던 초점이 버튼과 함께 사라지지 않게 한다
    if (undoable || !undoFocused.current) return;
    undoFocused.current = false;
    main.current?.focus();
  }, [undoable]);

  return (
    <div className="checkin">
      <button
        ref={main}
        type="button"
        className="button primary"
        // disabled로 하면 초점을 잃어서 키보드로 "취소"에 갈 수 없다
        aria-disabled={pending || done}
        data-done={done}
        onClick={() => {
          if (!pending && !done) onCheckin();
        }}
      >
        {done ? '오늘은 끝!' : '오늘 했어요'}
      </button>
      {undoable && (
        <button
          type="button"
          className="undo"
          aria-label="오늘 했어요 취소"
          onFocus={() => (undoFocused.current = true)}
          onBlur={() => (undoFocused.current = false)}
          onClick={onUndo}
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
