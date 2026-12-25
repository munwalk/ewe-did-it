import { useCallback, useRef, useState } from 'react';

/**
 * 끝나기 전에 다시 부르면 무시한다.
 * pending은 다음 렌더링에야 버튼에 반영되므로, 그 사이의 클릭은 ref로 막는다.
 * 성공하면 화면이 바뀌는 동작은 'done'을 돌려준다. 그러면 바뀌기 전의 클릭도 막는다.
 */
export function useOnce<Args extends unknown[]>(
  action: (...args: Args) => Promise<void | 'done'>,
) {
  const busy = useRef(false);
  const [pending, setPending] = useState(false);

  const run = useCallback(
    async (...args: Args) => {
      if (busy.current) return;
      busy.current = true;
      setPending(true);
      let result: void | 'done' = undefined;
      try {
        result = await action(...args);
      } finally {
        if (result !== 'done') {
          busy.current = false;
          setPending(false);
        }
      }
    },
    [action],
  );

  return [run, pending] as const;
}
