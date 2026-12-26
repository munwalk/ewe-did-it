import type { SheepState } from '../api';
import {
  GROUND,
  type Layout,
  type Place,
  signPlace,
  SPEED,
  UNIT,
} from './geometry';
import {
  distance,
  findSpot,
  type Path,
  pathTo,
  planArrival,
  planGather,
  planPlay,
  planStroll,
  playSize,
  positionAt,
  stay,
  type Walker,
} from './roam';

export type Mode = 'line' | 'play';

/** 화면에 그릴 자세 */
export type Pose =
  | { type: 'stand' }
  | { type: 'turn'; frame: number }
  /** cycle은 다리가 한 바퀴 도는 시간(ms) */
  | { type: 'walk'; cycle: number };

export interface Actor {
  id: string;
  state: SheepState;
  path: Path;
  pose: Pose;
  /** 오른쪽을 보고 있으면 그림을 뒤집는다 */
  flipped: boolean;
  /** 지금 그릴 자리. ms 동안 그 자리로 옮겨간다 */
  shown: Place & { ms: number };
  /** 손에 들려 있거나 욕탕에 있어서 스스로 움직이지 않는다 */
  busy: boolean;
  /** 밤이라 제자리에서 잔다. 부를 때만 걷는다 */
  sleepy: boolean;
  timer?: ReturnType<typeof setTimeout>;
  misses: number;
}

type TurnStep = number | 'flip';
const FRAME_MS = 42;
const TURN_AROUND: TurnStep[] = [5, 4, 3, 2, 1, 0, 'flip', 0, 1, 2, 3, 4, 5];
/** 새로 온 양은 돌아다니는 곳보다 이만큼 바깥에서 걸어 들어온다 */
const OUTSIDE = 34;
const between = (random: number, min: number, max: number) =>
  min + random * (max - min);

/**
 * 양들이 놀고 모이는 것을 맡는다. 화면은 모르고, 바뀔 때마다 onChange를 부른다.
 * actors의 순서는 자리 순서다. 첫 번째가 맨 앞자리다.
 */
export class Flock {
  actors: Actor[] = [];
  mode: Mode = 'line';
  layout: Layout = 'phone';
  private slots: Place[] = [];
  private paused = false;
  private calm = false;
  private readonly onChange: () => void;
  private readonly onArrive: (id: string) => void;
  private readonly random: () => number;

  constructor(
    onChange: () => void = () => {},
    onArrive: (id: string) => void = () => {},
    random: () => number = Math.random,
  ) {
    this.onChange = onChange;
    this.onArrive = onArrive;
    this.random = random;
  }

  /** 서버에서 받은 양들과 자리로 맞춘다. calm이면 움직임 없이 자리만 바꾼다 */
  sync(
    sheep: { id: string; state: SheepState; sleepy?: boolean }[],
    slots: Place[],
    layout: Layout,
    calm: boolean,
  ) {
    const before = this.actors;
    const moved =
      layout !== this.layout ||
      calm !== this.calm ||
      sheep.length !== before.length ||
      sheep.some(({ id }, i) => before[i]?.id !== id);
    const restart = layout !== this.layout || calm !== this.calm;
    this.layout = layout;
    this.slots = slots;
    this.calm = calm;
    if (calm) this.mode = 'line';
    // 들판을 처음 열었을 때 있던 양은 이미 자리에 있다
    const walksIn = before.length > 0 && !restart && !calm && !this.paused;
    const goingHome: Actor[] = [];
    this.actors = sheep.map(({ id, state, sleepy = false }, i) => {
      const actor = before.find((one) => one.id === id);
      if (!actor || restart) {
        if (actor) this.clear(actor);
        const outside = !actor && walksIn && SPEED[state] > 0;
        const at = outside ? this.edge(slots[i]) : slots[i];
        return this.create(id, state, sleepy, at);
      }
      const slowed = SPEED[state] === 0 && SPEED[actor.state] > 0;
      const woke =
        SPEED[state] > 0 &&
        !sleepy &&
        (SPEED[actor.state] === 0 || actor.sleepy);
      if (sleepy && (moved || !actor.sleepy)) goingHome.push(actor);
      actor.state = state;
      actor.sleepy = sleepy;
      // 삐진 양은 놀 때도 자기 자리에 있다
      if (!actor.busy && SPEED[state] === 0 && (slowed || moved)) {
        this.glide(actor, slots[i], 420);
      }
      if (woke && this.mode === 'play') this.rest(actor);
      return actor;
    });
    for (const actor of before) {
      if (!this.actors.includes(actor)) this.clear(actor);
    }
    if (moved && !restart && before.length > 0 && this.mode === 'line') {
      this.gather();
    } else if (this.mode === 'play') {
      for (const actor of this.actors) {
        if (!before.includes(actor) && walksIn && SPEED[actor.state] > 0) {
          this.walkIn(actor);
        }
      }
      for (const actor of goingHome) this.walkHome(actor);
    }
    this.onChange();
  }

  /** 지금 있는 자리 */
  where(actor: Actor): Place {
    return positionAt(actor.path, Date.now());
  }

  find(id: string) {
    return this.actors.find((actor) => actor.id === id);
  }

  /** 잔디에 서 있을 때의 크기 */
  sizeAt = (y: number) => {
    const { base, slope } = GROUND[this.layout];
    return this.mode === 'line'
      ? base + (y - 50) * slope
      : playSize(y, this.layout);
  };

  play() {
    if (this.calm) return;
    this.mode = 'play';
    for (const actor of this.actors) if (actor.sleepy) this.walkHome(actor);
    const plan = planPlay(
      this.walkers(),
      this.obstacles(),
      Date.now(),
      this.layout,
      this.random,
    );
    plan.forEach((path, i) => {
      const actor = this.actors[i];
      if (path) this.go(actor, path, false, () => this.rest(actor));
    });
    this.onChange();
  }

  gather() {
    this.mode = 'line';
    if (this.calm) {
      this.actors.forEach((actor, i) => {
        if (!actor.busy) this.put(actor, this.slots[i]);
      });
      this.onChange();
      return;
    }
    const plan = planGather(
      // 자던 양도 일어나서 온다
      this.walkers(true),
      this.slots,
      Date.now(),
      this.layout,
    );
    plan.forEach((path, i) => {
      const actor = this.actors[i];
      if (path) this.go(actor, path, true, () => this.onArrive(actor.id));
    });
    this.onChange();
  }

  /** 지금 자리에 세운다. 다시 놀게 하려면 rest를 부른다 */
  stop(actor: Actor) {
    const at = this.where(actor);
    this.clear(actor);
    this.put(actor, at);
    actor.flipped = false;
  }

  /** 잠깐 쉬었다가 다시 다닌다 */
  rest(actor: Actor, ms?: number) {
    if (this.mode !== 'play' || this.paused) return;
    clearTimeout(actor.timer);
    // 모두 멈춰 있으면 심심하니 덜 쉰다
    const someoneMoves = this.actors.some(
      (other) => other !== actor && other.path.ms > 0,
    );
    const pause = ms ?? between(this.random(), 900, someoneMoves ? 3100 : 1900);
    actor.timer = setTimeout(() => this.stroll(actor), pause);
  }

  /** 가까운 빈자리로 옮긴다. 돌려주는 값은 내려앉을 자리다 */
  land(actor: Actor, want: { x: number; y: number }, ms: number) {
    const now = Date.now();
    const others = this.actors
      .filter((other) => other !== actor)
      .flatMap((other) => [positionAt(other.path, now), other.path.to]);
    const spot = findSpot(
      want,
      [...others, ...this.obstacles().map((path) => path.to)],
      this.layout,
      this.sizeAt,
    );
    this.glide(actor, spot, ms);
    this.rest(actor, ms + 1500);
  }

  pause() {
    if (this.paused) return;
    this.paused = true;
    this.actors.forEach((actor, i) => {
      if (actor.busy) return;
      if (this.mode === 'play') this.stop(actor);
      else if (actor.path.ms > 0) {
        const to = SPEED[actor.state] ? actor.path.to : this.slots[i];
        this.clear(actor);
        this.put(actor, to);
        actor.flipped = false;
      } else this.clear(actor);
    });
    this.onChange();
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    for (const actor of this.actors) {
      if (!actor.busy) this.rest(actor, between(this.random(), 300, 1500));
    }
  }

  /** 들판을 떠날 때. 다시 들어오면 모두 자리에서 시작한다 */
  dispose() {
    for (const actor of this.actors) this.clear(actor);
    this.actors = [];
    this.mode = 'line';
  }

  /** 자리에 바로 놓는다 */
  put(actor: Actor, at: Place) {
    actor.path = stay(at);
    actor.shown = { ...at, ms: 0 };
    actor.pose = { type: 'stand' };
  }

  private create(
    id: string,
    state: SheepState,
    sleepy: boolean,
    at: Place,
  ): Actor {
    return {
      id,
      state,
      path: stay(at),
      pose: { type: 'stand' },
      flipped: false,
      shown: { ...at, ms: 0 },
      busy: false,
      sleepy,
      misses: 0,
    };
  }

  /** 가까운 옆 화면 밖 */
  private edge(slot: Place): Place {
    const { left, right } = GROUND[this.layout];
    return { ...slot, x: slot.x < 50 ? left - OUTSIDE : right + OUTSIDE };
  }

  /** 다들 놀고 있을 때 새 양이 자기 자리로 걸어온다 */
  private walkIn(actor: Actor) {
    const slot = this.slots[this.actors.indexOf(actor)];
    const others = this.actors
      .filter((other) => other !== actor)
      .map((other) => other.path.to);
    const spot = findSpot(
      slot,
      [...others, ...this.obstacles().map((path) => path.to)],
      this.layout,
      this.sizeAt,
    );
    const path = pathTo(
      { path: actor.path, speed: SPEED[actor.state] },
      spot,
      Date.now(),
      this.layout,
      { fast: true },
    );
    this.go(actor, path, true, () => {
      this.onArrive(actor.id);
      this.rest(actor);
    });
  }

  /** 잘 양이 자기 자리로 간다 */
  private walkHome(actor: Actor) {
    const slot = this.slots[this.actors.indexOf(actor)];
    if (actor.busy) return;
    if (this.paused) {
      this.put(actor, slot);
      return;
    }
    if (distance(this.where(actor), slot) < 1) return;
    const others = this.actors
      .filter((other) => other !== actor)
      .map((other) => other.path);
    const { path } = planArrival(
      { path: actor.path, speed: SPEED[actor.state] },
      slot,
      [...others, ...this.obstacles()],
      Date.now(),
      this.layout,
      false,
    );
    this.go(actor, path, false, () => {});
  }

  private glide(actor: Actor, to: Place, ms: number) {
    this.clear(actor);
    this.put(actor, to);
    actor.flipped = false;
    if (!this.calm) actor.shown.ms = ms;
    this.onChange();
  }

  private walkers(calling = false): Walker[] {
    return this.actors.map((actor) => ({
      path: actor.path,
      speed: actor.busy || (actor.sleepy && !calling) ? 0 : SPEED[actor.state],
    }));
  }

  /** PC의 팻말도 피한다 */
  private obstacles(): Path[] {
    const sign = this.layout === 'pc' ? signPlace(this.actors.length) : null;
    return sign ? [stay({ ...sign, size: sign.size * 0.55 })] : [];
  }

  private stroll(actor: Actor) {
    if (this.mode !== 'play' || this.paused || actor.busy) return;
    const speed = SPEED[actor.state];
    if (!speed || actor.sleepy) return;
    const others = this.actors
      .filter((other) => other !== actor)
      .map((other) => other.path);
    const path = planStroll(
      { path: actor.path, speed },
      [...others, ...this.obstacles()],
      Date.now(),
      this.layout,
      // 세 번 연속 못 찾으면 한 번 스치는 길까지는 간다
      { random: this.random, maxClashes: actor.misses > 2 ? 1 : 0 },
    );
    if (!path) {
      actor.misses++;
      this.rest(actor, between(this.random(), 300, 800));
      return;
    }
    actor.misses = 0;
    this.go(actor, path, false, () => this.rest(actor));
  }

  /** 서 있기 → 몸 돌리기 → 걷기 → 몸 돌리기 → 서 있기 */
  private go(actor: Actor, path: Path, fast: boolean, done: () => void) {
    this.clear(actor);
    const now = Date.now();
    const far = distance(path.from, path.to);
    const small = far < 6;
    const faces = path.to.x > path.from.x === actor.flipped;
    const sideways =
      actor.pose.type === 'walk' ||
      (actor.pose.type === 'turn' && actor.pose.frame > 3);
    let turning: TurnStep[];
    if (small) turning = [];
    else if (sideways) turning = faces ? [] : TURN_AROUND;
    else turning = faces ? [3, 4, 5] : [1, 0, 'flip', 0, 1, 2, 3, 4, 5];
    const turnMs = turning.filter((f) => f !== 'flip').length * FRAME_MS;
    const start = Math.max(path.start, now + turnMs);
    actor.path = { ...path, start };
    actor.shown = { ...path.from, ms: 0 };
    if (sideways) actor.pose = { type: 'turn', frame: 6 };

    const walk = () => {
      // 발이 미끄러지지 않게 한 바퀴에 가는 거리를 그림 크기에 맞춘다
      const stride = 0.178 * ((path.from.size + path.to.size) / 2) * UNIT.x;
      const halves = Math.max(
        1,
        Math.round((far / (stride / 2)) * (fast ? 0.62 : 1)),
      );
      actor.pose = small
        ? { type: 'stand' }
        : { type: 'walk', cycle: (2 * path.ms) / halves };
      actor.shown = { ...path.to, ms: path.ms };
      this.onChange();
      this.after(actor, path.ms, arrive);
    };
    const arrive = () => {
      actor.path = stay(path.to);
      actor.shown = { ...path.to, ms: 0 };
      const faceFront = this.mode === 'line' && actor.flipped;
      const back: TurnStep[] = [
        ...(small ? [] : faceFront ? [6, 5, 4, 3, 2] : [6, 5, 4, 3]),
        ...(faceFront ? ([1, 0, 'flip', 0, 1] as TurnStep[]) : []),
      ];
      this.turn(actor, back, () => {
        actor.pose = { type: 'stand' };
        this.onChange();
        done();
      });
    };
    this.after(actor, start - turnMs - now, () =>
      this.turn(actor, turning, walk),
    );
  }

  private turn(actor: Actor, steps: TurnStep[], done: () => void) {
    let [step, ...rest] = steps;
    if (step === 'flip') {
      actor.flipped = !actor.flipped;
      [step, ...rest] = rest;
    }
    if (step === undefined) {
      done();
      return;
    }
    actor.pose = { type: 'turn', frame: step as number };
    this.onChange();
    this.after(actor, FRAME_MS, () => this.turn(actor, rest, done));
  }

  private after(actor: Actor, ms: number, run: () => void) {
    clearTimeout(actor.timer);
    actor.timer = setTimeout(run, Math.max(0, ms));
  }

  private clear(actor: Actor) {
    clearTimeout(actor.timer);
    actor.timer = undefined;
  }
}
