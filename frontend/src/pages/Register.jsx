import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AuthShell } from './AuthShell';
import { Button, Input } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { api } from '../lib/api';

const schema = z
  .object({
    name: z.string().trim().min(2, 'Enter your name'),
    email: z.string().email('Enter a valid email'),
    password: z.string().min(10, 'At least 10 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/[0-9]/, 'Include a number'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });

export default function Register() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [confirmEmail, setConfirmEmail] = useState(null);
  const [code, setCode] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting }, setError } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async ({ name, email, password }) => {
    try {
      const res = await api.post('/auth/register', { name, email, password });
      if (res.confirmationRequired) {
        setConfirmEmail(email);
        toast.success('Check your email for a verification code');
        return;
      }
      await signIn(res);
      navigate('/app');
    } catch (e) {
      setError(e.status === 409 ? 'email' : 'password', { message: e.message });
    }
  };

  const confirm = async () => {
    try {
      await api.post('/auth/confirm', { email: confirmEmail, code });
      toast.success('Email verified — please sign in');
      navigate('/login');
    } catch (e) {
      toast.error(e.message);
    }
  };

  if (confirmEmail) {
    return (
      <AuthShell title="Verify your email" subtitle={`We sent a code to ${confirmEmail}`}>
        <div className="space-y-4">
          <Input label="Verification code" value={code} onChange={(e) => setCode(e.target.value)} />
          <Button className="w-full" onClick={confirm}>Verify</Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Create your account" subtitle="Start preserving your society's knowledge" footer={<>Already have an account? <Link to="/login" className="text-brand-300 hover:text-brand-200">Sign in</Link></>}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input label="Full name" autoComplete="name" {...register('name')} error={errors.name?.message} />
        <Input label="Email" type="email" autoComplete="email" {...register('email')} error={errors.email?.message} />
        <Input label="Password" type="password" autoComplete="new-password" hint="10+ characters with letters and numbers" {...register('password')} error={errors.password?.message} />
        <Input label="Confirm password" type="password" autoComplete="new-password" {...register('confirm')} error={errors.confirm?.message} />
        <Button type="submit" className="w-full" loading={isSubmitting}>Create account</Button>
      </form>
    </AuthShell>
  );
}
