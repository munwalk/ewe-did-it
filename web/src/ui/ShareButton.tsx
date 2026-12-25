import { useCallback, useState } from 'react';
import { copyText } from './copyText';
import { useOnce } from './useOnce';

interface ShareButtonProps {
  code: string;
  name: string;
  children: string;
  look?: 'primary' | 'white';
}

/** 방 주소를 보낸다. 되찾기 링크의 토큰은 절대 넣지 않는다 */
export function ShareButton(props: ShareButtonProps) {
  const { code, name, children, look = 'primary' } = props;
  const [result, setResult] = useState<string>();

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
      setResult(
        (await copyText(url))
          ? '링크를 복사했어요'
          : '주소창의 주소를 보내 주세요',
      );
    }, [code, name]),
  );

  return (
    <button
      type="button"
      className={`button ${look}`}
      onClick={() => void share()}
    >
      <span aria-live="polite">{result ?? children}</span>
    </button>
  );
}
