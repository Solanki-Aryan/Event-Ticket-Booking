import { useEffect, useState } from 'react';
import { EventCard, EventCardSkeleton } from '../components/EventCard';
import { EmptyState, ErrorState, Input, Pagination, Select, Button } from '../components/ui/ui';
import { useAsync } from '../hooks/useAsync';
import { useDebounce } from '../hooks/useDebounce';
import { eventService } from '../services/event.service';
import { EventFilters } from '../types';

const CATEGORIES = ['Music', 'Conference', 'Comedy', 'Theatre', 'Festival', 'Workshop', 'Sports'];
const SORTS: Record<string, Pick<EventFilters, 'sortBy' | 'order'>> = {
  'date-asc': { sortBy: 'eventDate', order: 'asc' },
  'price-asc': { sortBy: 'ticketPrice', order: 'asc' },
  'price-desc': { sortBy: 'ticketPrice', order: 'desc' },
  'name-asc': { sortBy: 'name', order: 'asc' },
};

export function EventsPage() {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState('date-asc');
  const [page, setPage] = useState(1);
  const debouncedName = useDebounce(name);
  const debouncedMin = useDebounce(minPrice);
  const debouncedMax = useDebounce(maxPrice);

  // Any filter change returns to the first page.
  useEffect(() => setPage(1), [debouncedName, category, startDate, endDate, debouncedMin, debouncedMax, sort]);

  const { data, loading, error, reload } = useAsync(
    () =>
      eventService.list({
        page,
        limit: 9,
        name: debouncedName.trim(),
        category,
        startDate,
        endDate,
        minPrice: debouncedMin,
        maxPrice: debouncedMax,
        ...SORTS[sort],
      }),
    [page, debouncedName, category, startDate, endDate, debouncedMin, debouncedMax, sort],
  );

  const hasFilters = !!(name || category || startDate || endDate || minPrice || maxPrice);
  const clear = () => {
    setName('');
    setCategory('');
    setStartDate('');
    setEndDate('');
    setMinPrice('');
    setMaxPrice('');
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Upcoming events</h1>
        <p className="text-sm text-slate-500">Find something great and grab your tickets.</p>
      </div>

      <form
        className="card mb-8 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4"
        role="search"
        onSubmit={(e) => e.preventDefault()}
      >
        <div className="sm:col-span-2">
          <label htmlFor="search" className="sr-only">
            Search events
          </label>
          <Input
            id="search"
            type="search"
            placeholder="Search events by name…"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="category" className="sr-only">
            Category
          </label>
          <Select id="category" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label htmlFor="sort" className="sr-only">
            Sort by
          </label>
          <Select id="sort" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="date-asc">Soonest first</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="name-asc">Name A–Z</option>
          </Select>
        </div>
        <div>
          <label htmlFor="startDate" className="mb-1 block text-xs text-slate-500">
            From
          </label>
          <Input id="startDate" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </div>
        <div>
          <label htmlFor="endDate" className="mb-1 block text-xs text-slate-500">
            To
          </label>
          <Input id="endDate" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </div>
        <div>
          <label htmlFor="minPrice" className="mb-1 block text-xs text-slate-500">
            Min price
          </label>
          <Input
            id="minPrice"
            type="number"
            min="0"
            placeholder="0"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="maxPrice" className="mb-1 block text-xs text-slate-500">
            Max price
          </label>
          <Input
            id="maxPrice"
            type="number"
            min="0"
            placeholder="Any"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
          />
        </div>
      </form>

      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading && !data ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <EventCardSkeleton key={i} />
          ))}
        </div>
      ) : data && data.items.length === 0 ? (
        <EmptyState
          title="No events found"
          message={
            hasFilters
              ? 'Try adjusting or clearing your filters.'
              : 'There are no upcoming events right now. Please check back soon.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={clear}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <p className="mb-3 text-sm text-slate-500" aria-live="polite">
            {data?.meta.total} event{data?.meta.total === 1 ? '' : 's'} found
          </p>
          <div className={`grid gap-6 sm:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-60' : ''}`}>
            {data?.items.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
          <Pagination page={data?.meta.page ?? 1} totalPages={data?.meta.totalPages ?? 1} onChange={setPage} />
        </>
      )}
    </div>
  );
}
