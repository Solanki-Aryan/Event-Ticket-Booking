import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { eventService } from '../src/services/event.service';
import { bookingService } from '../src/services/booking.service';
import { admin, makeEvent, page, renderApp, user } from './helpers';

jest.mock('../src/services/auth.service');
jest.mock('../src/services/event.service');
jest.mock('../src/services/booking.service');

beforeEach(() => {
  jest.resetAllMocks();
  (eventService.list as jest.Mock).mockResolvedValue(page([makeEvent()]));
  (bookingService.listMine as jest.Mock).mockResolvedValue(page([]));
});

describe('Protected routes', () => {
  it('redirects anonymous visitors to the login page', async () => {
    renderApp('/bookings', null);
    expect(await screen.findByRole('button', { name: /log in/i })).toBeInTheDocument();
  });

  it('redirects anonymous visitors away from admin pages', async () => {
    renderApp('/admin', null);
    expect(await screen.findByRole('button', { name: /log in/i })).toBeInTheDocument();
  });

  it('keeps logged-in users away from the login page', async () => {
    renderApp('/login', user);
    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
  });

  it('shows a spinner while the session is being restored', () => {
    renderApp('/', user);
    expect(screen.getByRole('status', { name: /loading/i })).toBeInTheDocument();
  });

  it('renders the 404 page for unknown URLs', async () => {
    renderApp('/definitely/not/here', user);
    expect(await screen.findByText('Page not found')).toBeInTheDocument();
  });
});

describe('Role-based UI', () => {
  it('hides the Admin link from regular users and blocks the admin dashboard', async () => {
    renderApp('/', user);
    await screen.findByRole('heading', { name: /upcoming events/i });
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
  });

  it('redirects a regular user who opens /admin to the events page', async () => {
    renderApp('/admin', user);
    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /admin dashboard/i })).not.toBeInTheDocument();
  });

  it('shows the Admin link and dashboard to admins', async () => {
    renderApp('/', admin);
    expect(await screen.findByRole('link', { name: 'Admin' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Admin' }));
    expect(await screen.findByRole('heading', { name: /admin dashboard/i })).toBeInTheDocument();
  });
});

describe('Admin dashboard', () => {
  it('lists events including management actions and requests past events too', async () => {
    renderApp('/admin', admin);
    const row = (await screen.findByText('Rock Night')).closest('tr') as HTMLElement;
    expect(within(row).getByText('80 / 100')).toBeInTheDocument();
    expect(eventService.list).toHaveBeenCalledWith(expect.objectContaining({ includePast: true }));
    expect(screen.getByRole('button', { name: 'Edit Rock Night' })).toBeInTheDocument();
  });

  it('deletes an event after confirmation', async () => {
    (eventService.remove as jest.Mock).mockResolvedValue(undefined);
    renderApp('/admin', admin);
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Rock Night' }));
    const dialog = await screen.findByRole('dialog');
    expect(eventService.remove).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: /delete event/i }));
    await waitFor(() => expect(eventService.remove).toHaveBeenCalledWith('e1'));
  });

  it('adds seats', async () => {
    (eventService.addSeats as jest.Mock).mockResolvedValue(makeEvent());
    renderApp('/admin', admin);
    await userEvent.click(await screen.findByRole('button', { name: 'Add seats to Rock Night' }));
    const input = await screen.findByLabelText(/seats to add/i);
    await userEvent.clear(input);
    await userEvent.type(input, '25');
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add seats' }));
    await waitFor(() => expect(eventService.addSeats).toHaveBeenCalledWith('e1', 25));
  });

  it('shows the API error when deletion is refused', async () => {
    (eventService.remove as jest.Mock).mockRejectedValue(
      Object.assign(new Error('x'), {
        isAxiosError: true,
        response: {
          status: 409,
          data: { error: { code: 'EVENT_HAS_BOOKINGS', message: 'This event has bookings and cannot be deleted' } },
        },
      }),
    );
    renderApp('/admin', admin);
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Rock Night' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /delete event/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('has bookings');
  });

  it('validates the create-event form and submits valid data', async () => {
    (eventService.create as jest.Mock).mockResolvedValue(makeEvent());
    renderApp('/admin/events/new', admin);
    await userEvent.click(await screen.findByRole('button', { name: 'Create event' }));
    expect(await screen.findByText('Name is required')).toBeInTheDocument();
    expect(screen.getByText('Date and time are required')).toBeInTheDocument();
    expect(eventService.create).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('Event code'), 'NEW-1');
    await userEvent.type(screen.getByLabelText('Event name'), 'New Event');
    await userEvent.type(screen.getByLabelText('Venue'), 'Hall');
    await userEvent.type(screen.getByLabelText('Category'), 'Music');
    await userEvent.type(screen.getByLabelText('Date & time'), '2099-01-01T20:00');
    await userEvent.type(screen.getByLabelText('Ticket price (USD)'), '19.5');
    await userEvent.type(screen.getByLabelText('Total seats'), '50');
    await userEvent.type(screen.getByLabelText('Description'), 'Great show');
    await userEvent.click(screen.getByRole('button', { name: 'Create event' }));

    await waitFor(() =>
      expect(eventService.create).toHaveBeenCalledWith(
        expect.objectContaining({ eventCode: 'NEW-1', ticketPrice: 19.5, totalSeats: 50, imageUrl: null }),
      ),
    );
  });

  it('pre-fills the edit form, locks the event code and saves changes', async () => {
    (eventService.get as jest.Mock).mockResolvedValue(makeEvent({ eventDate: '2099-01-01T20:00:00.000Z' }));
    (eventService.update as jest.Mock).mockResolvedValue(makeEvent());
    renderApp('/admin/events/e1/edit', admin);
    const name = await screen.findByLabelText('Event name');
    expect(name).toHaveValue('Rock Night');
    expect(screen.getByLabelText('Event code')).toBeDisabled();
    await userEvent.clear(name);
    await userEvent.type(name, 'Rock Night 2');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(eventService.update).toHaveBeenCalledWith('e1', expect.objectContaining({ name: 'Rock Night 2' })),
    );
    expect((eventService.update as jest.Mock).mock.calls[0][1]).not.toHaveProperty('eventCode');
  });
});
