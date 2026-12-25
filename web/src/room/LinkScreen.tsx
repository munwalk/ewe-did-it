import type { SheepInfo } from '../sheep/info';
import { Intro } from '../ui/Intro';
import { ShareButton } from '../ui/ShareButton';
import { NewSheep } from './JoinScreen';
import { RecoveryLink, recoveryUrl } from './RecoveryLink';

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
      <ShareButton code={code} name={roomName}>
        단톡방에 링크 보내기
      </ShareButton>
      <button type="button" className="button yellow" onClick={onDone}>
        들판으로 가기
      </button>
      <RecoveryLink link={recoveryUrl(code, token)}>
        다른 폰에서도 내 양을 쓰려면 이 링크를 저장해요
      </RecoveryLink>
    </Intro>
  );
}
