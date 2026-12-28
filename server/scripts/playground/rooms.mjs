import { randomBytes } from 'node:crypto';
import { BADGE_KEYS, getTier } from '../../dist-play/badges/medal-rule.js';
import { createRoomCode } from '../../dist-play/rooms/room-code.js';
import { addDays, todayInSeoul } from '../../dist-play/sheep/seoul-date.js';
import { hashToken } from '../../dist-play/sheep/token.js';

/**
 * missed: 밀린 날. 상태는 여기서 계산된다
 * checkins: 밀리기 전날까지 날마다 인증한 횟수. bathed는 그중 욕탕에서 한 횟수
 * shears: 7일마다 털을 깎은 횟수. shorn이면 오늘도 깎았다
 * away: 방을 안 연 날
 *
 * 한 번만 더 하면 메달을 받는 숫자가 많다. 눌러보면 바로 반영되는지 보인다.
 */
const FLOCK = [
  {
    nickname: '지은',
    goal: '책 10쪽',
    missed: 0,
    checkins: 189,
    shears: 25,
    pets: 9,
    shakes: 9,
    // 하늘이를 씻겨준 횟수
    washes: 9,
  },
  {
    nickname: '민수',
    goal: '6시 기상',
    missed: 1,
    checkins: 9,
    bathed: 2,
    shears: 1,
  },
  { nickname: '서연', goal: '영어 단어', missed: 4, checkins: 6 },
  { nickname: '현우', goal: '운동', missed: 9, checkins: 5, away: 10 },
  {
    nickname: '하늘',
    goal: '물 2리터',
    missed: -1,
    checkins: 35,
    shears: 3,
    shorn: true,
  },
];

/** 지은이 옷장. 양말은 하늘이가 떠준 것이다 */
const CLOSET = [
  { maker: '지은', kind: 'scarf', color: 'navy', worn: true },
  { maker: '지은', kind: 'hat', color: 'mustard', worn: true },
  { maker: '지은', kind: 'hat', color: 'green', worn: false },
  { maker: '하늘', kind: 'socks', color: 'green', worn: false },
];

const DAY_MS = 24 * 60 * 60 * 1000;

export async function createEmptyRoom(db) {
  const { code } = await insertRoom(db, '새로 시작하는 방');
  return { code, tokens: [] };
}

/** 다섯 가지 상태의 양이 한 마리씩 있는 방 */
export async function createFlock(pool) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const room = await fillFlock(db);
    await db.query('COMMIT');
    return room;
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

async function insertRoom(db, name) {
  const code = createRoomCode();
  const { rows } = await db.query(
    'INSERT INTO rooms (code, name, created_at) VALUES ($1, $2, $3) RETURNING id',
    [code, name, new Date()],
  );
  return { id: rows[0].id, code };
}

async function fillFlock(db) {
  const now = Date.now();
  const today = todayInSeoul(new Date(now));
  const ago = (days) => new Date(now - days * DAY_MS);
  const room = await insertRoom(db, '다섯 마리 방');
  const tokens = [];
  const ids = {};

  for (const [i, sheep] of FLOCK.entries()) {
    const { missed, checkins, shears = 0, bathed = 0, away = 0 } = sheep;
    const token = randomBytes(32).toString('base64url');
    tokens.push(token);
    const dueOn = addDays(today, -missed);
    const { rows } = await db.query(
      `INSERT INTO sheep (room_id, nickname, goal, token_hash, due_on, clean_on,
         medals_seen, last_seen_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [
        room.id,
        sheep.nickname,
        sheep.goal,
        hashToken(token),
        dueOn,
        addDays(dueOn, -1),
        JSON.stringify(seenMedals(sheep)),
        ago(away),
        new Date(ago(200).getTime() + i * 1000),
      ],
    );
    const id = (ids[sheep.nickname] = rows[0].id);
    const checkinRows = range(1, checkins).map((n) => ({
      sheep_id: id,
      done_on: addDays(dueOn, -n),
      bathed: n <= bathed,
      created_at: new Date(ago(missed + n).getTime() - 60 * 60 * 1000),
    }));
    const shearRows = range(sheep.shorn ? 0 : 1, shears).map((n) => ({
      sheep_id: id,
      sheared_on: addDays(today, -7 * n),
      created_at: new Date(ago(7 * n).getTime() - 60_000),
    }));
    const playRows = [
      ['pet', sheep.pets ?? 0],
      ['shake', sheep.shakes ?? 0],
    ].flatMap(([kind, count]) =>
      range(1, count).map((n) => ({
        sheep_id: id,
        kind,
        done_on: addDays(today, -n),
      })),
    );
    await insertAll(db, 'checkins', checkinRows);
    await insertAll(db, 'shears', shearRows);
    await insertAll(db, 'plays', playRows);
  }

  for (let n = 1; n <= FLOCK[0].washes; n++) {
    const at = ago(40 + n);
    await db.query(
      `INSERT INTO washes (sheep_id, washer_id, washed_on, seen_at, created_at)
       VALUES ($1, $2, $3, $4, $4)`,
      [ids['하늘'], ids['지은'], addDays(today, -40 - n), at],
    );
  }
  for (const [i, { maker, kind, color, worn }] of CLOSET.entries()) {
    const at = ago(30 - i);
    const giftedAt = maker === '지은' ? null : at;
    await db.query(
      `INSERT INTO knits (maker_id, owner_id, kind, color, worn, gifted_at, seen_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $6, $7)`,
      [ids[maker], ids['지은'], kind, color, worn, giftedAt, at],
    );
  }
  return { code: room.code, tokens };
}

const range = (from, to) =>
  Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);

/** 한 줄씩 넣으면 방 하나에 몇 초씩 걸린다 */
async function insertAll(db, table, rows) {
  if (rows.length === 0) return;
  const columns = Object.keys(rows[0]).join(', ');
  await db.query(
    `INSERT INTO ${table} (${columns})
     SELECT ${columns}
     FROM jsonb_populate_recordset(null::${table}, $1::jsonb)`,
    [JSON.stringify(rows)],
  );
}

/** 이미 받은 메달은 축하를 본 것으로 한다. 놀이터에서 새로 받은 것만 축하가 뜬다 */
function seenMedals({ nickname, ...sheep }) {
  const made = CLOSET.filter(({ maker }) => maker === nickname);
  const counts = {
    checkin: sheep.checkins,
    wash_friend: sheep.washes ?? 0,
    bath: sheep.bathed ?? 0,
    shear: (sheep.shears ?? 0) + (sheep.shorn ? 1 : 0),
    pet: sheep.pets ?? 0,
    knit: made.length,
    gift: made.filter(({ maker }) => maker !== '지은').length,
    shake: sheep.shakes ?? 0,
  };
  return Object.fromEntries(
    BADGE_KEYS.map((key) => [key, getTier(key, counts[key])]),
  );
}
