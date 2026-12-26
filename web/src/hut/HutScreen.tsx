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
  isMatching,
  type Item,
  type ItemKind,
  itemName,
  type ItemPattern,
  KIND_NAME,
  PATTERN_NAME,
  stack,
} from '../sheep/sprites';
import { who } from '../ui/korean';
import { LockIcon } from '../ui/icons';
import { loadImage, loadImages } from '../ui/loadImage';
import { reasonOf } from '../ui/reason';
import { useDialog } from '../ui/useDialog';
import { REDUCED_MOTION, useMedia } from '../ui/useMedia';
import { useOnce } from '../ui/useOnce';
import { Chair } from './Chair';
import {
  accentChoices,
  canShear,
  chairImage,
  COLORS,
  FUR_TO_SHEAR,
  furText,
  iconImages,
  type Look,
  lookOf,
  medalsFor,
  pickColor,
  roomState,
  spinItemImages,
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
  /** 나갈 때 입고 있는 옷 */
  onLeave: (wearing: Item[]) => void;
}

/** 고르기 → 뜨는 중 → 다 뜸 → 누구한테 줄지 */
type Step =
  | { type: 'pick' }
  | { type: 'busy'; length: number }
  | { type: 'made' | 'gift'; id: string };

const PICK: Step = { type: 'pick' };
const KINDS: ItemKind[] = ['scarf', 'hat', 'socks'];
const PATTERNS: (ItemPattern | null)[] = [null, 'stripe', 'snow'];
/** 한 단계 길어지는 데 걸리는 시간. 네 번이면 다 뜬다 */
const ROW_MS = 1050;
const COUNTING = ['한 코, 두 코...', '슥슥슥', '조금만 더', '다 됐다!'];
const TURN_MS = 62;
const DROP_MS = 800;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function HutScreen(props: HutScreenProps) {
  const { code, info, sheep, friends, startTab, onSheared } = props;
  const calm = useMedia(REDUCED_MOTION);
  const [closet, setCloset] = useState<Closet>();
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState(startTab);
  const [kind, setKind] = useState<ItemKind>('scarf');
  const [look, setLook] = useState<Look>({
    color: 'mustard',
    pattern: null,
    accent: 'white',
  });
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
  const onLeave = () => props.onLeave(wearing);
  const dialog = useDialog(onLeave);
  const picked: Item = { kind, ...lookOf(look) };
  /** 다 뜬 옷. 고른 것과 다를 수 있어서 서버가 준 옷장에서 찾는다 */
  const made =
    step.type === 'made' || step.type === 'gift'
      ? closet?.items.find(({ id }) => id === step.id)
      : undefined;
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

  const go = (change: { tab?: HutTab; kind?: ItemKind; look?: Look }) => {
    if (busy) return;
    if (change.tab) setTab(change.tab);
    if (change.kind) setKind(change.kind);
    if (change.look) setLook(change.look);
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
      await loadImage(chairImage('shorn', look.color));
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
      const item = after.items.find((one) => one.id === id);
      // 다 뜬 순간에 그림이 늦게 뜨지 않게 한다
      if (item) await loadImages(iconImages(item));
      setCloset(after);
      setStep({ type: 'made', id });
    });

  const setWorn = (item: Item & { id: string }, worn: boolean) =>
    run(async () => {
      const after = await api.setWorn(code, item.id, worn);
      if (worn) await loadImages(spinItemImages(state, item));
      setCloset(after);
      setTab('wear');
      setStep(PICK);
      const matching = isMatching(after.items.filter((one) => one.worn));
      setSaid(!worn ? '' : matching ? '깔맞춤 완성!' : '어때, 잘 어울려?');
      if (worn) showOff(item);
      else stopSpin();
    });

  const gift = (item: ClosetItem, friend: Sheep) =>
    run(async () => {
      setCloset(await api.gift(code, item.id, friend.id));
      setStep(PICK);
      setSaid(`${friend.nickname}에게 ${itemName(item)} 선물!`);
    });

  let saying = said;
  if (tab === 'knit') {
    if (step.type === 'busy') saying = COUNTING[step.length];
    else if (step.type === 'made' && made) {
      // 다 뜨고 나서 잠긴 색을 누르면 그 말을 먼저 한다
      saying =
        said ||
        (made.color === 'rainbow'
          ? '어? 무지개색이다!'
          : `${itemName(made)} 완성!`);
    } else if (step.type === 'gift') saying = '누구한테 줄까?';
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
    } else if (step.type === 'made' && made) {
      actions = (
        <>
          <button
            type="button"
            className="button yellow"
            disabled={pending}
            onClick={() => void setWorn(made, true)}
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
    } else if (step.type === 'gift' && made) {
      actions = friends.map((friend) => (
        <button
          key={friend.id}
          type="button"
          className="button yellow"
          disabled={pending}
          onClick={() => void gift(made, friend)}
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
              color={look.color}
              length={
                step.type === 'busy' ? step.length : step === PICK ? 1 : 3
              }
              busy={busy}
              made={made}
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
                  <ItemIcon item={{ ...picked, kind: one }} />
                  <b>{KIND_NAME[one]}</b> <small>{WOOL_COST[one]}뭉치</small>
                </Choice>
              ))}
            </div>
            {/* 친구 이름이 두 줄이 되어도 판이 양을 가리지 않게 한다 */}
            {step.type !== 'gift' && (
              <>
                <div className="colors" role="group" aria-label="바탕색">
                  {COLORS.map((one) => {
                    const need = medalsFor(closet, one);
                    return (
                      <Choice
                        key={one}
                        className="color"
                        on={one === look.color}
                        disabled={busy}
                        locked={need !== null}
                        label={
                          need === null
                            ? COLOR_NAME[one]
                            : `${COLOR_NAME[one]}, 메달 ${need}개 모으면 열려요`
                        }
                        onPick={() => {
                          if (need === null) go({ look: pickColor(look, one) });
                          else setSaid(`메달 ${need}개 모으면 열려!`);
                        }}
                      >
                        <i data-color={one} />
                        {need !== null && <LockIcon />}
                      </Choice>
                    );
                  })}
                </div>
                <div className="tabs patterns" role="group" aria-label="무늬">
                  {PATTERNS.map((one) => (
                    <Choice
                      key={one}
                      on={one === look.pattern}
                      disabled={busy}
                      onPick={() => go({ look: { ...look, pattern: one } })}
                    >
                      {one ? PATTERN_NAME[one] : '민무늬'}
                    </Choice>
                  ))}
                </div>
                {look.pattern && (
                  <div
                    className="colors accents"
                    role="group"
                    aria-label="두 번째 색"
                  >
                    {accentChoices(closet, look.color).map((one) => (
                      <Choice
                        key={one}
                        className="color"
                        on={one === look.accent}
                        disabled={busy}
                        label={COLOR_NAME[one]}
                        onPick={() => go({ look: { ...look, accent: one } })}
                      >
                        <i data-color={one} />
                      </Choice>
                    ))}
                  </div>
                )}
              </>
            )}
            <div className="hut-actions">{actions}</div>
            <div className="preload" aria-hidden="true">
              {COLORS.filter((one) => medalsFor(closet, one) === null).map(
                (one) => (
                  <span
                    key={one}
                    style={{
                      backgroundImage: `url(${chairImage(state, one)})`,
                    }}
                  />
                ),
              )}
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

const ItemIcon = ({ item }: { item: Item }) => (
  <span className="item-icon" style={stack(iconImages(item))} />
);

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
      <ItemIcon item={item} />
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
  /** 못 고르지만 누르면 이유를 말한다 */
  locked?: boolean;
  className?: string;
  label?: string;
  onPick: () => void;
  children: ReactNode;
}) {
  const { on, disabled, locked, className = '' } = props;
  const { label, onPick, children } = props;
  return (
    <button
      type="button"
      className={`choice ${className}`}
      aria-pressed={on}
      aria-label={label}
      disabled={disabled}
      aria-disabled={locked}
      onClick={onPick}
    >
      {children}
    </button>
  );
}
