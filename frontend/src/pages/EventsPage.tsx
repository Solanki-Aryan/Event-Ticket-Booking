import { Link } from 'react-router-dom';
import { Card } from '../components/ui/ui';

const events = [
  { id: 'rock-night', name: 'Rock Night', venue: 'Grand Arena', date: 'Dec 22, 2026' },
  { id: 'jazz-evening', name: 'Jazz Evening', venue: 'City Park', date: 'Jan 10, 2027' },
  { id: 'tech-conference', name: 'Tech Conference', venue: 'Expo Center', date: 'Feb 5, 2027' },
];

export function EventsPage() {
  return (
    <section>
      <h1 className="text-2xl font-bold text-slate-900">Upcoming events</h1>
      <p className="mt-1 text-sm text-slate-500">Browse events and find your next experience.</p>
      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((event) => (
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
    </section>
  );
}
