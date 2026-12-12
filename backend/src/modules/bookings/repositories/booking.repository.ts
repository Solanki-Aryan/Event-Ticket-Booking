import { PrismaClient } from '../../../generated/prisma/client';
import { BookingStatus } from '../../../common/enums';
import { DbTransaction } from '../../../common/interfaces/transaction-runner';
import { Decimal } from '../../../common/utils/money';
import { BookingWithEvent } from '../entities/booking.entity';

export interface NewBookingData {
  userId: string;
  eventId: string;
  tickets: number;
  ticketPriceAtBooking: Decimal;
  totalPrice: Decimal;
}

export interface BookingRepository {
  create(data: NewBookingData, tx: DbTransaction): Promise<BookingWithEvent>;
  findByIdWithEvent(id: string, tx?: DbTransaction): Promise<BookingWithEvent | null>;
  listByUser(
    userId: string,
    options: { status?: BookingStatus; skip: number; take: number },
  ): Promise<{ items: BookingWithEvent[]; total: number }>;
  /** Moves CONFIRMED -> CANCELLED. Returns false if the booking was not CONFIRMED any more. */
  markCancelled(id: string, now: Date, tx: DbTransaction): Promise<boolean>;
}

const eventSummary = {
  select: { id: true, eventCode: true, name: true, venue: true, eventDate: true, imageUrl: true },
} as const;

export class PrismaBookingRepository implements BookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  create(data: NewBookingData, tx: DbTransaction): Promise<BookingWithEvent> {
    return tx.booking.create({ data, include: { event: eventSummary } });
  }

  findByIdWithEvent(id: string, tx?: DbTransaction): Promise<BookingWithEvent | null> {
    return (tx ?? this.prisma).booking.findUnique({
      where: { id },
      include: { event: eventSummary },
    });
  }

  async listByUser(
    userId: string,
    options: { status?: BookingStatus; skip: number; take: number },
  ): Promise<{ items: BookingWithEvent[]; total: number }> {
    const where = { userId, ...(options.status ? { status: options.status } : {}) };
    const [total, items] = await Promise.all([
      this.prisma.booking.count({ where }),
      this.prisma.booking.findMany({
        where,
        include: { event: eventSummary },
        orderBy: [{ bookedAt: 'desc' }, { id: 'asc' }],
        skip: options.skip,
        take: options.take,
      }),
    ]);
    return { items, total };
  }

  async markCancelled(id: string, now: Date, tx: DbTransaction): Promise<boolean> {
    // The status guard makes concurrent cancellations of one booking mutually exclusive.
    const result = await tx.booking.updateMany({
      where: { id, status: 'CONFIRMED' },
      data: { status: 'CANCELLED', cancelledAt: now },
    });
    return result.count === 1;
  }
}
