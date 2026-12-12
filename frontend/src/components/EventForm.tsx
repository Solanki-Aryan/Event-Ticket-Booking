import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { toDateTimeLocal } from '../lib/format';
import { EventInput, EventItem } from '../types';
import { Button, Field, Input, Textarea } from './ui/ui';

const schema = z.object({
  eventCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{3,50}$/, 'Use 3-50 letters, digits, "-" or "_"'),
  name: z.string().trim().min(1, 'Name is required').max(200),
  description: z.string().trim().min(1, 'Description is required').max(5000),
  venue: z.string().trim().min(1, 'Venue is required').max(200),
  category: z.string().trim().min(1, 'Category is required').max(100),
  eventDate: z
    .string()
    .min(1, 'Date and time are required')
    .refine((v) => new Date(v).getTime() > Date.now(), 'Event date must be in the future'),
  ticketPrice: z.coerce
    .number({ invalid_type_error: 'Enter a price' })
    .min(0, 'Price cannot be negative')
    .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, 'At most 2 decimals'),
  totalSeats: z.coerce
    .number({ invalid_type_error: 'Enter the seat count' })
    .int('Must be a whole number')
    .min(1, 'At least 1 seat'),
  imageUrl: z
    .string()
    .trim()
    .refine((v) => v === '' || /^https?:\/\/.+/i.test(v), 'Must be an http(s) URL'),
});
type FormValues = z.infer<typeof schema>;

interface Props {
  initial?: EventItem;
  submitLabel: string;
  onSubmit(input: EventInput): Promise<void>;
}

export function EventForm({ initial, submitLabel, onSubmit }: Props) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: initial
      ? { ...initial, eventDate: toDateTimeLocal(initial.eventDate), imageUrl: initial.imageUrl ?? '' }
      : { eventCode: '', name: '', description: '', venue: '', category: '', eventDate: '', imageUrl: '' },
  });

  const submit = handleSubmit((values) =>
    onSubmit({
      eventCode: values.eventCode,
      name: values.name,
      description: values.description,
      venue: values.venue,
      category: values.category,
      eventDate: new Date(values.eventDate).toISOString(),
      ticketPrice: values.ticketPrice,
      totalSeats: values.totalSeats,
      imageUrl: values.imageUrl ? values.imageUrl : null,
    }),
  );

  return (
    <form onSubmit={submit} noValidate className="card grid gap-5 p-6 sm:grid-cols-2">
      <Field
        label="Event code"
        htmlFor="eventCode"
        error={errors.eventCode?.message}
        hint={initial ? 'The code cannot be changed' : 'Unique, e.g. ROCK-2027'}
      >
        <Input id="eventCode" disabled={!!initial} {...register('eventCode')} />
      </Field>
      <Field label="Event name" htmlFor="name" error={errors.name?.message}>
        <Input id="name" {...register('name')} />
      </Field>
      <Field label="Venue" htmlFor="venue" error={errors.venue?.message}>
        <Input id="venue" {...register('venue')} />
      </Field>
      <Field label="Category" htmlFor="category" error={errors.category?.message}>
        <Input id="category" list="categories" {...register('category')} />
        <datalist id="categories">
          {['Music', 'Conference', 'Comedy', 'Theatre', 'Festival', 'Workshop', 'Sports'].map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </Field>
      <Field label="Date & time" htmlFor="eventDate" error={errors.eventDate?.message}>
        <Input id="eventDate" type="datetime-local" {...register('eventDate')} />
      </Field>
      <Field label="Ticket price (USD)" htmlFor="ticketPrice" error={errors.ticketPrice?.message}>
        <Input id="ticketPrice" type="number" step="0.01" min="0" {...register('ticketPrice')} />
      </Field>
      <Field
        label="Total seats"
        htmlFor="totalSeats"
        error={errors.totalSeats?.message}
        hint={initial ? 'Cannot be lower than seats already sold' : undefined}
      >
        <Input id="totalSeats" type="number" min="1" step="1" {...register('totalSeats')} />
      </Field>
      <Field label="Image URL (optional)" htmlFor="imageUrl" error={errors.imageUrl?.message}>
        <Input id="imageUrl" type="url" placeholder="https://…" {...register('imageUrl')} />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Description" htmlFor="description" error={errors.description?.message}>
          <Textarea id="description" rows={5} {...register('description')} />
        </Field>
      </div>
      <div className="flex justify-end sm:col-span-2">
        <Button type="submit" loading={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
