import type { SheepState } from '../api';

export type ItemKind = 'scarf' | 'hat' | 'socks';
export type ItemColor = 'navy' | 'mustard' | 'green';

export interface Item {
  kind: ItemKind;
  color: ItemColor;
}

export type SpritePose =
  | { type: 'stand' }
  /** 0은 정면, 6은 옆모습 */
  | { type: 'turn'; frame: number }
  /** cycle은 다리가 한 바퀴 도는 시간(ms) */
  | { type: 'walk'; cycle: number }
  /** 0부터 센다 */
  | { type: 'pet'; cell: number }
  | { type: 'lift'; cell: number };

export const KIND_NAME: Record<ItemKind, string> = {
  scarf: '목도리',
  hat: '모자',
  socks: '양말',
};
export const COLOR_NAME: Record<ItemColor, string> = {
  navy: '남색',
  mustard: '겨자',
  green: '초록',
};
/** 초록 목도리 */
export const itemName = ({ kind, color }: Item) =>
  `${COLOR_NAME[color]} ${KIND_NAME[kind]}`;

/** 겹치는 순서. 뒤의 것이 위에 온다 */
const LAYERS: ItemKind[] = ['socks', 'scarf', 'hat'];

export const dressOrder = <T extends Item>(items: T[]) =>
  items.toSorted((a, b) => LAYERS.indexOf(a.kind) - LAYERS.indexOf(b.kind));

export function bodyImage(state: SheepState, pose: SpritePose['type']) {
  const file = {
    stand: 'idle',
    turn: 'turn',
    walk: 'walk24',
    pet: 'pet',
    lift: 'lift',
  }[pose];
  return `/sheep/${file}_${state}.webp`;
}

/** still이면 한 컷짜리 그림이라 자세를 따라 컷을 바꾸지 않는다 */
export function itemImage(
  { kind, color }: Item,
  state: SheepState,
  pose: SpritePose['type'],
): { src: string; still: boolean } {
  if (pose === 'walk') {
    const folder = state === 'shorn' ? 'walk24_shorn' : 'walk24';
    return { src: `/items/${folder}/${kind}_${color}.webp`, still: false };
  }
  if (pose === 'turn')
    return { src: `/items/turn/${kind}_${state}_${color}.webp`, still: false };
  if (pose === 'pet' && kind === 'hat')
    return { src: `/items/pet/hat_${state}_${color}.webp`, still: false };
  if (pose === 'lift' && kind === 'socks') {
    const legs = state === 'sulky' || state === 'shorn' ? state : 'normal';
    return { src: `/items/lift/socks_${legs}_${color}.webp`, still: false };
  }
  return { src: `/items/${state}/${kind}_${color}.webp`, still: true };
}

/** 이 양이 들판에서 쓰는 그림 전부. 미리 받아두지 않으면 자세가 바뀔 때 깜빡인다 */
export function meadowImages(state: SheepState, wearing: Item[]): string[] {
  const poses: SpritePose['type'][] =
    state === 'sulky' ? ['pet', 'lift'] : ['turn', 'walk', 'pet', 'lift'];
  return poses.flatMap((pose) => [
    bodyImage(state, pose),
    ...wearing.map((item) => itemImage(item, state, pose).src),
  ]);
}
