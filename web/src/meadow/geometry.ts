import type { SheepState } from '../api';

export type Layout = 'phone' | 'pc';

/** x와 size는 가운데 폰 너비 띠 대비 %, y는 띠 높이 대비 %. x, y는 발 위치다 */
export interface Place {
  x: number;
  y: number;
  size: number;
}

/** 띠 너비를 390px로 봤을 때 1%가 몇 px인지. 거리와 속도는 모두 이 기준이다 */
export const UNIT = { x: 3.9, y: 8.44 };

export type ThingKind = 'tree' | 'mailbox' | 'cottage' | 'tub' | 'sign';

/** 그림 너비 = size x scale(px), 그림에서 바닥점이 있는 곳(0~1), 겹치는 순서 */
export const THINGS: Record<
  ThingKind,
  { scale: number; ax: number; ay: number; z: number }
> = {
  tree: { scale: 3.29, ax: 0.464, ay: 0.879, z: 20 },
  mailbox: { scale: 2.68, ax: 0.448, ay: 0.846, z: 22 },
  cottage: { scale: 4.01, ax: 0.445, ay: 0.84, z: 24 },
  tub: { scale: 3.44, ax: 0.453, ay: 0.69, z: 50 },
  sign: { scale: 2.52, ax: 0.444, ay: 0.747, z: 77 },
};

const place = (x: number, y: number, size: number): Place => ({ x, y, size });

export const GROUND: Record<
  Layout,
  {
    /** 돌아다니는 곳 */
    left: number;
    right: number;
    top: number;
    bottom: number;
    /** 폰보다 양이 크고 빠른 정도 */
    zoom: number;
    /** 모여 있을 때 잔디에 내려놓은 양의 크기 = base + (y - 50) * slope */
    base: number;
    slope: number;
    things: Partial<Record<ThingKind, Place>>;
  }
> = {
  phone: {
    left: 14,
    right: 86,
    top: 45,
    bottom: 84,
    zoom: 1,
    base: 42,
    slope: 0.79,
    // 들었을 때만 나타난다
    things: { tub: place(50, 38, 40), cottage: place(50, 38, 40) },
  },
  pc: {
    left: -90,
    right: 190,
    top: 49,
    bottom: 84,
    zoom: 1.35,
    base: 54,
    slope: 1.06,
    things: {
      tree: place(16, 33.5, 44),
      mailbox: place(76, 34.5, 44),
      cottage: place(-52, 39, 54),
      tub: place(144, 40, 44),
    },
  },
};

const SIGNS = [
  place(118, 60, 66),
  place(118, 62, 62),
  place(50, 50, 54),
  place(104, 50, 54),
];

/** PC의 팻말 자리. 다섯 마리가 다 차면 없다 */
export function signPlace(count: number): Place | null {
  return SIGNS[Math.max(1, count) - 1] ?? null;
}

/** 물건 그림의 가운데쯤. 390px 기준 px */
export function thingCenter(kind: 'tub' | 'cottage', at: Place) {
  const lift = kind === 'tub' ? 38 / 31 : 42 / 37;
  return { x: at.x * UNIT.x, y: at.y * UNIT.y - lift * at.size };
}

/** 상태마다 걷는 빠르기. 삐진 양은 걷지 않는다 */
export const SPEED: Record<SheepState, number> = {
  fluffy: 1,
  shorn: 1,
  dusty: 0.85,
  dirty: 0.55,
  sulky: 0,
};

export const isDirty = (state: SheepState) =>
  state === 'dusty' || state === 'dirty' || state === 'sulky';
