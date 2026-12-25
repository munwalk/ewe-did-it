import type { CookieOptions, Request, Response } from 'express';
import { isRoomCode } from './room-code.js';

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;
const PREFIX = 'ewe_';

/** 첫 화면의 방 목록에서도 읽을 수 있게 모든 API로 보낸다 */
const PATH = '/api';
/** 방 목록이 생기기 전에 심은 쿠키의 경로 */
const oldPath = (code: string) => `/api/rooms/${code}`;

const options = (): CookieOptions => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
});

export function readMemberCookie(req: Request, code: string): string | null {
  const value: unknown = req.cookies[PREFIX + code];
  // cookie-parser는 'j:'로 시작하는 값을 객체로 바꾼다
  return typeof value === 'string' ? value : null;
}

/** 이 기기에 있는 쿠키 전부. 방 코드 → 토큰 */
export function readAllMemberCookies(req: Request): Map<string, string> {
  const found = new Map<string, string>();
  for (const name of Object.keys(req.cookies as object)) {
    const code = name.slice(PREFIX.length);
    if (!name.startsWith(PREFIX) || !isRoomCode(code)) continue;
    const token = readMemberCookie(req, code);
    if (token !== null) found.set(code, token);
  }
  return found;
}

/**
 * 방마다 이름이 다른 쿠키를 1년짜리로 넣는다.
 * 예전 경로의 쿠키가 남으면 그쪽이 먼저 읽히므로 먼저 지운다.
 */
export function writeMemberCookie(res: Response, code: string, token: string) {
  res.clearCookie(PREFIX + code, { ...options(), path: oldPath(code) });
  res.cookie(PREFIX + code, token, {
    ...options(),
    maxAge: YEAR_MS,
    path: PATH,
  });
}

export function clearMemberCookie(res: Response, code: string) {
  for (const path of [PATH, oldPath(code)]) {
    res.clearCookie(PREFIX + code, { ...options(), path });
  }
}
