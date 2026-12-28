// 놀이터: 진짜 앱을 폰 두 대로 나란히 열고, 누를 때마다 DB 기록이 어떻게 바뀌는지 보는 곳.
// 쓰는 법: npm run play. 놀이터 전용 DB(ewe_play)만 쓰고 개발용 DB는 건드리지 않는다.
import 'dotenv/config';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';
import { moveTo, now } from './clock.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
const WEB = resolve(ROOT, '../web');
const PORT = Number(process.env.PLAY_PORT ?? 4100);
const DB_NAME = 'ewe_play';
/** 쿠키는 포트가 아니라 주소로 나뉜다. 폰마다 주소가 달라야 서로 다른 사람이 된다 */
const PANEL_HOST = 'ewe.localhost';
const PHONES = ['jieun', 'minsu', 'seoyeon', 'hyunwoo', 'haneul', 'guest'];

const devUrl = process.env.DATABASE_URL;
if (!devUrl || !['127.0.0.1', 'localhost'].includes(new URL(devUrl).hostname)) {
  throw new Error('이 컴퓨터의 DB가 아니라서 멈춘다. server/.env를 확인한다');
}
const playUrl = new URL(devUrl);
playUrl.pathname = `/${DB_NAME}`;
// 앱을 불러오기 전에 바꿔야 앱이 놀이터 DB에 붙는다
process.env.DATABASE_URL = playUrl.href;

await createDatabase();
const run = (command, cwd) =>
  execSync(command, { cwd, stdio: ['ignore', 'ignore', 'inherit'] });
console.log('놀이터를 짓는 중. 1분쯤 걸릴 수 있다');
run('npx prisma migrate deploy', ROOT);
// 켜 둔 개발 서버와 부딪히지 않게 빌드 폴더를 따로 쓴다
run(
  'npx tsc -p tsconfig.build.json --incremental false --outDir dist-play',
  ROOT,
);
run('npx vite build --outDir dist-play', WEB);

const dist = (path) => import(`../../dist-play/${path}`);
const { NestFactory } = await import('@nestjs/core');
const { AppModule } = await dist('app.module.js');
const { configureApp } = await dist('app.setup.js');
const { serveWeb } = await dist('web/serve-web.js');
const { todayInSeoul } = await dist('sheep/seoul-date.js');
const { readAllMemberCookies, writeMemberCookie, clearMemberCookie } =
  await dist('rooms/member-cookie.js');
const { createFlock, createEmptyRoom } = await import('./rooms.mjs');
const { takeSnapshot } = await import('./snapshot.mjs');

const db = new pg.Pool({ connectionString: playUrl.href });
let rooms;

/** 있던 방은 지우지 않고 새 방 둘을 만든다. 오늘 낮 12시에서 시작한다 */
async function restart() {
  moveTo(null);
  moveTo(`${todayInSeoul(now())}T12:00:00+09:00`);
  rooms = { flock: await createFlock(db), empty: await createEmptyRoom(db) };
}
await restart();

const app = configureApp(
  await NestFactory.create(AppModule, { logger: ['error', 'warn'] }),
);
app.use(route);
serveWeb(app, resolve(WEB, 'dist-play'));
await app.listen(PORT, '127.0.0.1').catch((error) => {
  if (error.code !== 'EADDRINUSE') throw error;
  console.error(`${PORT}번 포트를 이미 쓰고 있다. PLAY_PORT로 바꿔서 켠다`);
  process.exit(1);
});
console.log(`\n놀이터: http://${PANEL_HOST}:${PORT}\n끄려면 Ctrl+C`);

async function createDatabase() {
  const client = new pg.Client({ connectionString: devUrl });
  await client.connect().catch((error) => {
    throw new Error('DB가 꺼져 있다. 먼저 docker compose up -d --wait', {
      cause: error,
    });
  });
  try {
    const found = await client.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [DB_NAME],
    );
    if (found.rowCount === 0) await client.query(`CREATE DATABASE ${DB_NAME}`);
  } finally {
    await client.end();
  }
}

/** 폰 주소로 오면 앱으로 보내고, 나머지는 조작판이 받는다 */
function route(req, res, next) {
  const phone = PHONES.indexOf(req.hostname.replace(`.${PANEL_HOST}`, ''));
  if (phone >= 0) return routePhone(phone, req, res, next);
  // 조작판이 들판을 확인할 때는 127.0.0.1로 묻는다
  if (req.path.startsWith('/api')) return next();
  if (req.hostname !== PANEL_HOST) {
    return res.redirect(`http://${PANEL_HOST}:${PORT}/`);
  }
  routePanel(req, res).then((done) => done || next(), next);
}

function routePhone(phone, req, res, next) {
  if (req.path === '/play/enter') {
    const room = rooms[req.query.room === 'empty' ? 'empty' : 'flock'];
    const current = Object.values(rooms).map(({ code }) => code);
    const mine = readAllMemberCookies(req);
    // 예전 놀이터 방이 "내 방 목록"에 쌓이지 않게 한다
    for (const code of mine.keys()) {
      if (!current.includes(code)) clearMemberCookie(res, code);
    }
    const token = room.tokens[phone];
    if (token && !mine.has(room.code)) writeMemberCookie(res, room.code, token);
    return res.redirect(`/r/${room.code}`);
  }
  if (!req.path.startsWith('/api')) {
    // 친구가 한 일이 30초를 안 기다리고 보이게, 조작판이 부르면 앱이 다시 불러온다.
    // 앱에 이미 있는 "인터넷이 돌아왔을 때"를 쓴다
    const send = res.send.bind(res);
    res.send = (body) =>
      send(
        typeof body === 'string'
          ? body.replace(
              '</head>',
              () =>
                `<script>addEventListener('message',(e)=>{if(e.origin==='http://${PANEL_HOST}:${PORT}'&&e.data==='refresh')dispatchEvent(new Event('online'))})</script></head>`,
            )
          : body,
      );
  }
  next();
}

async function routePanel(req, res) {
  const action = `${req.method} ${req.path}`;
  if (action === 'GET /') {
    res.set('Cache-Control', 'no-store').type('html');
    // 고치면 새로고침만 해도 보이게 매번 읽는다
    res.send(readFileSync(resolve(import.meta.dirname, 'panel.html'), 'utf8'));
    return true;
  }
  if (action === 'GET /play/state') {
    const room = rooms[req.query.room === 'empty' ? 'empty' : 'flock'];
    res.set('Cache-Control', 'no-store');
    res.json(await takeSnapshot({ app, db, room, port: PORT }));
    return true;
  }
  if (action === 'POST /play/clock') {
    const time = new Date(`${req.query.to}+09:00`);
    // 되돌리면 앞날의 기록이 생겨서 앞으로만 간다
    if (!(time > now())) {
      res.status(400).json({ message: '시간은 앞으로만 갈 수 있어요' });
      return true;
    }
    moveTo(time);
    res.sendStatus(204);
    return true;
  }
  if (action === 'POST /play/restart') {
    await restart();
    res.sendStatus(204);
    return true;
  }
  return false;
}
