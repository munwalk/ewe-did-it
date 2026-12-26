import type { SheepState } from '../api';

export type ItemKind = 'scarf' | 'hat' | 'socks';
/** 고를 수 있는 바탕색 */
export type BaseColor =
  'navy' | 'mustard' | 'green' | 'pink' | 'sky' | 'purple';
/** 두 번째 색. 하양은 여기에만 쓴다 */
export type AccentColor = BaseColor | 'white';
export type ItemPattern = 'stripe' | 'snow';

export interface Item {
  kind: ItemKind;
  /** 무지개는 고를 수 없고 가끔 나온다 */
  color: BaseColor | 'rainbow';
  /** 민무늬면 pattern과 accent가 둘 다 없다 */
  pattern?: ItemPattern | null;
  accent?: AccentColor | null;
}

export type SpritePose =
  | { type: 'stand' }
  /** 0은 정면, 6은 옆모습 */
  | { type: 'turn'; frame: number }
  /** cycle은 다리가 한 바퀴 도는 시간(ms) */
  | { type: 'walk'; cycle: number }
  /** 0부터 센다 */
  | { type: 'pet'; cell: number }
  | { type: 'lift'; cell: number }
  /** 밤에 잔다. 한 컷이다 */
  | { type: 'sleep' };

export const KIND_NAME: Record<ItemKind, string> = {
  scarf: '목도리',
  hat: '모자',
  socks: '양말',
};
export const COLOR_NAME: Record<AccentColor | 'rainbow', string> = {
  navy: '남색',
  mustard: '겨자',
  green: '초록',
  pink: '분홍',
  sky: '하늘',
  purple: '보라',
  white: '하양',
  rainbow: '무지개',
};
export const PATTERN_NAME: Record<ItemPattern, string> = {
  stripe: '줄무늬',
  snow: '눈꽃',
};
/** 초록 목도리, 분홍 줄무늬 목도리, 분홍 하늘 줄무늬 목도리 */
export const itemName = ({ kind, color, pattern, accent }: Item) =>
  [
    COLOR_NAME[color],
    accent && accent !== 'white' && COLOR_NAME[accent],
    pattern && PATTERN_NAME[pattern],
    KIND_NAME[kind],
  ]
    .filter(Boolean)
    .join(' ');

/** 그림 이름에서 색 자리에 들어가는 것. 무늬 옷은 바탕과 무늬 두 장이고 뒤의 것이 위에 온다 */
export const lookNames = ({ color, pattern, accent }: Item) =>
  pattern && accent ? [`solid-${color}`, `${pattern}-${accent}`] : [color];

/** 그림은 폰에 일주일 저장된다. 이름이 같은 그림을 바꾸면 그 종류의 버전을 올린다 */
const IMAGE_VERSION: Partial<Record<ItemKind, number>> = { scarf: 2 };

/** 옷 그림의 주소. path는 색 앞까지다. 옷 그림 주소는 모두 여기서 만든다 */
export function itemImages(path: string, item: Item): string[] {
  const version = IMAGE_VERSION[item.kind];
  const end = version ? `?v=${version}` : '';
  return lookNames(item).map((look) => `/items/${path}_${look}.webp${end}`);
}

/**
 * 겹친 그림을 한 요소의 배경으로 그린다. 컷과 움직임을 같이 써서 두 장이 어긋날 수 없다.
 * CSS는 앞에 적은 배경을 위에 그린다.
 */
export const stack = (srcs: string[]) => ({
  backgroundImage: srcs
    .toReversed()
    .map((src) => `url(${src})`)
    .join(', '),
});

/** 셋을 다 입었고 색과 무늬가 모두 같다 */
export function isMatching(wearing: Item[]): boolean {
  const looks = new Set(wearing.map((item) => lookNames(item).join()));
  const kinds = new Set(wearing.map(({ kind }) => kind));
  return kinds.size === LAYERS.length && looks.size === 1;
}

/** 겹치는 순서. 뒤의 것이 위에 온다 */
const LAYERS: ItemKind[] = ['socks', 'scarf', 'hat'];

export const dressOrder = <T extends Item>(items: T[]) =>
  items.toSorted((a, b) => LAYERS.indexOf(a.kind) - LAYERS.indexOf(b.kind));

/** 전에 입던 것과 다른 깔맞춤을 새로 맞췄다 */
export const isNewMatching = (before: Item[], after: Item[]) =>
  isMatching(after) &&
  !(
    isMatching(before) &&
    lookNames(before[0]).join() === lookNames(after[0]).join()
  );

export function bodyImage(state: SheepState, pose: SpritePose['type']) {
  const file = {
    stand: 'idle',
    turn: 'turn',
    walk: 'walk24',
    pet: 'pet',
    lift: 'lift',
    sleep: 'sleep',
  }[pose];
  return `/sheep/${file}_${state}.webp`;
}

/** still이면 한 컷짜리 그림이라 자세를 따라 컷을 바꾸지 않는다 */
export function itemImage(
  item: Item,
  state: SheepState,
  pose: SpritePose['type'],
): { srcs: string[]; still: boolean } {
  const { kind } = item;
  const all = (path: string, still = false) => ({
    srcs: itemImages(path, item),
    still,
  });
  if (pose === 'walk') {
    const folder = state === 'shorn' ? 'walk24_shorn' : 'walk24';
    return all(`${folder}/${kind}`);
  }
  if (pose === 'turn') return all(`turn/${kind}_${state}`);
  // 자는 양은 쓰다듬을 때처럼 고개를 기울이고 있다
  if ((pose === 'pet' || pose === 'sleep') && kind === 'hat')
    return all(`pet/hat_${state}`);
  if (pose === 'lift' && kind === 'socks') {
    const legs = state === 'sulky' || state === 'shorn' ? state : 'normal';
    return all(`lift/socks_${legs}`);
  }
  return all(`${state}/${kind}`, true);
}

/** 이 양이 들판에서 쓰는 그림 전부. 미리 받아두지 않으면 자세가 바뀔 때 깜빡인다 */
export function meadowImages(
  state: SheepState,
  wearing: Item[],
  sleepy = false,
): string[] {
  const poses: SpritePose['type'][] =
    state === 'sulky' ? ['pet', 'lift'] : ['turn', 'walk', 'pet', 'lift'];
  if (sleepy) poses.push('sleep', 'stand');
  return poses.flatMap((pose) => [
    bodyImage(state, pose),
    ...wearing.flatMap((item) => itemImage(item, state, pose).srcs),
  ]);
}
