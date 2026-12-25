import { createToken, hashToken } from './token.js';

it('토큰은 매번 다르고 URL에 그대로 넣을 수 있다', () => {
  const tokens = Array.from({ length: 100 }, createToken);
  expect(new Set(tokens).size).toBe(100);
  for (const token of tokens) expect(token).toMatch(/^[\w-]{43}$/);
});

it('해시는 같은 토큰이면 같고, 원문을 담지 않는다', () => {
  const token = createToken();
  expect(hashToken(token)).toBe(hashToken(token));
  expect(hashToken(token)).toMatch(/^[0-9a-f]{64}$/);
  expect(hashToken(token)).not.toBe(hashToken(createToken()));
});
