import { createHash, randomBytes } from 'node:crypto';

/** 양 주인을 구분하는 토큰. 원문은 저장하거나 로그에 남기지 않는다. */
export function createToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
