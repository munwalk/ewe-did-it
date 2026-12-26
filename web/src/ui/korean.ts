const COUNT = ['', '한', '두', '세', '네', '다섯'];

/** 1~5는 한, 두, 세... 그보다 크면 숫자. "두 개", "12개" */
export const counted = (count: number, unit: string) =>
  COUNT[count] ? `${COUNT[count]} ${unit}` : `${count}${unit}`;

/** 받침이 있으면 true, 없으면 false, 한글로 끝나지 않으면 null */
export function hasBatchim(word: string): boolean | null {
  const last = word.normalize('NFC').trim().at(-1) ?? '';
  if (!/^[가-힣]$/.test(last)) return null;
  return (last.charCodeAt(0) - 0xac00) % 28 > 0;
}

/** 이름 뒤에 붙는 "이/가". 지은이가, 민수가, Tom님이 */
export function who(name: string): string {
  const batchim = hasBatchim(name);
  return `${name}${batchim === null ? '님이' : batchim ? '이가' : '가'}`;
}

/** 이름 뒤에 붙는 "은/는". 지은이는, 민수는, Tom님은 */
export function topic(name: string): string {
  const batchim = hasBatchim(name);
  return `${name}${batchim === null ? '님은' : batchim ? '이는' : '는'}`;
}

/** 물건 뒤에 붙는 "을/를" */
export const object = (word: string) =>
  `${word}${hasBatchim(word) ? '을' : '를'}`;
