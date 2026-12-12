import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { eventService } from '../src/services/event.service';
import { makeEvent, page, renderApp } from './helpers';

jest.mock('../src/services/auth.service');
jest.mock('../src/services/event.service');
jest.mock('../src/services/booking.service');

const list = eventService.list as jest.Mock;
const lastFilters = () => list.mock.calls[list.mock.calls.length - 1][0];

beforeEach(() => {
  jest.resetAllMocks();
  list.mockResolvedValue(
    page([
      makeEvent(),
      makeEvent({
        id: 'e2',
        name: 'Jazz Evening',
        eventCode: 'JAZZ-1',
        category: 'Music',
        ticketPrice: 25,
        availableSeats: 3,
      }),
    ]),
  );
});

describe('Events dashboard', () => {
  it('shows loading skeletons and then the event cards with price, venue and availability', async () => {
    renderApp('/');
    expect((await screen.findAllByTestId('event-skeleton')).length).toBeGreaterThan(0);
    expect(await screen.findByText('Rock Night')).toBeInTheDocument();
    expect(screen.getByText('Jazz Evening')).toBeInTheDocument();
    expect(screen.getByText('₹49.99')).toBeInTheDocument();
    expect(screen.getByText('80 seats available')).toBeInTheDocument();
    expect(screen.getByText('Only 3 left')).toBeInTheDocument();
    expect(screen.queryAllByTestId('event-skeleton')).toHaveLength(0);
  });

  it('marks sold-out events', async () => {
    list.mockResolvedValue(page([makeEvent({ isSoldOut: true, availableSeats: 0 })]));
    renderApp('/');
    expect(await screen.findByText('Sold out')).toBeInTheDocument();
  });

  it('shows an error state and retries', async () => {
    list.mockRejectedValueOnce(new Error('boom'));
    renderApp('/');
    expect(await screen.findByRole('alert')).toHaveTextContent(/something went wrong/i);
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByText('Rock Night')).toBeInTheDocument();
  });

  it('shows an empty state, and clears filters from it', async () => {
    list.mockResolvedValue(page([]));
    renderApp('/');
    expect(await screen.findByText('No events found')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Search events'), 'zzz');
    expect(await screen.findByText(/adjusting or clearing your filters/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /clear filters/i }));
    expect(screen.getByLabelText('Search events')).toHaveValue('');
  });

  it('searches by name (debounced) and sends the term to the API', async () => {
    renderApp('/');
    await screen.findByText('Rock Night');
    await userEvent.type(screen.getByLabelText('Search events'), 'jazz');
    await waitFor(() => expect(lastFilters().name).toBe('jazz'));
    expect(lastFilters().page).toBe(1);
  });

  it('filters by category, date range, price range and sort order', async () => {
    renderApp('/');
    await screen.findByText('Rock Night');
    await userEvent.selectOptions(screen.getByLabelText('Category'), 'Comedy');
    await waitFor(() => expect(lastFilters().category).toBe('Comedy'));

    await userEvent.type(screen.getByLabelText('From'), '2030-01-01');
    await userEvent.type(screen.getByLabelText('To'), '2030-02-01');
    await userEvent.type(screen.getByLabelText('Min price'), '10');
    await userEvent.type(screen.getByLabelText('Max price'), '60');
    await userEvent.selectOptions(screen.getByLabelText('Sort by'), 'price-desc');
    await waitFor(() =>
      expect(lastFilters()).toMatchObject({
        category: 'Comedy',
        startDate: '2030-01-01',
        endDate: '2030-02-01',
        minPrice: '10',
        maxPrice: '60',
        sortBy: 'ticketPrice',
        order: 'desc',
      }),
    );
  });

  it('paginates', async () => {
    list.mockResolvedValue(page([makeEvent()], { total: 20, totalPages: 3 }));
    renderApp('/');
    await screen.findByText('Rock Night');
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(lastFilters().page).toBe(2));
  });

  it('links each card to its details page', async () => {
    renderApp('/');
    const card = (await screen.findByText('Rock Night')).closest('a') as HTMLElement;
    expect(card).toHaveAttribute('href', '/events/e1');
    expect(within(card).getByText('Grand Arena', { exact: false })).toBeInTheDocument();
  });
});
