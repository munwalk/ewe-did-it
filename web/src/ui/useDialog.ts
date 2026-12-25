import { type SyntheticEvent, useLayoutEffect, useRef } from 'react';

/**
 * 떠 있는 동안 뒤쪽을 막는 창. 화면에서 빼면 닫히고 초점은 원래 있던 곳으로 간다.
 * Esc와 뒤로 가기로 닫으려고 하면 onDismiss를 부르고, 닫을지는 부모가 정한다.
 */
export function useDialog(onDismiss: () => void) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  return {
    ref,
    onCancel: (event: SyntheticEvent) => {
      event.preventDefault();
      onDismiss();
    },
    onClose: () => {
      const dialog = ref.current;
      if (!dialog || dialog.open) return;
      // 브라우저는 cancel을 막아도 두 번째에는 그냥 닫는다. 다시 열고 부모에게 묻는다
      dialog.showModal();
      onDismiss();
    },
  };
}
