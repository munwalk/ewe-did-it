import { type FormEvent, useCallback, useState } from 'react';
import { Link } from 'react-router';
import { api, type ApiError } from '../api';
import type { SheepInfo } from '../sheep/info';
import { Intro } from '../ui/Intro';
import { TextField } from '../ui/TextField';
import { useOnce } from '../ui/useOnce';
import { NewSheep } from './JoinScreen';
import { ALONE, ProblemScreen } from './ProblemScreen';

/** 쉬던 양의 주인이 왔는데 자리가 다 찼을 때. 자리가 나면 저절로 들판이 열린다 */
export const NoSeatScreen = ({ onRetry }: { onRetry: () => void }) => (
  <ProblemScreen
    sheep={ALONE}
    say={{ text: '조금만 기다려줘', x: 190, y: 240 }}
    title="지금은 자리가 없어요"
    text="자리가 나면 양이 그대로 돌아와요"
  >
    <button type="button" className="button primary" onClick={onRetry}>
      다시 해보기
    </button>
    <Link className="button yellow" to="/">
      첫 화면으로
    </Link>
  </ProblemScreen>
);

interface RenameScreenProps {
  code: string;
  info: SheepInfo;
  /** 돌아왔거나, 그새 자리가 찼을 때 */
  onDone: () => void;
}

/** 쉬는 동안 같은 이름이 생겼을 때. 이름만 새로 정하고 나머지는 그대로다 */
export function RenameScreen({ code, info, onDone }: RenameScreenProps) {
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState('');
  const [comeBack, pending] = useOnce(
    useCallback(async () => {
      setError('');
      try {
        await api.comeBack(code, nickname);
        onDone();
      } catch (cause) {
        const { code: reason, message } = cause as ApiError;
        setError(message);
        if (reason === 'ROOM_FULL') onDone();
      }
    }, [code, nickname, onDone]),
  );
  return (
    <Intro
      title="이름만 새로 정해요"
      art={<NewSheep info={info} name={nickname.trim()} />}
    >
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void comeBack();
        }}
      >
        <TextField
          label="이름"
          max={10}
          value={nickname}
          onChange={setNickname}
          placeholder="지은"
        />
        <p className="field-note" role="alert" data-error={error !== ''}>
          {error || '쉬는 동안 같은 이름의 친구가 왔어요. 양은 그대로예요'}
        </p>
        <button type="submit" className="button primary" disabled={pending}>
          들판으로 돌아가기
        </button>
      </form>
    </Intro>
  );
}
