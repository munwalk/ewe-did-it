import type { ApiError } from '../api';

/** 연결 문제면 다시 해보라고 하고, 규칙 때문이면 서버가 준 이유를 보여준다 */
export function reasonOf(cause: unknown): string {
  const { code, message } = cause as ApiError;
  return code === 'NETWORK' || code === 'SERVER_ERROR'
    ? '지금은 안 돼요. 다시 해볼까요?'
    : message;
}
