import {
  type CSSProperties,
  type FormEvent,
  useCallback,
  useEffect,
  useState,
} from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api';
import { Sheet } from '../ui/Sheet';
import { TextField } from '../ui/TextField';
import { useOnce } from '../ui/useOnce';

const item = (state: string, name: string) => `/items/${state}/${name}.webp`;

/** 시안 05의 양들. 위치는 폰 너비 띠 대비 %이고(wide는 PC용), 그림은 겹치는 순서대로다 */
const HOME_SHEEP = [
  {
    style: {
      '--left': '16.5%',
      '--top': '27.4%',
      '--width': '35%',
      '--wide-left': '4.2%',
      '--wide-top': '33.5%',
      '--wide-width': '42%',
    } as CSSProperties,
    walk: true,
    layers: ['/sheep/walk24_dusty.webp', item('walk24', 'hat_green')],
  },
  {
    style: {
      '--left': '-3%',
      '--top': '41.2%',
      '--width': '61%',
      '--wide-left': '-72.5%',
      '--wide-top': '40.6%',
      '--wide-width': '74%',
    } as CSSProperties,
    layers: ['/sheep/sheep_fluffy.webp', item('fluffy', 'scarf_navy')],
  },
  {
    style: {
      '--left': '51%',
      '--top': '38.2%',
      '--width': '53.5%',
      '--wide-left': '99.7%',
      '--wide-top': '40.6%',
      '--wide-width': '66%',
    } as CSSProperties,
    layers: ['/sheep/sheep_dirty.webp'],
  },
  {
    style: {
      '--left': '33%',
      '--top': '57%',
      '--width': '60%',
      '--wide-left': '33.5%',
      '--wide-top': '48.1%',
      '--wide-width': '74%',
    } as CSSProperties,
    layers: [
      '/sheep/sheep_sulky.webp',
      item('sulky', 'socks_mustard'),
      item('sulky', 'hat_mustard'),
    ],
  },
];

export function HomePage() {
  const [naming, setNaming] = useState(false);

  useEffect(() => {
    document.title = '우리 양떼';
  }, []);

  return (
    <main className="screen">
      <div className="scene">
        {HOME_SHEEP.map(({ style, walk, layers }) => (
          <div key={layers[0]} className="home-sheep" style={style}>
            {layers.map((src) => (
              <div
                key={src}
                className={walk ? 'layer walk' : 'layer'}
                style={{ backgroundImage: `url(${src})` }}
              />
            ))}
          </div>
        ))}
        <header className="home-title">
          <h1>우리 양떼</h1>
          <p>안 지키면 내 양만 꼬질꼬질해진다</p>
        </header>
      </div>
      <div className="actions home-actions">
        <button
          type="button"
          className="button primary"
          onClick={() => setNaming(true)}
        >
          양떼 방 만들기
        </button>
        <p>가입 없이 링크만 보내면 끝</p>
      </div>
      {naming && <CreateRoomSheet onClose={() => setNaming(false)} />}
    </main>
  );
}

function CreateRoomSheet({ onClose }: { onClose: () => void }) {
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
    <Sheet title="어떤 방이에요?" onDismiss={onClose}>
      <form onSubmit={submit}>
        <TextField
          label="방 이름"
          max={15}
          value={name}
          onChange={setName}
          placeholder="이번엔 진짜 하는 방"
        />
        <p className="error" role="alert">
          {error}
        </p>
        <div className="row">
          <button type="button" className="button" onClick={onClose}>
            닫기
          </button>
          <button type="submit" className="button primary" disabled={pending}>
            만들기
          </button>
        </div>
      </form>
    </Sheet>
  );
}
