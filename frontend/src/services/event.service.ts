import { api } from '../lib/api';
import { EventFilters, EventInput, EventItem, PageMeta, Paginated } from '../types';

const clean = (filters: EventFilters) =>
  Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== undefined && v !== ''));

export const eventService = {
  async list(filters: EventFilters): Promise<Paginated<EventItem>> {
    const res = await api.get<{ data: EventItem[]; meta: PageMeta }>('/events', { params: clean(filters) });
    return { items: res.data.data, meta: res.data.meta };
  },
  async get(id: string): Promise<EventItem> {
    return (await api.get<{ data: EventItem }>(`/events/${id}`)).data.data;
  },
  async create(input: EventInput): Promise<EventItem> {
    return (await api.post<{ data: EventItem }>('/events', input)).data.data;
  },
  async update(id: string, input: Partial<Omit<EventInput, 'eventCode'>>): Promise<EventItem> {
    return (await api.put<{ data: EventItem }>(`/events/${id}`, input)).data.data;
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/events/${id}`);
  },
  async addSeats(id: string, seats: number): Promise<EventItem> {
    return (await api.post<{ data: EventItem }>(`/events/${id}/add-seats`, { seats })).data.data;
  },
};
