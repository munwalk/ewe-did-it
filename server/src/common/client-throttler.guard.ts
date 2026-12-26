import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';

/**
 * 요청 횟수를 사람마다 센다. Render에서는 모든 요청이 프록시를 거쳐 와서
 * req.ip로 세면 모두가 한 사람이 된다. X-Forwarded-For의 앞쪽은 보내는 사람이
 * 꾸밀 수 있어서, Render 앞의 Cloudflare가 적는 주소를 쓴다.
 */
@Injectable()
export class ClientThrottlerGuard extends ThrottlerGuard {
  protected override getTracker(req: Request): Promise<string> {
    const client = process.env.RENDER
      ? req.headers['cf-connecting-ip']
      : undefined;
    return Promise.resolve(
      typeof client === 'string' ? client : (req.ip ?? 'unknown'),
    );
  }
}
