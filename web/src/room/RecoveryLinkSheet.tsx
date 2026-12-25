import { useEffect, useRef, useState } from 'react';
import { copyText } from '../ui/copyText';
import { Sheet } from '../ui/Sheet';

interface RecoveryLinkSheetProps {
  link: string;
  onClose: () => void;
}

/** 입장 직후 한 번만 볼 수 있다. 복사하지 않고 닫으려고 하면 한 번 물어본다. */
export function RecoveryLinkSheet({ link, onClose }: RecoveryLinkSheetProps) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const [asking, setAsking] = useState(false);
  const copyButton = useRef<HTMLButtonElement>(null);

  // 창이 열리면 링크가 아니라 복사 버튼에 초점을 둔다
  useEffect(() => copyButton.current?.focus(), []);

  // 탭을 닫거나 새로고침할 때도 브라우저가 물어보게 한다
  useEffect(() => {
    if (copied) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [copied]);

  const markCopied = () => {
    setCopied(true);
    setAsking(false);
  };

  const copy = async () => {
    const ok = await copyText(link);
    setFailed(!ok);
    if (ok) markCopied();
  };

  const close = () => (copied ? onClose() : setAsking(true));

  return (
    <Sheet title="내 양 되찾기 링크" onDismiss={close}>
      <p>
        다른 브라우저나 새 폰에서 내 양을 다시 만나는 열쇠예요. 지금만 볼 수
        있어요.
      </p>
      <div className="secret">
        <p>
          <strong>
            나만 보는 링크예요. 단톡방에 올리면 다른 사람이 내 양을 가져갈 수
            있어요
          </strong>
        </p>
        <input
          readOnly
          aria-label="되찾기 링크"
          value={link}
          onFocus={(event) => event.target.select()}
          onCopy={markCopied}
        />
        <button
          ref={copyButton}
          type="button"
          className="button primary"
          onClick={() => void copy()}
        >
          되찾기 링크 복사
        </button>
        <p role="status">
          {copied && '복사했어요. 나와의 채팅이나 메모에 붙여 두세요'}
          {failed && !copied && '복사가 안 됐어요. 링크를 길게 눌러 복사하세요'}
        </p>
      </div>
      {asking ? (
        <div role="alert" className="ask">
          <p>아직 복사하지 않았어요. 닫으면 이 링크는 다시 볼 수 없어요.</p>
          <div className="row">
            <button type="button" className="button" onClick={onClose}>
              그냥 닫기
            </button>
            <button
              type="button"
              className="button primary"
              onClick={() => setAsking(false)}
            >
              돌아가기
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="button" onClick={close}>
          들판으로 가기
        </button>
      )}
      <p className="hint">친구를 부르는 링크는 들판에 따로 있어요</p>
    </Sheet>
  );
}
