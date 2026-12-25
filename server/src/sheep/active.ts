export const MAX_SHEEP_PER_ROOM = 5;

/** 들판에 있는 양. 나갔거나 쉬는 양은 사람 수, 씻기기, 선물에서 모두 뺀다 */
export const ACTIVE = { leftAt: null, restingAt: null } as const;
