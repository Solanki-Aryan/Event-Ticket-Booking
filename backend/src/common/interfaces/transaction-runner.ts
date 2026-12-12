import type { Prisma } from '../../generated/prisma/client';

/** A Prisma client scoped to a single database transaction. */
export type DbTransaction = Prisma.TransactionClient;

/** Runs a unit of work atomically. Repositories accept the transaction handle as an optional argument. */
export interface TransactionRunner {
  run<T>(work: (tx: DbTransaction) => Promise<T>): Promise<T>;
}
