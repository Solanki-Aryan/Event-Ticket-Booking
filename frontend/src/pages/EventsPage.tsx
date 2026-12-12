import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, EmptyState, ErrorState, Input, Select, Skeleton } from '../components/ui/ui';
import { eventService } from '../services/event.service';
import { EventItem } from '../types';

export function EventsPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    eventService
      .list({ page: 1, limit: 100, name: query.trim() || undefined, category: category || undefined })
      .then((result) => {
        if (active) setEvents(result.items);
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : 'Unable to load events.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query, category]);

  return (
    <section>
      <h1 className="text-2xl font-bold text-slate-900">Upcoming events</h1>
      <p className="mt-1 text-sm text-slate-500">Browse events and find your next experience.</p>
      <div className="card mt-6 grid gap-3 p-4 sm:grid-cols-2">
        <Input type="search" aria-label="Search events" placeholder="Search by name or venue" value={query} onChange={(event) => setQuery(event.target.value)} />
        <Select aria-label="Category" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">All categories</option>
          <option value="Music">Music</option>
          <option value="Conference">Conference</option>
        </Select>
      </div>
      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((event) => (
          <Card key={event.id} className="p-5">
            <h2 className="text-lg font-semibold text-slate-900">{event.name}</h2>
            <p className="mt-2 text-sm text-slate-500">{event.venue}</p>
            <p className="mt-1 text-sm text-slate-500">{new Date(event.eventDate).toLocaleDateString()}</p>
            <Link to={`/events/${event.id}`} className="mt-4 inline-block text-sm font-semibold text-brand-600">
              View details
            </Link>
          </Card>
        ))}
      </div>
      {loading && (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((item) => <Skeleton key={item} className="h-48" />)}
        </div>
      )}
      {error && <ErrorState message={error} />}
      {!loading && !error && events.length === 0 && (
        <EmptyState
          title="No events found"
          message="No events match your filters."
          action={<Button variant="secondary" onClick={() => { setQuery(''); setCategory(''); }}>Clear filters</Button>}
        />
      )}
    </section>
  );
}
