import type { Season } from './sky';

export const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];
export const LOOKS = ['a', 'b', 'c', 'd'] as const;
export type LookKey = (typeof LOOKS)[number];
/** 꽃잎이나 눈이 날리는 정도 */
export const AMOUNTS = ['none', 'some', 'more'] as const;
export type Amount = (typeof AMOUNTS)[number];

export const SEASON_NAME: Record<Season, string> = {
  spring: '봄',
  summer: '여름',
  autumn: '가을',
  winter: '겨울',
};

/** grass는 화면 아래 끝을 흐리는 색이다. web/public/meadow/looks.json과 같다 */
export const BACKDROPS: Record<
  Season,
  Record<LookKey, { name: string; grass: string; grassNight: string }>
> = {
  spring: {
    a: {
      name: '분홍 벚꽃',
      grass: '#add36e',
      grassNight: '#577f55',
    },
    b: {
      name: '진한 벚꽃과 들꽃',
      grass: '#a5d577',
      grassNight: '#53815d',
    },
    c: {
      name: '벚꽃과 새잎',
      grass: '#bfda6c',
      grassNight: '#618454',
    },
    d: {
      name: '노란 유채꽃',
      grass: '#b6d364',
      grassNight: '#5c804d',
    },
  },
  summer: {
    a: {
      name: '푸른 들판',
      grass: '#a1c65c',
      grassNight: '#507747',
    },
    b: {
      name: '짙은 숲과 들꽃',
      grass: '#8bc262',
      grassNight: '#44744c',
    },
    c: {
      name: '뭉게구름',
      grass: '#a1c65c',
      grassNight: '#507747',
    },
    d: {
      name: '하얀 데이지',
      grass: '#b0cd58',
      grassNight: '#587c43',
    },
  },
  autumn: {
    a: {
      name: '알록달록',
      grass: '#bcc360',
      grassNight: '#5f754a',
    },
    b: {
      name: '빨간 단풍',
      grass: '#acc063',
      grassNight: '#56734c',
    },
    c: {
      name: '노란 은행',
      grass: '#bfcd62',
      grassNight: '#617c4c',
    },
    d: {
      name: '따뜻한 갈색',
      grass: '#dcbb6e',
      grassNight: '#727055',
    },
  },
  winter: {
    a: {
      name: '초록 나무에 눈',
      grass: '#d6e0e7',
      grassNight: '#677eb1',
    },
    b: {
      name: '하얀 눈꽃 나무',
      grass: '#d9e4e9',
      grassNight: '#6880b2',
    },
    c: {
      name: '크리스마스 트리',
      grass: '#d6e0e7',
      grassNight: '#677eb1',
    },
    d: {
      name: '분홍 노을',
      grass: '#e8d8df',
      grassNight: '#7178aa',
    },
  },
};

export const DEFAULT_LOOKS: Record<Season, LookKey> = {
  spring: 'b',
  summer: 'c',
  autumn: 'a',
  winter: 'b',
};

/** 폰, PC 첫 화면, 물건을 놓을 자리가 빈 PC 들판 */
export type BackdropSize = '' | '_wide' | '_open';

export const backdropImage = (
  season: Season,
  look: LookKey,
  night: boolean,
  size: BackdropSize = '',
) => `/meadow/${season}_${look}_${night ? 'night' : 'day'}${size}.webp`;

export const thumbImage = (season: Season, look: LookKey) =>
  `/meadow/thumb/${season}_${look}.webp`;

/** 이 기기에서 고른 것. 계절마다 배경을 따로 기억한다 */
export interface Choice {
  looks: Record<Season, LookKey>;
  amount: Amount;
}

const pick = <T extends string>(all: readonly T[], value: unknown, basic: T) =>
  all.find((one) => one === value) ?? basic;

/** 저장된 값이 없거나 이상하면 그 자리만 기본값을 쓴다 */
export function readChoice(saved: string | null): Choice {
  let found: { looks?: Record<string, unknown>; amount?: unknown } | null =
    null;
  try {
    found = JSON.parse(saved ?? 'null');
  } catch {
    // 다른 값이 저장돼 있다
  }
  const looks = { ...DEFAULT_LOOKS };
  for (const season of SEASONS)
    looks[season] = pick(LOOKS, found?.looks?.[season], looks[season]);
  return { looks, amount: pick(AMOUNTS, found?.amount, 'some') };
}

const KEY = 'ewe:backdrop';

export function loadChoice(): Choice {
  try {
    return readChoice(localStorage.getItem(KEY));
  } catch {
    return readChoice(null);
  }
}

export function saveChoice(choice: Choice) {
  try {
    localStorage.setItem(KEY, JSON.stringify(choice));
  } catch {
    // 저장이 막힌 브라우저에서는 이 화면에서만 바뀐다
  }
}
