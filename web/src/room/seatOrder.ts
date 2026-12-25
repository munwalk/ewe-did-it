/** 자리 순서. 내 양이 첫 번째고 나머지는 입장한 순서다 */
export function seatOrder<T extends { id: string }>(
  sheep: T[],
  myId: string | undefined,
): T[] {
  return [
    ...sheep.filter(({ id }) => id === myId),
    ...sheep.filter(({ id }) => id !== myId),
  ];
}
