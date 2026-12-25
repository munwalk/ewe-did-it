import type { SheepState } from '../api';
import type { Place } from '../meadow/geometry';

/** 이름표 글자의 자리. x, y는 양 그림 대비 %고 글자 가운데 기준이다 */
export interface TagSpot {
  x: number;
  y: number;
  skew?: number;
  rotate?: number;
  scaleX: number;
}

/** web/public/sheep/tag.json. null이면 이름이 안 보이는 자세다 */
export interface TagInfo {
  stand: Record<SheepState, TagSpot | null>;
  turn: TagSpot[];
  walk: TagSpot;
  spin: Record<Exclude<SheepState, 'sulky'>, (TagSpot | null)[]>;
}

type Slots = Record<string, Place[]>;

export interface SheepInfo {
  states: Record<SheepState, { label: string }>;
  /** 'upTo5'는 5마리까지 쓰는 자리다 */
  slots: Slots;
  /** PC용 자리. 0보다 작거나 100보다 크면 가운데 띠 바깥이다 */
  slotsWide: Slots;
  tag: TagInfo;
}

const read = async <T>(path: string) => (await (await fetch(path)).json()) as T;

let cached: Promise<SheepInfo> | undefined;

/** web/public/sheep/의 sheep.json과 tag.json을 한 번만 읽는다 */
export function loadSheepInfo(): Promise<SheepInfo> {
  cached ??= Promise.all([
    read<Omit<SheepInfo, 'tag'>>('/sheep/sheep.json'),
    read<TagInfo>('/sheep/tag.json'),
  ])
    .then(([info, tag]) => ({ ...info, tag }))
    .catch((error: unknown) => {
      cached = undefined;
      throw error;
    });
  return cached;
}

/** 이 마릿수가 들어가는 가장 작은 배치를 고른다 */
export function slotsFor(slots: Slots, count: number): Place[] {
  const fitting = Object.values(slots)
    .filter((places) => places.length >= count)
    .sort((a, b) => a.length - b.length);
  return fitting[0];
}

export const maxPlaces = (info: SheepInfo) =>
  Math.max(...Object.values(info.slots).map((slots) => slots.length));
