import { createHash } from 'crypto';
import {
  EVENT_CACHE_NAMESPACE,
  EVENT_DETAIL_CACHE_TTL_SECONDS,
  EVENT_LIST_CACHE_TTL_SECONDS,
} from '../../../common/constants';
import { Role } from '../../../common/enums';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../../../common/exceptions/app-error';
import { TransactionRunner } from '../../../common/interfaces/transaction-runner';
import { isUniqueViolation } from '../../../common/utils/prisma-errors';
import { CacheService } from '../../../infrastructure/cache/cache.service';
import { AddSeatsDto, CreateEventDto, EventSearchDto, UpdateEventDto } from '../dto/event.dto';
import { EventResponse, toEventResponse } from '../entities/event.entity';
import {
  EventRepository,
  EventSearchFilters,
  EventUpdateData,
} from '../repositories/event.repository';

export interface PaginatedEvents {
  items: EventResponse[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export class EventService {
  constructor(
    private readonly events: EventRepository,
    private readonly transactions: TransactionRunner,
    private readonly cache: CacheService,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async create(dto: CreateEventDto): Promise<EventResponse> {
    if (dto.eventDate <= this.clock()) {
      throw new BadRequestError('EVENT_DATE_IN_PAST', 'Event date must be in the future');
    }
    if (await this.events.findByCode(dto.eventCode)) throw this.codeExists();

    try {
      const event = await this.events.create({ ...dto, imageUrl: dto.imageUrl ?? null });
      await this.cache.invalidateNamespace(EVENT_CACHE_NAMESPACE);
      return toEventResponse(event);
    } catch (error) {
      if (isUniqueViolation(error)) throw this.codeExists();
      throw error;
    }
  }

  search(query: EventSearchDto, role: Role): Promise<PaginatedEvents> {
    const now = this.clock();
    const includePast = role === 'ADMIN' && query.includePast;
    const filters: EventSearchFilters = {
      name: query.name,
      venue: query.venue,
      category: query.category,
      after: includePast ? undefined : now,
      from: query.startDate,
      to: query.endDate,
      minPrice: query.minPrice,
      maxPrice: query.maxPrice,
      sortBy: query.sortBy,
      order: query.order,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    };
    // The cache key is derived from the effective filters (not from the user), so results are shared.
    const keyMaterial = JSON.stringify({ ...filters, after: includePast ? null : 'upcoming' });

    return this.cache.wrap(
      EVENT_CACHE_NAMESPACE,
      `list:${createHash('sha1').update(keyMaterial).digest('hex')}`,
      EVENT_LIST_CACHE_TTL_SECONDS,
      async () => {
        const { items, total } = await this.events.search(filters);
        return {
          items: items.map(toEventResponse),
          meta: {
            page: query.page,
            limit: query.limit,
            total,
            totalPages: Math.ceil(total / query.limit),
          },
        };
      },
    );
  }

  getById(id: string): Promise<EventResponse> {
    return this.cache.wrap(
      EVENT_CACHE_NAMESPACE,
      `detail:${id}`,
      EVENT_DETAIL_CACHE_TTL_SECONDS,
      async () => {
        const event = await this.events.findById(id);
        if (!event) throw this.notFound();
        return toEventResponse(event);
      },
    );
  }

  async update(id: string, dto: UpdateEventDto): Promise<EventResponse> {
    if (dto.eventDate && dto.eventDate <= this.clock()) {
      throw new BadRequestError('EVENT_DATE_IN_PAST', 'Event date must be in the future');
    }

    const updated = await this.transactions.run(async (tx) => {
      if (!(await this.events.lockById(id, tx))) throw this.notFound();
      const current = await this.events.findById(id, tx);
      if (!current) throw this.notFound();

      const { totalSeats, ...rest } = dto;
      const data: EventUpdateData = { ...rest };
      if (totalSeats !== undefined) {
        const sold = current.totalSeats - current.availableSeats;
        if (totalSeats < sold) {
          throw new ConflictError(
            'SEATS_BELOW_BOOKED',
            `Total seats cannot be lower than the ${sold} seats already booked`,
          );
        }
        data.totalSeats = totalSeats;
        data.availableSeatsDelta = totalSeats - current.totalSeats;
      }
      return this.events.update(id, data, tx);
    });

    await this.cache.invalidateNamespace(EVENT_CACHE_NAMESPACE);
    return toEventResponse(updated);
  }

  async delete(id: string): Promise<void> {
    await this.transactions.run(async (tx) => {
      if (!(await this.events.lockById(id, tx))) throw this.notFound();
      if ((await this.events.countBookings(id, tx)) > 0) {
        throw new ConflictError(
          'EVENT_HAS_BOOKINGS',
          'This event has bookings and cannot be deleted',
        );
      }
      await this.events.delete(id, tx);
    });
    await this.cache.invalidateNamespace(EVENT_CACHE_NAMESPACE);
  }

  async addSeats(id: string, dto: AddSeatsDto): Promise<EventResponse> {
    const updated = await this.transactions.run(async (tx) => {
      if (!(await this.events.lockById(id, tx))) throw this.notFound();
      const current = await this.events.findById(id, tx);
      if (!current) throw this.notFound();
      if (current.eventDate <= this.clock()) {
        throw new BadRequestError(
          'EVENT_ALREADY_STARTED',
          'Cannot add seats to an event that has started',
        );
      }
      return this.events.update(
        id,
        { totalSeats: current.totalSeats + dto.seats, availableSeatsDelta: dto.seats },
        tx,
      );
    });
    await this.cache.invalidateNamespace(EVENT_CACHE_NAMESPACE);
    return toEventResponse(updated);
  }

  private notFound(): NotFoundError {
    return new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
  }
  private codeExists(): ConflictError {
    return new ConflictError('EVENT_CODE_EXISTS', 'An event with this code already exists');
  }
}
