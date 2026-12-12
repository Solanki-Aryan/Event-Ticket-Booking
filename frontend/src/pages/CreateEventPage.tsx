import { useState } from 'react';
import { EventForm } from '../components/EventForm';
import { eventService } from '../services/event.service';

export function CreateEventPage() {
  const [submitted, setSubmitted] = useState(false);

  return (
    <section>
      <h1 className="mb-6 text-2xl font-bold text-slate-900">Create event</h1>
      <EventForm submitLabel="Create event" onSubmit={async (input) => {
        await eventService.create(input);
        setSubmitted(true);
      }} />
      {submitted && <p role="status" className="mt-4 text-sm font-medium text-emerald-700">Event form completed.</p>}
    </section>
  );
}
