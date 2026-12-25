import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { api, type Closet, type ClosetItem, type Sheep } from '../api';
import type { SheepInfo } from '../sheep/info';
import {
  COLOR_NAME,
  type Item,
  type ItemColor,
  type ItemKind,
  itemName,
  KIND_NAME,
} from '../sheep/sprites';
import { who } from '../ui/korean';
import { loadImage } from '../ui/loadImage';
import { reasonOf } from '../ui/reason';
import { useDialog } from '../ui/useDialog';
import { REDUCED_MOTION, useMedia } from '../ui/useMedia';
import { useOnce } from '../ui/useOnce';
import { Chair } from './Chair';
import {
  canShear,
  chairImage,
  FUR_TO_SHEAR,
  furText,
  iconImage,
  roomState,
  spinItemImage,
  whyNotKnit,
  WOOL_COST,
} from './closet';
import { FRAMES, Mirror } from './Mirror';

export type HutTab = 'knit' | 'wear';

interface HutScreenProps {
  code: string;
  info: SheepInfo;
  /** 내 양 */
  sheep: Sheep;
  friends: Sheep[];
  startTab: HutTab;
  onSheared: () => void;
  onLeave: () => void;
}

/** 고르기 → 뜨는 중 → 다 뜸 → 누구한테 줄지 */
type Step =
  | { type: 'pick' }
  | { type: 'busy'; length: number }
  | { type: 'made' | 'gift'; id: string };

const PICK: Step = { type: 'pick' };
const KINDS: ItemKind[] = ['scarf', 'hat', 'socks'];
const COLORS: ItemColor[] = ['navy', 'mustard', 'green'];
/** 한 단계 길어지는 데 걸리는 시간. 네 번이면 다 뜬다 */
const ROW_MS = 1050;
const COUNTING = ['한 코, 두 코...', '슥슥슥', '조금만 더', '다 됐다!'];
const TURN_MS = 62;
const DROP_MS = 800;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function HutScreen(props: HutScreenProps) {
  const { code, info, sheep, friends, startTab, onSheared, onLeave } = props;
  const dialog = useDialog(onLeave);
  const calm = useMedia(REDUCED_MOTION);
  const [closet, setCloset] = useState<Closet>();
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState(startTab);
  const [kind, setKind] = useState<ItemKind>('scarf');
  const [color, setColor] = useState<ItemColor>('mustard');
  const [step, setStep] = useState<Step>(PICK);
  const [said, setSaid] = useState('');
  const [frame, setFrame] = useState(0);
  const [turned, setTurned] = useState(false);
  const [dropping, setDropping] = useState<ItemKind>();
  const spinning = useRef<ReturnType<typeof setTimeout>>(undefined);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setCloset(await api.closet(code));
    } catch {
      setFailed(true);
    }
  }, [code]);
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- 서버 응답이 온 뒤에 바뀐다
    void load();
    return () => clearTimeout(spinning.current);
  }, [load]);

  const state = roomState(sheep.state);
  const wearing: Item[] =
    closet?.items.filter(({ worn }) => worn) ?? sheep.wearing;
  const picked: Item = { kind, color };
  const busy = step.type === 'busy';

  const stopSpin = () => {
    clearTimeout(spinning.current);
    setDropping(undefined);
  };
  /** 옷이 떨어져 입혀지면 한 바퀴 돌아 보여준다 */
  const showOff = (item: Item) => {
    stopSpin();
    setTurned(true);
    setFrame(0);
    if (calm) return;
    setDropping(item.kind);
    const turn = (next: number) => {
      setFrame(next % FRAMES);
      if (next < FRAMES) {
        spinning.current = setTimeout(() => turn(next + 1), TURN_MS);
      } else setDropping(undefined);
    };
    spinning.current = setTimeout(() => turn(1), DROP_MS);
  };

  const go = (change: { tab?: HutTab; kind?: ItemKind; color?: ItemColor }) => {
    if (busy) return;
    if (change.tab) setTab(change.tab);
    if (change.kind) setKind(change.kind);
    if (change.color) setColor(change.color);
    setStep(PICK);
    setSaid('');
  };

  /** 하나가 끝나기 전에는 다른 것을 누를 수 없다 */
  const [run, pending] = useOnce(
    useCallback(async (action: () => Promise<void>) => {
      try {
        await action();
      } catch (cause) {
        setSaid(reasonOf(cause));
        setStep(PICK);
      }
    }, []),
  );

  const shear = () =>
    run(async () => {
      const after = await api.shear(code);
      await loadImage(chairImage('shorn', color));
      setCloset(after);
      onSheared();
      setSaid('시원해! 양털 한 뭉치');
    });

  const knit = () =>
    run(async () => {
      setSaid('');
      setStep({ type: 'busy', length: 0 });
      const answer = api.knit(code, picked);
      // 실패하면 끝까지 뜨는 척하지 않고 바로 멈춘다
      let stopped = false;
      answer.catch(() => {
        stopped = true;
      });
      // 바로 끝나면 두 번 누른 사람의 두 번째 클릭이 "내가 입기"로 들어간다
      if (calm) await wait(400);
      else {
        for (let length = 0; length < 4 && !stopped; length++) {
          setStep({ type: 'busy', length });
          await wait(ROW_MS);
        }
      }
      const { id, closet: after } = await answer;
      setCloset(after);
      setStep({ type: 'made', id });
    });

  const setWorn = (item: Item & { id: string }, worn: boolean) =>
    run(async () => {
      const after = await api.setWorn(code, item.id, worn);
      if (worn) await loadImage(spinItemImage(state, item));
      setCloset(after);
      setTab('wear');
      setStep(PICK);
      setSaid(worn ? '어때, 잘 어울려?' : '');
      if (worn) showOff(item);
      else stopSpin();
    });

  const gift = (id: string, friend: Sheep) =>
    run(async () => {
      setCloset(await api.gift(code, id, friend.id));
      setStep(PICK);
      setSaid(`${friend.nickname}에게 ${itemName(picked)} 선물!`);
    });

  let saying = said;
  if (tab === 'knit') {
    if (step.type === 'busy') saying = COUNTING[step.length];
    else if (step.type === 'made') saying = `${itemName(picked)} 완성!`;
    else if (step.type === 'gift') saying = '누구한테 줄까?';
    else if (!said && closet) {
      saying =
        closet.wool || closet.shears ? '뭐 떠볼까?' : '털이 자라면 뜰 수 있어';
    }
  } else if (!said && closet) {
    saying =
      closet.items.length === 0
        ? '옷이 하나도 없네...'
        : turned
          ? '뭐 입지?'
          : '나 돌려봐!';
  }

  let actions: ReactNode = null;
  if (closet && tab === 'knit') {
    const reason = whyNotKnit(closet, kind);
    if (step.type === 'busy') {
      actions = (
        <button type="button" className="button" disabled>
          {KIND_NAME[kind]} 뜨는 중...
        </button>
      );
    } else if (step.type === 'made') {
      actions = (
        <>
          <button
            type="button"
            className="button yellow"
            disabled={pending}
            onClick={() => void setWorn({ ...picked, id: step.id }, true)}
          >
            내가 입기
          </button>
          {friends.length > 0 && (
            <button
              type="button"
              className="button primary"
              onClick={() => setStep({ type: 'gift', id: step.id })}
            >
              선물하기
            </button>
          )}
        </>
      );
    } else if (step.type === 'gift') {
      actions = friends.map((friend) => (
        <button
          key={friend.id}
          type="button"
          className="button yellow"
          disabled={pending}
          onClick={() => void gift(step.id, friend)}
        >
          {friend.nickname}
        </button>
      ));
    } else {
      actions = (
        <>
          {canShear(closet, sheep.state) && (
            <button
              type="button"
              className="button yellow"
              disabled={pending}
              onClick={() => void shear()}
            >
              털 깎기
            </button>
          )}
          <button
            type="button"
            className={reason ? 'button' : 'button primary'}
            disabled={pending || reason !== null}
            onClick={() => void knit()}
          >
            {reason ?? `${KIND_NAME[kind]} 뜨기`}
          </button>
        </>
      );
    }
  }

  return (
    <dialog {...dialog} className="hut" aria-label="뜨개방">
      <div className="hut-scene" data-tab={tab}>
        <div className="hut-stage">
          {tab === 'knit' ? (
            <Chair
              state={state}
              wearing={wearing}
              color={color}
              length={
                step.type === 'busy' ? step.length : step === PICK ? 1 : 3
              }
              busy={busy}
              made={
                step.type === 'made' || step.type === 'gift'
                  ? picked
                  : undefined
              }
            />
          ) : (
            <Mirror
              info={info}
              name={sheep.nickname}
              state={state}
              wearing={wearing}
              frame={frame}
              dropping={dropping}
              onTurn={(frames) => {
                stopSpin();
                setTurned(true);
                setFrame(
                  (now) => (((now + frames) % FRAMES) + FRAMES) % FRAMES,
                );
              }}
            />
          )}
          <p className="hut-say" role="status" hidden={!saying}>
            {saying}
          </p>
        </div>
      </div>
      <header className="hut-title">
        <h2>뜨개방</h2>
        {closet && <span>양털 {closet.wool}뭉치</span>}
      </header>
      <button
        type="button"
        className="small-button hut-leave"
        onClick={onLeave}
      >
        나가기
      </button>
      <div className="hut-panel">
        <div className="tabs">
          <Choice on={tab === 'knit'} onPick={() => go({ tab: 'knit' })}>
            뜨기
          </Choice>
          <Choice on={tab === 'wear'} onPick={() => go({ tab: 'wear' })}>
            내 옷장
          </Choice>
        </div>
        {failed ? (
          <>
            <p className="hut-empty" role="alert">
              뜨개방 문이 안 열려요
            </p>
            <button
              type="button"
              className="button primary"
              onClick={() => void load()}
            >
              다시 해보기
            </button>
          </>
        ) : !closet ? (
          <p className="hut-empty">실을 꺼내는 중이에요</p>
        ) : tab === 'knit' ? (
          <>
            <div className="fur">
              <span>{furText(closet, sheep.state)}</span>
              <span className="fur-dots" aria-hidden="true">
                {Array.from({ length: FUR_TO_SHEAR }, (_, i) => (
                  <i key={i} data-on={i < closet.fur} />
                ))}
              </span>
            </div>
            <div className="things-grid">
              {KINDS.map((one) => (
                <Choice
                  key={one}
                  className="thing-card"
                  on={one === kind}
                  disabled={busy}
                  onPick={() => go({ kind: one })}
                >
                  <img src={iconImage({ kind: one, color })} alt="" />
                  <b>{KIND_NAME[one]}</b> <small>{WOOL_COST[one]}뭉치</small>
                </Choice>
              ))}
            </div>
            {/* 친구 이름이 두 줄이 되어도 판이 양을 가리지 않게 한다 */}
            {step.type !== 'gift' && (
              <div className="colors">
                {COLORS.map((one) => (
                  <Choice
                    key={one}
                    on={one === color}
                    disabled={busy}
                    onPick={() => go({ color: one })}
                  >
                    <i data-color={one} />
                    {COLOR_NAME[one]}
                  </Choice>
                ))}
              </div>
            )}
            <div className="hut-actions">{actions}</div>
            <div className="preload" aria-hidden="true">
              {COLORS.map((one) => (
                <span
                  key={one}
                  style={{ backgroundImage: `url(${chairImage(state, one)})` }}
                />
              ))}
            </div>
          </>
        ) : closet.items.length === 0 ? (
          <>
            <p className="hut-empty">
              아직 옷이 없어요. 양털로 떠서 입혀보세요
            </p>
            <button
              type="button"
              className="button primary"
              onClick={() => go({ tab: 'knit' })}
            >
              뜨러 가기
            </button>
          </>
        ) : (
          <div className="things-grid owned">
            {closet.items.map((item) => (
              <OwnedItem
                key={item.id}
                item={item}
                disabled={pending}
                onPick={() => void setWorn(item, !item.worn)}
              />
            ))}
          </div>
        )}
      </div>
    </dialog>
  );
}

function OwnedItem(props: {
  item: ClosetItem;
  disabled: boolean;
  onPick: () => void;
}) {
  const { item, disabled, onPick } = props;
  return (
    <Choice
      className="thing-card"
      on={item.worn}
      disabled={disabled}
      label={`${itemName(item)}, ${item.worn ? '입는 중' : '입기'}`}
      onPick={onPick}
    >
      <img src={iconImage(item)} alt="" />
      <b>{item.worn ? '입는 중' : '입기'}</b>
      <small>
        {item.giftFrom === null ? '내가 뜸' : `${who(item.giftFrom)} 떠줌`}
      </small>
    </Choice>
  );
}

function Choice(props: {
  on: boolean;
  disabled?: boolean;
  className?: string;
  label?: string;
  onPick: () => void;
  children: ReactNode;
}) {
  const { on, disabled, className = '', label, onPick, children } = props;
  return (
    <button
      type="button"
      className={`choice ${className}`}
      aria-pressed={on}
      aria-label={label}
      disabled={disabled}
      onClick={onPick}
    >
      {children}
    </button>
  );
}
