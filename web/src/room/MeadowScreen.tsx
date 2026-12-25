import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { api, type BadgeKey, type RoomView, type Sheep } from '../api';
import { BadgeSheet } from '../badges/BadgeSheet';
import { MedalPopup } from '../badges/MedalPopup';
import { useNewMedals } from '../badges/useNewMedals';
import { usePlays } from '../badges/usePlays';
import { BathScreen, type Bather } from '../bath/BathScreen';
import { HutScreen, type HutTab } from '../hut/HutScreen';
import { Meadow } from '../meadow/Meadow';
import type { ThingKind } from '../meadow/geometry';
import type { Stage } from '../meadow/stage';
import type { ThingMenu } from '../meadow/Things';
import { counted } from '../ui/korean';
import { isTrouble, reasonOf } from '../ui/reason';
import { ShareButton } from '../ui/ShareButton';
import { PC, useMedia } from '../ui/useMedia';
import { useOnce } from '../ui/useOnce';
import { AskSheet } from './AskSheet';
import { InviteSheet, seatsLeft } from './InviteSheet';
import { type MenuItem, MenuSheet } from './MenuSheet';
import { NewsSheet } from './NewsSheet';
import { seatOrder } from './seatOrder';
import { SettingsSheet } from './SettingsSheet';
import { TopBar } from './TopBar';
import { TubSheet } from './TubSheet';
import { useParty } from './useParty';
import type { Room, RoomData } from './useRoom';

type OpenSheet =
  'menu' | 'invite' | 'news' | 'settings' | 'ask' | 'tub' | 'badges';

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
  usePlays(code, stage, me !== null, load);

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
        change((now) => changeMine(now, { checkedInToday: true }));
        // 다 모인 다음에 뽀송해지는 걸 보여준다
        await stage.gatherAround();
        change((now) => changeMine(now, { state }));
        stage.cheer();
      } catch (cause) {
        if (isTrouble(cause)) stage.notYet();
        else onNotice(reasonOf(cause));
      }
      await load();
    }, [code, offline, load, change, stage, onNotice]),
  );

  /** 했다고 하면 그때 인증한다. 욕탕에서 그만둬도 인증은 된 것이다 */
  const [checkinInBath, asking] = useOnce(
    useCallback(async () => {
      if (!mySheep) return;
      try {
        const { state } = await api.checkin(code, true);
        setBather({ ...mySheep, mine: true });
        change((now) => changeMine(now, { state, checkedInToday: true }));
      } catch (cause) {
        onNotice(reasonOf(cause));
        void load();
      }
      setSheet(undefined);
    }, [code, mySheep, change, load, onNotice]),
  );

  const cleanUp = useCallback(async () => {
    if (!bather) return;
    if (bather.mine) return 'fluffy' as const;
    try {
      const { state } = await api.wash(code, bather.id);
      change((now) => changeSheep(now, bather.id, { state, canWash: false }));
      return state;
    } catch (cause) {
      setBather(undefined);
      onNotice(reasonOf(cause));
      void load();
    }
  }, [code, bather, change, load, onNotice]);

  const leaveBath = () => {
    setBather(undefined);
    const washed = view.sheep.find(({ id }) => id === bather?.id);
    // 친구 양은 다 씻겼을 때만 상태가 바뀌어 있다
    if (bather && washed && washed.state !== bather.state) {
      stage.comeOut(bather.id);
    }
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
    (profile: { nickname: string; goal: string }) => {
      change((now) => changeMine(now, profile));
      setSheet(undefined);
      void load();
    },
    [change, load],
  );

  useEffect(() => {
    if (offline) stage.loseTouch();
  }, [stage, offline]);

  const idle = !covered && !sheet && !checkingIn;
  const allDone =
    me !== null &&
    view.sheep.length > 1 &&
    view.sheep.every(({ checkedInToday }) => checkedInToday);
  const party = useParty(code, stage, allDone, idle);
  // 메달은 축하가 끝난 다음에 보여준다
  const [medals, closeMedals] = useNewMedals(code, stage, me, idle && !party);

  const things: ThingMenu = {};
  const menu: MenuItem[] = [];
  const add = (kind: ThingKind, label: string, item: MenuItem) => {
    things[kind] = { label, onOpen: item.onOpen };
    menu.push(item);
  };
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
    add('tree', '배지 나무', {
      name: '배지',
      note:
        me.medals > 0 ? `메달 ${me.medals}개 받았어요` : '아직 메달이 없어요',
      image: '/objects/badge_tree.webp',
      onOpen: () => setSheet('badges'),
    });
    things.tub = { label: '목욕통', onOpen: () => setSheet('tub') };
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
      note: '이름, 목표, 되찾기 링크',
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
        hasNews={me !== null && me.unseenNews > 0}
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
          <button
            type="button"
            className="button primary"
            disabled={checkingIn || me.checkedInToday}
            data-done={me.checkedInToday}
            onClick={() => void checkin()}
          >
            {me.checkedInToday ? '오늘은 끝!' : '오늘 했어요'}
          </button>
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
          onSaved={saved}
          onClose={closeSheet}
        />
      )}
      {sheet === 'badges' && (
        <BadgeSheet code={code} start={badge} onClose={closeSheet} />
      )}
      {medals && !covered && !sheet && (
        <MedalPopup
          medals={medals}
          onShowAll={() => {
            setBadge(medals.at(-1)!.key);
            closeMedals();
            setSheet('badges');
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
          onLeave={() => {
            setHut(undefined);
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
