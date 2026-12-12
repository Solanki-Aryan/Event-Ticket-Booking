import { Decimal, toMoneyNumber } from '../../../common/utils/money';

export interface EventEntity {
  id: string;
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  eventDate: Date;
  ticketPrice: Decimal;
  totalSeats: number;
  availableSeats: number;
  imageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** API/cache-safe representation (JSON-serialisable, no Decimal/Date objects). */
export interface EventResponse {
  id: string;
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  eventDate: string;
  ticketPrice: number;
  totalSeats: number;
  availableSeats: number;
  imageUrl: string | null;
  isSoldOut: boolean;
  createdAt: string;
  updatedAt: string;
}

export function toEventResponse(event: EventEntity): EventResponse {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    description: event.description,
    venue: event.venue,
    category: event.category,
    eventDate: event.eventDate.toISOString(),
    ticketPrice: toMoneyNumber(event.ticketPrice),
    totalSeats: event.totalSeats,
    availableSeats: event.availableSeats,
    imageUrl: event.imageUrl,
    isSoldOut: event.availableSeats <= 0,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  };
}
