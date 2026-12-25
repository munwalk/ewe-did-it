import type { Closet, SheepState } from '../api';
import type { Item, ItemColor, ItemKind } from '../sheep/sprites';

/** 서버의 knit-rule.ts와 같다 */
export const WOOL_COST: Record<ItemKind, number> = {
  scarf: 1,
  hat: 2,
  socks: 3,
};
export const FUR_TO_SHEAR = 7;

/** 뜨개방에는 누운 그림이 없다. 삐진 양은 꼬질한 그림을 쓴다 */
export type RoomState = Exclude<SheepState, 'sulky'>;
export const roomState = (state: SheepState): RoomState =>
  state === 'sulky' ? 'dirty' : state;

export const chairImage = (state: RoomState, color: ItemColor) =>
  `/room/chair_${state}_${color}.webp`;
export const chairItemImage = (state: RoomState, { kind, color }: Item) =>
  `/items/chair/${kind}_${state}_${color}.webp`;
export const spinImage = (state: RoomState) => `/room/spin_${state}.webp`;
export const spinItemImage = (state: RoomState, { kind, color }: Item) =>
  `/items/spin/${kind}_${state}_${color}.webp`;
export const iconImage = ({ kind, color }: Item) =>
  `/items/icon/${kind}_${color}.webp`;

export const canShear = (closet: Closet, state: SheepState) =>
  closet.fur >= FUR_TO_SHEAR && state === 'fluffy';

export function furText({ fur }: Closet, state: SheepState): string {
  if (fur < FUR_TO_SHEAR) return `털 깎기까지 ${FUR_TO_SHEAR - fur}번 더`;
  if (state === 'fluffy') return '털이 다 자랐어요. 깎을 수 있어요';
  return state === 'shorn'
    ? '털이 다 자랐어요. 내일 또 깎아요'
    : '털이 다 자랐어요. 뽀송할 때 깎아요';
}

/** 못 뜨면 이유, 뜰 수 있으면 null */
export function whyNotKnit({ wool, shears }: Closet, kind: ItemKind) {
  if (wool >= WOOL_COST[kind]) return null;
  return shears === 0 ? '아직 양털이 없어요' : '양털이 모자라요';
}
