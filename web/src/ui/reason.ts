import type { ApiError } from '../api';

/** 규칙 때문이 아니라 인터넷이나 서버 문제인지 */
export const isTrouble = (cause: unknown) =>
  ['NETWORK', 'SERVER_ERROR'].includes((cause as ApiError).code);

/** 연결 문제면 다시 해보라고 하고, 규칙 때문이면 서버가 준 이유를 보여준다 */
export const reasonOf = (cause: unknown): string =>
  isTrouble(cause)
    ? '지금은 안 돼요. 다시 해볼까요?'
    : (cause as ApiError).message;
