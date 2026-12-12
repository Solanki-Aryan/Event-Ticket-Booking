import { Link } from 'react-router-dom';
import { Button, Card } from '../components/ui/ui';

const events = [
  { id: 'e1', name: 'Rock Night', eventCode: 'ROCK-2027', availableSeats: 80, totalSeats: 100 },
  { id: 'e2', name: 'Jazz Evening', eventCode: 'JAZZ-2027', availableSeats: 50, totalSeats: 50 },
];

export function AdminDashboardPage() {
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
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </section>
  );
}
