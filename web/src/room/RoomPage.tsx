import { useCallback, useEffect, useState } from 'react';
import { api, type ApiError } from '../api';
import { rememberRoom } from '../home/recentRooms';
import { Stage } from '../meadow/stage';
import { Backdrop } from '../season/Backdrop';
import { Sheet } from '../ui/Sheet';
import { useOnce } from '../ui/useOnce';
import { JoinScreen } from './JoinScreen';
import { LinkScreen } from './LinkScreen';
import { MeadowScreen } from './MeadowScreen';
import { NoSeatScreen, RenameScreen } from './RestingScreen';
import { FullScreen, LostScreen, TroubleScreen } from './ProblemScreen';
import { useRoom } from './useRoom';

const MAX_SHEEP = 5;
/** 새 친구가 들어왔는지 보는 간격. 끊겼으면 더 자주 본다 */
const REFRESH_MS = 30_000;
const RETRY_MS = 5000;

type OpenSheet =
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
  const [sheet, setSheet] = useState<OpenSheet>();
  const [notice, setNotice] = useState('');
  /** 방금 입장했다. 토큰은 링크 화면을 떠나면 버린다 */
  const [newSheep, setNewSheep] = useState<{
    token: string;
    nickname: string;
  }>();
  const [looking, setLooking] = useState(false);
  const [stage] = useState(() => new Stage());
  const room = useRoom(code, stage);
  const { data, error: loadError, load } = room;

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
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    return () => {
      window.removeEventListener('hashchange', enter);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', refresh);
    };
  }, [load, recover]);

  useEffect(() => {
    if (loadError?.code === 'ROOM_NOT_FOUND') return;
    const timer = setInterval(
      () => {
        if (document.visibilityState === 'visible') void load();
      },
      loadError ? RETRY_MS : REFRESH_MS,
    );
    return () => clearInterval(timer);
  }, [load, loadError]);

  const roomName = data?.view.room.name;
  useEffect(() => {
    document.title = roomName ? `${roomName} | 우리 양떼` : '우리 양떼';
  }, [roomName]);

  const joinedHere = data?.view.me != null;
  useEffect(() => {
    if (joinedHere) rememberRoom(code);
  }, [code, joinedHere]);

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
      <>
        {!loadError ? (
          <main className="screen">
            <div className="scene">
              <Backdrop />
            </div>
            <p className="message">양들을 부르는 중이에요</p>
          </main>
        ) : loadError.code === 'ROOM_NOT_FOUND' ? (
          <LostScreen />
        ) : (
          <TroubleScreen onRetry={() => void load()} />
        )}
        {dialogs}
      </>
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

  if (view.resting) {
    return (
      <>
        {view.resting.reason === 'ROOM_FULL' ? (
          <NoSeatScreen onRetry={outdated} />
        ) : (
          <RenameScreen code={code} info={info} onDone={outdated} />
        )}
        {dialogs}
      </>
    );
  }

  if (!view.me && !looking) {
    if (left <= 0) {
      return (
        <>
          <FullScreen />
          <p className="notice notice-top" role="status">
            {notice}
          </p>
          {dialogs}
        </>
      );
    }
    return (
      <>
        <JoinScreen
          code={code}
          info={info}
          onJoined={joined}
          onOutdated={outdated}
          onLook={() => setLooking(true)}
        />
        <p className="notice" role="status">
          {notice}
        </p>
        {dialogs}
      </>
    );
  }

  return (
    <MeadowScreen
      code={code}
      data={data}
      room={room}
      stage={stage}
      left={left}
      offline={loadError !== undefined}
      notice={notice}
      onNotice={setNotice}
      onJoin={() => setLooking(false)}
    >
      {dialogs}
    </MeadowScreen>
  );
}
