import { GROUND, type Layout, type Place, UNIT } from './geometry';

/** 어디서 어디로 언제 가는지. ms는 걷는 시간이고 0이면 도착점에 서 있는 것이다 */
export interface Path {
  from: Place;
  to: Place;
  start: number;
  ms: number;
}

export interface Walker {
  path: Path;
  /** 0이면 움직이지 않는다 */
  speed: number;
}

type Random = () => number;

export const PLAY_SPEED = 34;
export const GATHER_SPEED = 115;
/** 몸을 돌리는 시간. 출발은 이만큼 늦는다 */
const TURN_MS = 260;

export const stay = (at: Place): Path => ({
  from: at,
  to: at,
  start: 0,
  ms: 0,
});

export function positionAt({ from, to, start, ms }: Path, now: number): Place {
  const k = ms ? Math.max(0, Math.min(1, (now - start) / ms)) : 1;
  return {
    x: from.x + (to.x - from.x) * k,
    y: from.y + (to.y - from.y) * k,
    size: from.size + (to.size - from.size) * k,
  };
}

/** 모자와 이름 글자까지 넣어서 두 양이 겹쳤는지 */
export function overlaps(a: Place, b: Place): boolean {
  const front = a.y > b.y ? a : b;
  return (
    Math.abs(a.x - b.x) < 0.355 * (a.size + b.size) &&
    Math.abs(a.y - b.y) < 0.33 * front.size + 3
  );
}

/** 390px 기준 거리 */
export const distance = (a: Place, b: Place) =>
  Math.hypot((a.x - b.x) * UNIT.x, (a.y - b.y) * UNIT.y);

/** 14번이면 그 사이에 스치는 것을 놓쳐서 두 배로 본다 */
const STEPS = 28;

/** 가는 길에서 다른 양들과 겹치는 횟수. 이미 겹쳐 있으면 앞쪽 절반은 봐준다 */
export function countClashes(path: Path, others: Path[], now: number): number {
  const end = path.start + path.ms;
  let clashes = 0;
  for (const other of others) {
    const stuck = overlaps(positionAt(path, now), positionAt(other, now));
    const last = Math.max(end, other.start + other.ms);
    for (let step = 0; step <= STEPS; step++) {
      if (stuck && step / STEPS < 0.5) continue;
      const t = now + ((last - now) * step) / STEPS;
      if (overlaps(positionAt(path, t), positionAt(other, t))) clashes++;
    }
  }
  return clashes;
}

/** 도착한 다음에 다른 양이 설 자리와 겹치는지 */
const endsOverlapped = (path: Path, others: Path[]) =>
  others.some((other) => overlaps(path.to, other.to));

/** 놀 때의 크기. 뒤에 있을수록 작다 */
export const playSize = (y: number, layout: Layout) =>
  (31 + (y - 40) * 0.3) * GROUND[layout].zoom;

export function pathTo(
  walker: Walker,
  to: Place,
  now: number,
  layout: Layout,
  { fast = false, delay = 0 } = {},
): Path {
  const from = positionAt(walker.path, now);
  const speed =
    (fast ? GATHER_SPEED : PLAY_SPEED) *
    GROUND[layout].zoom *
    (walker.speed || 1);
  return {
    from,
    to,
    start: now + delay + TURN_MS,
    ms: Math.max(1, (distance(from, to) / speed) * 1000),
  };
}

function randomPlace(layout: Layout, random: Random): Place {
  const { left, right, top, bottom } = GROUND[layout];
  const y = top + random() * (bottom - top);
  return {
    x: left + random() * (right - left),
    y,
    size: playSize(y, layout),
  };
}

/**
 * 놀기 시작할 때. 모여 있으면 서로 겹친 것으로 나와서 한 마리씩은 길을 못 찾는다.
 * 모두의 갈 곳을 한 벌씩 뽑아 가장 덜 겹치는 것을 고른다. 못 걷는 양은 null이다.
 */
export function planPlay(
  walkers: Walker[],
  obstacles: Path[],
  now: number,
  layout: Layout,
  random: Random = Math.random,
): (Path | null)[] {
  const still = walkers.filter((w) => !w.speed).map((w) => w.path);
  let best: (Path | null)[] = walkers.map(() => null);
  let bestCost = Infinity;
  for (let round = 0; round < 400 && bestCost > 0; round++) {
    const chosen: Path[] = [];
    let cost = 0;
    const plan = walkers.map((walker) => {
      if (!walker.speed) return null;
      const path = pathTo(walker, randomPlace(layout, random), now, layout, {
        delay: chosen.length * 250,
      });
      const far = distance(path.from, path.to);
      if (far < 45 || far > 260 * GROUND[layout].zoom) cost += 6;
      const others = [...still, ...obstacles, ...chosen];
      cost += countClashes(path, others, now);
      // 겹친 채로 멈추면 오래 가니까 지나가다 스치는 것보다 나쁘다
      if (endsOverlapped(path, others)) cost += 20;
      chosen.push(path);
      return path;
    });
    if (cost < bestCost) {
      bestCost = cost;
      best = plan;
    }
  }
  return best;
}

/**
 * 놀다가 다음에 갈 곳. 스치지 않는 길이 없으면 null이다.
 * 구석에서 다른 양과 겹쳐 있으면 규칙에 맞는 길이 아예 없을 수 있다.
 * 그래서 스쳐도 될 때는, 겹친 양은 덜 겹치면서 빈 곳에 닿는 길로 빠져나간다.
 */
export function planStroll(
  walker: Walker,
  others: Path[],
  now: number,
  layout: Layout,
  {
    random = Math.random,
    maxClashes = 0,
  }: { random?: Random; maxClashes?: number } = {},
): Path | null {
  const at = positionAt(walker.path, now);
  const escaping =
    maxClashes > 0 &&
    others.some((other) => overlaps(at, positionAt(other, now)));
  let best: Path | null = null;
  let bestScore = -Infinity;
  for (let i = 0; i < 90; i++) {
    const path = pathTo(walker, randomPlace(layout, random), now, layout);
    const far = distance(path.from, path.to);
    if (far < 40 || far > 230 * GROUND[layout].zoom) continue;
    const clashes = countClashes(path, others, now);
    const score = random() - clashes;
    const allowed = escaping
      ? !endsOverlapped(path, others)
      : clashes <= maxClashes;
    if (allowed && score > bestScore) {
      bestScore = score;
      best = path;
    }
  }
  return best;
}

/** 다른 양들과 덜 겹치게 출발을 늦춘 길. 늦을수록, 오래 걸릴수록 나쁘다 */
export function planArrival(
  walker: Walker,
  slot: Place,
  others: Path[],
  now: number,
  layout: Layout,
  fast: boolean,
): { path: Path; score: number } {
  let best = { path: walker.path, score: Infinity };
  for (let delay = 0; delay <= 3000; delay += 300) {
    const path = pathTo(walker, slot, now, layout, { fast, delay });
    const score =
      countClashes(path, others, now) * 4 +
      delay / 500 +
      (path.start + path.ms - now) / 1500;
    if (score < best.score) best = { path, score };
  }
  return best;
}

function permutations<T>(items: T[]): T[][] {
  if (items.length < 2) return [items];
  return items.flatMap((item, i) =>
    permutations(items.toSpliced(i, 1)).map((rest) => [item, ...rest]),
  );
}

/**
 * 모일 때. walkers와 slots의 첫 번째가 내 양이고, 못 걷는 양은 자기 자리에 있다.
 * 친구들의 자리는 덜 겹치고 빨리 모이는 조합으로 고른다.
 */
export function planGather(
  walkers: Walker[],
  slots: Place[],
  now: number,
  layout: Layout,
): (Path | null)[] {
  const free = walkers.flatMap((w, i) => (i > 0 && w.speed ? [i] : []));
  const first = walkers[0]?.speed ? [0] : [];
  let best: (Path | null)[] = walkers.map(() => null);
  let bestCost = Infinity;
  for (const seats of permutations(free)) {
    const jobs = [
      ...first.map((i) => ({ i, slot: slots[0] })),
      ...free.map((i, n) => ({ i, slot: slots[seats[n]] })),
    ]
      .map((job) => ({
        ...job,
        ms: pathTo(walkers[job.i], job.slot, now, layout, { fast: true }).ms,
      }))
      .sort((a, b) => a.ms - b.ms);
    const plan: (Path | null)[] = walkers.map(() => null);
    let cost = 0;
    for (const { i, slot } of jobs) {
      // 아직 길을 정하지 않은 양은 지금 자리에 서 있는 것으로 본다
      const others = walkers.flatMap((w, j) =>
        j === i ? [] : [plan[j] ?? stay(positionAt(w.path, now))],
      );
      const { path, score } = planArrival(
        walkers[i],
        slot,
        others,
        now,
        layout,
        true,
      );
      plan[i] = path;
      cost += score;
    }
    if (cost < bestCost) {
      bestCost = cost;
      best = plan;
    }
  }
  return best;
}

/** 내려놓은 곳에서 가장 가까운 빈자리 */
export function findSpot(
  want: { x: number; y: number },
  others: Place[],
  layout: Layout,
  sizeAt: (y: number) => number,
): Place {
  const { left, right, top, bottom } = GROUND[layout];
  const place = (x: number, y: number): Place => ({ x, y, size: sizeAt(y) });
  const isFree = (at: Place) =>
    others.every(
      (o) =>
        Math.abs(at.x - o.x) >= 0.27 * (at.size + o.size) ||
        Math.abs(at.y - o.y) >= 0.2 * (at.y > o.y ? at.size : o.size) + 2,
    );
  const wanted = place(
    Math.max(left, Math.min(right, want.x)),
    Math.max(top, Math.min(bottom, want.y)),
  );
  if (isFree(wanted)) return wanted;
  let best = wanted;
  let nearest = Infinity;
  for (let y = 49; y <= bottom; y++) {
    for (let x = left; x <= right; x += 1.5) {
      const at = place(x, y);
      const far = distance(at, wanted);
      if (far < nearest && isFree(at)) {
        nearest = far;
        best = at;
      }
    }
  }
  return best;
}
