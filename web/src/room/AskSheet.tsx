import { Sheet } from '../ui/Sheet';

interface AskSheetProps {
  goal: string;
  pending: boolean;
  onYes: () => void;
  onNo: () => void;
  onClose: () => void;
}

/** 더러운 내 양을 욕조에 넣었을 때 */
export function AskSheet(props: AskSheetProps) {
  const { goal, pending, onYes, onNo, onClose } = props;
  return (
    <Sheet title="오늘 할 일 했어?" onDismiss={onClose}>
      <p className="card-text ask-text">
        오늘의 목표: <b>{goal}</b>
        <br />
        했으면 욕조에서 뽀송하게 씻겨줄 수 있어요
      </p>
      <div className="row">
        <button
          type="button"
          className="button"
          disabled={pending}
          onClick={onNo}
        >
          아직...
        </button>
        <button
          type="button"
          className="button primary"
          disabled={pending}
          onClick={onYes}
        >
          했어!
        </button>
      </div>
    </Sheet>
  );
}
