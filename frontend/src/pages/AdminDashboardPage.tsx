import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card } from '../components/ui/ui';
import { eventService } from '../services/event.service';
import { EventItem } from '../types';

export function AdminDashboardPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    eventService.list({ page: 1, limit: 100, includePast: true })
      .then((result) => {
        if (active) setEvents(result.items);
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : 'Unable to load events.');
      });
    return () => {
      active = false;
    };
  }, []);

  const remove = async (id: string) => {
    await eventService.remove(id);
    setEvents((current) => current.filter((event) => event.id !== id));
  };

  const addSeats = async (id: string) => {
    const value = window.prompt('Seats to add');
    const seats = Number(value);
    if (!Number.isInteger(seats) || seats < 1) return;
    const updated = await eventService.addSeats(id, seats);
    setEvents((current) => current.map((event) => event.id === id ? updated : event));
  };

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">Create, edit, and manage events.</p>
        </div>
        <Link to="/admin/events/new"><Button>Create event</Button></Link>
      </div>
      <Card className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className="px-4 py-3">Event</th>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Seats</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {events.map((event) => (
              <tr key={event.id}>
                <td className="px-4 py-3 font-medium text-slate-900">{event.name}</td>
                <td className="px-4 py-3 text-slate-500">{event.eventCode}</td>
                <td className="px-4 py-3">{event.availableSeats} / {event.totalSeats}</td>
                <td className="px-4 py-3 text-right">
                  <Link to={`/admin/events/${event.id}/edit`}><Button variant="secondary">Edit</Button></Link>
                  <Button variant="secondary" className="ml-2" onClick={() => void addSeats(event.id)}>Add seats</Button>
                  <Button variant="danger" className="ml-2" onClick={() => void remove(event.id)}>Delete</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {error && <p role="alert" className="mt-4 text-sm font-medium text-rose-600">{error}</p>}
    </section>
  );
}
