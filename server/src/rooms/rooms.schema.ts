import { z } from 'zod';

const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' });

/** 앞뒤 공백을 지우고 눈에 보이는 글자 수로 센다. 이모지도 한 글자다. */
function text(max: number, error: string) {
  return z
    .string({ error })
    .transform((value) => value.trim().normalize('NFC'))
    .refine(
      (value) =>
        // 결합 문자를 한없이 붙인 글자를 막는다. 긴 이모지도 16은 넘지 않는다
        value.length <= max * 16 &&
        !/\p{Cc}/u.test(value) &&
        value.length > 0 &&
        [...segmenter.segment(value)].length <= max,
      { error },
    );
}

const error = '입력한 내용을 다시 봐 주세요';

export const createRoomSchema = z.object(
  { name: text(15, '방 이름은 1~15자로 적어 주세요') },
  { error },
);
export type CreateRoomInput = z.infer<typeof createRoomSchema>;

export const joinSchema = z.object(
  {
    nickname: text(10, '닉네임은 1~10자로 적어 주세요'),
    goal: text(7, '목표는 1~7자로 적어 주세요'),
  },
  { error },
);
export type JoinInput = z.infer<typeof joinSchema>;

/** 보낸 것만 바꾼다 */
export const updateMeSchema = joinSchema
  .partial()
  .refine(
    ({ nickname, goal }) => nickname !== undefined || goal !== undefined,
    { error },
  );
export type UpdateMeInput = z.infer<typeof updateMeSchema>;

export const recoverSchema = z.object(
  {
    token: z.string({ error }).max(200, { error }),
    replace: z.boolean({ error }).default(false),
  },
  { error },
);
export type RecoverInput = z.infer<typeof recoverSchema>;

export const seenSchema = z.object(
  { ids: z.array(z.uuid({ error }), { error }).max(1000, { error }) },
  { error },
);
export type SeenInput = z.infer<typeof seenSchema>;
