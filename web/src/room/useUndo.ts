import { useCallback, useEffect, useState } from 'react';

const UNDO_MS = 5000;

/** "취소"를 보여줄 5초를 잰다 */
export function useUndo() {
  const [undoable, setUndoable] = useState(false);
  useEffect(() => {
    if (!undoable) return;
    const timer = setTimeout(() => setUndoable(false), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undoable]);

  const start = useCallback(() => setUndoable(true), []);
  const stop = useCallback(() => setUndoable(false), []);
  return { undoable, start, stop };
}
