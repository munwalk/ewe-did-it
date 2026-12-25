import { useCallback, useSyncExternalStore } from 'react';

/** styles.css와 같은 기준이다. 높이 조건은 가로로 눕힌 폰을 뺀다 */
export const PC = '(min-aspect-ratio: 6/5) and (min-height: 500px)';
export const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

export function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (changed: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', changed);
      return () => media.removeEventListener('change', changed);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
  );
}
