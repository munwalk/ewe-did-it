import type { Item } from './sheep/sprites';

export type SheepState = 'fluffy' | 'dusty' | 'dirty' | 'sulky' | 'shorn';

export interface Sheep {
  id: string;
  nickname: string;
  goal: string;
  state: SheepState;
  canWash: boolean;
  checkedInToday: boolean;
  wearing?: Item[];
}

export interface RoomView {
  room: { code: string; name: string };
  /** 입장한 순서 */
  sheep: Sheep[];
  me: { sheepId: string; checkedInToday: boolean; fur: number } | null;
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
    data = await response.json();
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

  checkin: (code: string) =>
    request<{ state: SheepState }>('POST', `${room(code)}/me/checkin`),

  recover: (code: string, token: string, replace: boolean) =>
    request<{ sheepId: string }>('POST', `${room(code)}/recover`, {
      token,
      replace,
    }),
};
