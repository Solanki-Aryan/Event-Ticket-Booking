import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Pagination,
  Select,
  Skeleton,
} from '../components/ui/ui';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { getErrorMessage } from '../lib/api';
import { formatDateTime, formatPrice } from '../lib/format';
import { bookingService } from '../services/booking.service';
import { Booking, BookingStatus } from '../types';

export function MyBookingsPage() {
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<BookingStatus | ''>('');
  const [toCancel, setToCancel] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const { data, loading, error, reload } = useAsync(
    () => bookingService.listMine(page, status || undefined),
    [page, status],
  );

  const confirmCancel = async () => {
    if (!toCancel) return;
    setCancelling(true);
    try {
      await bookingService.cancel(toCancel.id);
      notify('success', 'Booking cancelled. Your seats were released.');
    } catch (e) {
      notify('error', getErrorMessage(e));
    } finally {
      setCancelling(false);
      setToCancel(null);
      reload();
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My bookings</h1>
          <p className="text-sm text-slate-500">Your ticket history and upcoming events.</p>
        </div>
        <div className="w-44">
          <label htmlFor="status" className="sr-only">
            Filter by status
          </label>
          <Select
            id="status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as BookingStatus | '');
              setPage(1);
            }}
          >
            <option value="">All bookings</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="CANCELLED">Cancelled</option>
          </Select>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading && !data ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : data && data.items.length === 0 ? (
        <EmptyState
          title="No bookings yet"
          message="When you book tickets they will show up here."
          action={
            <Link to="/">
              <Button>Browse events</Button>
            </Link>
          }
        />
      ) : (
        <>
          <ul className="space-y-4">
            {data?.items.map((b) => (
              <li
                key={b.id}
                className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                data-testid="booking-item"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/events/${b.event.id}`}
                      className="text-lg font-semibold text-slate-900 hover:text-brand-700"
                    >
                      {b.event.name}
                    </Link>
                    <Badge tone={b.status === 'CONFIRMED' ? 'green' : 'red'}>
                      {b.status === 'CONFIRMED' ? 'Confirmed' : 'Cancelled'}
                    </Badge>
                  </div>
                  <p className="text-sm text-slate-500">
                    📍 {b.event.venue} · 🗓️ {formatDateTime(b.event.eventDate)}
                  </p>
                  <p className="text-sm text-slate-600">
                    {b.tickets} ticket{b.tickets === 1 ? '' : 's'} × {formatPrice(b.ticketPriceAtBooking)} ={' '}
                    <strong>{formatPrice(b.totalPrice)}</strong>
                  </p>
                  <p className="text-xs text-slate-400">
                    Booked {formatDateTime(b.bookedAt)}
                    {b.cancelledAt ? ` · Cancelled ${formatDateTime(b.cancelledAt)}` : ''}
                  </p>
                </div>
                {b.canCancel && (
                  <Button variant="danger" onClick={() => setToCancel(b)}>
                    Cancel booking
                  </Button>
                )}
              </li>
            ))}
          </ul>
          <Pagination page={data?.meta.page ?? 1} totalPages={data?.meta.totalPages ?? 1} onChange={setPage} />
        </>
      )}

      <ConfirmDialog
        open={!!toCancel}
        title="Cancel this booking?"
        message={
          toCancel && (
            <>
              Cancel {toCancel.tickets} ticket(s) for <strong>{toCancel.event.name}</strong>? The seats will be released
              and this cannot be undone.
            </>
          )
        }
        confirmLabel="Yes, cancel booking"
        tone="danger"
        loading={cancelling}
        onConfirm={confirmCancel}
        onCancel={() => setToCancel(null)}
      />
    </div>
  );
}
