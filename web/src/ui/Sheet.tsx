import { type ReactNode, useId } from 'react';
import { useDialog, useDismissOutside } from './useDialog';

interface SheetProps {
  title: string;
  /** 닫기 버튼, 바깥, Esc, 뒤로 가기로 닫으려고 할 때. 닫을지는 부모가 정한다 */
  onDismiss: () => void;
  children: ReactNode;
}

/** 아래에서 올라온 창 */
export function Sheet({ title, onDismiss, children }: SheetProps) {
  const dialog = useDialog(onDismiss);
  const titleId = useId();

  useDismissOutside(dialog.ref, onDismiss);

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
