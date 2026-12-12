import { useEffect, useState } from 'react';
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, Select, Skeleton } from '../components/ui/ui';
import { bookingService } from '../services/booking.service';
import { Booking, BookingStatus } from '../types';

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [status, setStatus] = useState<BookingStatus | ''>('');
  const [toCancel, setToCancel] = useState<Booking | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    bookingService.listMine(1, status || undefined)
      .then((result) => {
        if (active) setBookings(result.items);
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : 'Unable to load bookings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status]);

  const cancelBooking = async () => {
    if (!toCancel) return;
    const updated = await bookingService.cancel(toCancel.id);
    setBookings((current) => current.map((booking) => booking.id === updated.id ? updated : booking));
    setToCancel(null);
  };

  return (
    <section>
      <h1 className="text-2xl font-bold text-slate-900">My bookings</h1>
      <p className="mt-1 text-sm text-slate-500">View your ticket history and cancel eligible bookings.</p>
      <Select aria-label="Booking status" className="mt-4 max-w-xs" value={status} onChange={(event) => setStatus(event.target.value as BookingStatus | '')}>
        <option value="">All bookings</option>
        <option value="CONFIRMED">Confirmed</option>
        <option value="CANCELLED">Cancelled</option>
      </Select>
      {loading && <Skeleton className="mt-6 h-32 w-full" />}
      {error && <ErrorState message={error} />}
      {!loading && !error && bookings.length === 0 && (
        <EmptyState title="No bookings yet" message="Your booking history will appear here." />
      )}
      <div className="mt-6 space-y-4">
        {bookings.map((booking) => (
          <Card key={booking.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-slate-900">{booking.event.name}</h2>
              <p className="mt-1 text-sm text-slate-500">{booking.tickets} ticket(s) · ${booking.totalPrice.toFixed(2)}</p>
              <p className="mt-1 text-xs font-medium text-slate-600">{booking.status}</p>
            </div>
            {booking.status === 'CONFIRMED' && (
              <Button variant="danger" onClick={() => setToCancel(booking)}>Cancel booking</Button>
            )}
          </Card>
        ))}
      </div>
      <ConfirmDialog
        open={!!toCancel}
        title="Cancel this booking?"
        message={toCancel && <>Cancel {toCancel.tickets} ticket(s) for <strong>{toCancel.event.name}</strong>?</>}
        confirmLabel="Yes, cancel booking"
        tone="danger"
        onConfirm={() => void cancelBooking()}
        onCancel={() => setToCancel(null)}
      />
    </section>
  );
}
