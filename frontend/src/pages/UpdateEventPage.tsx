import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { EventForm } from '../components/EventForm';
import { eventService } from '../services/event.service';
import { EventItem } from '../types';

export function UpdateEventPage() {
  const { id = '' } = useParams();
  const [event, setEvent] = useState<EventItem | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    eventService.get(id).then((result) => {
      if (active) setEvent(result);
    });
    return () => {
      active = false;
    };
  }, [id]);

  if (!event) return <p role="status" className="text-sm text-slate-500">Loading event…</p>;

  return (
    <section>
      <h1 className="mb-6 text-2xl font-bold text-slate-900">Edit event</h1>
      <EventForm initial={event} submitLabel="Save changes" onSubmit={async (input) => {
        const { eventCode: _eventCode, ...changes } = input;
        await eventService.update(id, changes);
        setSubmitted(true);
      }} />
      {submitted && <p role="status" className="mt-4 text-sm font-medium text-emerald-700">Event changes completed.</p>}
    </section>
  );
}
