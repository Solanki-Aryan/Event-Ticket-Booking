import { useState } from 'react';
import { Button, Card, ConfirmDialog } from '../components/ui/ui';

const initialBookings = [
  { id: 'b1', eventName: 'Rock Night', tickets: 2, total: 99.98, status: 'CONFIRMED' },
  { id: 'b2', eventName: 'Jazz Evening', tickets: 1, total: 25, status: 'CANCELLED' },
];

export function MyBookingsPage() {
  const [bookings, setBookings] = useState(initialBookings);
  const [toCancel, setToCancel] = useState<(typeof initialBookings)[number] | null>(null);

  const cancelBooking = () => {
    if (!toCancel) return;
    setBookings((current) =>
      current.map((booking) =>
        booking.id === toCancel.id ? { ...booking, status: 'CANCELLED' } : booking,
      ),
    );
    setToCancel(null);
  };

  return (
    <section>
      <h1 className="text-2xl font-bold text-slate-900">My bookings</h1>
      <p className="mt-1 text-sm text-slate-500">View your ticket history and cancel eligible bookings.</p>
      <div className="mt-6 space-y-4">
        {bookings.map((booking) => (
          <Card key={booking.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-slate-900">{booking.eventName}</h2>
              <p className="mt-1 text-sm text-slate-500">{booking.tickets} ticket(s) · ${booking.total.toFixed(2)}</p>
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
        message={toCancel && <>Cancel {toCancel.tickets} ticket(s) for <strong>{toCancel.eventName}</strong>?</>}
        confirmLabel="Yes, cancel booking"
        tone="danger"
        onConfirm={cancelBooking}
        onCancel={() => setToCancel(null)}
      />
    </section>
  );
}
