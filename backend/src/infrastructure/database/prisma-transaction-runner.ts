import { PrismaClient } from '../../generated/prisma/client';
import { DbTransaction, TransactionRunner } from '../../common/interfaces/transaction-runner';

export class PrismaTransactionRunner implements TransactionRunner {
  constructor(private readonly prisma: PrismaClient) {}

  run<T>(work: (tx: DbTransaction) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(work, { maxWait: 5000, timeout: 10000 });
  }
}
