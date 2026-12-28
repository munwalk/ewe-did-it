import { BadgesService } from '../../dist-play/badges/badges.service.js';
import { KnitsService } from '../../dist-play/knits/knits.service.js';
import { daysBetween, todayInSeoul } from '../../dist-play/sheep/seoul-date.js';

/**
 * DB의 기록을 앱의 계산을 거치지 않고 따로 센다. 앱이 내놓는 값과 나란히 두면
 * 앱이 잘못 세는 것도 보인다. 규칙은 docs/SPEC.md와 docs/badges.md에서 옮겼다.
 */
const RECORDS = `
  SELECT s.id, s.nickname, s.goal, s.days, s.due_on::text AS due_on,
    CASE WHEN s.left_at IS NOT NULL THEN 'left'
         WHEN s.resting_at IS NOT NULL THEN 'resting' ELSE 'here' END AS status,
    EXISTS (SELECT 1 FROM checkins WHERE sheep_id = s.id AND done_on = $2) AS checked_in,
    EXISTS (SELECT 1 FROM shears WHERE sheep_id = s.id AND sheared_on = $2) AS shorn,
    (SELECT count(*)::int FROM checkins WHERE sheep_id = s.id) AS checkin,
    (SELECT count(*)::int FROM washes WHERE washer_id = s.id) AS wash_friend,
    (SELECT count(*)::int FROM checkins WHERE sheep_id = s.id AND bathed) AS bath,
    (SELECT count(*)::int FROM shears WHERE sheep_id = s.id) AS shear,
    (SELECT count(*)::int FROM plays WHERE sheep_id = s.id AND kind = 'pet') AS pet,
    (SELECT count(*)::int FROM knits WHERE maker_id = s.id) AS knit,
    (SELECT count(*)::int FROM knits WHERE maker_id = s.id AND gifted_at IS NOT NULL) AS gift,
    (SELECT count(*)::int FROM plays WHERE sheep_id = s.id AND kind = 'shake') AS shake,
    (SELECT coalesce(sum(CASE kind WHEN 'scarf' THEN 1 WHEN 'hat' THEN 2 ELSE 3 END), 0)::int
       FROM knits WHERE maker_id = s.id) AS wool_used,
    (SELECT count(*)::int FROM knits WHERE maker_id = s.id AND color = 'rainbow') AS rainbow,
    (SELECT count(*)::int FROM knits WHERE owner_id = s.id) AS owned,
    (SELECT coalesce(array_agg(kind || ':' || color ORDER BY kind), '{}')
       FROM knits WHERE owner_id = s.id AND worn) AS wearing,
    (SELECT count(*)::int FROM washes WHERE sheep_id = s.id) AS washed,
    (SELECT count(*)::int FROM washes WHERE sheep_id = s.id AND seen_at IS NULL)
      + (SELECT count(*)::int FROM knits
         WHERE owner_id = s.id AND gifted_at IS NOT NULL AND seen_at IS NULL) AS unseen
  FROM sheep s JOIN rooms r ON r.id = s.room_id
  WHERE r.code = $1
  ORDER BY s.created_at`;

const expectLook = ({ shorn, due_on }, today) => {
  if (shorn) return 'shorn';
  const missed = daysBetween(due_on, today);
  if (missed <= 0) return 'fluffy';
  if (missed <= 2) return 'dusty';
  return missed <= 6 ? 'dirty' : 'sulky';
};

/**
 * DB와 앱을 따로 읽는 사이에 누가 누르면 어긋나 보인다. 다시 읽어도 어긋나면 진짜다.
 */
export async function takeSnapshot(from) {
  let snapshot = await readOnce(from);
  for (let i = 0; i < 2 && snapshot.sheep.some((it) => it.wrong.length); i++) {
    snapshot = await readOnce(from);
  }
  return snapshot;
}

async function readOnce({ app, db, room, port }) {
  const now = new Date();
  const today = todayInSeoul(now);
  const { rows } = await db.query(RECORDS, [room.code, today]);
  // 쿠키 없이 묻는다. 쿠키가 있으면 그 양의 주인이 온 것으로 적힌다
  const response = await fetch(
    `http://127.0.0.1:${port}/api/rooms/${room.code}`,
  );
  if (!response.ok) throw new Error(`방을 못 불러왔다: ${response.status}`);
  const view = await response.json();
  const badges = app.get(BadgesService);
  const knits = app.get(KnitsService);

  return {
    today,
    time: new Date(now.getTime() + 9 * 60 * 60 * 1000)
      .toISOString()
      .slice(11, 16),
    code: room.code,
    sheep: await Promise.all(
      rows.map(async ({ due_on, shorn, wool_used, ...row }) => {
        const [{ badges: medals }, closet] = await Promise.all([
          badges.list(row.id),
          knits.closet(row.id),
        ]);
        const state = view.sheep.find(({ id }) => id === row.id)?.state ?? null;
        const values = {
          fur: [row.checkin - row.shear * 7, closet.fur],
          wool: [row.shear - wool_used, closet.wool],
        };
        // 들판에 없는 양은 앱도 상태를 주지 않는다
        const look = expectLook({ shorn, due_on }, today);
        const wrong = [
          ...medals
            .filter(({ key, count }) => row[key] !== count)
            .map(({ key, count }) => `${key}: DB ${row[key]}, 앱 ${count}`),
          ...Object.entries(values)
            .filter(([, [mine, apps]]) => mine !== apps)
            .map(([key, [mine, apps]]) => `${key}: DB ${mine}, 앱 ${apps}`),
          ...(row.status === 'here' && state !== look
            ? [`상태: DB ${look}, 앱 ${state}`]
            : []),
        ];
        return {
          ...row,
          look,
          missed: Math.max(0, daysBetween(due_on, today)),
          fur: values.fur[0],
          wool: values.wool[0],
          tiers: Object.fromEntries(medals.map(({ key, tier }) => [key, tier])),
          steps: Object.fromEntries(
            medals.map(({ key, steps }) => [key, steps]),
          ),
          medals: medals.reduce((sum, { tier }) => sum + tier, 0),
          wrong,
        };
      }),
    ),
  };
}
