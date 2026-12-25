import { randomInt } from 'node:crypto';

const ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

export function createRoomCode(): string {
  return Array.from({ length: 12 }, () => ALPHABET[randomInt(62)]).join('');
}

export function isRoomCode(value: string): boolean {
  return /^[A-Za-z0-9]{12}$/.test(value);
}
