import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getErrorCode, getErrorMessage } from '../src/lib/api';
import { formatPrice, hasStarted, toDateTimeLocal } from '../src/lib/format';
import { authService } from '../src/services/auth.service';
import { page, renderApp, user } from './helpers';
import { eventService } from '../src/services/event.service';

jest.mock('../src/services/auth.service');
jest.mock('../src/services/event.service');
jest.mock('../src/services/booking.service');

describe('helpers', () => {
  it('formats prices and dates', () => {
    expect(formatPrice(1234.5)).toBe('₹1,234.50');
    expect(hasStarted(new Date(Date.now() - 1000).toISOString())).toBe(true);
    expect(hasStarted(new Date(Date.now() + 60000).toISOString())).toBe(false);
    expect(toDateTimeLocal('2030-05-06T07:08:00')).toBe('2030-05-06T07:08');
  });

  it('extracts API error messages and codes', () => {
    const axiosError = Object.assign(new Error('x'), {
      isAxiosError: true,
      response: {
        data: {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Validation failed',
            details: [{ path: 'email', message: 'Invalid' }],
          },
        },
      },
    });
    expect(getErrorMessage(axiosError)).toBe('Validation failed: email Invalid');
    expect(getErrorCode(axiosError)).toBe('VALIDATION_ERROR');
    expect(getErrorMessage(Object.assign(new Error('x'), { isAxiosError: true }))).toMatch(/cannot reach the server/i);
    expect(getErrorMessage(new Error('x'), 'fallback')).toBe('fallback');
  });
});

describe('Profile page', () => {
  it('updates the name', async () => {
    jest.resetAllMocks();
    (eventService.list as jest.Mock).mockResolvedValue(page([]));
    (authService.updateProfile as jest.Mock).mockResolvedValue({ ...user, firstName: 'Alicia' });
    renderApp('/profile', user);
    const input = await screen.findByLabelText('First name');
    expect(screen.getByRole('button', { name: /save changes/i })).toBeDisabled();
    await userEvent.clear(input);
    await userEvent.type(input, 'Alicia');
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }));
    await waitFor(() =>
      expect(authService.updateProfile).toHaveBeenCalledWith({ firstName: 'Alicia', lastName: 'Anderson' }),
    );
  });
});
