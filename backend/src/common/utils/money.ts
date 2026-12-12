import { Prisma } from '../../generated/prisma/client';

export const Decimal = Prisma.Decimal;
export type Decimal = Prisma.Decimal;

/** Monetary values are Decimal in the database/domain and plain numbers (2dp) in API responses. */
export function toMoneyNumber(value: Decimal | number | string): number {
  return Number(new Decimal(value).toFixed(2));
}
