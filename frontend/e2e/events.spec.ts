import { expect, test } from '@playwright/test';

const admin = {
  id: 'admin-1',
  firstName: 'Ada',
  lastName: 'Admin',
  email: 'admin@example.test',
  role: 'ADMIN',
  isActive: true,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const event = {
  id: 'event-1',
  eventCode: 'NEW-EVENT',
  name: 'New Event',
  description: 'A brand new event.',
  venue: 'Hall A',
  category: 'Music',
  eventDate: '2030-01-01T20:00:00Z',
  ticketPrice: 25,
  totalSeats: 100,
  availableSeats: 100,
  imageUrl: null,
  isSoldOut: false,
};

test('creates, edits, and deletes an event as admin', async ({ page }) => {
  await page.route('**/api/auth/refresh', (route) =>
    route.fulfill({ json: { success: true, data: { accessToken: 'access-token', user: admin } } }),
  );
  await page.route('**/api/events', (route) => {
    if (route.request().method() === 'POST') {
      return route.fulfill({ status: 201, json: { success: true, data: event } });
    }
    return route.fulfill({
      json: {
        success: true,
        data: [event],
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    });
  });
  await page.route('**/api/events/event-1', (route) => {
    if (route.request().method() === 'DELETE') {
      return route.fulfill({ json: { success: true, data: null } });
    }
    return route.fulfill({ json: { success: true, data: event } });
  });

  await page.goto('/admin/events/new');
  await page.getByLabel('Event code').fill('NEW-EVENT');
  await page.getByLabel('Event name').fill('New Event');
  await page.getByLabel('Venue').fill('Hall A');
  await page.getByLabel('Category').fill('Music');
  await page.getByLabel('Date & time').fill('2030-01-01T20:00');
  await page.getByLabel('Ticket price (USD)').fill('25');
  await page.getByLabel('Total seats').fill('100');
  await page.getByLabel('Description').fill('A brand new event.');
  await page.getByRole('button', { name: 'Create event' }).click();
  await expect(page.getByRole('heading', { name: 'Admin dashboard' })).toBeVisible();

  await page.goto('/admin/events/event-1/edit');
  await page.getByLabel('Event name').fill('Updated Event');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('status')).toContainText('Event changes completed');

  await page.goto('/admin');
  await page.getByRole('button', { name: 'Delete New Event' }).click();
  await page.getByRole('button', { name: 'Delete event' }).click();
  await expect(page.getByText('New Event')).not.toBeVisible();
});
