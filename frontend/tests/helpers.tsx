import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App';
import { AuthProvider } from '../src/context/AuthContext';
import { ToastProvider } from '../src/context/ToastContext';
import { authService } from '../src/services/auth.service';
import { Booking, EventItem, User } from '../src/types';

export const user: User = {
  id: 'u1',
  firstName: 'Alice',
  lastName: 'Anderson',
  email: 'alice@example.test',
  role: 'USER',
  isActive: true,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};
export const admin: User = { ...user, id: 'a1', firstName: 'Ada', role: 'ADMIN', email: 'admin@example.test' };

const future = (days: number) => new Date(Date.now() + days * 864e5).toISOString();

export const makeEvent = (over: Partial<EventItem> = {}): EventItem => ({
  id: 'e1',
  eventCode: 'ROCK-1',
  name: 'Rock Night',
  description: 'Loud rock music.',
  venue: 'Grand Arena',
  category: 'Music',
  eventDate: future(10),
  ticketPrice: 49.99,
  totalSeats: 100,
  availableSeats: 80,
  imageUrl: null,
  isSoldOut: false,
  ...over,
});

export const makeBooking = (over: Partial<Booking> = {}): Booking => ({
  id: 'b1',
  eventId: 'e1',
  tickets: 2,
  ticketPriceAtBooking: 49.99,
  totalPrice: 99.98,
  status: 'CONFIRMED',
  bookedAt: '2026-12-01T10:00:00Z',
  cancelledAt: null,
  canCancel: true,
  event: {
    id: 'e1',
    eventCode: 'ROCK-1',
    name: 'Rock Night',
    venue: 'Grand Arena',
    eventDate: future(10),
    imageUrl: null,
  },
  ...over,
});

export const page = <T,>(items: T[], over = {}) => ({
  items,
  meta: { page: 1, limit: 9, total: items.length, totalPages: 1, ...over },
});

/** Renders the whole app at `path` with the given session (null = logged out). */
export function renderApp(path: string, session: User | null = user) {
  (authService.restoreSession as jest.Mock).mockResolvedValue(session);
  return render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}
