import type { BaseColor, Item } from './sheep/sprites';

export type SheepState = 'fluffy' | 'dusty' | 'dirty' | 'sulky' | 'shorn';

export interface Sheep {
  id: string;
  nickname: string;
  goal: string;
  /** 하는 요일. 월=1부터 일=64까지 더한 값, 127이면 매일 */
  days: number;
  /** 오늘은 안 해도 되는 날. 서버가 계산한다 */
  restingToday: boolean;
  state: SheepState;
  canWash: boolean;
  checkedInToday: boolean;
  wearing: Item[];
}

/** 양을 만들 때와 설정에서 정하는 것 */
export type Profile = Pick<Sheep, 'nickname' | 'goal' | 'days'>;

/** 설정을 저장한 뒤 바뀐 내 양 */
export type SavedProfile = Profile & Pick<Sheep, 'restingToday'>;

export interface RoomView {
  room: { code: string; name: string };
  /** 서울의 오늘 날짜. 폰 시계가 아니라 서버가 정한다 */
  today: string;
  /** 서버가 답할 때 자정까지 남은 시간(ms) */
  untilTomorrow: number;
  /** 입장한 순서 */
  sheep: Sheep[];
  me: Me | null;
  /** 쉬던 내 양이 아직 못 돌아왔을 때 */
  resting: {
    nickname: string;
    reason: 'ROOM_FULL' | 'NICKNAME_TAKEN';
  } | null;
}

/** 이 기기에 내 양이 있는 방 */
export interface MyRoom {
  code: string;
  name: string;
  nickname: string;
  state: SheepState;
  wearing: Item[];
  checkedInToday: boolean;
  restingToday: boolean;
  missedDays: number;
}

/** 색마다 필요한 메달 수. 서버가 정한다 */
export type ColorMedals = Record<BaseColor, number>;

export interface Me {
  sheepId: string;
  checkedInToday: boolean;
  /** 털이 자란 칸. 7칸이면 깎는다. 7보다 클 수 있다 */
  fur: number;
  unseenNews: number;
  /** 지금까지 받은 메달 수 */
  medals: number;
  /** 배지마다 받은 단계. 0은 없음, 3은 금 */
  tiers: Record<BadgeKey, number>;
  colorMedals: ColorMedals;
  /** 아직 축하를 안 본 메달 */
  newMedals: Medal[];
  /** 축하를 한 번도 안 봤다. 새 메달이 여러 개면 한 번에 알린다 */
  firstMedals: boolean;
  /** 이번 달에 인증한 횟수 */
  monthStamps: number;
  /** 지금 볼 수 있는 앨범의 해 */
  album: number | null;
  /** 방을 안 연 지 7일이 넘어서 쉬게 할 수 있는 친구 */
  awayFriends: { sheepId: string; days: number }[];
}

/** 한 달 동안 인증한 날 */
export interface Stamps {
  month: string;
  /** 내가 들어온 달. 그 전은 볼 수 없다 */
  firstMonth: string;
  days: number[];
}

/** 한 해 동안 내가 한 것 */
export interface Album {
  year: number;
  checkins: number;
  /** 인증을 가장 많이 한 달. 1~12 */
  bestMonth: number;
  /** 나를 가장 많이 씻겨준 친구. 없거나 방에 없으면 null */
  washer: { sheepId: string; nickname: string; count: number } | null;
  /** items는 최근에 뜬 것 몇 벌만 온다 */
  knits: { total: number; gifted: number; items: Item[] };
  togetherDays: number;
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
  /** 지금까지 받은 메달 수 */
  medals: number;
  colorMedals: ColorMedals;
  items: ClosetItem[];
}

/** 친구가 먼저 씻겼을 때 */
export interface LateWash {
  washedBy: { id: string; nickname: string };
  state: SheepState;
}

/** message는 서버가 준 한국어 문구라서 화면에 그대로 띄운다. */
export class ApiError extends Error {
  readonly code: string;
  /** 서버가 이유와 함께 준 것 */
  readonly more: Partial<LateWash>;

  constructor(code: string, message: string, more: Partial<LateWash> = {}) {
    super(message);
    this.code = code;
    this.more = more;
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
    const { code, message, ...more } = data as Partial<LateWash> & {
      code?: string;
      message?: string;
    };
    throw new ApiError(code ?? 'NETWORK', message ?? OFFLINE, more);
  }
  return data as T;
}

const room = (code: string) => `/rooms/${encodeURIComponent(code)}`;

export const api = {
  createRoom: (name: string) =>
    request<{ code: string; name: string }>('POST', '/rooms', { name }),

  myRooms: () => request<{ rooms: MyRoom[] }>('GET', '/me/rooms'),

  getRoom: (code: string) => request<RoomView>('GET', room(code)),

  /** 토큰은 이 응답에서 딱 한 번만 온다. */
  join: (code: string, input: Profile) =>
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

  undoCheckin: (code: string) =>
    request<{ state: SheepState; restingToday: boolean }>(
      'DELETE',
      `${room(code)}/me/checkin`,
    ),

  /** 방에서 나간다. 되돌릴 수 없다 */
  leave: (code: string) => request<void>('DELETE', `${room(code)}/me`),

  /** 쉬던 양이 새 이름으로 돌아온다 */
  comeBack: (code: string, nickname: string) =>
    request<void>('POST', `${room(code)}/me/return`, { nickname }),

  rest: (code: string, sheepId: string) =>
    request<void>('POST', `${room(code)}/sheep/${sheepId}/rest`),

  wash: (code: string, sheepId: string) =>
    request<{ state: SheepState }>(
      'POST',
      `${room(code)}/sheep/${sheepId}/wash`,
    ),

  updateMe: (code: string, input: Partial<Profile>) =>
    request<SavedProfile>('PATCH', `${room(code)}/me`, input),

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

  /** 가끔 고른 것과 다른 옷이 나온다. 돌아온 옷장에서 id로 찾는다 */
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

  stamps: (code: string, month: string) =>
    request<Stamps>('GET', `${room(code)}/me/stamps?month=${month}`),

  album: (code: string, year: number) =>
    request<Album>('GET', `${room(code)}/me/album?year=${year}`),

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
