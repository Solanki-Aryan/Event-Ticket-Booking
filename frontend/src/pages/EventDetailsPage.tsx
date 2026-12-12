import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button, Card, ConfirmDialog } from '../components/ui/ui';

const events = {
  'rock-night': {
    name: 'Rock Night',
    venue: 'Grand Arena',
    date: 'Dec 22, 2026',
    description: 'A high-energy night of live rock music with local and national performers.',
    ticketPrice: 49.99,
    availableSeats: 80,
  },
  'jazz-evening': {
    name: 'Jazz Evening',
    venue: 'City Park',
    date: 'Jan 10, 2027',
    description: 'A relaxed evening of smooth jazz in an open-air setting.',
    ticketPrice: 25,
    availableSeats: 50,
  },
  'tech-conference': {
    name: 'Tech Conference',
    venue: 'Expo Center',
    date: 'Feb 5, 2027',
    description: 'Talks, workshops, and networking for software professionals.',
    ticketPrice: 199,
    availableSeats: 300,
  },
};

export function EventDetailsPage() {
  const { id = '' } = useParams();
  const event = events[id as keyof typeof events];
  const [quantity, setQuantity] = useState(1);
  const [confirming, setConfirming] = useState(false);
  const [confirmation, setConfirmation] = useState(false);

  if (!event) {
    return (
      <Card className="p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">Event not found</h1>
        <Link to="/events" className="mt-4 inline-block text-sm font-semibold text-brand-600">Back to events</Link>
      </Card>
    );
  }

  const maxQuantity = Math.min(event.availableSeats, 20);
  const total = event.ticketPrice * quantity;
  const setSafeQuantity = (value: number) => {
    setQuantity(Math.min(maxQuantity, Math.max(1, Math.trunc(value))));
  };

  return (
    <article className="mx-auto max-w-3xl">
      <Link to="/events" className="text-sm font-semibold text-brand-600">← Back to events</Link>
      <Card className="mt-4 p-6">
        <h1 className="text-3xl font-bold text-slate-900">{event.name}</h1>
        <p className="mt-2 text-sm text-slate-500">{event.date} · {event.venue}</p>
        <h2 className="mt-6 text-lg font-semibold text-slate-900">About this event</h2>
        <p className="mt-2 leading-7 text-slate-600">{event.description}</p>
      </Card>
      <Card className="mt-6 p-6">
        <h2 className="text-lg font-semibold text-slate-900">Choose tickets</h2>
        <p className="mt-1 text-sm text-slate-500">{event.availableSeats} seats available</p>
        <div className="mt-4 flex items-center gap-3">
          <Button variant="secondary" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setSafeQuantity(quantity - 1)}>−</Button>
          <input aria-label="Number of tickets" type="number" min={1} max={maxQuantity} value={quantity} onChange={(inputEvent) => setSafeQuantity(Number(inputEvent.target.value))} className="input w-24 text-center" />
          <Button variant="secondary" aria-label="Increase quantity" disabled={quantity >= maxQuantity} onClick={() => setSafeQuantity(quantity + 1)}>+</Button>
        </div>
        <p className="mt-4 text-lg font-semibold text-slate-900">Total: ${total.toFixed(2)}</p>
        {confirmation && (
          <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-700">
            Booking confirmed for {quantity} ticket(s).
          </p>
        )}
        <Button className="mt-4 w-full" onClick={() => setConfirming(true)}>Book tickets</Button>
      </Card>
      <ConfirmDialog
        open={confirming}
        title="Confirm your booking"
        message={<>You are booking <strong>{quantity}</strong> ticket(s) for <strong>{event.name}</strong>. Total: <strong>${total.toFixed(2)}</strong>.</>}
        confirmLabel="Confirm booking"
        onConfirm={() => {
          setConfirmation(true);
          setConfirming(false);
        }}
        onCancel={() => setConfirming(false)}
      />
    </article>
  );
}
