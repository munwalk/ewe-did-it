import type { Item } from './sheep/sprites';

export type SheepState = 'fluffy' | 'dusty' | 'dirty' | 'sulky' | 'shorn';

export interface Sheep {
  id: string;
  nickname: string;
  goal: string;
  state: SheepState;
  canWash: boolean;
  checkedInToday: boolean;
  wearing: Item[];
}

export interface RoomView {
  room: { code: string; name: string };
  /** 입장한 순서 */
  sheep: Sheep[];
  me: Me | null;
}

export interface Me {
  sheepId: string;
  checkedInToday: boolean;
  /** 털이 자란 칸. 7칸이면 깎는다. 7보다 클 수 있다 */
  fur: number;
  unseenNews: number;
  /** 지금까지 받은 메달 수 */
  medals: number;
  /** 아직 축하를 안 본 메달 */
  newMedals: Medal[];
  /** 축하를 한 번도 안 봤다. 새 메달이 여러 개면 한 번에 알린다 */
  firstMedals: boolean;
}

export type BadgeKey =
  | 'checkin'
  | 'wash_friend'
  | 'bath'
  | 'shear'
  | 'pet'
  | 'knit'
  | 'gift'
  | 'shake';

export interface Medal {
  key: BadgeKey;
  /** 1은 동, 2는 은, 3은 금 */
  tier: number;
  /** 이 메달을 받는 횟수 */
  step: number;
}

export interface Badge {
  key: BadgeKey;
  count: number;
  /** 동, 은, 금을 받는 횟수 */
  steps: number[];
  /** 받은 메달 수 */
  tier: number;
}

/** 하루 한 번만 세는 놀이. 쓰다듬기와 친구 양 흔들기 */
export type Play = 'pet' | 'shake';

export interface News {
  id: string;
  from: { id: string; nickname: string };
  daysAgo: number;
  seen: boolean;
  /** 선물 받은 옷. 씻겨준 소식이면 null */
  knit: (Item & { worn: boolean }) | null;
}

export interface ClosetItem extends Item {
  id: string;
  worn: boolean;
  /** 떠준 친구. 내가 떴으면 null */
  giftFrom: string | null;
}

export interface Closet {
  /** 남은 양털 뭉치 */
  wool: number;
  /** 지금까지 깎은 수. 0이면 양털이 한 번도 없었다 */
  shears: number;
  fur: number;
  items: ClosetItem[];
}

/** message는 서버가 준 한국어 문구라서 화면에 그대로 띄운다. */
export class ApiError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

const OFFLINE = '연결이 끊겼어요. 다시 해 주세요';

async function request<T>(
  method: string,
  path: string,
  body?: object,
): Promise<T> {
  let response: Response;
  let data: unknown;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body && { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    data = response.status === 204 ? undefined : await response.json();
  } catch {
    // 서버가 꺼져 있으면 프록시가 JSON이 아닌 응답을 준다
    throw new ApiError('NETWORK', OFFLINE);
  }
  if (!response.ok) {
    const error = data as { code?: string; message?: string };
    throw new ApiError(error.code ?? 'NETWORK', error.message ?? OFFLINE);
  }
  return data as T;
}

const room = (code: string) => `/rooms/${encodeURIComponent(code)}`;

export const api = {
  createRoom: (name: string) =>
    request<{ code: string; name: string }>('POST', '/rooms', { name }),

  getRoom: (code: string) => request<RoomView>('GET', room(code)),

  /** 토큰은 이 응답에서 딱 한 번만 온다. */
  join: (code: string, input: { nickname: string; goal: string }) =>
    request<{ sheepId: string; token: string }>(
      'POST',
      `${room(code)}/sheep`,
      input,
    ),

  /** bath는 더러운 내 양을 욕조에 넣고 "했어!"를 눌렀다는 뜻이다 */
  checkin: (code: string, bath = false) =>
    request<{ state: SheepState }>('POST', `${room(code)}/me/checkin`, {
      bath,
    }),

  wash: (code: string, sheepId: string) =>
    request<{ state: SheepState }>(
      'POST',
      `${room(code)}/sheep/${sheepId}/wash`,
    ),

  updateMe: (code: string, input: { nickname?: string; goal?: string }) =>
    request<{ nickname: string; goal: string }>(
      'PATCH',
      `${room(code)}/me`,
      input,
    ),

  /** 내 양의 토큰. 어디에도 저장하지 않는다 */
  recovery: (code: string) =>
    request<{ token: string }>('POST', `${room(code)}/me/recovery`),

  news: (code: string) =>
    request<{ news: News[] }>('GET', `${room(code)}/me/news`),

  markNewsSeen: (code: string, ids: string[]) =>
    request<void>('POST', `${room(code)}/me/news/seen`, { ids }),

  setWorn: (code: string, knitId: string, worn: boolean) =>
    request<Closet>('PUT', `${room(code)}/me/knits/${knitId}/worn`, {
      worn,
    }),

  closet: (code: string) => request<Closet>('GET', `${room(code)}/me/closet`),

  shear: (code: string) => request<Closet>('POST', `${room(code)}/me/shear`),

  knit: (code: string, item: Item) =>
    request<{ id: string; closet: Closet }>(
      'POST',
      `${room(code)}/me/knits`,
      item,
    ),

  gift: (code: string, knitId: string, sheepId: string) =>
    request<Closet>('POST', `${room(code)}/me/knits/${knitId}/gift`, {
      sheepId,
    }),

  badges: (code: string) =>
    request<{ badges: Badge[] }>('GET', `${room(code)}/me/badges`),

  /** 축하를 본 메달. 배지마다 본 단계를 보낸다 */
  markMedalsSeen: (code: string, tiers: Partial<Record<BadgeKey, number>>) =>
    request<void>('POST', `${room(code)}/me/badges/seen`, { tiers }),

  play: (code: string, kind: Play) =>
    request<void>('POST', `${room(code)}/me/plays`, { kind }),

  recover: (code: string, token: string, replace: boolean) =>
    request<{ sheepId: string }>('POST', `${room(code)}/recover`, {
      token,
      replace,
    }),
};
