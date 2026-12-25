import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api, ApiError, type RoomView } from '../api';
import { copyText } from '../ui/copyText';
import { Sheet } from '../ui/Sheet';
import { useOnce } from '../ui/useOnce';
import { JoinSheet } from './JoinSheet';
import { loadSheepInfo, type SheepInfo } from './layout';
import { Meadow } from './Meadow';
import { RecoveryLinkSheet } from './RecoveryLinkSheet';

const MAX_SHEEP = 5;

type OpenSheet =
  | { type: 'join' }
  | { type: 'link'; token: string }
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
      try {
        const { state } = await api.checkin(code);
        setData((current) => current && markCheckedIn(current, state));
      } catch (cause) {
        setNotice((cause as Error).message);
      }
      await load();
    }, [code, load]),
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

  const [invite] = useOnce(
    useCallback(async () => {
      // 토큰이 들어간 되찾기 링크가 아니라 방 주소만 보낸다
      const url = `${window.location.origin}/r/${code}`;
      if (navigator.share) {
        try {
          await navigator.share({ title: roomName, url });
          return;
        } catch (cause) {
          if ((cause as Error).name === 'AbortError') return;
        }
      }
      setNotice(
        (await copyText(url))
          ? '초대 링크를 복사했어요. 단톡방에 붙여 주세요'
          : '복사가 안 됐어요. 주소창의 주소를 보내 주세요',
      );
    }, [code, roomName]),
  );

  const joined = useCallback(
    (token: string) => {
      setSheet({ type: 'link', token });
      void load();
    },
    [load],
  );
  const outdated = useCallback(() => void load(), [load]);
  const closeSheet = () => setSheet(undefined);

  return (
    <main className="screen">
      {data ? (
        <Meadow {...data} />
      ) : (
        <div className="scene">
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
        </div>
      )}

      {data && (
        <div className="actions">
          <p className="notice" role="status">
            {notice}
          </p>
          <div className="row">
            {data.view.me ? (
              <>
                <button
                  type="button"
                  className="button"
                  onClick={() => void invite()}
                >
                  친구 부르기
                </button>
                <button
                  type="button"
                  className="button primary"
                  disabled={checkingIn || data.view.me.checkedInToday}
                  onClick={() => void checkin()}
                >
                  {data.view.me.checkedInToday ? '오늘은 끝!' : '오늘 했어요'}
                </button>
              </>
            ) : data.view.sheep.length >= MAX_SHEEP ? (
              <p className="full">다섯 마리가 다 찼어요. 구경만 할 수 있어요</p>
            ) : (
              <button
                type="button"
                className="button primary"
                onClick={() => setSheet({ type: 'join' })}
              >
                나도 양 넣기
              </button>
            )}
          </div>
        </div>
      )}

      {sheet?.type === 'join' && (
        <JoinSheet
          code={code}
          onJoined={joined}
          onOutdated={outdated}
          onClose={closeSheet}
        />
      )}
      {sheet?.type === 'link' && (
        <RecoveryLinkSheet
          link={`${window.location.origin}/r/${code}#key=${sheet.token}`}
          onClose={closeSheet}
        />
      )}
      {sheet?.type === 'replace' && (
        <Sheet title="지금 양 대신 바꿀까요?" onDismiss={closeSheet}>
          <p>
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
          <p>{sheet.message}</p>
          <div className="row">
            <button type="button" className="button" onClick={closeSheet}>
              닫기
            </button>
            <button
              type="button"
              className="button primary"
              disabled={recovering}
              onClick={() => void recover(sheet.token, false)}
            >
              다시 해보기
            </button>
          </div>
        </Sheet>
      )}
    </main>
  );
}

function markCheckedIn(
  data: { view: RoomView; info: SheepInfo },
  state: RoomView['sheep'][number]['state'],
) {
  const { view } = data;
  if (!view.me) return data;
  const { sheepId } = view.me;
  return {
    ...data,
    view: {
      ...view,
      me: { sheepId, checkedInToday: true },
      sheep: view.sheep.map((sheep) =>
        sheep.id === sheepId ? { ...sheep, state } : sheep,
      ),
    },
  };
}
