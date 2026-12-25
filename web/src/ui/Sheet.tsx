import { type ReactNode, useEffect, useId, useRef } from 'react';

interface SheetProps {
  title: string;
  /** 닫기 버튼, 바깥, Esc, 뒤로 가기로 닫으려고 할 때. 닫을지는 부모가 정한다 */
  onDismiss: () => void;
  children: ReactNode;
}

/** 아래에서 올라온 창. 화면에서 빼면 닫힌다. */
export function Sheet({ title, onDismiss, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  useEffect(() => {
    const dialog = ref.current!;
    const dismissOutside = (event: MouseEvent) => {
      // 바깥을 눌러도 창의 안쪽 여백을 눌러도 target은 창이라 좌표로 가른다
      if (event.target !== dialog || event.detail === 0) return;
      const { left, right, top, bottom } = dialog.getBoundingClientRect();
      const { clientX: x, clientY: y } = event;
      if (x < left || x > right || y < top || y > bottom) onDismiss();
    };
    dialog.addEventListener('click', dismissOutside);
    return () => dialog.removeEventListener('click', dismissOutside);
  }, [onDismiss]);

  return (
    <dialog
      ref={ref}
      className="card sheet"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
      onClose={() => {
        // 브라우저는 cancel을 막아도 두 번째에는 그냥 닫는다. 다시 열고 부모에게 묻는다
        ref.current?.showModal();
        onDismiss();
      }}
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
