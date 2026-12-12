import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { Badge, Button, Field, Input } from '../components/ui/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../lib/api';
import { formatDate } from '../lib/format';
import { authService } from '../services/auth.service';

const schema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(100),
  lastName: z.string().trim().min(1, 'Last name is required').max(100),
});
type Values = z.infer<typeof schema>;

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const { notify } = useToast();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { firstName: user?.firstName ?? '', lastName: user?.lastName ?? '' },
  });

  if (!user) return null;
  const onSubmit = handleSubmit(async (values) => {
    try {
      setUser(await authService.updateProfile(values));
      notify('success', 'Profile updated.');
    } catch (e) {
      notify('error', getErrorMessage(e));
    }
  });

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 text-2xl font-bold text-slate-900">My account</h1>
      <div className="card mb-6 flex items-center justify-between p-5">
        <div>
          <p className="font-semibold text-slate-900">{user.email}</p>
          <p className="text-xs text-slate-500">Member since {formatDate(user.createdAt)}</p>
        </div>
        <Badge tone={user.role === 'ADMIN' ? 'indigo' : 'slate'}>{user.role}</Badge>
      </div>
      <form onSubmit={onSubmit} noValidate className="card space-y-4 p-5">
        <Field label="First name" htmlFor="firstName" error={errors.firstName?.message}>
          <Input id="firstName" {...register('firstName')} />
        </Field>
        <Field label="Last name" htmlFor="lastName" error={errors.lastName?.message}>
          <Input id="lastName" {...register('lastName')} />
        </Field>
        <div className="flex justify-between">
          <Link to="/bookings">
            <Button type="button" variant="secondary">
              My bookings
            </Button>
          </Link>
          <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
            Save changes
          </Button>
        </div>
      </form>
    </div>
  );
}
