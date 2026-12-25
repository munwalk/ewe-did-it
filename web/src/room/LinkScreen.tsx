import { useState } from 'react';
import type { SheepInfo } from '../sheep/info';
import { copyText } from '../ui/copyText';
import { Intro } from '../ui/Intro';
import { ShareButton } from '../ui/ShareButton';
import { NewSheep } from './JoinScreen';

interface LinkScreenProps {
  code: string;
  roomName: string;
  nickname: string;
  token: string;
  info: SheepInfo;
  onDone: () => void;
}

/** 입장한 직후. 친구를 부르고 되찾기 링크를 챙긴다 */
export function LinkScreen(props: LinkScreenProps) {
  const { code, roomName, nickname, token, info, onDone } = props;
  return (
    <Intro
      title="내 양이 생겼어요"
      art={<NewSheep info={info} name={nickname} />}
    >
      <p className="card-text">
        이제 친구를 불러요. 다섯 명까지 같이 키울 수 있어요
      </p>
      <ShareButton code={code} name={roomName} />
      <button type="button" className="button yellow" onClick={onDone}>
        들판으로 가기
      </button>
      <RecoveryLink link={`${window.location.origin}/r/${code}#key=${token}`} />
    </Intro>
  );
}

function RecoveryLink({ link }: { link: string }) {
  const [result, setResult] = useState<'copied' | 'failed'>();
  return (
    <div className="recovery">
      <p role="status">
        {result === 'copied'
          ? '나만 보는 링크예요. 나와의 채팅에 저장해요'
          : result === 'failed'
            ? '복사가 안 됐어요. 링크를 길게 눌러 복사하세요'
            : '다른 폰에서도 내 양을 쓰려면 이 링크를 저장해요'}
      </p>
      <button
        type="button"
        className="small-button"
        aria-label="되찾기 링크 복사"
        onClick={() =>
          void copyText(link).then((ok) => setResult(ok ? 'copied' : 'failed'))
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
