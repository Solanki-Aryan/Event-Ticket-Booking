import { EVENT_CACHE_NAMESPACE } from '../../../common/constants';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../../common/exceptions/app-error';
import { TransactionRunner } from '../../../common/interfaces/transaction-runner';
import { CacheService } from '../../../infrastructure/cache/cache.service';
import { EventRepository } from '../../events/repositories/event.repository';
import { BookTicketsDto, ListBookingsDto } from '../dto/booking.dto';
import { BookingResponse, toBookingResponse } from '../entities/booking.entity';
import { BookingRepository } from '../repositories/booking.repository';

export interface PaginatedBookings {
  items: BookingResponse[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export class BookingService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly events: EventRepository,
    private readonly transactions: TransactionRunner,
    private readonly cache: CacheService,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async book(userId: string, eventId: string, dto: BookTicketsDto): Promise<BookingResponse> {
    const now = this.clock();

    const booking = await this.transactions.run(async (tx) => {
      // One conditional UPDATE both checks and takes the seats, so concurrent requests cannot oversell.
      const reserved = await this.events.reserveSeats(eventId, dto.tickets, now, tx);
      const event = await this.events.findById(eventId, tx);
      if (!event) throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');

      if (!reserved) {
        if (event.eventDate <= now) {
          throw new BadRequestError('EVENT_ALREADY_STARTED', 'This event has already started');
        }
        if (event.availableSeats === 0) {
          throw new ConflictError('EVENT_SOLD_OUT', 'This event is sold out');
        }
        throw new ConflictError(
          'INSUFFICIENT_SEATS',
          `Only ${event.availableSeats} seat(s) remain for this event`,
        );
      }

      // Our UPDATE holds the event row lock until commit, so the price read here is the price
      // that applied at the moment the seats were taken.
      return this.bookings.create(
        {
          userId,
          eventId,
          tickets: dto.tickets,
          ticketPriceAtBooking: event.ticketPrice,
          totalPrice: event.ticketPrice.mul(dto.tickets),
        },
        tx,
      );
    });

    await this.cache.invalidateNamespace(EVENT_CACHE_NAMESPACE);
    return toBookingResponse(booking, now);
  }

  async listMine(userId: string, query: ListBookingsDto): Promise<PaginatedBookings> {
    const { items, total } = await this.bookings.listByUser(userId, {
      status: query.status,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    const now = this.clock();
    return {
      items: items.map((booking) => toBookingResponse(booking, now)),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async cancel(userId: string, bookingId: string): Promise<BookingResponse> {
    const now = this.clock();

    const cancelled = await this.transactions.run(async (tx) => {
      const booking = await this.bookings.findByIdWithEvent(bookingId, tx);
      if (!booking) throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
      if (booking.userId !== userId) {
        throw new ForbiddenError('You can only cancel your own bookings');
      }
      if (booking.status === 'CANCELLED') throw this.alreadyCancelled();
      if (booking.event.eventDate <= now) {
        throw new BadRequestError(
          'CANCELLATION_WINDOW_CLOSED',
          'Bookings cannot be cancelled once the event has started',
        );
      }

      if (!(await this.bookings.markCancelled(bookingId, now, tx))) throw this.alreadyCancelled();
      await this.events.releaseSeats(booking.eventId, booking.tickets, tx);

      return { ...booking, status: 'CANCELLED' as const, cancelledAt: now };
    });

    await this.cache.invalidateNamespace(EVENT_CACHE_NAMESPACE);
    return toBookingResponse(cancelled, now);
  }

  private alreadyCancelled(): ConflictError {
    return new ConflictError('ALREADY_CANCELLED', 'This booking has already been cancelled');
  }
}
