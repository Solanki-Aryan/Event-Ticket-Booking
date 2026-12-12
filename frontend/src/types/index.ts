export type Role = 'USER' | 'ADMIN';
export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EventItem {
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
}

export interface Booking {
  id: string;
  eventId: string;
  tickets: number;
  ticketPriceAtBooking: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  canCancel: boolean;
  event: { id: string; eventCode: string; name: string; venue: string; eventDate: string; imageUrl: string | null };
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
export interface Paginated<T> {
  items: T[];
  meta: PageMeta;
}

export interface EventFilters {
  page: number;
  limit?: number;
  name?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string;
  maxPrice?: string;
  sortBy?: 'eventDate' | 'ticketPrice' | 'name';
  order?: 'asc' | 'desc';
  includePast?: boolean;
}

export interface EventInput {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  eventDate: string;
  ticketPrice: number;
  totalSeats: number;
  imageUrl?: string | null;
}
