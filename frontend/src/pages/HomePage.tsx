import { Link } from 'react-router-dom';
import { Button, Card } from '../components/ui/ui';

const categories = ['Music', 'Conference', 'Comedy', 'Theatre', 'Festival', 'Sports'];

export function HomePage() {
  return (
    <div>
      <section className="rounded-3xl bg-gradient-to-r from-brand-700 to-indigo-500 px-6 py-14 text-white sm:px-10">
        <p className="text-sm font-semibold uppercase tracking-wide text-indigo-100">TicketHub</p>
        <h1 className="mt-3 max-w-2xl text-3xl font-bold sm:text-5xl">Discover events worth showing up for.</h1>
        <p className="mt-4 max-w-xl text-indigo-100">Browse upcoming events, compare prices, and book tickets in a few clicks.</p>
        <Link to="/events" className="mt-6 inline-block">
          <Button variant="secondary">Browse events</Button>
        </Link>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-bold text-slate-900">Explore by category</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => (
            <Card key={category} className="p-5">
              <h3 className="font-semibold text-slate-900">{category}</h3>
              <p className="mt-1 text-sm text-slate-500">Discover upcoming {category.toLowerCase()} events.</p>
              <Link to={`/events?category=${encodeURIComponent(category)}`} className="mt-3 inline-block text-sm font-semibold text-brand-600">
                Explore
              </Link>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
