import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button, Card, ConfirmDialog } from '../components/ui/ui';
import { bookingService } from '../services/booking.service';
import { eventService } from '../services/event.service';
import { Booking, EventItem } from '../types';

export function EventDetailsPage() {
  const { id = '' } = useParams();
  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [confirming, setConfirming] = useState(false);
  const [confirmation, setConfirmation] = useState<Booking | null>(null);
  const [bookingError, setBookingError] = useState('');

  useEffect(() => {
    let active = true;
    eventService.get(id)
      .then((result) => {
        if (active) setEvent(result);
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : 'Unable to load event.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <p role="status" className="text-sm text-slate-500">Loading event…</p>;
  if (error) return <p role="alert" className="text-sm font-medium text-rose-600">{error}</p>;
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

  const confirmBooking = async () => {
    setBookingError('');
    try {
      const result = await bookingService.book(event.id, quantity);
      setConfirmation(result);
      setConfirming(false);
    } catch (caught) {
      setBookingError(caught instanceof Error ? caught.message : 'Unable to complete booking.');
    }
  };

  return (
    <article className="mx-auto max-w-3xl">
      <Link to="/events" className="text-sm font-semibold text-brand-600">← Back to events</Link>
      <Card className="mt-4 p-6">
        <h1 className="text-3xl font-bold text-slate-900">{event.name}</h1>
        <p className="mt-2 text-sm text-slate-500">{new Date(event.eventDate).toLocaleDateString()} · {event.venue}</p>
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
            Booking confirmed for {confirmation.tickets} ticket(s).
          </p>
        )}
        {bookingError && <p role="alert" className="mt-4 text-sm font-medium text-rose-600">{bookingError}</p>}
        <Button className="mt-4 w-full" onClick={() => setConfirming(true)}>Book tickets</Button>
      </Card>
      <ConfirmDialog
        open={confirming}
        title="Confirm your booking"
        message={<>You are booking <strong>{quantity}</strong> ticket(s) for <strong>{event.name}</strong>. Total: <strong>${total.toFixed(2)}</strong>.</>}
        confirmLabel="Confirm booking"
        onConfirm={() => void confirmBooking()}
        onCancel={() => setConfirming(false)}
      />
    </article>
  );
}
