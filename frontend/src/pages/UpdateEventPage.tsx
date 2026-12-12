import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { EventForm } from '../components/EventForm';
import { EventItem } from '../types';

const event: EventItem = {
  id: 'e1',
  eventCode: 'ROCK-2027',
  name: 'Rock Night',
  description: 'A high-energy night of live rock music.',
  venue: 'Grand Arena',
  category: 'Music',
  eventDate: '2027-12-22T20:00:00.000Z',
  ticketPrice: 49.99,
  totalSeats: 100,
  availableSeats: 80,
  imageUrl: null,
  isSoldOut: false,
};

export function UpdateEventPage() {
  const { id = '' } = useParams();
  const [submitted, setSubmitted] = useState(false);

  return (
    <section>
      <h1 className="mb-6 text-2xl font-bold text-slate-900">Edit event</h1>
      <EventForm initial={{ ...event, id }} submitLabel="Save changes" onSubmit={async () => setSubmitted(true)} />
      {submitted && <p role="status" className="mt-4 text-sm font-medium text-emerald-700">Event changes completed.</p>}
    </section>
  );
}
