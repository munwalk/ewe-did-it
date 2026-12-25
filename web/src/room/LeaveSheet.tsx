import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api';
import { reasonOf } from '../ui/reason';
import { Sheet } from '../ui/Sheet';
import { useOnce } from '../ui/useOnce';

/** 방에서 나가기 전에 한 번 더 묻는다. 눈에 띄는 버튼은 "그냥 있기"다 */
export function LeaveSheet(props: { code: string; onClose: () => void }) {
  const { code, onClose } = props;
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [leave, leaving] = useOnce(
    useCallback(async () => {
      setError('');
      try {
        await api.leave(code);
      } catch (cause) {
        setError(reasonOf(cause));
        return;
      }
      await navigate('/', { replace: true });
      return 'done';
    }, [code, navigate]),
  );
  return (
    <Sheet title="방에서 나갈까요?" onDismiss={onClose}>
      <p className="card-text ask-text">
        내 양과 양털, 옷, 배지가 사라지고 되돌릴 수 없어요. 친구에게 떠준 옷은
        친구에게 남아요
      </p>
      {error && (
        <p className="field-note" role="alert" data-error="true">
          {error}
        </p>
      )}
      <div className="row">
        <button
          type="button"
          className="button"
          disabled={leaving}
          onClick={() => void leave()}
        >
          나가기
        </button>
        <button
          type="button"
          className="button primary"
          disabled={leaving}
          onClick={onClose}
        >
          그냥 있기
        </button>
      </div>
    </Sheet>
  );
}
