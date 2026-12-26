import { createHash, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import type { Page } from '@playwright/test';
import { TEST_DATABASE_URL } from '../playwright.config';

// pg는 서버에 이미 있는 것을 쓴다
const { Client } = createRequire(
  new URL('../../server/package.json', import.meta.url),
)('pg');

/** 밀린 날. 상태가 골고루 나오게 한다 */
const MISSED_DAYS = [0, 1, 4, 0, 9];

/**
 * 입장 횟수 제한을 쓰지 않도록 DB에 바로 넣는다.
 * mine번째로 입장한 양의 토큰을 돌려준다.
 */
export async function seedRoom(
  count: number,
  long = false,
  mine = 0,
  days = 127,
) {
  const code = randomBytes(6).toString('hex');
  const token = randomBytes(32).toString('base64url');
  const db = new Client({ connectionString: TEST_DATABASE_URL });
  await db.connect();
  try {
    const name = long
      ? '이번엔진짜로끝까지해보는방이다'
      : '이번엔 진짜 하는 방';
    const { rows } = await db.query(
      'INSERT INTO rooms (code, name) VALUES ($1, $2) RETURNING id',
      [code, name],
    );
    for (let i = 0; i < count; i++) {
      await db.query(
        `INSERT INTO sheep (room_id, nickname, goal, token_hash, clean_on, due_on, days, created_at)
         VALUES ($1, $2, $3, $4, current_date,
           (now() AT TIME ZONE 'Asia/Seoul')::date - $5::int, $7, now() + $6 * interval '1 second')`,
        [
          rows[0].id,
          long
            ? `가나다라마바사아자${i}`
            : ['지은', '민수', '서연', '현우'][i % 4] + i,
          long ? '매일물이리터씩' : ['책 10쪽', '6시 기상', '영어 단어'][i % 3],
          createHash('sha256')
            .update(i === mine ? token : randomBytes(32))
            .digest('hex'),
          MISSED_DAYS[i % MISSED_DAYS.length],
          i,
          days,
        ],
      );
    }
  } finally {
    await db.end();
  }
  return { code, token };
}

/** 내 양이 있는 사람으로 들어간다. 되찾기는 10분에 20번까지라 쿠키를 바로 넣는다 */
export const enter = (
  page: Page,
  { code, token }: { code: string; token: string },
) =>
  page.context().addCookies([
    {
      name: `ewe_${code}`,
      value: token,
      domain: '127.0.0.1',
      path: `/api/rooms/${code}`,
      httpOnly: true,
      sameSite: 'Lax',
    },
  ]);

/** 방에 양을 한 마리 더 넣는다. */
export async function addSheep(code: string) {
  const db = new Client({ connectionString: TEST_DATABASE_URL });
  await db.connect();
  try {
    await db.query(
      `INSERT INTO sheep (room_id, nickname, goal, token_hash, clean_on, due_on, created_at)
       SELECT id, '새양', '운동', $2, current_date, (now() AT TIME ZONE 'Asia/Seoul')::date + 1,
         now() + interval '1 minute'
       FROM rooms WHERE code = $1`,
      [code, randomBytes(32).toString('hex')],
    );
  } finally {
    await db.end();
  }
}

/** 첫 번째 양이 어제까지 인증하고 털을 깎은 것으로 한다 */
export async function addHistory(
  code: string,
  { checkins, shears }: { checkins: number; shears: number },
) {
  const db = new Client({ connectionString: TEST_DATABASE_URL });
  await db.connect();
  try {
    for (const [table, column, count] of [
      ['checkins', 'done_on', checkins],
      ['shears', 'sheared_on', shears],
    ] as const) {
      await db.query(
        `INSERT INTO ${table} (sheep_id, ${column})
         SELECT mine.id, (now() AT TIME ZONE 'Asia/Seoul')::date - days
         FROM generate_series(1, $2::int) AS days,
           (SELECT sheep.id FROM sheep JOIN rooms ON rooms.id = room_id
            WHERE code = $1 ORDER BY sheep.created_at LIMIT 1) AS mine`,
        [code, count],
      );
    }
    // 메달 알림이 화면을 가리지 않게 다 본 것으로 한다
    await db.query(
      `UPDATE sheep SET medals_seen =
         '{"checkin":3,"shear":3,"knit":3,"gift":3}'
       WHERE room_id = (SELECT id FROM rooms WHERE code = $1)`,
      [code],
    );
  } finally {
    await db.end();
  }
}

/** 양 하나를 DB에서 바로 고친다. 시간을 되돌릴 때 쓴다 */
export async function changeSheep(code: string, nickname: string, set: string) {
  const db = new Client({ connectionString: TEST_DATABASE_URL });
  await db.connect();
  try {
    await db.query(
      `UPDATE sheep SET ${set} WHERE nickname = $2
       AND room_id = (SELECT id FROM rooms WHERE code = $1)`,
      [code, nickname],
    );
  } finally {
    await db.end();
  }
}

/** 누군가 방금 이 양을 먼저 씻겼다 */
export async function washFirst(code: string, dirty: string, washer: string) {
  const db = new Client({ connectionString: TEST_DATABASE_URL });
  await db.connect();
  try {
    await db.query(
      `INSERT INTO washes (sheep_id, washer_id, washed_on)
       SELECT a.id, b.id, (now() AT TIME ZONE 'Asia/Seoul')::date
       FROM sheep a JOIN sheep b USING (room_id) JOIN rooms ON rooms.id = room_id
       WHERE code = $1 AND a.nickname = $2 AND b.nickname = $3`,
      [code, dirty, washer],
    );
  } finally {
    await db.end();
  }
  await changeSheep(
    code,
    dirty,
    "due_on = (now() AT TIME ZONE 'Asia/Seoul')::date - 1",
  );
}

/** 첫 번째 양에게 옷을 입힌다 */
export async function dress(
  code: string,
  items: {
    kind: string;
    color: string;
    pattern?: string;
    accent?: string;
    worn?: boolean;
  }[],
) {
  const db = new Client({ connectionString: TEST_DATABASE_URL });
  await db.connect();
  try {
    for (const { kind, color, pattern, accent, worn = true } of items) {
      await db.query(
        `INSERT INTO knits (maker_id, owner_id, kind, color, pattern, accent, worn)
         SELECT mine.id, mine.id, $2, $3, $4, $5, $6
         FROM (SELECT sheep.id FROM sheep JOIN rooms ON rooms.id = room_id
               WHERE code = $1 ORDER BY sheep.created_at LIMIT 1) AS mine`,
        [code, kind, color, pattern ?? null, accent ?? null, worn],
      );
    }
  } finally {
    await db.end();
  }
}
