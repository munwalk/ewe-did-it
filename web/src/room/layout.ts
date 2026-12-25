import type { SheepState } from '../api';

interface Slot {
  x: number;
  y: number;
  size: number;
}

/** web/public/sheep/sheep.json에서 들판에 쓰는 부분 */
export interface SheepInfo {
  states: Record<SheepState, { label: string; src: string }>;
  footAnchor: { x: number; y: number };
  slots: { upTo5: Slot[]; upTo10: Slot[] };
}

/** meadow.webp의 크기 */
const MEADOW_RATIO = 1170 / 2532;

/** index는 입장한 순서다. 값은 모두 배경 대비 %이고 foot은 양의 발 위치다. */
export function placeSheep(info: SheepInfo, index: number, count: number) {
  const { x, y, size } = info.slots[count <= 5 ? 'upTo5' : 'upTo10'][index];
  const { footAnchor } = info;
  return {
    left: x - (size * footAnchor.x) / 100,
    // size는 너비 기준이라 높이 기준으로 바꾼다
    top: y - ((size * footAnchor.y) / 100) * MEADOW_RATIO,
    width: size,
    foot: { x, y },
  };
}

const NUMBERS = [
  '',
  '하나',
  '둘',
  '셋',
  '넷',
  '다섯',
  '여섯',
  '일곱',
  '여덟',
  '아홉',
  '열',
];

export function flockSummary(states: SheepState[]): string {
  const fluffy = states.filter((state) => state === 'fluffy').length;
  if (states.length === 0) return '아직 아무도 없어요';
  if (fluffy === states.length) return '모두 뽀송해요';
  if (fluffy === 0) return '아무도 안 뽀송해요';
  return `${NUMBERS[states.length]} 중 ${NUMBERS[fluffy]}만 뽀송해요`;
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
