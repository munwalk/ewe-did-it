import { type FormEvent, useCallback, useState } from 'react';
import { api, ApiError } from '../api';
import { Sheet } from '../ui/Sheet';
import { TextField } from '../ui/TextField';
import { useOnce } from '../ui/useOnce';

interface JoinSheetProps {
  code: string;
  onJoined: (token: string) => void;
  /** 그새 방이 찼거나 다른 탭에서 이미 입장했을 때 */
  onOutdated: () => void;
  onClose: () => void;
}

export function JoinSheet(props: JoinSheetProps) {
  const { code, onJoined, onOutdated, onClose } = props;
  const [nickname, setNickname] = useState('');
  const [goal, setGoal] = useState('');
  const [error, setError] = useState('');
  const [showHelp, setShowHelp] = useState(false);

  const [join, pending] = useOnce(
    useCallback(async () => {
      setError('');
      try {
        onJoined((await api.join(code, { nickname, goal })).token);
        return 'done';
      } catch (cause) {
        const { code: reason, message } = cause as ApiError;
        setError(message);
        if (reason === 'ROOM_FULL' || reason === 'ALREADY_JOINED') onOutdated();
      }
    }, [code, nickname, goal, onJoined, onOutdated]),
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void join();
  };

  return (
    <Sheet title="내 양을 넣어요" onDismiss={onClose}>
      <form onSubmit={submit}>
        <TextField
          label="닉네임"
          max={10}
          value={nickname}
          onChange={setNickname}
          placeholder="지은"
        />
        <TextField
          label="매일 할 목표"
          max={7}
          value={goal}
          onChange={setGoal}
          placeholder="책 10쪽"
        />
        <p className="error" role="alert">
          {error}
        </p>
        <div className="row">
          <button type="button" className="button" onClick={onClose}>
            닫기
          </button>
          <button type="submit" className="button primary" disabled={pending}>
            양 넣기
          </button>
        </div>
      </form>
      <div className="help">
        <button
          type="button"
          className="text-button"
          aria-expanded={showHelp}
          onClick={() => setShowHelp((shown) => !shown)}
        >
          이미 양이 있어요
        </button>
        {showHelp && (
          <p>처음 들어온 브라우저로 열거나 되찾기 링크로 들어오세요</p>
        )}
      </div>
    </Sheet>
  );
}
