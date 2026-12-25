import { useCallback, useState } from 'react';
import { copyText } from './copyText';
import { useOnce } from './useOnce';

/** 방 주소를 보낸다. 되찾기 링크의 토큰은 절대 넣지 않는다 */
export function ShareButton({ code, name }: { code: string; name: string }) {
  const [label, setLabel] = useState('단톡방에 링크 보내기');

  const [share] = useOnce(
    useCallback(async () => {
      const url = `${window.location.origin}/r/${code}`;
      if (navigator.share) {
        try {
          await navigator.share({ title: name, url });
          return;
        } catch (cause) {
          if ((cause as Error).name === 'AbortError') return;
        }
      }
      setLabel(
        (await copyText(url))
          ? '링크를 복사했어요'
          : '주소창의 주소를 보내 주세요',
      );
    }, [code, name]),
  );

  return (
    <button
      type="button"
      className="button primary"
      onClick={() => void share()}
    >
      <span role="status">{label}</span>
    </button>
  );
}
