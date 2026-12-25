export interface Box {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

/** 다른 양의 글자와 겹치는 양들 */
export function crowded(boxes: Box[]): string[] {
  const hits = (a: Box, b: Box) =>
    a.left < b.left + b.width &&
    b.left < a.left + a.width &&
    a.top < b.top + b.height &&
    b.top < a.top + a.height;
  return boxes
    .filter((a) => boxes.some((b) => a !== b && hits(a, b)))
    .map(({ id }) => id);
}
