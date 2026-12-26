// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Sheep, SheepState } from '../api';
import { slots, start } from './flock.fixture';
import type { Layout } from './geometry';
import { positionAt } from './roam';
import { isSleepy, LATE_TALK, SLEEP_TALK, WAKE_TALK } from './sleep';
import { Stage } from './stage';

const sheep = (id: string, more: Partial<Sheep> = {}): Sheep => ({
  id,
  nickname: id,
  goal: '운동',
  days: 127,
  restingToday: false,
  state: 'fluffy',
  canWash: false,
  checkedInToday: true,
  wearing: [],
  ...more,
});
const awake = (id: string, state: SheepState = 'fluffy') =>
  sheep(id, { state, checkedInToday: false });

let stage: Stage;
const update = (flock: Sheep[], night = true, calm = false) =>
  stage.update({
    sheep: flock,
    myId: 'me',
    slots: slots('phone', flock.length),
    layout: 'phone',
    calm,
    night,
  });
const open = (flock: Sheep[], calm = false) => {
  stage = new Stage();
  update(flock, true, calm);
};
const said = (id: string) => stage.says.get(id)?.text;
const at = (id: string) => stage.flock.where(stage.flock.find(id)!);
const back = (id: string) => ({ x: at(id).x, y: at(id).y - 12 });

beforeEach(() => {
  localStorage.setItem('ewe:held', '1');
  vi.useFakeTimers({ now: 1_000_000 });
  stage = new Stage();
});
afterEach(() => {
  stage.leave();
  vi.useRealTimers();
});

it('밤에 오늘 했거나 쉬는 날인 깨끗한 양만 잔다', () => {
  const day = { checkedInToday: false, restingToday: false };
  const did = { ...day, checkedInToday: true };
  const rest = { ...day, restingToday: true };
  expect(isSleepy({ ...did, state: 'fluffy' }, true)).toBe(true);
  expect(isSleepy({ ...rest, state: 'fluffy' }, true)).toBe(true);
  expect(isSleepy({ ...did, state: 'shorn' }, true)).toBe(true);
  expect(isSleepy({ ...did, state: 'fluffy' }, false)).toBe(false);
  expect(isSleepy({ ...day, state: 'fluffy' }, true)).toBe(false);
  for (const state of ['dusty', 'dirty', 'sulky'] as const)
    expect(isSleepy({ ...did, state }, true)).toBe(false);
});

it('자는 양은 제자리에 있고 깨어 있는 양만 돌아다닌다', () => {
  open([sheep('me'), awake('a'), sheep('b')]);
  const before = at('me');
  stage.enter();
  expect(stage.isAsleep('me')).toBe(true);
  vi.advanceTimersByTime(60_000);
  expect(stage.flock.mode).toBe('play');
  expect(at('me')).toEqual(before);
  expect(stage.isAsleep('b')).toBe(true);
  expect(stage.isAsleep('a')).toBe(false);
  expect(at('a')).not.toEqual(slots('phone', 3)[1]);
});

it('가끔 잠꼬대를 한다. 잠꼬대로는 깨지 않는다', () => {
  open([sheep('me'), sheep('a')]);
  stage.enter();
  const heard = new Set<string>();
  for (let i = 0; i < 900; i++) {
    vi.advanceTimersByTime(100);
    for (const id of ['me', 'a']) {
      const text = said(id);
      if (text) heard.add(text);
      expect(stage.isAsleep(id)).toBe(true);
    }
  }
  expect([...heard].sort()).toEqual([...SLEEP_TALK].sort());
});

it('톡 누르면 깼다가 5초 뒤에 다시 잔다', () => {
  open([sheep('me'), awake('a')]);
  stage.tap('me');
  expect(said('me')).toBe(WAKE_TALK[0]);
  expect(stage.isAsleep('me')).toBe(false);
  vi.advanceTimersByTime(3000);
  // 깨어 있을 때 또 누르면 평소처럼 말하고 다시 5초를 센다
  stage.tap('me');
  expect(said('me')).toBe('왔어?');
  vi.advanceTimersByTime(4900);
  expect(stage.isAsleep('me')).toBe(false);
  vi.advanceTimersByTime(200);
  expect(stage.isAsleep('me')).toBe(true);
  stage.tap('me');
  expect(said('me')).toBe(WAKE_TALK[1]);
});

it('들거나 문지르면 깨고, 손을 떼고 5초 뒤에 그 자리에서 다시 잔다', () => {
  open([sheep('me'), awake('a')]);
  stage.hand.down('me', back('me'));
  vi.advanceTimersByTime(300);
  expect(said('me')).toBe(WAKE_TALK[0]);
  stage.hand.move('me', { x: 30, y: 60 });
  vi.advanceTimersByTime(9000);
  expect(stage.isAsleep('me')).toBe(false);
  stage.hand.up('me');
  vi.advanceTimersByTime(4900);
  expect(stage.isAsleep('me')).toBe(false);
  vi.advanceTimersByTime(300);
  expect(stage.isAsleep('me')).toBe(true);
  const { x } = at('me');
  expect(x).not.toBeCloseTo(slots('phone', 2)[0].x, 0);

  const hand = back('me');
  stage.hand.down('me', hand);
  stage.hand.move('me', { ...hand, x: hand.x + 5 });
  expect(said('me')).toBe(WAKE_TALK[1]);
  vi.advanceTimersByTime(300);
  stage.hand.up('me');
  vi.advanceTimersByTime(2000);
  expect(stage.isAsleep('me')).toBe(false);
  vi.advanceTimersByTime(4000);
  expect(stage.isAsleep('me')).toBe(true);
  expect(at('me').x).toBeCloseTo(x);
});

it('모여!를 누르면 일어나서 오고, 놀아!를 누르면 제자리로 가서 다시 잔다', () => {
  const flock = [awake('me'), sheep('a'), sheep('b'), sheep('c'), awake('d')];
  open(flock);
  stage.toggle();
  vi.advanceTimersByTime(20_000);
  expect(['a', 'b', 'c'].map((id) => stage.isAsleep(id))).toEqual([
    true,
    true,
    true,
  ]);
  stage.toggle();
  vi.advanceTimersByTime(20_000);
  expect(flock.some(({ id }) => stage.isAsleep(id))).toBe(false);
  stage.toggle();
  vi.advanceTimersByTime(60_000);
  for (const [i, id] of ['a', 'b', 'c'].entries()) {
    expect(stage.isAsleep(id)).toBe(true);
    expect(at(id)).toEqual(slots('phone', 5)[i + 1]);
  }
});

it('놀다가 밤이 되면 제자리로 걸어가서 잔다. 아침이 되면 다시 돌아다닌다', () => {
  const flock = [sheep('me'), sheep('a'), awake('b')];
  stage = new Stage();
  update(flock, false);
  stage.flock.play();
  vi.advanceTimersByTime(20_000);
  update(flock, true);
  expect(stage.isAsleep('me')).toBe(false);
  vi.advanceTimersByTime(30_000);
  expect(stage.isAsleep('me')).toBe(true);
  expect(at('me')).toEqual(slots('phone', 3)[0]);
  expect(at('a')).toEqual(slots('phone', 3)[1]);
  update(flock, false);
  expect(stage.isAsleep('me')).toBe(false);
  vi.advanceTimersByTime(8000);
  expect(at('me')).not.toEqual(slots('phone', 3)[0]);
});

it('밤에 오늘 했어요를 누르면 폴짝 뛴 다음 다 같이 잔다', async () => {
  open([awake('me'), sheep('a'), awake('b', 'dirty')]);
  stage.toggle();
  vi.advanceTimersByTime(10_000);
  const gathering = stage.gatherAround();
  expect(stage.isAsleep('a')).toBe(false);
  await vi.advanceTimersByTimeAsync(7000);
  await gathering;
  update([sheep('me'), sheep('a'), awake('b', 'dirty')]);
  stage.cheer();
  expect(stage.moves.get('me')?.move).toBe('puff');
  expect(stage.isAsleep('me')).toBe(false);
  await vi.advanceTimersByTimeAsync(3000);
  expect(stage.isAsleep('me')).toBe(true);
  expect(stage.isAsleep('a')).toBe(true);
  expect(stage.isAsleep('b')).toBe(false);
});

it('오늘 할 일을 안 한 양만 밤에 깨어 있는 말을 섞는다', () => {
  const taps = (id: string) =>
    Array.from({ length: 6 }, () => {
      stage.tap(id);
      return said(id);
    });
  open([
    awake('me'),
    { ...awake('a', 'dusty'), canWash: true },
    sheep('b', { state: 'dusty', canWash: true }),
  ]);
  for (const id of ['me', 'a'])
    expect(taps(id)).toEqual(expect.arrayContaining(LATE_TALK));
  expect(taps('b')).not.toContain(LATE_TALK[0]);
  update([awake('me'), awake('a')], false);
  expect(taps('me')).not.toContain(LATE_TALK[0]);
});

it('움직임 줄이기에서도 잔다', () => {
  open([sheep('me'), awake('a')], true);
  expect(stage.isAsleep('me')).toBe(true);
  stage.tap('me');
  expect(stage.isAsleep('me')).toBe(false);
  vi.advanceTimersByTime(5100);
  expect(stage.isAsleep('me')).toBe(true);
});

it.each([
  ['phone', 3, 1],
  ['phone', 5, 2],
  ['phone', 5, 3],
  ['pc', 5, 2],
] as [Layout, number, number][])(
  '%s %i마리 중 %i마리가 잘 때 자는 양을 뚫고 지나가지 않는다',
  (layout, count, sleepers) => {
    const { flock } = start(
      Array.from({ length: count }, () => 'fluffy'),
      layout,
      count,
    );
    flock.sync(
      flock.actors.map(({ id, state }, i) => ({
        id,
        state,
        sleepy: i < sleepers,
      })),
      slots(layout, count),
      layout,
      false,
    );
    flock.play();
    // 모여 있던 자리에서 흩어질 때는 겹친 채로 시작한다
    vi.advanceTimersByTime(12_000);
    let through = 0;
    let moved = 0;
    for (let t = 0; t < 5 * 60_000; t += 100) {
      vi.advanceTimersByTime(100);
      const places = flock.actors.map((a) => positionAt(a.path, Date.now()));
      for (const walker of places.slice(sleepers))
        for (const still of places.slice(0, sleepers))
          // 발이 거의 같은 높이인데 몸통이 겹쳤다
          if (
            Math.abs(walker.y - still.y) < 4 &&
            Math.abs(walker.x - still.x) < 0.25 * (walker.size + still.size)
          )
            through++;
      if (flock.actors.slice(sleepers).some((a) => a.path.ms > 0)) moved++;
    }
    flock.dispose();
    expect(through).toBe(0);
    expect(moved).toBeGreaterThan(300);
  },
);

it('나비는 가만히 서 있는 양에게만 앉고, 양은 가끔 말한다', () => {
  open([sheep('me'), sheep('a', { state: 'sulky' })]);
  expect(stage.isStill('me')).toBe(true);
  expect(stage.isStill('a')).toBe(false);
  expect(stage.isStill('없는 양')).toBe(false);

  stage.butterflySat(0.9);
  expect(said('me')).toBeUndefined();
  stage.butterflySat(0.1);
  expect(said('me')).toBe('앗, 나비다');
  vi.advanceTimersByTime(2000);
  expect(said('me')).toBe('가만히 있어야지...');

  stage.hand.down('me', back('me'));
  vi.advanceTimersByTime(600);
  expect(stage.isStill('me')).toBe(false);
});
