import { screen } from '@testing-library/react';
import { authService } from '../src/services/auth.service';
import { eventService } from '../src/services/event.service';
import { makeEvent, page, renderApp, user } from './helpers';

jest.mock('../src/services/auth.service');
jest.mock('../src/services/event.service');
jest.mock('../src/services/booking.service');

describe('Application integration flow', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('renders the protected events route for an authenticated user', async () => {
    (authService.restoreSession as jest.Mock).mockResolvedValue(user);
    (eventService.list as jest.Mock).mockResolvedValue(page([makeEvent()]));

    renderApp('/events', user);

    expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument();
    expect(await screen.findByText('Rock Night')).toBeInTheDocument();
  });

  it('shows the login page for a guest', async () => {
    renderApp('/login', null);
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });
});
