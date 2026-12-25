import { counted } from '../ui/korean';
import { Sheet } from '../ui/Sheet';
import { ShareButton } from '../ui/ShareButton';

export const seatsLeft = (left: number) => `${counted(left, '자리')} 남았어요`;

interface InviteSheetProps {
  code: string;
  roomName: string;
  left: number;
  onClose: () => void;
}

export function InviteSheet(props: InviteSheetProps) {
  const { code, roomName, left, onClose } = props;
  return (
    <Sheet title="친구 부르기" onDismiss={onClose}>
      <p className="card-text">
        {seatsLeft(left)}. 링크를 보내면 바로 들어올 수 있어요
      </p>
      <ShareButton code={code} name={roomName}>
        단톡방에 링크 보내기
      </ShareButton>
    </Sheet>
  );
}
