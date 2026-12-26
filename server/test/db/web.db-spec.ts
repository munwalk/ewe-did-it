import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';
import { serveWeb } from '../../src/web/serve-web.js';
import { createTestPrisma, resetDatabase } from './test-database.js';

const prisma = createTestPrisma();
let app: NestExpressApplication;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  await resetDatabase(prisma);
  const dist = mkdtempSync(join(tmpdir(), 'ewe-web-'));
  mkdirSync(join(dist, 'assets'));
  writeFileSync(join(dist, 'index.html'), '<head></head><div id="root">');
  writeFileSync(join(dist, 'assets', 'index-abc.js'), '1');
  writeFileSync(join(dist, 'meadow.webp'), '1');
  vi.stubEnv('RENDER_EXTERNAL_URL', 'https://ewe.example');
  app = configureApp(
    await NestFactory.create<NestExpressApplication>(AppModule, {
      logger: false,
    }),
  );
  serveWeb(app, dist);
  await app.init();
});
afterEach(() => {
  delete process.env.RENDER;
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await app.close();
  await prisma.$disconnect();
});

describe('배포한 서버', () => {
  it('방 링크에 방 이름이 미리보기로 들어간다', async () => {
    const { code } = await prisma.room.create({
      data: { code: 'AbCdEfGh2345', name: '운동 <b>방</b>' },
    });
    const res = await http().get(`/r/${code}`).expect(200);
    expect(res.text).toContain('content="운동 &lt;b&gt;방&lt;/b&gt;"');
    expect(res.text).toContain('https://ewe.example/og.jpg');
    expect(res.headers).toMatchObject({
      'cache-control': 'no-cache',
      'x-robots-tag': 'noindex',
    });
  });

  it('없는 방과 첫 화면도 화면을 준다', async () => {
    for (const path of ['/', '/r/none', '/r/%E0%A4%A']) {
      const res = await http().get(path).expect(200);
      expect(res.text).toContain('id="root"');
    }
  });

  it('그림은 저장해두고, 없는 그림은 404다', async () => {
    const image = await http().get('/meadow.webp').expect(200);
    expect(image.headers['cache-control']).toContain('max-age=604800');
    const script = await http().get('/assets/index-abc.js').expect(200);
    expect(script.headers['cache-control']).toContain('immutable');
    await http().get('/sheep/none.webp').expect(404);
  });

  it('API는 그대로다', async () => {
    const health = await http().get('/api/health').expect(200, { ok: true });
    expect(health.headers['cache-control']).toBe('no-store');
    await http()
      .get('/api/none')
      .expect(404)
      .expect(/NOT_FOUND/);
  });

  it('Render에서는 방 만들기 횟수를 사람마다 센다', async () => {
    process.env.RENDER = 'true';
    const create = (ip: string) =>
      http()
        .post('/api/rooms')
        .set('cf-connecting-ip', ip)
        .send({ name: '방' });
    for (let i = 0; i < 10; i++) await create('1.1.1.1').expect(201);
    await create('1.1.1.1').expect(429);
    await create('2.2.2.2').expect(201);
  });
});
