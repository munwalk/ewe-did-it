import type { SheepState } from '../api';

interface Slot {
  x: number;
  y: number;
  size: number;
}

type Slots = Record<string, Slot[]>;

/** web/public/sheep/sheep.json에서 들판에 쓰는 부분 */
export interface SheepInfo {
  states: Record<SheepState, { label: string; src: string }>;
  footAnchor: { x: number; y: number };
  /** 'upTo5'는 5마리까지 쓰는 자리다 */
  slots: Slots;
  /** PC용 자리. 가운데 폰 너비 띠 대비 %라 0보다 작거나 100보다 크면 띠 바깥이다 */
  slotsWide: Slots;
}

/** meadow.webp의 크기 */
const MEADOW_RATIO = 1170 / 2532;

/** 이 마릿수가 들어가는 가장 작은 배치를 고른다. */
export function slotsFor(slots: Slots, count: number): Slot[] {
  const fitting = Object.values(slots)
    .filter((places) => places.length >= count)
    .sort((a, b) => a.length - b.length);
  return fitting[0];
}

export function maxPlaces(info: SheepInfo): number {
  return Math.max(...Object.values(info.slots).map((slots) => slots.length));
}

/** 자리 순서. 내 양이 첫 번째고 나머지는 입장한 순서다. */
export function seatOrder<T extends { id: string }>(
  sheep: T[],
  myId: string | undefined,
): T[] {
  return [
    ...sheep.filter(({ id }) => id === myId),
    ...sheep.filter(({ id }) => id !== myId),
  ];
}

/** 값은 모두 폰 너비 띠 대비 %이고 foot은 양의 발 위치다. */
export function placeSheep(
  { x, y, size }: Slot,
  footAnchor: SheepInfo['footAnchor'],
) {
  return {
    left: x - (size * footAnchor.x) / 100,
    // size는 너비 기준이라 높이 기준으로 바꾼다
    top: y - ((size * footAnchor.y) / 100) * MEADOW_RATIO,
    width: size,
    foot: { x, y },
  };
}

const NUMBERS = ['', '하나', '둘', '셋', '넷', '다섯'];

const countWord = (count: number) => NUMBERS[count] ?? `${count}마리`;

export function flockSummary(states: SheepState[]): string {
  const fluffy = states.filter((state) => state === 'fluffy').length;
  if (states.length === 0) return '아직 아무도 없어요';
  if (fluffy === states.length) return '모두 뽀송해요';
  if (fluffy === 0) return '아무도 안 뽀송해요';
  return `${countWord(states.length)} 중 ${countWord(fluffy)}만 뽀송해요`;
}

let cached: Promise<SheepInfo> | undefined;

export function loadSheepInfo(): Promise<SheepInfo> {
  cached ??= fetch('/sheep/sheep.json')
    .then((response) => response.json() as Promise<SheepInfo>)
    .catch((error: unknown) => {
      cached = undefined;
      throw error;
    });
  return cached;
}
