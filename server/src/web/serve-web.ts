import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import { isRoomCode } from '../rooms/room-code.js';
import { fillPage } from './page.js';

/** 이름에 해시가 있는 파일. 내용이 바뀌면 이름도 바뀐다 */
const FOREVER = 'public, max-age=31536000, immutable';
/** 양 그림. 이름이 그대로라서 바꾸면 폰에 따라 일주일 뒤에 보일 수 있다 */
const WEEK = 'public, max-age=604800';

/**
 * 배포할 때 화면도 이 서버가 준다. dist는 web을 빌드한 폴더다.
 * 그림은 폰에 저장해두게 한다. 무료 서버는 한 달 전송량이 적다.
 */
export function serveWeb(app: NestExpressApplication, dist: string) {
  const page = readFileSync(join(dist, 'index.html'), 'utf8');
  const origin = process.env.RENDER_EXTERNAL_URL;
  const prisma = app.get(PrismaService);

  app.useStaticAssets(dist, {
    index: false,
    setHeaders: (res: Response, path: string) =>
      res.setHeader(
        'Cache-Control',
        /[\\/]assets[\\/]/.test(path) ? FOREVER : WEEK,
      ),
  });

  app.use(async (req: Request, res: Response, next: NextFunction) => {
    const isPage = req.method === 'GET' || req.method === 'HEAD';
    if (!isPage || /^\/api(\/|$)/.test(req.path)) return next();
    // 없는 그림에 화면을 주면 그림이 깨진 까닭을 찾기 어렵다
    if (/\.\w+$/.test(req.path)) return res.sendStatus(404);
    const code = /^\/r\/([^/]+)\/?$/.exec(req.path)?.[1];
    const roomName = code && (await findName(prisma, code));
    res
      // 새로 배포하면 바로 새 화면을 받아야 한다
      .set('Cache-Control', 'no-cache')
      .set('Referrer-Policy', 'same-origin')
      .type('html');
    // 방 링크는 검색에 나오면 안 된다
    if (code) res.set('X-Robots-Tag', 'noindex');
    res.send(fillPage(page, { roomName, origin }));
  });
}

/** 미리보기에만 쓴다. DB가 답하지 않아도 화면은 떠야 한다 */
async function findName(prisma: PrismaService, code: string) {
  if (!isRoomCode(code)) return undefined;
  try {
    const room = await prisma.room.findUnique({
      where: { code },
      select: { name: true },
    });
    return room?.name;
  } catch {
    return undefined;
  }
}
