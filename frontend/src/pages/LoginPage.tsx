import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button, Field, Input } from '../components/ui/ui';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../lib/api';

const loginSchema = z.object({
  email: z.string().trim().min(1, 'E-mail is required').email('Enter a valid e-mail'),
  password: z.string().min(1, 'Password is required'),
});
type LoginValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const [error, setError] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setError('');
    try {
      await login(values.email, values.password);
      navigate((location.state as { from?: string } | null)?.from ?? '/', { replace: true });
    } catch (caught) {
      setError(getErrorMessage(caught, 'Unable to log in.'));
    }
  });

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <section className="card w-full max-w-md p-6">
        <h1 className="text-2xl font-bold text-slate-900">Welcome back</h1>
        <p className="mt-1 text-sm text-slate-500">Log in to book your next event.</p>
        <form className="mt-6 space-y-4" onSubmit={onSubmit}>
          <Field label="E-mail" htmlFor="email" error={errors.email?.message}>
            <Input id="email" type="email" {...register('email')} />
          </Field>
          <Field label="Password" htmlFor="password" error={errors.password?.message}>
            <Input id="password" type="password" {...register('password')} />
          </Field>
          {error && <p role="alert" className="text-sm font-medium text-rose-600">{error}</p>}
          <Button type="submit" className="w-full" loading={isSubmitting}>Log in</Button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-500">
          New here? <Link className="font-semibold text-brand-600" to="/register">Create an account</Link>
        </p>
      </section>
    </main>
  );
}
