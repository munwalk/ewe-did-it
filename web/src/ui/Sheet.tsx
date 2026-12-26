import { type ReactNode, useId } from 'react';
import { useDialog, useDismissOutside } from './useDialog';

interface SheetProps {
  title: string;
  /** 닫기 버튼, 바깥, Esc, 뒤로 가기로 닫으려고 할 때. 닫을지는 부모가 정한다 */
  onDismiss: () => void;
  /** 뒤의 들판을 봐야 해서 어둡게 하지 않는다 */
  clear?: boolean;
  children: ReactNode;
}

/** 아래에서 올라온 창 */
export function Sheet(props: SheetProps) {
  const { title, onDismiss, clear = false, children } = props;
  const dialog = useDialog(onDismiss);
  const titleId = useId();

  useDismissOutside(dialog.ref, onDismiss);

  return (
    <dialog
      {...dialog}
      className="card sheet"
      data-clear={clear}
      aria-labelledby={titleId}
    >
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
