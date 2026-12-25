import { type FormEvent, useCallback, useState } from 'react';
import { api, ApiError } from '../api';
import type { SheepInfo } from '../sheep/info';
import { SheepSprite } from '../sheep/SheepSprite';
import { Intro } from '../ui/Intro';
import { TextField } from '../ui/TextField';
import { useOnce } from '../ui/useOnce';
import { dayNote, DayPicker } from './DayPicker';
import { EVERY_DAY } from './days';

interface JoinScreenProps {
  code: string;
  info: SheepInfo;
  onJoined: (token: string, nickname: string) => void;
  /** 그새 방이 찼거나 다른 탭에서 이미 입장했을 때 */
  onOutdated: () => void;
  onLook: () => void;
}

export function JoinScreen(props: JoinScreenProps) {
  const { code, info, onJoined, onOutdated, onLook } = props;
  const [nickname, setNickname] = useState('');
  const [goal, setGoal] = useState('');
  const [days, setDays] = useState(EVERY_DAY);
  const [error, setError] = useState('');
  const [showHelp, setShowHelp] = useState(false);

  const [join, pending] = useOnce(
    useCallback(async () => {
      setError('');
      try {
        const { token } = await api.join(code, { nickname, goal, days });
        onJoined(token, nickname.trim());
        return 'done';
      } catch (cause) {
        const { code: reason, message } = cause as ApiError;
        setError(message);
        if (reason === 'ROOM_FULL' || reason === 'ALREADY_JOINED') onOutdated();
      }
    }, [code, nickname, goal, days, onJoined, onOutdated]),
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void join();
  };

  return (
    <Intro
      title="내 양을 만들어요"
      art={<NewSheep info={info} name={nickname.trim()} />}
    >
      <form onSubmit={submit}>
        <TextField
          label="이름"
          max={10}
          value={nickname}
          onChange={setNickname}
          placeholder="지은"
        />
        <TextField
          label="목표"
          max={7}
          value={goal}
          onChange={setGoal}
          placeholder="책 10쪽"
        />
        <DayPicker days={days} onChange={setDays} />
        <p className="field-note" role="alert" data-error={error !== ''}>
          {error || dayNote(days)}
        </p>
        <button type="submit" className="button primary" disabled={pending}>
          양 데려오기
        </button>
      </form>
      <div className="card-links">
        <button
          type="button"
          className="text-button"
          aria-expanded={showHelp}
          onClick={() => setShowHelp((shown) => !shown)}
        >
          이미 양이 있어요
        </button>
        <button type="button" className="text-button" onClick={onLook}>
          구경만 할래요
        </button>
      </div>
      {showHelp && (
        <p className="help">
          처음 들어온 브라우저로 열거나 되찾기 링크로 들어오세요
        </p>
      )}
    </Intro>
  );
}

export function NewSheep({ info, name }: { info: SheepInfo; name: string }) {
  return (
    <div className="new-sheep">
      <SheepSprite state="fluffy" name={name} tag={info.tag} />
    </div>
  );
}
