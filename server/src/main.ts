import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { serveWeb } from './web/serve-web.js';

async function bootstrap() {
  const app = configureApp(
    await NestFactory.create<NestExpressApplication>(AppModule),
  );
  // 개발할 때는 Vite가 화면을 준다
  const { WEB_DIST } = process.env;
  if (WEB_DIST) serveWeb(app, resolve(WEB_DIST));
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
