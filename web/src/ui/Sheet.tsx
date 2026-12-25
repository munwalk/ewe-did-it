import { type ReactNode, useEffect, useId } from 'react';
import { useDialog } from './useDialog';

interface SheetProps {
  title: string;
  /** 닫기 버튼, 바깥, Esc, 뒤로 가기로 닫으려고 할 때. 닫을지는 부모가 정한다 */
  onDismiss: () => void;
  children: ReactNode;
}

/** 아래에서 올라온 창 */
export function Sheet({ title, onDismiss, children }: SheetProps) {
  const dialog = useDialog(onDismiss);
  const { ref } = dialog;
  const titleId = useId();

  useEffect(() => {
    const box = ref.current!;
    const dismissOutside = (event: MouseEvent) => {
      // 바깥을 눌러도 창의 안쪽 여백을 눌러도 target은 창이라 좌표로 가른다
      if (event.target !== box || event.detail === 0) return;
      const { left, right, top, bottom } = box.getBoundingClientRect();
      const { clientX: x, clientY: y } = event;
      if (x < left || x > right || y < top || y > bottom) onDismiss();
    };
    box.addEventListener('click', dismissOutside);
    return () => box.removeEventListener('click', dismissOutside);
  }, [ref, onDismiss]);

  return (
    <dialog {...dialog} className="card sheet" aria-labelledby={titleId}>
      <header className="card-head">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="small-button" onClick={onDismiss}>
          닫기
        </button>
      </header>
      {children}
    </dialog>
  );
}
