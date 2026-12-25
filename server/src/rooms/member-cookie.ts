import type { Request, Response } from 'express';

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

const cookieName = (code: string) => `ewe_${code}`;

export function readMemberCookie(req: Request, code: string): string | null {
  const value: unknown = req.cookies[cookieName(code)];
  // cookie-parser는 'j:'로 시작하는 값을 객체로 바꾼다
  return typeof value === 'string' ? value : null;
}

/** 방마다 이름과 경로가 다른 쿠키를 1년짜리로 넣는다. */
export function writeMemberCookie(res: Response, code: string, token: string) {
  res.cookie(cookieName(code), token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: YEAR_MS,
    path: `/api/rooms/${code}`,
  });
}
