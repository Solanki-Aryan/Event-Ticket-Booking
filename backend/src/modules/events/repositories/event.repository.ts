import { Prisma, PrismaClient } from '../../../generated/prisma/client';
import { DbTransaction } from '../../../common/interfaces/transaction-runner';
import { Decimal } from '../../../common/utils/money';
import { EventEntity } from '../entities/event.entity';

export interface NewEventData {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  eventDate: Date;
  ticketPrice: number;
  totalSeats: number;
  imageUrl?: string | null;
}

export interface EventUpdateData {
  name?: string;
  description?: string;
  venue?: string;
  category?: string;
  eventDate?: Date;
  ticketPrice?: number;
  totalSeats?: number;
  availableSeatsDelta?: number;
  imageUrl?: string | null;
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  /** Only events strictly after this instant (upcoming-only listings). */
  after?: Date;
  from?: Date;
  to?: Date;
  minPrice?: number;
  maxPrice?: number;
  sortBy: 'eventDate' | 'ticketPrice' | 'name' | 'createdAt';
  order: 'asc' | 'desc';
  skip: number;
  take: number;
}

export interface EventRepository {
  create(data: NewEventData, tx?: DbTransaction): Promise<EventEntity>;
  findById(id: string, tx?: DbTransaction): Promise<EventEntity | null>;
  findByCode(eventCode: string): Promise<EventEntity | null>;
  search(filters: EventSearchFilters): Promise<{ items: EventEntity[]; total: number }>;
  update(id: string, data: EventUpdateData, tx?: DbTransaction): Promise<EventEntity>;
  delete(id: string, tx?: DbTransaction): Promise<void>;
  countBookings(id: string, tx?: DbTransaction): Promise<number>;
  /** Row-level lock (SELECT … FOR UPDATE) for the duration of the surrounding transaction. */
  lockById(id: string, tx: DbTransaction): Promise<boolean>;
  /**
   * Atomically takes `quantity` seats if the event has not started and enough seats remain.
   * Implemented as one conditional UPDATE so concurrent bookings can never oversell.
   */
  reserveSeats(id: string, quantity: number, now: Date, tx: DbTransaction): Promise<boolean>;
  releaseSeats(id: string, quantity: number, tx: DbTransaction): Promise<void>;
}

export class PrismaEventRepository implements EventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private client(tx?: DbTransaction): DbTransaction {
    return tx ?? this.prisma;
  }

  create(data: NewEventData, tx?: DbTransaction): Promise<EventEntity> {
    return this.client(tx).event.create({
      data: { ...data, availableSeats: data.totalSeats },
    });
  }

  findById(id: string, tx?: DbTransaction): Promise<EventEntity | null> {
    return this.client(tx).event.findUnique({ where: { id } });
  }

  findByCode(eventCode: string): Promise<EventEntity | null> {
    return this.prisma.event.findUnique({ where: { eventCode } });
  }

  async search(filters: EventSearchFilters): Promise<{ items: EventEntity[]; total: number }> {
    const where = this.buildWhere(filters);
    const [total, items] = await Promise.all([
      this.prisma.event.count({ where }),
      this.prisma.event.findMany({
        where,
        orderBy: [{ [filters.sortBy]: filters.order }, { id: 'asc' }],
        skip: filters.skip,
        take: filters.take,
      }),
    ]);
    return { items, total };
  }

  update(id: string, data: EventUpdateData, tx?: DbTransaction): Promise<EventEntity> {
    const { availableSeatsDelta, ...rest } = data;
    return this.client(tx).event.update({
      where: { id },
      data: {
        ...rest,
        ...(availableSeatsDelta ? { availableSeats: { increment: availableSeatsDelta } } : {}),
      },
    });
  }

  async delete(id: string, tx?: DbTransaction): Promise<void> {
    await this.client(tx).event.delete({ where: { id } });
  }

  countBookings(id: string, tx?: DbTransaction): Promise<number> {
    return this.client(tx).booking.count({ where: { eventId: id } });
  }

  async lockById(id: string, tx: DbTransaction): Promise<boolean> {
    const rows = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM events WHERE id = ${id}::uuid FOR UPDATE`;
    return rows.length > 0;
  }

  async reserveSeats(id: string, quantity: number, now: Date, tx: DbTransaction): Promise<boolean> {
    const result = await tx.event.updateMany({
      where: { id, eventDate: { gt: now }, availableSeats: { gte: quantity } },
      data: { availableSeats: { decrement: quantity } },
    });
    return result.count === 1;
  }

  async releaseSeats(id: string, quantity: number, tx: DbTransaction): Promise<void> {
    await tx.event.update({ where: { id }, data: { availableSeats: { increment: quantity } } });
  }

  private buildWhere(filters: EventSearchFilters): Prisma.EventWhereInput {
    const eventDate: Prisma.DateTimeFilter = {};
    if (filters.after) eventDate.gt = filters.after;
    if (filters.from) eventDate.gte = filters.from;
    if (filters.to) eventDate.lte = filters.to;

    const ticketPrice: Prisma.DecimalFilter = {};
    if (filters.minPrice !== undefined) ticketPrice.gte = new Decimal(filters.minPrice);
    if (filters.maxPrice !== undefined) ticketPrice.lte = new Decimal(filters.maxPrice);

    return {
      ...(filters.name ? { name: { contains: filters.name, mode: 'insensitive' } } : {}),
      ...(filters.venue ? { venue: { contains: filters.venue, mode: 'insensitive' } } : {}),
      ...(filters.category ? { category: { equals: filters.category, mode: 'insensitive' } } : {}),
      ...(Object.keys(eventDate).length ? { eventDate } : {}),
      ...(Object.keys(ticketPrice).length ? { ticketPrice } : {}),
    };
  }
}
