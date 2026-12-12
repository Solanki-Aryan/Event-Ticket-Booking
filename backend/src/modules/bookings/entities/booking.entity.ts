import { BookingStatus } from '../../../common/enums';
import { Decimal, toMoneyNumber } from '../../../common/utils/money';

export interface BookingEntity {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  ticketPriceAtBooking: Decimal;
  totalPrice: Decimal;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface BookingEventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  eventDate: Date;
  imageUrl: string | null;
}

export interface BookingWithEvent extends BookingEntity {
  event: BookingEventSummary;
}

export interface BookingResponse {
  id: string;
  eventId: string;
  tickets: number;
  ticketPriceAtBooking: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  /** True when the booking is CONFIRMED and the event has not started yet. */
  canCancel: boolean;
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    eventDate: string;
    imageUrl: string | null;
  };
}

export function toBookingResponse(booking: BookingWithEvent, now: Date): BookingResponse {
  return {
    id: booking.id,
    eventId: booking.eventId,
    tickets: booking.tickets,
    ticketPriceAtBooking: toMoneyNumber(booking.ticketPriceAtBooking),
    totalPrice: toMoneyNumber(booking.totalPrice),
    status: booking.status,
    bookedAt: booking.bookedAt.toISOString(),
    cancelledAt: booking.cancelledAt ? booking.cancelledAt.toISOString() : null,
    canCancel: booking.status === 'CONFIRMED' && booking.event.eventDate > now,
    event: {
      id: booking.event.id,
      eventCode: booking.event.eventCode,
      name: booking.event.name,
      venue: booking.event.venue,
      eventDate: booking.event.eventDate.toISOString(),
      imageUrl: booking.event.imageUrl,
    },
  };
}
