export const KNIT_KINDS = ['scarf', 'hat', 'socks'] as const;
export const KNIT_PATTERNS = ['stripe', 'snow'] as const;

/** 색마다 필요한 메달 수. 바꾸려면 여기만 고친다 */
export const COLOR_MEDALS = {
  navy: 0,
  mustard: 0,
  green: 0,
  pink: 3,
  sky: 6,
  purple: 10,
} as const satisfies Record<string, number>;

export type KnitKind = (typeof KNIT_KINDS)[number];
export type KnitPattern = (typeof KNIT_PATTERNS)[number];
/** 고를 수 있는 바탕색 */
export type KnitColor = keyof typeof COLOR_MEDALS;
export const KNIT_COLORS = Object.keys(COLOR_MEDALS) as KnitColor[];
/** 두 번째 색. 하양은 여기에만 쓴다 */
export type AccentColor = KnitColor | 'white';
export const ACCENT_COLORS: AccentColor[] = ['white', ...KNIT_COLORS];
/** 떠진 옷의 색. 무지개는 고를 수 없고 가끔 나온다 */
export type ItemColor = AccentColor | 'rainbow';

/** 뜨려고 고른 색과 무늬. 민무늬면 pattern과 accent가 둘 다 null이다 */
export interface KnitLook {
  color: KnitColor;
  pattern: KnitPattern | null;
  accent: AccentColor | null;
}

/** 옷을 돌려줄 때 DB에서 읽는 것 */
export const ITEM_SELECT = {
  kind: true,
  color: true,
  pattern: true,
  accent: true,
} as const;

/** 뜨는 데 드는 양털 */
export const WOOL_COST: Record<KnitKind, number> = {
  scarf: 1,
  hat: 2,
  socks: 3,
};

/** 남은 양털. 선물한 것도 내가 떴으면 양털을 쓴 것이다 */
export function getWool(shears: number, knitted: KnitKind[]): number {
  return knitted.reduce((wool, kind) => wool - WOOL_COST[kind], shears);
}

/** 이대로 뜰 수 없으면 이유, 뜰 수 있으면 null */
export function checkLook(
  { color, pattern, accent }: KnitLook,
  medals: number,
): 'INVALID_INPUT' | 'COLOR_LOCKED' | null {
  if ((pattern === null) !== (accent === null) || accent === color) {
    return 'INVALID_INPUT';
  }
  const locked = [color, accent].some(
    (one) => one && one !== 'white' && medals < COLOR_MEDALS[one],
  );
  return locked ? 'COLOR_LOCKED' : null;
}

/** 무지개는 이 중에 하나꼴로 나온다 */
export const RAINBOW_SIDES = 8;
/** 이만큼 뜨는 동안 안 나왔으면 다음에는 꼭 나온다 */
export const RAINBOW_WAIT = 7;

/**
 * 이번에 뜨는 옷이 무지개인지.
 * recent는 내가 뜬 옷의 색으로 최근 것이 앞에 온다. roll은 0부터 RAINBOW_SIDES - 1까지 뽑은 수다.
 */
export function isRainbow(recent: ItemColor[], roll: number): boolean {
  const last = recent.slice(0, RAINBOW_WAIT);
  return (
    roll === 0 || (last.length === RAINBOW_WAIT && !last.includes('rainbow'))
  );
}
