import { FormEvent, useState } from 'react';
import { Button, Field, Input } from '../components/ui/ui';
import { useAuth } from '../context/AuthContext';

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [message, setMessage] = useState('');

  if (!user) return null;

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      setMessage('First and last name are required.');
      return;
    }
    setUser({ ...user, firstName: firstName.trim(), lastName: lastName.trim() });
    setMessage('Profile updated.');
  };

  return (
    <section className="mx-auto max-w-xl">
      <h1 className="text-2xl font-bold text-slate-900">My account</h1>
      <div className="card mt-6 p-5">
        <p className="font-medium text-slate-900">{user.email}</p>
        <p className="mt-1 text-sm text-slate-500">Role: {user.role}</p>
      </div>
      <form className="card mt-6 space-y-4 p-5" onSubmit={onSubmit}>
        <Field label="First name" htmlFor="firstName">
          <Input id="firstName" value={firstName} onChange={(event) => setFirstName(event.target.value)} />
        </Field>
        <Field label="Last name" htmlFor="lastName">
          <Input id="lastName" value={lastName} onChange={(event) => setLastName(event.target.value)} />
        </Field>
        {message && <p role="status" className="text-sm font-medium text-slate-600">{message}</p>}
        <Button type="submit">Save changes</Button>
      </form>
    </section>
  );
}
