import { z } from 'zod';
import { BADGE_KEYS } from '../badges/medal-rule.js';
import { KNIT_COLORS, KNIT_KINDS } from '../sheep/knit-rule.js';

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

/** 쉬는 동안 같은 이름이 생겨서 이름만 새로 정할 때 */
export const comeBackSchema = joinSchema.pick({ nickname: true });
export type ComeBackInput = z.infer<typeof comeBackSchema>;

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

/** 예전 화면은 내용 없이 보낸다 */
export const checkinSchema = z
  .object(
    /** 더러운 내 양을 욕조에 넣고 "했어!"를 눌렀는지 */
    { bath: z.boolean({ error }).default(false) },
    { error },
  )
  .prefault({});
export type CheckinInput = z.infer<typeof checkinSchema>;

export const knitSchema = z.object(
  {
    kind: z.enum(KNIT_KINDS, { error }),
    color: z.enum(KNIT_COLORS, { error }),
  },
  { error },
);
export type KnitInput = z.infer<typeof knitSchema>;

export const giftSchema = z.object({ sheepId: z.uuid({ error }) }, { error });
export type GiftInput = z.infer<typeof giftSchema>;

export const wornSchema = z.object({ worn: z.boolean({ error }) }, { error });
export type WornInput = z.infer<typeof wornSchema>;

export const playSchema = z.object(
  { kind: z.enum(['pet', 'shake'], { error }) },
  { error },
);
export type PlayInput = z.infer<typeof playSchema>;

export const medalsSeenSchema = z.object(
  {
    tiers: z.partialRecord(
      z.enum(BADGE_KEYS, { error }),
      z.number({ error }).int({ error }).min(0, { error }).max(3, { error }),
      { error },
    ),
  },
  { error },
);
export type MedalsSeenInput = z.infer<typeof medalsSeenSchema>;
