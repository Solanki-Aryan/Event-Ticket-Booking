import { api } from '../lib/api';
import { Booking, BookingStatus, PageMeta, Paginated } from '../types';

export const bookingService = {
  async book(eventId: string, tickets: number): Promise<Booking> {
    return (await api.post<{ data: Booking }>(`/events/${eventId}/book`, { tickets })).data.data;
  },
  async listMine(page = 1, status?: BookingStatus): Promise<Paginated<Booking>> {
    const res = await api.get<{ data: Booking[]; meta: PageMeta }>('/bookings/me', {
      params: { page, limit: 10, ...(status ? { status } : {}) },
    });
    return { items: res.data.data, meta: res.data.meta };
  },
  async cancel(id: string): Promise<Booking> {
    return (await api.post<{ data: Booking }>(`/bookings/${id}/cancel`)).data.data;
  },
};
