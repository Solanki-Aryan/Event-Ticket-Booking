import { Link } from 'react-router-dom';
import { formatDateTime, formatPrice, hasStarted } from '../lib/format';
import { EventItem } from '../types';
import { Badge } from './ui/ui';

const gradients = [
  'from-indigo-500 to-purple-600',
  'from-sky-500 to-indigo-600',
  'from-rose-500 to-orange-500',
  'from-emerald-500 to-teal-600',
  'from-fuchsia-500 to-pink-600',
];

export function EventStatus({ event }: { event: EventItem }) {
  if (hasStarted(event.eventDate)) return <Badge tone="slate">Started</Badge>;
  if (event.isSoldOut) return <Badge tone="red">Sold out</Badge>;
  if (event.availableSeats <= 10) return <Badge tone="amber">Only {event.availableSeats} left</Badge>;
  return <Badge tone="green">{event.availableSeats} seats available</Badge>;
}

export function EventBanner({ event, className = 'h-36' }: { event: EventItem; className?: string }) {
  const gradient = gradients[event.eventCode.charCodeAt(0) % gradients.length];
  return event.imageUrl ? (
    <img src={event.imageUrl} alt={event.name} className={`${className} w-full object-cover`} loading="lazy" />
  ) : (
    <div
      className={`${className} flex w-full items-center justify-center bg-gradient-to-br ${gradient} text-5xl`}
      aria-hidden
    >
      🎶
    </div>
  );
}

export function EventCard({ event }: { event: EventItem }) {
  return (
    <Link
      to={`/events/${event.id}`}
      className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
    >
      <div className="overflow-hidden rounded-t-2xl">
        <EventBanner event={event} />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <Badge tone="indigo">{event.category}</Badge>
          <span className="text-lg font-bold text-slate-900">{formatPrice(event.ticketPrice)}</span>
        </div>
        <h3 className="line-clamp-2 text-base font-semibold text-slate-900 group-hover:text-brand-700">{event.name}</h3>
        <p className="text-sm text-slate-500">📍 {event.venue}</p>
        <p className="text-sm text-slate-500">🗓️ {formatDateTime(event.eventDate)}</p>
        <div className="mt-auto pt-2">
          <EventStatus event={event} />
        </div>
      </div>
    </Link>
  );
}

export function EventCardSkeleton() {
  return (
    <div className="card overflow-hidden" data-testid="event-skeleton">
      <div className="h-36 animate-pulse bg-slate-200" />
      <div className="space-y-3 p-4">
        <div className="h-4 w-1/3 animate-pulse rounded bg-slate-200" />
        <div className="h-5 w-3/4 animate-pulse rounded bg-slate-200" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-slate-200" />
      </div>
    </div>
  );
}
