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

test('registers, logs out, and logs back in', async ({ page }) => {
  await page.route('**/api/auth/refresh', (route) => route.fulfill({ status: 401 }));
  await page.route('**/api/auth/register', (route) =>
    route.fulfill({ json: { success: true, data: user } }),
  );
  await page.route('**/api/auth/login', (route) =>
    route.fulfill({
      json: {
        success: true,
        data: { accessToken: 'access-token', user },
      },
    }),
  );
  await page.route('**/api/auth/logout', (route) =>
    route.fulfill({ json: { success: true, data: { message: 'Logged out' } } }),
  );
  await page.route('**/api/events', (route) =>
    route.fulfill({
      json: {
        success: true,
        data: [],
        meta: { page: 1, limit: 9, total: 0, totalPages: 1 },
      },
    }),
  );

  await page.goto('/register');
  await page.getByLabel('First name').fill('Alice');
  await page.getByLabel('Last name').fill('Anderson');
  await page.getByLabel('E-mail').fill(user.email);
  await page.getByLabel('Password').fill('AlicePassw0rd');
  await page.getByLabel('Confirm password').fill('AlicePassw0rd');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Upcoming events' })).toBeVisible();

  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();

  await page.getByLabel('E-mail').fill(user.email);
  await page.getByLabel('Password').fill('AlicePassw0rd');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'Upcoming events' })).toBeVisible();
});
