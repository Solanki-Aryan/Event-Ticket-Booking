import { expect, test } from '@playwright/test';

const user = {
  id: 'user-1',
  firstName: 'Alice',
  lastName: 'Anderson',
  email: 'alice@example.test',
  role: 'USER',
  isActive: true,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const event = {
  id: 'event-1',
  eventCode: 'ROCK-2027',
  name: 'Rock Night',
  description: 'A high-energy night of live rock music.',
  venue: 'Grand Arena',
  category: 'Music',
  eventDate: '2030-01-01T20:00:00Z',
  ticketPrice: 49.99,
  totalSeats: 100,
  availableSeats: 80,
  imageUrl: null,
  isSoldOut: false,
};

const booking = {
  id: 'booking-1',
  eventId: event.id,
  tickets: 2,
  ticketPriceAtBooking: 49.99,
  totalPrice: 99.98,
  status: 'CONFIRMED',
  bookedAt: '2026-12-01T10:00:00Z',
  cancelledAt: null,
  canCancel: true,
  event: {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    eventDate: event.eventDate,
    imageUrl: null,
  },
};

test('books tickets and cancels the booking', async ({ page }) => {
  await page.route('**/api/auth/refresh', (route) =>
    route.fulfill({ json: { success: true, data: { accessToken: 'access-token', user } } }),
  );
  await page.route('**/api/events/event-1', (route) =>
    route.fulfill({ json: { success: true, data: event } }),
  );
  await page.route('**/api/events/event-1/book', (route) =>
    route.fulfill({ status: 201, json: { success: true, data: booking } }),
  );
  await page.route('**/api/bookings/me', (route) =>
    route.fulfill({
      json: {
        success: true,
        data: [booking],
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    }),
  );
  await page.route('**/api/bookings/booking-1/cancel', (route) =>
    route.fulfill({
      json: {
        success: true,
        data: { ...booking, status: 'CANCELLED', canCancel: false },
      },
    }),
  );

  await page.goto('/events/event-1');
  await page.getByRole('button', { name: 'Increase quantity' }).click();
  await page.getByRole('button', { name: 'Book tickets' }).click();
  await page.getByRole('button', { name: 'Confirm booking' }).click();
  await expect(page.getByRole('status')).toContainText('Booking confirmed');

  await page.goto('/bookings');
  await expect(page.getByText('Rock Night')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel booking' }).click();
  await page.getByRole('button', { name: 'Yes, cancel booking' }).click();
  await expect(page.getByText('CANCELLED')).toBeVisible();
});
