import type { Play, Sheep } from '../api';
import { isMatching } from '../sheep/sprites';
import { Flock } from './flock';
import { isDirty, type Layout, type Place, UNIT } from './geometry';
import { type DropThing, Hand, type Point } from './hand';
import { afterBath, ANSWER, Lines, rubLine, WASHED } from './lines';
import { isSleepy, isUpLate, SLEEP_TALK, WAKE_TALK } from './sleep';

export type Move = 'hop' | 'hum' | 'puff';

export interface Bit extends Point {
  id: number;
  kind: 'wool' | 'dust' | 'fly';
  size: number;
  drift: number;
}

export interface StageInput {
  /** 자리 순서. 내 양이 첫 번째다 */
  sheep: Sheep[];
  myId?: string;
  slots: Place[];
  layout: Layout;
  /** 움직임 줄이기 */
  calm: boolean;
  night?: boolean;
}

/** 양을 욕조나 집에 데려갔을 때 */
export type Bring = (id: string, thing: DropThing) => void;

/** 하루에 한 번 배지로 세는 놀이를 했을 때 */
export type Played = (kind: Play) => void;

const HELD_BEFORE = 'ewe:held';
const MAX_BITS = 12;
/** 깨운 양은 손을 떼고 이만큼 지나면 다시 잔다 */
const AWAKE_MS = 5000;

function heldBefore() {
  try {
    return localStorage.getItem(HELD_BEFORE) !== null;
  } catch {
    return false;
  }
}

/**
 * 들판에서 화면에만 있는 것들: 양의 움직임, 말풍선, 날리는 털.
 * 바뀌면 subscribe한 쪽에 알리고, 화면은 여기 값을 읽어서 그린다.
 */
export class Stage {
  readonly flock: Flock;
  readonly hand: Hand;
  readonly says = new Map<string, { text: string; id: number }>();
  readonly moves = new Map<string, { move: Move; id: number }>();
  bits: Bit[] = [];
  private input?: StageInput;
  private count = 0;
  private version = 0;
  private readonly listeners = new Set<() => void>();
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private ticker?: ReturnType<typeof setInterval>;
  private readonly lines = new Lines();
  private arrivals: (() => void)[] = [];
  /** 걸어 들어오는 중인 새 양 */
  private readonly newcomers = new Set<string>();
  /** 잠깐 깨어 있는 양이 다시 잠들 때(ms) */
  private readonly awakeUntil = new Map<string, number>();
  /** 들거나 문지르고 있는 양 */
  private readonly touched = new Set<string>();
  /** "모여!"로 불러서 모두 일어나 있다 */
  private called = false;
  private wakes = 0;
  private dreams = 0;
  private bring: Bring = () => {};
  private played: Played = () => {};

  constructor() {
    const changed = () => this.changed();
    this.flock = new Flock(changed, (id) => this.arrived(id));
    this.hand = new Hand(this.flock, {
      onChange: changed,
      onPet: (id, long) =>
        this.withSheep(id, ({ state }, mine) => {
          const slept = this.wake(id);
          this.touched.add(id);
          if (!slept) this.say(id, rubLine(mine, state, long), 2200);
        }),
      onPetted: () => this.played('pet'),
      onRub: (id, at) => this.rubbed(id, at),
      onHold: (id) => this.lifted(id),
      onShake: (id) =>
        this.withSheep(id, ({ state }, mine) => {
          this.say(id, this.lines.next(mine, 'shake', state), 1300);
          if (!mine) this.played('shake');
        }),
      onRelease: (id) => {
        this.touched.delete(id);
        this.keepAwake(id, AWAKE_MS);
      },
      onLand: (id) =>
        this.withSheep(id, ({ state }, mine) => {
          this.move(id, 'hop');
          this.say(id, this.lines.next(mine, 'down', state), 1300);
        }),
      onDrop: (id, thing, home) => {
        // 들기 전 자리로 돌려놓고, 나머지는 화면이 이어서 한다
        const actor = this.flock.find(id);
        if (actor) this.flock.land(actor, home, 420);
        this.bring(id, thing);
      },
      thingFor: (id) => this.thingFor(id),
    });
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getVersion = () => this.version;

  whenBrought(bring: Bring) {
    this.bring = bring;
  }

  whenPlayed(played: Played) {
    this.played = played;
  }

  update(input: StageInput) {
    const { actors } = this.flock;
    const fresh =
      actors.length > 0
        ? input.sheep.filter(({ id }) => !this.flock.find(id))
        : [];
    this.input = input;
    const night = input.night ?? false;
    this.flock.sync(
      input.sheep.map((one) => ({
        id: one.id,
        state: one.state,
        sleepy: isSleepy(one, night),
      })),
      input.slots,
      input.layout,
      input.calm,
    );
    for (const { id } of fresh) {
      this.newcomers.add(id);
      if (input.calm) this.arrived(id);
    }
  }

  /** 밤에 제자리에서 자고 있다 */
  isAsleep(id: string): boolean {
    const actor = this.flock.find(id);
    return (
      actor !== undefined &&
      this.wantsSleep(id) &&
      !actor.busy &&
      actor.pose.type === 'stand' &&
      actor.path.ms === 0
    );
  }

  /** 나비가 앉을 수 있게 가만히 서 있다 */
  isStill(id: string): boolean {
    const actor = this.flock.find(id);
    return (
      actor !== undefined &&
      actor.state !== 'sulky' &&
      !actor.busy &&
      !this.touched.has(id) &&
      actor.pose.type === 'stand' &&
      actor.path.ms === 0
    );
  }

  private wantsSleep(id: string) {
    return (
      this.flock.find(id)?.sleepy === true &&
      !this.called &&
      !this.touched.has(id) &&
      (this.awakeUntil.get(id) ?? 0) <= Date.now()
    );
  }

  private keepAwake(id: string, ms: number) {
    const until = Math.max(this.awakeUntil.get(id) ?? 0, Date.now() + ms);
    this.awakeUntil.set(id, until);
    this.after(ms, () => this.changed());
  }

  /** 자던 양이면 깨우고 잠투정을 한다. 자고 있었는지 돌려준다 */
  private wake(id: string): boolean {
    const slept = this.wantsSleep(id);
    this.keepAwake(id, AWAKE_MS);
    if (slept) this.say(id, WAKE_TALK[this.wakes++ % WAKE_TALK.length], 1800);
    return slept;
  }

  private talkInSleep() {
    this.after(8000 + Math.random() * 10_000, () => {
      const quiet = this.flock.actors.filter(
        ({ id }) => this.isAsleep(id) && !this.says.has(id),
      );
      const one = quiet[Math.floor(Math.random() * quiet.length)];
      if (one) {
        this.show(one.id, SLEEP_TALK[++this.dreams % SLEEP_TALK.length], 1800);
      }
      this.talkInSleep();
    });
  }

  /** 모였을 때 양마다 설 자리 */
  seats(): Map<string, Place> {
    const { sheep = [], slots = [] } = this.input ?? {};
    return new Map(sheep.map(({ id }, i) => [id, slots[i]]));
  }

  /** 들판에 들어왔을 때. 모여 있다가 잠시 뒤에 놀기 시작한다 */
  enter() {
    const me = this.input?.myId;
    // 앞의 말이 끝난 다음에 말한다
    let at = 700;
    if (me && !heldBefore()) {
      this.after(at, () => this.say(me, '나 꾹 눌러봐', 2600));
      at += 2700;
    }
    const resting = () =>
      this.input?.sheep.some((one) => one.id === me && one.restingToday);
    if (me && resting()) {
      this.after(at, () => {
        if (resting()) this.say(me, '오늘은 쉬는 날~', 2600);
      });
      at += 2700;
    }
    const alone = () => me !== undefined && this.input?.sheep.length === 1;
    if (alone()) {
      this.after(Math.max(4000, at), () => {
        if (alone()) this.say(me!, '친구들은 언제 와?', 3000);
      });
    }
    this.after(alone() ? 8000 : 4200, () => {
      if (this.flock.mode === 'line' && !this.hand.held) this.flock.play();
    });
    this.talkInSleep();
    // 걷는 동안에도 앞뒤 순서를 맞춘다
    this.ticker = setInterval(() => {
      if (this.flock.actors.some((actor) => actor.path.ms > 0)) this.changed();
    }, 400);
  }

  leave() {
    this.called = false;
    this.awakeUntil.clear();
    this.touched.clear();
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    clearInterval(this.ticker);
    this.hand.dispose();
    this.flock.dispose();
    this.says.clear();
    this.moves.clear();
    this.newcomers.clear();
    this.bits = [];
    this.finishArrivals();
  }

  /** 놀아! / 모여! */
  toggle() {
    if (this.flock.mode === 'line') {
      this.called = false;
      this.awakeUntil.clear();
      this.flock.play();
      return;
    }
    this.called = true;
    this.flock.gather();
    this.flock.actors.forEach(({ id, state, busy }, i) => {
      if (busy) return;
      if (state === 'sulky') {
        this.after(900, () => {
          this.say(id, ANSWER.sulky);
          this.move(id, 'hum');
        });
      } else {
        this.after(i * 160, () => this.say(id, ANSWER[state], 1200));
      }
    });
  }

  tap(id: string) {
    this.withSheep(id, (sheep, mine) => {
      const slept = this.wake(id);
      this.move(id, sheep.state === 'sulky' ? 'hum' : 'hop');
      if (slept) return;
      this.say(
        id,
        this.alreadyWashed(sheep)
          ? '아까 고마웠어'
          : this.lines.next(
              mine,
              'tap',
              sheep.state,
              isMatching(sheep.wearing),
              isUpLate(sheep, this.input?.night ?? false),
            ),
      );
    });
  }

  /** 키보드로 눌렀을 때. 들 수 없으니 씻길 수 있는 양은 바로 욕조로 간다 */
  press(id: string) {
    if (this.thingFor(id) === 'tub') this.bring(id, 'tub');
    else this.tap(id);
  }

  /** 목욕하고 나왔다. 내 양이면 다 같이 폴짝 뛴다. text가 없으면 평소에 하는 말을 한다 */
  comeOut(id: string, text?: string) {
    this.after(250, () =>
      this.withSheep(id, ({ state }, mine) => {
        this.move(id, 'hop');
        this.say(id, text ?? afterBath(state), 1700);
        if (mine) this.hopFriends();
      }),
    );
  }

  /** 내 양이 맨 앞에 설 때까지 기다린다. 걷지 못하면 바로 끝난다 */
  gatherAround(): Promise<void> {
    const me = this.flock.find(this.input?.myId ?? '');
    if (this.flock.mode === 'line' || this.input?.calm || !me) {
      return Promise.resolve();
    }
    this.called = true;
    this.flock.gather();
    if (me.state === 'sulky' || me.busy) return Promise.resolve();
    return new Promise((resolve) => {
      this.arrivals.push(resolve);
      // 오는 길에 들거나 다시 놀게 하면 도착하지 않는다
      this.after(6000, resolve);
    });
  }

  /** 오늘 한 것을 다 같이 축하한다 */
  cheer() {
    const me = this.input?.myId;
    if (!me) return;
    // 밤이면 폴짝 뛴 다음 모두 다시 잔다
    this.called = false;
    for (const { id } of this.flock.actors) this.keepAwake(id, 2200);
    this.move(me, 'puff');
    this.say(me, '오늘은 끝!', 2000);
    this.hopFriends();
  }

  /** 뜨개방에서 깔맞춤을 새로 맞추고 나왔다 */
  showMatching() {
    const me = this.input?.myId;
    if (!me) return;
    this.after(250, () => {
      this.move(me, 'hop');
      this.say(me, '깔맞춤 완성!', 2200);
    });
    this.after(1000, () => this.move(me, 'hop'));
  }

  /** 방금 한 인증을 취소했다 */
  takeBack() {
    const me = this.input?.myId;
    if (!me) return;
    this.called = false;
    this.move(me, 'hop');
    this.say(me, '앗, 아직이야?', 1600);
  }

  /** 친구 양이 쉬러 간다. 남은 양들은 모여서 새 자리에 선다 */
  sendOff() {
    this.flock.gather();
    const me = this.input?.myId;
    if (me) this.say(me, '푹 쉬고 와~', 2200);
  }

  /** 모두 오늘 할 일을 했다. 차례로 폴짝, 그리고 두 번 더 */
  party() {
    const flock = this.input?.sheep ?? [];
    // 쉬는 양은 같이 뛰기만 한다
    const did = flock.filter(({ restingToday }) => !restingToday);
    flock.forEach(({ id }, i) => {
      this.after(i * 130, () => {
        this.move(id, 'hop');
        this.scatterWool(id);
        if (id === did[0]?.id) this.say(id, '다 했다!', 2600);
        else if (id === did.at(-1)?.id) this.say(id, '우리 최고!', 2600);
      });
      this.after(900 + i * 130, () => this.move(id, 'hop'));
      this.after(1800, () => this.move(id, 'hop'));
    });
  }

  /** 내 양 머리에 나비가 앉았다. 세 번에 한 번쯤 말한다 */
  butterflySat(random = Math.random()) {
    const me = this.input?.myId;
    if (!me || random * 3 >= 1 || this.says.has(me)) return;
    this.say(me, '앗, 나비다', 1600);
    this.after(1900, () => {
      if (this.isStill(me)) this.say(me, '가만히 있어야지...', 1800);
    });
  }

  /** 인터넷이 끊겨서 인증을 못 할 때 */
  notYet() {
    const me = this.input?.myId;
    if (!me) return;
    this.move(me, 'hop');
    this.say(me, '잠깐만, 아직 안 돼!', 1800);
  }

  /** 인터넷이 끊겼다. 내 양이 없으면 맨 앞의 양이 말한다 */
  loseTouch() {
    const speaker = this.input?.sheep[0];
    if (speaker) this.say(speaker.id, '어? 안 들려...', 2600);
  }

  private hopFriends() {
    this.input?.sheep.forEach(({ id, state }, i) => {
      if (id === this.input?.myId || state === 'sulky') return;
      this.after(250 + i * 90, () => this.move(id, 'hop'));
    });
  }

  /** 자던 양도 말하는 동안에는 깨어 있다 */
  say(id: string, text: string, ms = 1500) {
    this.keepAwake(id, ms);
    this.show(id, text, ms);
  }

  private show(id: string, text: string, ms: number) {
    const said = ++this.count;
    this.says.set(id, { text, id: said });
    this.changed();
    this.after(ms, () => {
      if (this.says.get(id)?.id !== said) return;
      this.says.delete(id);
      this.changed();
    });
  }

  move(id: string, move: Move) {
    if (this.input?.calm) return;
    this.keepAwake(id, 900);
    this.moves.set(id, { move, id: ++this.count });
    this.changed();
  }

  /** 들고 있는 동안 위쪽에 보여줄 글 */
  hint(): string | null {
    const { held } = this.hand;
    const sheep = this.input?.sheep.find(({ id }) => id === held?.id);
    if (!held || !sheep) return null;
    const thing = this.thingFor(sheep.id);
    if (thing === 'tub') {
      return held.over ? '놓으면 씻겨요' : '욕조에 넣어보세요';
    }
    if (thing === 'cottage') {
      return held.over ? '놓으면 옷을 입혀요' : '집에 데려가면 옷을 입혀요';
    }
    return !isDirty(sheep.state) && sheep.id !== this.input?.myId
      ? '흔들흔들'
      : '잔디에 내려놓으세요';
  }

  /** 이 양을 데려갈 수 있는 곳 */
  thingFor(id: string): DropThing | null {
    const sheep = this.input?.sheep.find((one) => one.id === id);
    if (!sheep) return null;
    const mine = id === this.input?.myId;
    if (!isDirty(sheep.state)) return mine ? 'cottage' : null;
    return mine || sheep.canWash ? 'tub' : null;
  }

  private lifted(id: string) {
    try {
      localStorage.setItem(HELD_BEFORE, '1');
    } catch {
      // 저장이 막힌 브라우저에서는 다음에 또 알려준다
    }
    this.withSheep(id, (sheep, mine) => {
      const slept = this.wake(id);
      this.touched.add(id);
      if (slept) return;
      this.say(
        id,
        this.alreadyWashed(sheep)
          ? WASHED
          : this.lines.next(mine, 'held', sheep.state),
        1600,
      );
    });
  }

  /** 더러운데 주인이 올 때까지 또 씻길 수 없는 친구 양 */
  private alreadyWashed(sheep: Sheep) {
    const { myId } = this.input!;
    return (
      myId !== undefined &&
      sheep.id !== myId &&
      isDirty(sheep.state) &&
      !sheep.canWash
    );
  }

  private rubbed(id: string, at: Point) {
    this.withSheep(id, ({ state }) => {
      if (this.input?.calm || state === 'sulky' || state === 'shorn') return;
      const bit = ++this.count;
      const kind =
        state === 'fluffy'
          ? 'wool'
          : state === 'dirty' && bit % 4 === 0
            ? 'fly'
            : 'dust';
      this.bits = this.bits.slice(1 - MAX_BITS);
      this.toss(at, kind, bit);
    });
  }

  private toss(at: Point, kind: Bit['kind'], id = ++this.count) {
    this.bits = [
      ...this.bits,
      {
        ...at,
        id,
        kind,
        size: kind === 'fly' ? 30 : 18 + Math.random() * 14,
        drift: Math.random() * 90 - 45,
      },
    ];
    this.changed();
    this.after(kind === 'fly' ? 1800 : 1100, () => {
      this.bits = this.bits.filter((one) => one.id !== id);
      this.changed();
    });
  }

  private scatterWool(id: string) {
    const actor = this.flock.find(id);
    if (!actor || this.input?.calm) return;
    const { x, y, size } = this.flock.where(actor);
    const middle = y - (size * 0.5 * UNIT.x) / UNIT.y;
    for (const side of [-7, 0, 7]) {
      this.toss({ x: x + side, y: middle - Math.random() * 3 }, 'wool');
    }
  }

  private arrived(id: string) {
    this.move(id, 'hop');
    const { myId } = this.input!;
    if (this.newcomers.delete(id)) {
      this.say(id, '안녕!', 1800);
      if (myId && myId !== id) this.say(myId, '왔다!', 1800);
    }
    if (id === myId) this.finishArrivals();
  }

  private finishArrivals() {
    const arrivals = this.arrivals;
    this.arrivals = [];
    for (const resolve of arrivals) resolve();
  }

  private withSheep(id: string, run: (sheep: Sheep, mine: boolean) => void) {
    const sheep = this.input?.sheep.find((one) => one.id === id);
    if (sheep) run(sheep, id === this.input?.myId);
  }

  private after(ms: number, run: () => void) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      run();
    }, ms);
    this.timers.add(timer);
  }

  private changed() {
    this.version++;
    for (const listener of this.listeners) listener();
  }
}
