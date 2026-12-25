import { type FormEvent, useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api';
import { Intro } from '../ui/Intro';
import { countLetters, TextField } from '../ui/TextField';
import { useOnce } from '../ui/useOnce';

export function MakeRoom({ onBack }: { onBack: () => void }) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const [create, pending] = useOnce(
    useCallback(async () => {
      setError('');
      try {
        const room = await api.createRoom(name);
        await navigate(`/r/${room.code}`);
        return 'done';
      } catch (cause) {
        setError((cause as Error).message);
      }
    }, [name, navigate]),
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void create();
  };

  return (
    <Intro title="방 이름을 정해요" art={<Sign text={name.trim()} />}>
      <form onSubmit={submit}>
        <TextField
          label="방 이름"
          max={15}
          value={name}
          onChange={setName}
          placeholder="이번엔 진짜 하는 방"
        />
        <p className="field-note" role="alert" data-error={error !== ''}>
          {error || '팻말에 적혀요. 15자까지'}
        </p>
        <button type="submit" className="button primary" disabled={pending}>
          다음
        </button>
      </form>
      <div className="card-links">
        <button type="button" className="text-button" onClick={onBack}>
          처음으로
        </button>
      </div>
    </Intro>
  );
}

function Sign({ text }: { text: string }) {
  const letters = Math.max(6, countLetters(text));
  return (
    <div className="sign">
      <img src="/objects/sign.webp" alt="" />
      <span
        className="sign-text"
        // 팻말 너비 대비 크기. 긴 이름은 팻말 안에 들어가게 줄인다
        style={{ fontSize: `min(9.5cqw, ${72 / letters}cqw)` }}
      >
        {text}
      </span>
    </div>
  );
}
