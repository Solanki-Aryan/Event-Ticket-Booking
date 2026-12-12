import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, Input, Select } from '../components/ui/ui';

const events = [
  { id: 'rock-night', name: 'Rock Night', venue: 'Grand Arena', date: 'Dec 22, 2026', category: 'Music' },
  { id: 'jazz-evening', name: 'Jazz Evening', venue: 'City Park', date: 'Jan 10, 2027', category: 'Music' },
  { id: 'tech-conference', name: 'Tech Conference', venue: 'Expo Center', date: 'Feb 5, 2027', category: 'Conference' },
];

export function EventsPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const filteredEvents = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return events.filter((event) =>
      (!normalizedQuery || event.name.toLowerCase().includes(normalizedQuery) || event.venue.toLowerCase().includes(normalizedQuery)) &&
      (!category || event.category === category),
    );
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
        {filteredEvents.map((event) => (
          <Card key={event.id} className="p-5">
            <h2 className="text-lg font-semibold text-slate-900">{event.name}</h2>
            <p className="mt-2 text-sm text-slate-500">{event.venue}</p>
            <p className="mt-1 text-sm text-slate-500">{event.date}</p>
            <Link to={`/events/${event.id}`} className="mt-4 inline-block text-sm font-semibold text-brand-600">
              View details
            </Link>
          </Card>
        ))}
      </div>
      {filteredEvents.length === 0 && (
        <div className="card mt-6 p-8 text-center">
          <p className="text-sm text-slate-600">No events match your filters.</p>
          <Button variant="secondary" className="mt-4" onClick={() => { setQuery(''); setCategory(''); }}>
            Clear filters
          </Button>
        </div>
      )}
    </section>
  );
}
