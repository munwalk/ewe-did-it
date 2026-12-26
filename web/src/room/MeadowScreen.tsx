import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  api,
  type ApiError,
  type BadgeKey,
  type RoomView,
  type SavedProfile,
  type Sheep,
  type SheepState,
} from '../api';
import { MedalPopup } from '../badges/MedalPopup';
import { useNewMedals } from '../badges/useNewMedals';
import { usePlays } from '../badges/usePlays';
import { BathScreen, type Bather } from '../bath/BathScreen';
import { openedColors } from '../hut/closet';
import { HutScreen, type HutTab } from '../hut/HutScreen';
import { Meadow } from '../meadow/Meadow';
import type { ThingKind } from '../meadow/geometry';
import type { Stage } from '../meadow/stage';
import type { ThingMenu } from '../meadow/Things';
import { albumNote, isAlbumNew, markAlbumOpened } from '../records/album';
import { AlbumScreen } from '../records/AlbumScreen';
import { RecordSheet, type RecordTab } from '../records/RecordSheet';
import { isNewMatching } from '../sheep/sprites';
import { PhotoPopup } from '../photo/PhotoPopup';
import { AlbumIcon, CameraIcon, GearIcon } from '../ui/icons';
import { counted, who } from '../ui/korean';
import { isTrouble, reasonOf } from '../ui/reason';
import { ShareButton } from '../ui/ShareButton';
import { PC, useMedia } from '../ui/useMedia';
import { useOnce } from '../ui/useOnce';
import { AskSheet } from './AskSheet';
import { CheckinButton } from './CheckinButton';
import { countToday, isTogether } from './headText';
import { InviteSheet, seatsLeft } from './InviteSheet';
import { LeaveSheet } from './LeaveSheet';
import { type MenuItem, MenuSheet } from './MenuSheet';
import { NewsSheet } from './NewsSheet';
import { RestSheet } from './RestSheet';
import { seatOrder } from './seatOrder';
import { SettingsSheet } from './SettingsSheet';
import { TopBar } from './TopBar';
import { TubSheet } from './TubSheet';
import { useParty } from './useParty';
import type { Room, RoomData } from './useRoom';
import { useUndo } from './useUndo';

type OpenSheet =
  | 'menu'
  | 'invite'
  | 'news'
  | 'settings'
  | 'ask'
  | 'tub'
  | 'records'
  | 'photo'
  | 'rest'
  | 'leave';

interface MeadowScreenProps {
  code: string;
  data: RoomData;
  room: Room;
  stage: Stage;
  /** 남은 자리 */
  left: number;
  /** 방 정보를 다시 받지 못하고 있다 */
  offline: boolean;
  /** 버튼 위에 잠깐 보여줄 글 */
  notice: string;
  onNotice: (text: string) => void;
  /** 구경하던 사람이 양을 넣으려고 할 때 */
  onJoin: () => void;
  children: ReactNode;
}

export function MeadowScreen(props: MeadowScreenProps) {
  const { code, data, room, stage, left, offline, notice } = props;
  const { onNotice, onJoin, children } = props;
  const { view, info } = data;
  const { load, change, setAway } = room;
  const { me } = view;
  const mySheep = view.sheep.find(({ id }) => id === me?.sheepId);
  const [sheet, setSheet] = useState<OpenSheet>();
  const [bather, setBather] = useState<Bather>();
  const pc = useMedia(PC);
  const closeSheet = useCallback(() => setSheet(undefined), []);

  const [hut, setHut] = useState<HutTab>();

  const covered = bather !== undefined || hut !== undefined;
  useEffect(() => setAway(covered), [setAway, covered]);

  const [badge, setBadge] = useState<BadgeKey>('checkin');
  const [recordTab, setRecordTab] = useState<RecordTab>('stamps');
  usePlays(code, stage, me !== null, view.today, load);

  /** 내 양이면 했는지 먼저 묻는다 */
  const putInTub = useCallback(
    (id: string) => {
      const sheep = view.sheep.find((one) => one.id === id);
      if (!sheep) return;
      const mine = id === me?.sheepId;
      setSheet(mine ? 'ask' : undefined);
      if (!mine) setBather({ ...sheep, mine });
    },
    [view, me],
  );

  useEffect(() => {
    stage.whenBrought((id, thing) => {
      if (thing === 'tub') putInTub(id);
      // 제자리로 돌아가는 걸 잠깐 보여준다
      else setTimeout(() => setHut('wear'), 300);
    });
  }, [stage, putInTub]);

  const { undoable, start: startUndo, stop: stopUndo } = useUndo();
  const [cheering, setCheering] = useState(false);
  /** 축하를 시작한 횟수. 취소하면 올려서 하던 축하를 그만둔다 */
  const cheers = useRef(0);

  /** 다 모인 다음에 뽀송해지는 걸 보여준다 */
  const celebrate = useCallback(
    async (state: SheepState) => {
      const mine = ++cheers.current;
      setCheering(true);
      await stage.gatherAround();
      if (mine !== cheers.current) return;
      change((now) => changeMine(now, { state }));
      stage.cheer();
      await load();
      if (mine === cheers.current) setCheering(false);
    },
    [stage, change, load],
  );

  const [checkin, checkingIn] = useOnce(
    useCallback(async () => {
      onNotice('');
      // 나중에 몰래 보내지 않는다. 그 사이에 날짜가 바뀔 수 있다
      if (offline) {
        stage.notYet();
        void load();
        return;
      }
      try {
        const { state } = await api.checkin(code);
        change((now) =>
          changeMine(now, { checkedInToday: true, restingToday: false }),
        );
        startUndo();
        // 기다리지 않아야 축하하는 동안에도 취소하고 다시 누를 수 있다
        void celebrate(state);
        return;
      } catch (cause) {
        if (isTrouble(cause)) stage.notYet();
        else onNotice(reasonOf(cause));
      }
      await load();
    }, [code, offline, load, change, stage, onNotice, startUndo, celebrate]),
  );

  /** 했다고 하면 그때 인증한다. 욕탕에서 그만둬도 인증은 된 것이다 */
  const [checkinInBath, asking] = useOnce(
    useCallback(async () => {
      if (!mySheep) return;
      stopUndo();
      try {
        const { state } = await api.checkin(code, true);
        setBather({ ...mySheep, mine: true });
        change((now) =>
          changeMine(now, {
            state,
            checkedInToday: true,
            restingToday: false,
          }),
        );
      } catch (cause) {
        onNotice(reasonOf(cause));
        void load();
      }
      setSheet(undefined);
    }, [code, mySheep, change, load, onNotice, stopUndo]),
  );

  /** 늦었을 때 먼저 씻겨준 친구의 이름 */
  const washedFirst = useRef<string>(undefined);
  const cleanUp = useCallback(async () => {
    if (!bather) return;
    washedFirst.current = undefined;
    if (bather.mine) return { state: 'fluffy' as const };
    try {
      const { state } = await api.wash(code, bather.id);
      change((now) => changeSheep(now, bather.id, { state, canWash: false }));
      return { state };
    } catch (cause) {
      const { washedBy, state } = (cause as ApiError).more;
      if (washedBy && state) {
        change((now) => changeSheep(now, bather.id, { state, canWash: false }));
        // 답을 못 받고 다시 보냈으면 먼저 씻긴 사람이 나다
        if (washedBy.id === me?.sheepId) return { state };
        washedFirst.current = washedBy.nickname;
        return { state, first: washedBy.nickname };
      }
      setBather(undefined);
      onNotice(reasonOf(cause));
      void load();
    }
  }, [code, bather, me, change, load, onNotice]);

  const leaveBath = () => {
    setBather(undefined);
    const washed = view.sheep.find(({ id }) => id === bather?.id);
    // 친구 양은 다 씻겼을 때만 상태가 바뀌어 있다
    if (bather && washed && washed.state !== bather.state) {
      const first = washedFirst.current;
      stage.comeOut(bather.id, first && `${who(first)} 씻겨줬어!`);
    }
    washedFirst.current = undefined;
    void load();
  };

  const seen = useCallback(
    () =>
      change((now) =>
        now.me ? { ...now, me: { ...now.me, unseenNews: 0 } } : now,
      ),
    [change],
  );

  const tryOn = useCallback(
    async (knitId: string) => {
      try {
        await api.setWorn(code, knitId, true);
        await load();
        if (me) {
          stage.move(me.sheepId, 'hop');
          stage.say(me.sheepId, '따뜻해!');
        }
      } catch (cause) {
        onNotice(reasonOf(cause));
      }
      setSheet(undefined);
    },
    [code, load, me, stage, onNotice],
  );

  const saved = useCallback(
    (profile: SavedProfile) => {
      change((now) => changeMine(now, profile));
      setSheet(undefined);
      void load();
    },
    [change, load],
  );

  useEffect(() => {
    if (offline) stage.loseTouch();
  }, [stage, offline]);

  const [restingId, setRestingId] = useState<string>();
  const away = (me?.awayFriends ?? []).flatMap(({ sheepId, days }) => {
    const friend = view.sheep.find(({ id }) => id === sheepId);
    return friend ? [{ sheepId, days, nickname: friend.nickname }] : [];
  });
  const restFriend = away.find(({ sheepId }) => sheepId === restingId);
  const [rest, sendingOff] = useOnce(
    useCallback(
      async (sheepId: string) => {
        try {
          await api.rest(code, sheepId);
          stage.sendOff();
          change((now) => ({
            ...now,
            sheep: now.sheep.filter(({ id }) => id !== sheepId),
          }));
        } catch (cause) {
          onNotice(reasonOf(cause));
        }
        setSheet(undefined);
        void load();
      },
      [code, stage, change, load, onNotice],
    ),
  );

  /** 보고 있는 앨범의 해 */
  const [album, setAlbum] = useState<number>();
  const idle =
    !covered && !sheet && album === undefined && !checkingIn && !cheering;
  const allDone = me !== null && isTogether(countToday(view.sheep));
  const { partying, again } = useParty(code, stage, view.today, allDone, idle);

  const [undo, undoing] = useOnce(
    useCallback(async () => {
      stopUndo();
      onNotice('');
      try {
        const { state, restingToday } = await api.undoCheckin(code);
        cheers.current++;
        setCheering(false);
        again();
        change((now) =>
          changeMine(now, { state, restingToday, checkedInToday: false }),
        );
        stage.takeBack();
      } catch (cause) {
        onNotice(reasonOf(cause));
      }
      await load();
    }, [code, stage, change, load, onNotice, stopUndo, again]),
  );

  // 메달은 취소할 수 있는 시간과 축하가 끝난 다음에 보여준다
  const [medals, closeMedals, medalCount] = useNewMedals(
    code,
    stage,
    me,
    idle && !partying && !undoable && !undoing,
  );

  const year = me?.album ?? null;
  const openAlbum =
    year === null
      ? undefined
      : () => {
          markAlbumOpened(code, year);
          setSheet(undefined);
          setAlbum(year);
        };

  const things: ThingMenu = {};
  const menu: MenuItem[] = [];
  const add = (kind: ThingKind, label: string, item: MenuItem) => {
    things[kind] = { label, onOpen: item.onOpen };
    menu.push(item);
  };
  if (openAlbum && year !== null) {
    menu.push({
      name: `${year} 앨범`,
      note: albumNote(year, view.today),
      icon: <AlbumIcon />,
      onOpen: openAlbum,
    });
  }
  if (me) {
    add('cottage', '뜨개방', {
      name: '뜨개방',
      note: '옷을 떠서 입거나 선물해요',
      image: '/objects/cottage.webp',
      onOpen: () => {
        setSheet(undefined);
        setHut('knit');
      },
    });
    add('mailbox', me.unseenNews > 0 ? '우체통, 새 소식이 있어요' : '우체통', {
      name: '소식',
      note:
        me.unseenNews > 0
          ? `새 소식이 ${counted(me.unseenNews, '개')} 있어요`
          : '새 소식이 없어요',
      image: me.unseenNews
        ? '/objects/mailbox_new.webp'
        : '/objects/mailbox.webp',
      onOpen: () => setSheet('news'),
    });
    add('tree', '내 기록', {
      name: '내 기록',
      note: `이번 달 ${me.monthStamps}번 · 메달 ${me.medals}개`,
      image: '/objects/badge_tree.webp',
      onOpen: () => {
        setRecordTab('stamps');
        setSheet('records');
      },
    });
    things.tub = { label: '목욕통', onOpen: () => setSheet('tub') };
  }
  const openPhoto = me ? () => setSheet('photo') : undefined;
  if (openPhoto) {
    menu.push({
      name: '단체사진',
      note: '다 같이 찰칵',
      icon: <CameraIcon />,
      onOpen: openPhoto,
    });
  }
  if (left > 0) {
    add('sign', '친구 부르기', {
      name: '친구 부르기',
      note: seatsLeft(left),
      image: '/objects/sign.webp',
      onOpen: () => setSheet('invite'),
    });
  }
  const openSettings = me ? () => setSheet('settings') : undefined;
  if (openSettings) {
    menu.push({
      name: '설정',
      note: '이름, 목표, 요일, 배경, 되찾기 링크',
      icon: <GearIcon />,
      onOpen: openSettings,
    });
  }

  return (
    <main className="screen meadow">
      <Meadow
        stage={stage}
        info={info}
        view={view}
        covered={covered}
        menu={things}
      />
      <TopBar
        stage={stage}
        view={view}
        onMenu={menu.length > 0 ? () => setSheet('menu') : undefined}
        onSettings={openSettings}
        onPhoto={openPhoto}
        hasNews={me !== null && me.unseenNews > 0}
        onAlbum={openAlbum}
        newAlbum={isAlbumNew(code, year)}
      />
      <div className="actions">
        <p className="notice" role="status">
          {notice || (offline && '인터넷이 끊겼어요. 다시 연결하는 중이에요')}
        </p>
        {!pc && me && view.sheep.length === 1 && (
          <ShareButton code={code} name={view.room.name} look="white">
            친구 부르기
          </ShareButton>
        )}
        {me ? (
          <CheckinButton
            done={me.checkedInToday}
            resting={mySheep?.restingToday ?? false}
            pending={checkingIn || undoing}
            undoable={undoable && me.checkedInToday}
            onCheckin={() => void checkin()}
            onUndo={() => void undo()}
            onPhoto={allDone && !cheering ? openPhoto : undefined}
          />
        ) : left > 0 ? (
          <button type="button" className="button primary" onClick={onJoin}>
            나도 양 넣기
          </button>
        ) : (
          <p className="full">다섯 마리가 다 찼어요. 구경만 할 수 있어요</p>
        )}
      </div>
      {sheet === 'menu' && <MenuSheet items={menu} onClose={closeSheet} />}
      {sheet === 'invite' && (
        <InviteSheet
          code={code}
          roomName={view.room.name}
          left={left}
          onClose={closeSheet}
        />
      )}
      {sheet === 'news' && (
        <NewsSheet
          code={code}
          info={info}
          sheep={view.sheep}
          onSeen={seen}
          onWear={tryOn}
          onClose={closeSheet}
        />
      )}
      {sheet === 'settings' && mySheep && (
        <SettingsSheet
          code={code}
          sheep={mySheep}
          away={away}
          onSaved={saved}
          onRest={(id) => {
            setRestingId(id);
            setSheet('rest');
          }}
          onLeave={() => setSheet('leave')}
          onClose={closeSheet}
        />
      )}
      {sheet === 'photo' && <PhotoPopup view={view} onClose={closeSheet} />}
      {album !== undefined && mySheep && (
        <AlbumScreen
          code={code}
          year={album}
          view={view}
          info={info}
          onClose={() => setAlbum(undefined)}
        />
      )}
      {sheet === 'rest' && restFriend && (
        <RestSheet
          nickname={restFriend.nickname}
          days={restFriend.days}
          pending={sendingOff}
          onRest={() => void rest(restFriend.sheepId)}
          onWait={() => setSheet('settings')}
          onClose={closeSheet}
        />
      )}
      {sheet === 'leave' && <LeaveSheet code={code} onClose={closeSheet} />}
      {sheet === 'records' && me && (
        <RecordSheet
          code={code}
          today={view.today}
          monthStamps={me.monthStamps}
          start={recordTab}
          badge={badge}
          onClose={closeSheet}
        />
      )}
      {medals && !covered && !sheet && album === undefined && (
        <MedalPopup
          medals={medals}
          opened={
            me
              ? openedColors(
                  me.colorMedals,
                  medalCount - medals.length,
                  medalCount,
                )
              : []
          }
          onShowAll={() => {
            setBadge(medals.at(-1)!.key);
            closeMedals();
            setRecordTab('medals');
            setSheet('records');
          }}
          onClose={closeMedals}
        />
      )}
      {sheet === 'tub' && me && (
        <TubSheet
          info={info}
          sheep={seatOrder(view.sheep, me.sheepId)}
          myId={me.sheepId}
          onWash={putInTub}
          onClose={closeSheet}
        />
      )}
      {sheet === 'ask' && mySheep && (
        <AskSheet
          goal={mySheep.goal}
          pending={asking}
          onYes={() => void checkinInBath()}
          onNo={() => {
            closeSheet();
            stage.say(mySheep.id, '하고 오면 씻겨줘!', 1800);
          }}
          onClose={closeSheet}
        />
      )}
      {bather && (
        <BathScreen bather={bather} onClean={cleanUp} onLeave={leaveBath} />
      )}
      {hut && mySheep && (
        <HutScreen
          code={code}
          info={info}
          sheep={mySheep}
          friends={view.sheep.filter(({ id }) => id !== mySheep.id)}
          startTab={hut}
          onSheared={() => change((now) => changeMine(now, { state: 'shorn' }))}
          onLeave={(wearing) => {
            setHut(undefined);
            // 들판에 나올 때부터 새 옷을 입고 있다
            change((now) => changeMine(now, { wearing }));
            if (isNewMatching(mySheep.wearing, wearing)) stage.showMatching();
            void load();
          }}
        />
      )}
      {children}
    </main>
  );
}

/** 양 하나를 고친다. 서버 응답을 기다리지 않고 화면을 먼저 바꿀 때 쓴다 */
const changeSheep = (
  view: RoomView,
  id: string,
  update: Partial<Sheep>,
): RoomView => ({
  ...view,
  sheep: view.sheep.map((sheep) =>
    sheep.id === id ? { ...sheep, ...update } : sheep,
  ),
});

function changeMine(view: RoomView, update: Partial<Sheep>): RoomView {
  const { me } = view;
  if (!me) return view;
  return {
    ...changeSheep(view, me.sheepId, update),
    me: { ...me, checkedInToday: update.checkedInToday ?? me.checkedInToday },
  };
}
