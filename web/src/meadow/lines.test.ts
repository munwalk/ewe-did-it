import { expect, it } from 'vitest';
import { Lines, MATCHING } from './lines';

const taps = (
  state: 'fluffy' | 'shorn' | 'dirty',
  mine: boolean,
  matching: boolean,
) => {
  const lines = new Lines();
  return Array.from({ length: 8 }, () =>
    lines.next(mine, 'tap', state, matching),
  );
};

it('깔맞춤한 깨끗한 양은 평소 말에 자랑을 섞는다. 친구 양도 같다', () => {
  for (const mine of [true, false]) {
    for (const state of ['fluffy', 'shorn'] as const) {
      const said = taps(state, mine, true);
      expect(said).toContain(MATCHING);
      expect(new Set(said).size).toBeGreaterThan(2);
    }
  }
});

it('깔맞춤이 아니거나 더러우면 자랑하지 않는다', () => {
  expect(taps('fluffy', true, false)).not.toContain(MATCHING);
  expect(taps('dirty', true, true)).not.toContain(MATCHING);
});
