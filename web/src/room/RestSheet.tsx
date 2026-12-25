import { who } from '../ui/korean';
import { Sheet } from '../ui/Sheet';

interface RestSheetProps {
  nickname: string;
  days: number;
  pending: boolean;
  onRest: () => void;
  /** 설정으로 돌아간다 */
  onWait: () => void;
  onClose: () => void;
}

/** 오래 안 온 친구의 양을 쉬게 할지 묻는다 */
export function RestSheet(props: RestSheetProps) {
  const { nickname, days, pending, onRest, onWait, onClose } = props;
  return (
    <Sheet title={`${nickname} 양을 쉬게 할까요?`} onDismiss={onClose}>
      <p className="card-text ask-text">
        {days}일째 안 왔어요. 쉬게 하면 자리가 하나 비어요. {who(nickname)}{' '}
        돌아오면 양도 그대로 돌아와요
      </p>
      <div className="row">
        <button
          type="button"
          className="button"
          disabled={pending}
          onClick={onWait}
        >
          기다리기
        </button>
        <button
          type="button"
          className="button primary"
          disabled={pending}
          onClick={onRest}
        >
          쉬게 하기
        </button>
      </div>
    </Sheet>
  );
}
