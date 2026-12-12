import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EventBanner, EventStatus } from '../components/EventCard';
import { Button, ConfirmDialog, ErrorState, Skeleton } from '../components/ui/ui';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { getErrorMessage } from '../lib/api';
import { formatDateTime, formatPrice, hasStarted } from '../lib/format';
import { bookingService } from '../services/booking.service';
import { eventService } from '../services/event.service';
import { Booking } from '../types';

const MAX_PER_BOOKING = 20;

export function EventDetailsPage() {
  const { id = '' } = useParams();
  const { notify } = useToast();
  const { data: event, loading, error, reload } = useAsync(() => eventService.get(id), [id]);
  const [quantity, setQuantity] = useState(1);
  const [confirming, setConfirming] = useState(false);
  const [booking, setBooking] = useState(false);
  const [confirmation, setConfirmation] = useState<Booking | null>(null);

  if (loading && !event) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }
  if (error || !event) return <ErrorState message={error ?? 'Event not found.'} onRetry={reload} />;

  const started = hasStarted(event.eventDate);
  const unavailable = started || event.isSoldOut;
  const maxQuantity = Math.max(1, Math.min(event.availableSeats, MAX_PER_BOOKING));
  const total = event.ticketPrice * quantity;

  const setSafeQuantity = (value: number) => {
    if (Number.isNaN(value)) return;
    setQuantity(Math.min(maxQuantity, Math.max(1, Math.trunc(value))));
  };

  const confirmBooking = async () => {
    setBooking(true);
    try {
      const result = await bookingService.book(event.id, quantity);
      setConfirmation(result);
      setConfirming(false);
      setQuantity(1);
      notify('success', 'Booking confirmed!');
      reload();
    } catch (e) {
      setConfirming(false);
      notify('error', getErrorMessage(e));
      reload();
    } finally {
      setBooking(false);
    }
  };

  return (
    <div>
      <Link to="/" className="mb-4 inline-block text-sm font-medium text-brand-600 hover:underline">
        ← Back to events
      </Link>
      <div className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="card overflow-hidden">
            <EventBanner event={event} className="h-64" />
          </div>
          <div className="mt-6">
            <div className="flex flex-wrap items-center gap-2">
              <EventStatus event={event} />
            </div>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">{event.name}</h1>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">Date & time</dt>
                <dd className="font-medium">{formatDateTime(event.eventDate)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Venue</dt>
                <dd className="font-medium">{event.venue}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Category</dt>
                <dd className="font-medium">{event.category}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Seats available</dt>
                <dd className="font-medium">
                  {event.availableSeats} of {event.totalSeats}
                </dd>
              </div>
            </dl>
            <h2 className="mt-6 text-lg font-semibold">About this event</h2>
            <p className="mt-2 whitespace-pre-line text-slate-600">{event.description}</p>
          </div>
        </div>

        <aside className="lg:col-span-1">
          <div className="card sticky top-24 space-y-4 p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-slate-500">Price per ticket</span>
              <span className="text-2xl font-bold">{formatPrice(event.ticketPrice)}</span>
            </div>

            {confirmation && (
              <div
                role="status"
                className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
              >
                <p className="font-semibold">🎉 Booking confirmed</p>
                <p>
                  {confirmation.tickets} ticket(s) · {formatPrice(confirmation.totalPrice)}
                </p>
                <p className="mt-1 text-xs">Reference: {confirmation.id}</p>
                <Link to="/bookings" className="mt-2 inline-block font-semibold underline">
                  View my bookings
                </Link>
              </div>
            )}

            {unavailable ? (
              <div role="status" className="rounded-xl bg-slate-100 p-4 text-center text-sm font-medium text-slate-600">
                {started ? 'This event has already started – booking is closed.' : 'This event is sold out.'}
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor="quantity" className="mb-1 block text-sm font-medium text-slate-700">
                    Number of tickets
                  </label>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      aria-label="Decrease quantity"
                      onClick={() => setSafeQuantity(quantity - 1)}
                      disabled={quantity <= 1}
                    >
                      −
                    </Button>
                    <input
                      id="quantity"
                      type="number"
                      min={1}
                      max={maxQuantity}
                      value={quantity}
                      onChange={(e) => setSafeQuantity(Number(e.target.value))}
                      className="input text-center"
                    />
                    <Button
                      variant="secondary"
                      aria-label="Increase quantity"
                      onClick={() => setSafeQuantity(quantity + 1)}
                      disabled={quantity >= maxQuantity}
                    >
                      +
                    </Button>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Up to {maxQuantity} per booking</p>
                </div>
                <div className="flex items-baseline justify-between border-t border-slate-200 pt-4">
                  <span className="font-medium text-slate-700">Total</span>
                  <span data-testid="total-price" className="text-2xl font-bold text-brand-700">
                    {formatPrice(total)}
                  </span>
                </div>
                <Button className="w-full" onClick={() => setConfirming(true)}>
                  Book tickets
                </Button>
              </>
            )}
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={confirming}
        title="Confirm your booking"
        message={
          <>
            You are booking <strong>{quantity}</strong> ticket(s) for <strong>{event.name}</strong>. Total:{' '}
            <strong>{formatPrice(total)}</strong>.
          </>
        }
        confirmLabel="Confirm booking"
        loading={booking}
        onConfirm={confirmBooking}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
