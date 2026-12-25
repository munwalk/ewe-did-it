import { readFileSync } from 'node:fs';
import type { SheepState } from '../api';
import { Flock } from './flock';
import type { Layout, Place } from './geometry';

const info = JSON.parse(readFileSync('public/sheep/sheep.json', 'utf8')) as {
  slots: Record<string, Place[]>;
  slotsWide: Record<string, Place[]>;
};
export const slots = (layout: Layout, count: number) =>
  (layout === 'pc' ? info.slotsWide : info.slots)[`upTo${count}`];

/** 매번 같은 결과가 나오는 무작위 */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function start(states: SheepState[], layout: Layout, seed = 1) {
  const arrived: string[] = [];
  const flock = new Flock(
    () => {},
    (id) => arrived.push(id),
    seeded(seed),
  );
  const sheep = states.map((state, i) => ({ id: `${i}`, state }));
  flock.sync(sheep, slots(layout, states.length), layout, false);
  return { flock, arrived, sheep };
}

export const MIXED: SheepState[] = [
  'fluffy',
  'dusty',
  'dirty',
  'fluffy',
  'shorn',
];
export const SULKY: SheepState[] = [
  'fluffy',
  'sulky',
  'dirty',
  'dusty',
  'fluffy',
];
