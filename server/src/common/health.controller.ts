import { Controller, Get } from '@nestjs/common';

/** 서버가 켜졌는지만 답한다. DB를 부르면 쉬고 있는 무료 DB가 계속 깨어 있는다 */
@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { ok: true };
  }
}
