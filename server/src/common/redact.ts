/** 로그에 남길 글에서 토큰(43자)과 토큰 해시(16진수 64자)를 가린다. */
export function redact(text: string): string {
  return text.replace(
    /(?<![\w-])(?:[0-9a-f]{64}|[\w-]{43})(?![\w-])/g,
    '[가림]',
  );
}
