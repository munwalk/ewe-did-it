import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MIXED, slots, start, SULKY } from './flock.fixture';
import type { Place } from './geometry';

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('모이기', () => {
  it.each(['phone', 'pc'] as const)(
    '%s: 내 양은 맨 앞, 친구들은 남은 자리에 하나씩 선다',
    (layout) => {
      const { flock, arrived } = start(SULKY, layout);
      flock.play();
      vi.advanceTimersByTime(30_000);
      flock.gather();
      vi.advanceTimersByTime(15_000);
      const seats = slots(layout, 5);
      expect(flock.where(flock.actors[0])).toEqual(seats[0]);
      expect(flock.where(flock.actors[1])).toEqual(seats[1]);
      const key = (p: Place) => `${p.x},${p.y},${p.size}`;
      expect(flock.actors.map((a) => key(flock.where(a))).sort()).toEqual(
        seats.map(key).sort(),
      );
      // 삐진 양은 움직이지 않으니 도착하지도 않는다
      expect(arrived.sort()).toEqual(['0', '2', '3', '4']);
      expect(flock.actors.every((a) => !a.flipped)).toBe(true);
    },
  );

  it('걷다가 부르면 그 순간의 자리에서 방향을 바꾼다', () => {
    const { flock } = start(['fluffy', 'dusty'], 'phone');
    flock.play();
    vi.advanceTimersByTime(1500);
    const before = flock.where(flock.actors[0]);
    expect(before).not.toEqual(slots('phone', 2)[0]);
    flock.gather();
    expect(flock.actors[0].path.from).toEqual(before);
    expect(flock.where(flock.actors[0])).toEqual(before);
  });
});

it('화면을 떠나면 멈추고 돌아오면 다시 논다', () => {
  const { flock } = start(MIXED, 'phone');
  flock.play();
  vi.advanceTimersByTime(2000);
  flock.pause();
  const places = flock.actors.map((a) => flock.where(a));
  vi.advanceTimersByTime(60_000);
  expect(flock.actors.map((a) => flock.where(a))).toEqual(places);
  flock.resume();
  vi.advanceTimersByTime(5000);
  expect(flock.actors.map((a) => flock.where(a))).not.toEqual(places);
});

it('들려 있는 양은 부르거나 놀게 해도 움직이지 않는다', () => {
  const { flock } = start(MIXED, 'phone');
  const held = flock.actors[2];
  held.busy = true;
  const at = flock.where(held);
  flock.play();
  vi.advanceTimersByTime(20_000);
  flock.gather();
  vi.advanceTimersByTime(20_000);
  expect(flock.where(held)).toEqual(at);
});

it('움직임 줄이기를 켜면 놀지 않고 바로 모여 있다', () => {
  const { flock, sheep } = start(MIXED, 'phone');
  flock.sync(sheep, slots('phone', 5), 'phone', true);
  flock.play();
  vi.advanceTimersByTime(10_000);
  expect(flock.mode).toBe('line');
  expect(flock.actors.map((a) => flock.where(a))).toEqual(slots('phone', 5));
});

it('양이 새로 들어오면 새 자리로 걸어간다', () => {
  const { flock, sheep } = start(['fluffy', 'dusty'], 'phone');
  flock.sync(
    [...sheep, { id: 'new', state: 'fluffy' }],
    slots('phone', 3),
    'phone',
    false,
  );
  expect(flock.where(flock.actors[0])).toEqual(slots('phone', 2)[0]);
  vi.advanceTimersByTime(8000);
  expect(flock.where(flock.actors[0])).toEqual(slots('phone', 3)[0]);
});
