import { type ReactNode, useState } from 'react';
import { copyText } from '../ui/copyText';

export const recoveryUrl = (code: string, token: string) =>
  `${window.location.origin}/r/${code}#key=${token}`;

interface RecoveryLinkProps {
  /** 아직 받는 중이면 없다 */
  link?: string;
  children: ReactNode;
}

export function RecoveryLink({ link, children }: RecoveryLinkProps) {
  const [result, setResult] = useState<'copied' | 'failed'>();
  return (
    <div className="recovery">
      <p role="status">
        {result === 'copied'
          ? '나만 보는 링크예요. 나와의 채팅에 저장해요'
          : result === 'failed'
            ? '복사가 안 됐어요. 링크를 길게 눌러 복사하세요'
            : children}
      </p>
      <button
        type="button"
        className="small-button"
        aria-label="되찾기 링크 복사"
        disabled={!link}
        onClick={() =>
          void copyText(link!).then((ok) => setResult(ok ? 'copied' : 'failed'))
        }
      >
        {result === 'copied' ? '복사됨' : '복사'}
      </button>
      {result === 'failed' && (
        <input
          readOnly
          aria-label="되찾기 링크"
          value={link}
          onFocus={(event) => event.target.select()}
        />
      )}
    </div>
  );
}
