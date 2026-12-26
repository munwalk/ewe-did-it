import type { Closet, ColorMedals, SheepState } from '../api';
import {
  type AccentColor,
  type BaseColor,
  type Item,
  type ItemKind,
  type ItemPattern,
  lookNames,
} from '../sheep/sprites';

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

export const chairImage = (state: RoomState, color: BaseColor) =>
  `/room/chair_${state}_${color}.webp`;
/** 무늬 옷은 두 장이고 뒤의 것이 위에 온다 */
const itemImages = (path: string, item: Item) =>
  lookNames(item).map((look) => `/items/${path}_${look}.webp`);
export const chairItemImages = (state: RoomState, item: Item) =>
  itemImages(`chair/${item.kind}_${state}`, item);
export const spinImage = (state: RoomState) => `/room/spin_${state}.webp`;
export const spinItemImages = (state: RoomState, item: Item) =>
  itemImages(`spin/${item.kind}_${state}`, item);
export const iconImages = (item: Item) => itemImages(`icon/${item.kind}`, item);

export const COLORS: BaseColor[] = [
  'navy',
  'mustard',
  'green',
  'pink',
  'sky',
  'purple',
];

/** 뜨개방에서 고르고 있는 색과 무늬. 민무늬여도 두 번째 색을 기억해 둔다 */
export interface Look {
  color: BaseColor;
  pattern: ItemPattern | null;
  accent: AccentColor;
}

/** 떠질 옷의 색과 무늬 */
export const lookOf = ({ color, pattern, accent }: Look) => ({
  color,
  pattern,
  accent: pattern && accent,
});

/** 두 색이 같아지면 두 번째 색은 하양으로 돌아간다 */
export const pickColor = (look: Look, color: BaseColor): Look => ({
  ...look,
  color,
  accent: look.accent === color ? 'white' : look.accent,
});

/** 잠긴 색이면 필요한 메달 수, 열렸으면 null */
export const medalsFor = (
  { medals, colorMedals }: Closet,
  color: BaseColor,
): number | null => (medals < colorMedals[color] ? colorMedals[color] : null);

export const accentChoices = (
  closet: Closet,
  color: BaseColor,
): AccentColor[] => [
  'white',
  ...COLORS.filter((one) => one !== color && medalsFor(closet, one) === null),
];

/** 메달이 before개에서 after개가 되면서 새로 열린 색 */
export const openedColors = (
  colorMedals: ColorMedals,
  before: number,
  after: number,
) =>
  COLORS.filter(
    (color) => before < colorMedals[color] && colorMedals[color] <= after,
  );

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
