import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EventForm } from '../components/EventForm';
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, Input, Pagination, Skeleton } from '../components/ui/ui';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { getErrorMessage } from '../lib/api';
import { formatDateTime, formatPrice, hasStarted } from '../lib/format';
import { eventService } from '../services/event.service';
import { EventItem } from '../types';

export function AdminDashboardPage() {
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const [toDelete, setToDelete] = useState<EventItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [seatTarget, setSeatTarget] = useState<EventItem | null>(null);
  const [seats, setSeats] = useState('10');
  const [addingSeats, setAddingSeats] = useState(false);
  const { data, loading, error, reload } = useAsync(
    () => eventService.list({ page, limit: 10, includePast: true }),
    [page],
  );

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await eventService.remove(toDelete.id);
      notify('success', `"${toDelete.name}" deleted.`);
    } catch (e) {
      notify('error', getErrorMessage(e));
    } finally {
      setDeleting(false);
      setToDelete(null);
      reload();
    }
  };

  const confirmAddSeats = async () => {
    if (!seatTarget) return;
    const count = Number(seats);
    if (!Number.isInteger(count) || count < 1) {
      notify('error', 'Enter a whole number of seats (1 or more).');
      return;
    }
    setAddingSeats(true);
    try {
      await eventService.addSeats(seatTarget.id, count);
      notify('success', `Added ${count} seats.`);
      setSeatTarget(null);
      reload();
    } catch (e) {
      notify('error', getErrorMessage(e));
    } finally {
      setAddingSeats(false);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin dashboard</h1>
          <p className="text-sm text-slate-500">Create, edit and manage all events.</p>
        </div>
        <Link to="/admin/events/new">
          <Button>+ Create event</Button>
        </Link>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading && !data ? (
        <div className="space-y-2" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : data && data.items.length === 0 ? (
        <EmptyState
          title="No events yet"
          message="Create your first event to get started."
          action={
            <Link to="/admin/events/new">
              <Button>Create event</Button>
            </Link>
          }
        />
      ) : (
        <>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Seats</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.items.map((event) => (
                  <tr key={event.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{event.name}</div>
                      <div className="text-xs text-slate-500">
                        {event.eventCode} · {event.venue}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {formatDateTime(event.eventDate)}{' '}
                      {hasStarted(event.eventDate) && <Badge tone="slate">Past</Badge>}
                    </td>
                    <td className="px-4 py-3">{formatPrice(event.ticketPrice)}</td>
                    <td className="px-4 py-3">
                      {event.availableSeats} / {event.totalSeats}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Link to={`/admin/events/${event.id}/edit`}>
                          <Button variant="secondary" aria-label={`Edit ${event.name}`}>
                            Edit
                          </Button>
                        </Link>
                        <Button
                          variant="secondary"
                          aria-label={`Add seats to ${event.name}`}
                          disabled={hasStarted(event.eventDate)}
                          onClick={() => {
                            setSeats('10');
                            setSeatTarget(event);
                          }}
                        >
                          + Seats
                        </Button>
                        <Button variant="danger" aria-label={`Delete ${event.name}`} onClick={() => setToDelete(event)}>
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data?.meta.page ?? 1} totalPages={data?.meta.totalPages ?? 1} onChange={setPage} />
        </>
      )}

      <ConfirmDialog
        open={!!toDelete}
        title="Delete event?"
        message={
          toDelete && (
            <>
              Permanently delete <strong>{toDelete.name}</strong>? Events that already have bookings cannot be deleted.
            </>
          )
        }
        confirmLabel="Delete event"
        tone="danger"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
      <ConfirmDialog
        open={!!seatTarget}
        title="Add seats"
        message={
          <div>
            <label htmlFor="add-seats" className="mb-1 block text-sm font-medium text-slate-700">
              Seats to add to “{seatTarget?.name}”
            </label>
            <Input id="add-seats" type="number" min={1} value={seats} onChange={(e) => setSeats(e.target.value)} />
          </div>
        }
        confirmLabel="Add seats"
        loading={addingSeats}
        onConfirm={confirmAddSeats}
        onCancel={() => setSeatTarget(null)}
      />
    </div>
  );
}

export function CreateEventPage() {
  const { notify } = useToast();
  const navigate = useNavigate();
  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-slate-900">Create event</h1>
      <EventForm
        submitLabel="Create event"
        onSubmit={async (input) => {
          try {
            await eventService.create(input);
            notify('success', 'Event created.');
            navigate('/admin');
          } catch (e) {
            notify('error', getErrorMessage(e));
          }
        }}
      />
    </div>
  );
}

export function UpdateEventPage() {
  const { id = '' } = useParams();
  const { notify } = useToast();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useAsync(() => eventService.get(id), [id]);

  if (loading && !data) return <Skeleton className="h-96 w-full" />;
  if (error || !data) return <ErrorState message={error ?? 'Event not found.'} onRetry={reload} />;
  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-slate-900">Edit “{data.name}”</h1>
      <EventForm
        initial={data}
        submitLabel="Save changes"
        onSubmit={async ({ eventCode: _code, ...changes }) => {
          try {
            await eventService.update(id, changes);
            notify('success', 'Event updated.');
            navigate('/admin');
          } catch (e) {
            notify('error', getErrorMessage(e));
          }
        }}
      />
    </div>
  );
}
