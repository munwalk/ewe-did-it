import { type ReactNode, useEffect, useId, useRef } from 'react';

interface SheetProps {
  title: string;
  /** Esc나 뒤로 가기로 닫으려고 할 때. 닫을지는 부모가 정한다 */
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

  return (
    <dialog
      ref={ref}
      className="sheet"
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
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  );
}
