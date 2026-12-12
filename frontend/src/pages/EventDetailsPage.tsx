import { Link, useParams } from 'react-router-dom';
import { Card } from '../components/ui/ui';

const events = {
  'rock-night': {
    name: 'Rock Night',
    venue: 'Grand Arena',
    date: 'Dec 22, 2026',
    description: 'A high-energy night of live rock music with local and national performers.',
  },
  'jazz-evening': {
    name: 'Jazz Evening',
    venue: 'City Park',
    date: 'Jan 10, 2027',
    description: 'A relaxed evening of smooth jazz in an open-air setting.',
  },
  'tech-conference': {
    name: 'Tech Conference',
    venue: 'Expo Center',
    date: 'Feb 5, 2027',
    description: 'Talks, workshops, and networking for software professionals.',
  },
};

export function EventDetailsPage() {
  const { id = '' } = useParams();
  const event = events[id as keyof typeof events];

  if (!event) {
    return (
      <Card className="p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">Event not found</h1>
        <Link to="/events" className="mt-4 inline-block text-sm font-semibold text-brand-600">Back to events</Link>
      </Card>
    );
  }

  return (
    <article className="mx-auto max-w-3xl">
      <Link to="/events" className="text-sm font-semibold text-brand-600">← Back to events</Link>
      <Card className="mt-4 p-6">
        <h1 className="text-3xl font-bold text-slate-900">{event.name}</h1>
        <p className="mt-2 text-sm text-slate-500">{event.date} · {event.venue}</p>
        <h2 className="mt-6 text-lg font-semibold text-slate-900">About this event</h2>
        <p className="mt-2 leading-7 text-slate-600">{event.description}</p>
      </Card>
    </article>
  );
}
