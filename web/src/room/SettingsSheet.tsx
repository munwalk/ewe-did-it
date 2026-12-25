import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { api, type SavedProfile, type Sheep } from '../api';
import { Sheet } from '../ui/Sheet';
import { TextField } from '../ui/TextField';
import { useOnce } from '../ui/useOnce';
import { dayNote, DayPicker } from './DayPicker';
import { RecoveryLink, recoveryUrl } from './RecoveryLink';

interface SettingsSheetProps {
  code: string;
  sheep: Sheep;
  /** 쉬게 할 수 있는 친구 */
  away: { sheepId: string; nickname: string; days: number }[];
  onSaved: (saved: SavedProfile) => void;
  onRest: (sheepId: string) => void;
  onLeave: () => void;
  onClose: () => void;
}

export function SettingsSheet(props: SettingsSheetProps) {
  const { code, sheep, away, onSaved, onRest, onLeave, onClose } = props;
  const [nickname, setNickname] = useState(sheep.nickname);
  const [goal, setGoal] = useState(sheep.goal);
  const [days, setDays] = useState(sheep.days);
  const [error, setError] = useState('');
  const [link, setLink] = useState<string>();

  // 누른 다음에 받으면 아이폰이 복사를 막아서 미리 받아둔다
  useEffect(() => {
    let closed = false;
    api.recovery(code).then(
      ({ token }) => {
        if (!closed) setLink(recoveryUrl(code, token));
      },
      // 못 받으면 복사 버튼이 꺼진 채로 남는다
      () => {},
    );
    return () => {
      closed = true;
    };
  }, [code]);

  const [save, saving] = useOnce(
    useCallback(async () => {
      setError('');
      if (
        nickname === sheep.nickname &&
        goal === sheep.goal &&
        days === sheep.days
      ) {
        onClose();
        return;
      }
      try {
        onSaved(await api.updateMe(code, { nickname, goal, days }));
      } catch (cause) {
        setError((cause as Error).message);
      }
    }, [code, sheep, nickname, goal, days, onSaved, onClose]),
  );

  return (
    <Sheet title="설정" onDismiss={onClose}>
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void save();
        }}
      >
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
        <p
          className="field-note settings-note"
          role="alert"
          data-error={error !== ''}
        >
          {error || dayNote(days)}
        </p>
        <RecoveryLink link={link}>
          <b>내 양 되찾기 링크</b>
          <br />
          다른 폰에서 열면 내 양이 따라와요
        </RecoveryLink>
        {away.length > 0 && (
          <ul className="away-friends">
            {away.map(({ sheepId, nickname: friend, days }, i) => (
              <li key={sheepId}>
                <span>
                  {i === 0 && <b>오래 안 온 친구</b>}
                  {friend}, {days}일째 안 왔어요
                </span>
                <button
                  type="button"
                  className="small-button"
                  aria-label={`${friend} 양 쉬게 하기`}
                  onClick={() => onRest(sheepId)}
                >
                  쉬게 하기
                </button>
              </li>
            ))}
          </ul>
        )}
        <button type="submit" className="button primary" disabled={saving}>
          저장
        </button>
      </form>
      <div className="card-links">
        <button type="button" className="text-button leave" onClick={onLeave}>
          방에서 나가기
        </button>
      </div>
    </Sheet>
  );
}
