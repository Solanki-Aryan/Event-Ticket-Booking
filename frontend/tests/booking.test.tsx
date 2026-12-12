import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bookingService } from '../src/services/booking.service';
import { eventService } from '../src/services/event.service';
import { makeBooking, makeEvent, page, renderApp } from './helpers';

jest.mock('../src/services/auth.service');
jest.mock('../src/services/event.service');
jest.mock('../src/services/booking.service');

const serverError = (message: string) =>
  Object.assign(new Error(message), {
    isAxiosError: true,
    response: { status: 409, data: { success: false, error: { code: 'INSUFFICIENT_SEATS', message } } },
  });

beforeEach(() => {
  jest.resetAllMocks();
  (eventService.get as jest.Mock).mockResolvedValue(makeEvent());
});

describe('Event details & booking flow', () => {
  it('shows event details and recalculates the total as the quantity changes', async () => {
    renderApp('/events/e1');
    expect(await screen.findByRole('heading', { name: 'Rock Night' })).toBeInTheDocument();
    expect(screen.getByText('80 of 100')).toBeInTheDocument();
    expect(screen.getByTestId('total-price')).toHaveTextContent('₹49.99');

    await userEvent.click(screen.getByRole('button', { name: /increase quantity/i }));
    await userEvent.click(screen.getByRole('button', { name: /increase quantity/i }));
    expect(screen.getByTestId('total-price')).toHaveTextContent('₹149.97');
    await userEvent.click(screen.getByRole('button', { name: /decrease quantity/i }));
    expect(screen.getByTestId('total-price')).toHaveTextContent('₹99.98');
  });

  it('never lets the quantity exceed the available seats', async () => {
    (eventService.get as jest.Mock).mockResolvedValue(makeEvent({ availableSeats: 2 }));
    renderApp('/events/e1');
    const input = await screen.findByLabelText('Number of tickets');
    await userEvent.clear(input);
    await userEvent.type(input, '9');
    expect(input).toHaveValue(2);
    expect(screen.getByRole('button', { name: /increase quantity/i })).toBeDisabled();
  });

  it('confirms before booking, then shows the booking confirmation', async () => {
    (bookingService.book as jest.Mock).mockResolvedValue(
      makeBooking({ id: 'booking-123', tickets: 2, totalPrice: 99.98 }),
    );
    renderApp('/events/e1');
    await userEvent.click(await screen.findByRole('button', { name: /increase quantity/i }));
    await userEvent.click(screen.getByRole('button', { name: /book tickets/i }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('₹99.98');
    expect(bookingService.book).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => expect(bookingService.book).toHaveBeenCalledWith('e1', 2));
    expect(await screen.findByText(/booking confirmed/i, { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText(/booking-123/)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('can back out of the confirmation dialog without booking', async () => {
    renderApp('/events/e1');
    await userEvent.click(await screen.findByRole('button', { name: /book tickets/i }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /cancel/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(bookingService.book).not.toHaveBeenCalled();
  });

  it('shows a toast with the server message when booking fails', async () => {
    (bookingService.book as jest.Mock).mockRejectedValue(serverError('Only 1 seat(s) remain for this event'));
    renderApp('/events/e1');
    await userEvent.click(await screen.findByRole('button', { name: /book tickets/i }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Only 1 seat(s) remain');
  });

  it('disables booking for sold-out events', async () => {
    (eventService.get as jest.Mock).mockResolvedValue(makeEvent({ isSoldOut: true, availableSeats: 0 }));
    renderApp('/events/e1');
    expect(await screen.findByText(/this event is sold out/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /book tickets/i })).not.toBeInTheDocument();
  });

  it('disables booking for events that already started', async () => {
    (eventService.get as jest.Mock).mockResolvedValue(
      makeEvent({ eventDate: new Date(Date.now() - 3600_000).toISOString() }),
    );
    renderApp('/events/e1');
    expect(await screen.findByText(/already started/i, { selector: 'div' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /book tickets/i })).not.toBeInTheDocument();
  });

  it('shows a loading skeleton and an error state with retry', async () => {
    (eventService.get as jest.Mock).mockRejectedValueOnce(new Error('x'));
    renderApp('/events/e1');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByRole('heading', { name: 'Rock Night' })).toBeInTheDocument();
  });
});

describe('My bookings & cancellation', () => {
  const list = bookingService.listMine as jest.Mock;

  it('lists history with status, ticket count and total price', async () => {
    list.mockResolvedValue(
      page([
        makeBooking(),
        makeBooking({
          id: 'b2',
          status: 'CANCELLED',
          canCancel: false,
          tickets: 1,
          totalPrice: 49.99,
          cancelledAt: '2026-12-02T10:00:00Z',
          event: { ...makeBooking().event, name: 'Jazz Evening' },
        }),
      ]),
    );
    renderApp('/bookings');
    const items = await screen.findAllByTestId('booking-item');
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByText('Confirmed')).toBeInTheDocument();
    expect(items[0]).toHaveTextContent('2 tickets × ₹49.99 = ₹99.98');
    expect(within(items[1]).getByText('Cancelled')).toBeInTheDocument();
    expect(items[1]).toHaveTextContent('1 ticket × ₹49.99');
  });

  it('offers cancellation only when eligible', async () => {
    list.mockResolvedValue(page([makeBooking(), makeBooking({ id: 'b2', canCancel: false })]));
    renderApp('/bookings');
    await screen.findAllByTestId('booking-item');
    expect(screen.getAllByRole('button', { name: /cancel booking/i })).toHaveLength(1);
  });

  it('cancels after confirmation and refreshes the list', async () => {
    list
      .mockResolvedValueOnce(page([makeBooking()]))
      .mockResolvedValue(page([makeBooking({ status: 'CANCELLED', canCancel: false })]));
    (bookingService.cancel as jest.Mock).mockResolvedValue(makeBooking({ status: 'CANCELLED' }));
    renderApp('/bookings');
    await userEvent.click(await screen.findByRole('button', { name: /cancel booking/i }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Rock Night');
    await userEvent.click(within(dialog).getByRole('button', { name: /yes, cancel booking/i }));

    await waitFor(() => expect(bookingService.cancel).toHaveBeenCalledWith('b1'));
    const item = await screen.findByTestId('booking-item');
    await waitFor(() => expect(within(item).getByText('Cancelled')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
  });

  it('keeps the booking when the user dismisses the dialog', async () => {
    list.mockResolvedValue(page([makeBooking()]));
    renderApp('/bookings');
    await userEvent.click(await screen.findByRole('button', { name: /cancel booking/i }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    expect(bookingService.cancel).not.toHaveBeenCalled();
  });

  it('shows empty and error states', async () => {
    list.mockResolvedValueOnce(page([]));
    const { unmount } = renderApp('/bookings');
    expect(await screen.findByText('No bookings yet')).toBeInTheDocument();
    unmount();
    list.mockRejectedValueOnce(new Error('x'));
    renderApp('/bookings');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('filters by status', async () => {
    list.mockResolvedValue(page([makeBooking()]));
    renderApp('/bookings');
    await screen.findByTestId('booking-item');
    await userEvent.selectOptions(screen.getByLabelText('Filter by status'), 'CANCELLED');
    await waitFor(() => expect(list).toHaveBeenLastCalledWith(1, 'CANCELLED'));
  });
});
