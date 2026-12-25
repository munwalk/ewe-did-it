const KEY = 'ewe:recent';
const MAX = 50;

function read(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved)
      ? saved.filter((x) => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

/** 방에 들어갔다. 서버는 하루 한 번만 적어서 같은 날의 순서는 여기서 기억한다 */
export function rememberRoom(code: string) {
  const codes = [code, ...read().filter((one) => one !== code)].slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(codes));
  } catch {
    // 저장이 막힌 브라우저에서는 서버가 준 순서로 보인다
  }
}

/** 이 기기에서 최근에 들어간 방이 먼저다. 모르는 방은 서버가 준 순서로 뒤에 둔다 */
export function sortRecent<T extends { code: string }>(rooms: T[]): T[] {
  const codes = read();
  const place = ({ code }: T) => {
    const at = codes.indexOf(code);
    return at < 0 ? codes.length : at;
  };
  return [...rooms].sort((a, b) => place(a) - place(b));
}
