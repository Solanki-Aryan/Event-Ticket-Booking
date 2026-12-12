import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { authService } from '../src/services/auth.service';
import { eventService } from '../src/services/event.service';
import { page, renderApp, user } from './helpers';

jest.mock('../src/services/auth.service');
jest.mock('../src/services/event.service');
jest.mock('../src/services/booking.service');

const serverError = (code: string, message: string) =>
  Object.assign(new Error(message), {
    isAxiosError: true,
    response: { status: 400, data: { success: false, error: { code, message } } },
  });

beforeEach(() => {
  jest.resetAllMocks();
  (eventService.list as jest.Mock).mockResolvedValue(page([]));
});

describe('Registration form', () => {
  it('shows validation messages for empty and invalid input and does not submit', async () => {
    renderApp('/register', null);
    await userEvent.click(await screen.findByRole('button', { name: /create account/i }));

    expect(await screen.findByText('First name is required')).toBeInTheDocument();
    expect(screen.getByText('Last name is required')).toBeInTheDocument();
    expect(screen.getByText('E-mail is required')).toBeInTheDocument();
    expect(authService.register).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('E-mail'), 'nope');
    await userEvent.type(screen.getByLabelText('Password'), 'short');
    await userEvent.type(screen.getByLabelText('Confirm password'), 'different');
    await userEvent.click(screen.getByRole('button', { name: /create account/i }));
    expect(await screen.findByText('Enter a valid e-mail')).toBeInTheDocument();
    expect(screen.getByText('At least 8 characters')).toBeInTheDocument();
    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
  });

  it('registers, logs in and lands on the events page', async () => {
    (authService.register as jest.Mock).mockResolvedValue(user);
    (authService.login as jest.Mock).mockResolvedValue(user);
    renderApp('/register', null);

    await userEvent.type(await screen.findByLabelText('First name'), 'Alice');
    await userEvent.type(screen.getByLabelText('Last name'), 'Anderson');
    await userEvent.type(screen.getByLabelText('E-mail'), 'alice@example.test');
    await userEvent.type(screen.getByLabelText('Password'), 'AlicePassw0rd');
    await userEvent.type(screen.getByLabelText('Confirm password'), 'AlicePassw0rd');
    await userEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() =>
      expect(authService.register).toHaveBeenCalledWith({
        firstName: 'Alice',
        lastName: 'Anderson',
        email: 'alice@example.test',
        password: 'AlicePassw0rd',
      }),
    );
    expect(authService.login).toHaveBeenCalledWith('alice@example.test', 'AlicePassw0rd');
    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
  });

  it('shows the server error, e.g. a duplicate e-mail', async () => {
    (authService.register as jest.Mock).mockRejectedValue(
      serverError('EMAIL_ALREADY_EXISTS', 'An account with this e-mail already exists'),
    );
    renderApp('/register', null);
    await userEvent.type(await screen.findByLabelText('First name'), 'A');
    await userEvent.type(screen.getByLabelText('Last name'), 'B');
    await userEvent.type(screen.getByLabelText('E-mail'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('Password'), 'Passw0rd123');
    await userEvent.type(screen.getByLabelText('Confirm password'), 'Passw0rd123');
    await userEvent.click(screen.getByRole('button', { name: /create account/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('already exists');
  });
});

describe('Login form', () => {
  it('validates required fields', async () => {
    renderApp('/login', null);
    await userEvent.click(await screen.findByRole('button', { name: /log in/i }));
    expect(await screen.findByText('E-mail is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(authService.login).not.toHaveBeenCalled();
  });

  it('logs in with valid credentials and shows the events dashboard', async () => {
    (authService.login as jest.Mock).mockResolvedValue(user);
    renderApp('/login', null);
    await userEvent.type(await screen.findByLabelText('E-mail'), 'alice@example.test');
    await userEvent.type(screen.getByLabelText('Password'), 'AlicePassw0rd');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));

    await waitFor(() => expect(authService.login).toHaveBeenCalledWith('alice@example.test', 'AlicePassw0rd'));
    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
  });

  it('shows an error for invalid credentials and stays on the page', async () => {
    (authService.login as jest.Mock).mockRejectedValue(
      serverError('INVALID_CREDENTIALS', 'Invalid e-mail or password'),
    );
    renderApp('/login', null);
    await userEvent.type(await screen.findByLabelText('E-mail'), 'alice@example.test');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid e-mail or password');
    expect(screen.getByRole('button', { name: /log in/i })).toBeInTheDocument();
  });

  it('logs out from the navigation and returns to the login page', async () => {
    (authService.logout as jest.Mock).mockResolvedValue(undefined);
    renderApp('/', user);
    await userEvent.click(await screen.findByRole('button', { name: /log out/i }));
    expect(authService.logout).toHaveBeenCalled();
    expect(await screen.findByRole('button', { name: /log in/i })).toBeInTheDocument();
  });
});
