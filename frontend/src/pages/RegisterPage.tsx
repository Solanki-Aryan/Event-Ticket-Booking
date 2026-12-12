import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Field, Input } from '../components/ui/ui';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../lib/api';
import { authService } from '../services/auth.service';

interface RegistrationValues {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

const initialValues: RegistrationValues = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
};

export function RegisterPage() {
  const [values, setValues] = useState(initialValues);
  const [error, setError] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const update = (field: keyof RegistrationValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (Object.values(values).some((value) => value.trim() === '')) {
      setError('All fields are required.');
      return;
    }
    if (values.password !== values.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setError('');
    try {
      await authService.register(values);
      await login(values.email, values.password);
      navigate('/', { replace: true });
    } catch (caught) {
      setError(getErrorMessage(caught, 'Unable to register.'));
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <section className="card w-full max-w-md p-6">
        <h1 className="text-2xl font-bold text-slate-900">Create your account</h1>
        <p className="mt-1 text-sm text-slate-500">Register to discover and book events.</p>
        <form className="mt-6 space-y-4" onSubmit={onSubmit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name" htmlFor="firstName">
              <Input id="firstName" value={values.firstName} onChange={(event) => update('firstName', event.target.value)} />
            </Field>
            <Field label="Last name" htmlFor="lastName">
              <Input id="lastName" value={values.lastName} onChange={(event) => update('lastName', event.target.value)} />
            </Field>
          </div>
          <Field label="E-mail" htmlFor="email">
            <Input id="email" type="email" value={values.email} onChange={(event) => update('email', event.target.value)} />
          </Field>
          <Field label="Password" htmlFor="password">
            <Input id="password" type="password" value={values.password} onChange={(event) => update('password', event.target.value)} />
          </Field>
          <Field label="Confirm password" htmlFor="confirmPassword">
            <Input id="confirmPassword" type="password" value={values.confirmPassword} onChange={(event) => update('confirmPassword', event.target.value)} />
          </Field>
          {error && <p role="alert" className="text-sm font-medium text-rose-600">{error}</p>}
          <Button type="submit" className="w-full">Create account</Button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-500">
          Already have an account? <Link className="font-semibold text-brand-600" to="/login">Log in</Link>
        </p>
      </section>
    </main>
  );
}
