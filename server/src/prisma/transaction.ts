import { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from './prisma.service.js';

export type Tx = Prisma.TransactionClient;

/** READ COMMITTED라서 잠금을 기다린 뒤의 조회는 앞 요청이 커밋한 값을 본다. */
export const inTransaction = <T>(
  prisma: PrismaService,
  run: (tx: Tx) => Promise<T>,
) => prisma.$transaction(run, { isolationLevel: 'ReadCommitted' });

/**
 * 상태를 읽기 전에 부른다. FOR UPDATE를 쓰면 안 된다.
 * 양을 가리키는 외래 키가 FOR KEY SHARE를 걸어서 데드락이 날 수 있다.
 */
export async function lockSheep(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM sheep WHERE id = ${id}::uuid FOR NO KEY UPDATE`;
}
