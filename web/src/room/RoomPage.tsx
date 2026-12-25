import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api, ApiError, type RoomView, type Sheep } from '../api';
import { Meadow } from '../meadow/Meadow';
import { Stage } from '../meadow/stage';
import { loadSheepInfo, type SheepInfo } from '../sheep/info';
import { Sheet } from '../ui/Sheet';
import { useOnce } from '../ui/useOnce';
import { InviteSheet, seatsLeft } from './InviteSheet';
import { JoinScreen } from './JoinScreen';
import { LinkScreen } from './LinkScreen';
import { type MenuItem, MenuSheet } from './MenuSheet';
import { TopBar } from './TopBar';

const MAX_SHEEP = 5;

type OpenSheet =
  | { type: 'menu' }
  | { type: 'invite' }
  | { type: 'replace'; token: string }
  | { type: 'retry'; token: string; message: string };

/** 되찾기 링크의 토큰을 꺼내고 주소창에서 바로 지운다. 어디에도 저장하지 않는다. */
function takeKey(): string | null {
  const { hash, pathname, search } = window.location;
  if (!hash.startsWith('#key=')) return null;
  window.history.replaceState(window.history.state, '', pathname + search);
  return hash.slice('#key='.length);
}

export function RoomPage({ code }: { code: string }) {
  const [data, setData] = useState<{ view: RoomView; info: SheepInfo }>();
  const [loadError, setLoadError] = useState<ApiError>();
  const [sheet, setSheet] = useState<OpenSheet>();
  const [notice, setNotice] = useState('');
  /** 방금 입장했다. 토큰은 링크 화면을 떠나면 버린다 */
  const [newSheep, setNewSheep] = useState<{
    token: string;
    nickname: string;
  }>();
  const [looking, setLooking] = useState(false);
  const [stage] = useState(() => new Stage());
  const lastLoad = useRef(0);

  const load = useCallback(async () => {
    const turn = ++lastLoad.current;
    try {
      const [view, info] = await Promise.all([
        api.getRoom(code),
        loadSheepInfo(),
      ]);
      // 늦게 도착한 예전 응답이 새 응답을 덮지 않게 한다
      if (turn !== lastLoad.current) return;
      setData({ view, info });
      setLoadError(undefined);
    } catch (cause) {
      if (turn !== lastLoad.current) return;
      setLoadError(
        cause instanceof ApiError
          ? cause
          : new ApiError('NETWORK', '들판을 불러오지 못했어요'),
      );
    }
  }, [code]);

  const [recover, recovering] = useOnce(
    useCallback(
      async (token: string, replace: boolean) => {
        try {
          await api.recover(code, token, replace);
          setSheet(undefined);
          setNotice('내 양을 되찾았어요');
        } catch (cause) {
          const { code: reason, message } = cause as ApiError;
          if (reason === 'HAS_OTHER_SHEEP') {
            setSheet({ type: 'replace', token });
          } else if (
            ['NETWORK', 'SERVER_ERROR', 'TOO_MANY_REQUESTS'].includes(reason)
          ) {
            setSheet({ type: 'retry', token, message });
          } else {
            setSheet(undefined);
            setNotice(message);
          }
        }
        // 기다리면 그 사이에 연 되찾기 링크가 무시된다
        void load();
      },
      [code, load],
    ),
  );

  useEffect(() => {
    const enter = () => {
      const token = takeKey();
      if (token) void recover(token, false);
      return token !== null;
    };
    // oxlint-disable-next-line react/set-state-in-effect -- 서버 응답이 온 뒤에 바뀐다
    if (!enter()) void load();

    // 자정이 지났을 수 있으니 돌아올 때마다 새로 불러온다
    const refresh = () => {
      if (document.visibilityState === 'visible') void load();
    };
    // 이미 방을 보고 있는 탭에 되찾기 링크를 붙여 넣은 경우
    window.addEventListener('hashchange', enter);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('hashchange', enter);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load, recover]);

  const [checkin, checkingIn] = useOnce(
    useCallback(async () => {
      setNotice('');
      const mark = (change: Partial<Sheep>) =>
        setData(
          (current) =>
            current && { ...current, view: changeMine(current.view, change) },
        );
      try {
        const { state } = await api.checkin(code);
        mark({ checkedInToday: true });
        // 다 모인 다음에 뽀송해지는 걸 보여준다
        await stage.gatherAround();
        mark({ state });
        stage.cheer();
      } catch (cause) {
        setNotice((cause as Error).message);
      }
      await load();
    }, [code, load, stage]),
  );

  const roomName = data?.view.room.name;
  useEffect(() => {
    document.title = roomName ? `${roomName} | 우리 양떼` : '우리 양떼';
  }, [roomName]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const joined = useCallback(
    (token: string, nickname: string) => {
      setNewSheep({ token, nickname });
      void load();
    },
    [load],
  );
  const outdated = useCallback(() => void load(), [load]);
  const closeSheet = () => setSheet(undefined);

  const dialogs = (
    <>
      {sheet?.type === 'replace' && (
        <Sheet title="지금 양 대신 바꿀까요?" onDismiss={closeSheet}>
          <p className="card-text">
            이 브라우저에는 이 방의 다른 양이 있어요. 바꾸면 지금 양은 그 양의
            되찾기 링크로만 다시 만날 수 있어요.
          </p>
          <div className="row">
            <button type="button" className="button" onClick={closeSheet}>
              그대로 둘게요
            </button>
            <button
              type="button"
              className="button primary"
              disabled={recovering}
              onClick={() => void recover(sheet.token, true)}
            >
              바꿀게요
            </button>
          </div>
        </Sheet>
      )}
      {sheet?.type === 'retry' && (
        <Sheet title="아직 양을 못 되찾았어요" onDismiss={closeSheet}>
          <p className="card-text">{sheet.message}</p>
          <button
            type="button"
            className="button primary"
            disabled={recovering}
            onClick={() => void recover(sheet.token, false)}
          >
            다시 해보기
          </button>
        </Sheet>
      )}
    </>
  );

  if (!data) {
    return (
      <main className="screen">
        <div className="scene" />
        <div className="message">
          {loadError ? (
            <>
              <h1>{loadError.message}</h1>
              {loadError.code === 'ROOM_NOT_FOUND' ? (
                <Link className="button primary" to="/">
                  첫 화면으로 가기
                </Link>
              ) : (
                <button
                  type="button"
                  className="button primary"
                  onClick={() => void load()}
                >
                  다시 불러오기
                </button>
              )}
            </>
          ) : (
            <p>양들을 부르는 중이에요</p>
          )}
        </div>
        {dialogs}
      </main>
    );
  }

  const { view, info } = data;
  const left = MAX_SHEEP - view.sheep.length;

  if (newSheep) {
    return (
      <LinkScreen
        code={code}
        roomName={view.room.name}
        info={info}
        {...newSheep}
        onDone={() => setNewSheep(undefined)}
      />
    );
  }

  if (!view.me && left > 0 && !looking) {
    return (
      <>
        <JoinScreen
          code={code}
          info={info}
          onJoined={joined}
          onOutdated={outdated}
          onLook={() => setLooking(true)}
        />
        <Notice text={notice} />
        {dialogs}
      </>
    );
  }

  const menu: MenuItem[] = [];
  if (left > 0) {
    menu.push({
      name: '친구 부르기',
      note: seatsLeft(left),
      image: '/objects/sign.webp',
      onOpen: () => setSheet({ type: 'invite' }),
    });
  }

  return (
    <main className="screen meadow">
      <Meadow stage={stage} info={info} view={view} />
      <TopBar
        stage={stage}
        view={view}
        onMenu={menu.length > 0 ? () => setSheet({ type: 'menu' }) : undefined}
      />
      <div className="actions">
        {view.me ? (
          <button
            type="button"
            className="button primary"
            disabled={checkingIn || view.me.checkedInToday}
            data-done={view.me.checkedInToday}
            onClick={() => void checkin()}
          >
            {view.me.checkedInToday ? '오늘은 끝!' : '오늘 했어요'}
          </button>
        ) : left > 0 ? (
          <button
            type="button"
            className="button primary"
            onClick={() => setLooking(false)}
          >
            나도 양 넣기
          </button>
        ) : (
          <p className="full">다섯 마리가 다 찼어요. 구경만 할 수 있어요</p>
        )}
      </div>
      <Notice text={notice} />
      {sheet?.type === 'menu' && (
        <MenuSheet items={menu} onClose={closeSheet} />
      )}
      {sheet?.type === 'invite' && (
        <InviteSheet
          code={code}
          roomName={view.room.name}
          left={left}
          onClose={closeSheet}
        />
      )}
      {dialogs}
    </main>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <p className="notice" role="status">
      {text}
    </p>
  );
}

/** 내 양을 고친다. 서버 응답을 기다리지 않고 화면을 먼저 바꿀 때 쓴다 */
function changeMine(view: RoomView, change: Partial<Sheep>): RoomView {
  const { me } = view;
  if (!me) return view;
  return {
    ...view,
    me: { ...me, checkedInToday: change.checkedInToday ?? me.checkedInToday },
    sheep: view.sheep.map((sheep) =>
      sheep.id === me.sheepId ? { ...sheep, ...change } : sheep,
    ),
  };
}
