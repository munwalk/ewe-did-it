import { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from './prisma.service.js';

export type Tx = Prisma.TransactionClient;

/** READ COMMITTED라서 잠금을 기다린 뒤의 조회는 앞 요청이 커밋한 값을 본다. */
export const inTransaction = <T>(
  prisma: PrismaService,
  run: (tx: Tx) => Promise<T>,
) =>
  prisma.$transaction(run, {
    isolationLevel: 'ReadCommitted',
    // 쉬고 있던 무료 DB가 깨어나는 데 몇 초 걸린다
    maxWait: 10_000,
    timeout: 10_000,
  });

/** 자리 수를 세기 전에 부른다. 없는 방이면 false */
export async function lockRoom(tx: Tx, id: string): Promise<boolean> {
  const locked = await tx.$queryRaw<
    unknown[]
  >`SELECT id FROM rooms WHERE id = ${id}::uuid FOR NO KEY UPDATE`;
  return locked.length > 0;
}

/** 유니크 제약에 걸렸는지 */
export const isUniqueError = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';

/**
 * 상태를 읽기 전에 부른다. FOR UPDATE를 쓰면 안 된다.
 * 양을 가리키는 외래 키가 FOR KEY SHARE를 걸어서 데드락이 날 수 있다.
 */
export async function lockSheep(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM sheep WHERE id = ${id}::uuid FOR NO KEY UPDATE`;
}
