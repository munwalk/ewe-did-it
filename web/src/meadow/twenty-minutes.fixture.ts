import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MIXED, start, SULKY } from './flock.fixture';
import { GROUND, type Layout } from './geometry';
import { overlaps, positionAt } from './roam';

/** 가짜 시간으로 20분을 돌린다. 오래 걸려서 폰과 PC 파일로 나눠 동시에 돌린다 */
export function describeTwentyMinutes(layout: Layout) {
  beforeEach(() => {
    vi.useFakeTimers({ now: 1_000_000 });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const cases = [2, 3, 4, 5].flatMap((count) => [
    [count, '모두 걷는다', MIXED.slice(0, count)] as const,
    [count, '한 마리는 삐졌다', SULKY.slice(0, count)] as const,
  ]);
  it.each(cases)('%i마리, %s', (count, _name, states) => {
    const { flock } = start([...states], layout, count);
    flock.play();
    const STEP = 100;
    let overlapped = 0;
    let idle = 0;
    let longestIdle = 0;
    let samples = 0;
    let strayed = false;
    const { left, right, top, bottom } = GROUND[layout];
    for (let t = 0; t < 20 * 60_000; t += STEP) {
      vi.advanceTimersByTime(STEP);
      const places = flock.actors.map((a) => positionAt(a.path, Date.now()));
      samples++;
      if (
        places.some((a, i) => places.slice(i + 1).some((b) => overlaps(a, b)))
      )
        overlapped++;
      idle = flock.actors.some((a) => a.pose.type !== 'stand')
        ? 0
        : idle + STEP;
      longestIdle = Math.max(longestIdle, idle);
      strayed ||= flock.actors.some(
        ({ state, path: { to } }) =>
          state !== 'sulky' &&
          (to.x < left || to.x > right || to.y < top || to.y > bottom),
      );
    }
    expect(strayed).toBe(false);
    expect(longestIdle).toBeLessThanOrEqual(3000);
    expect(overlapped / samples).toBeLessThan(0.05);
    flock.dispose();
  });
}
