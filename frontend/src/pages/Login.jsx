import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Crown, Landmark, NotebookPen, User, UserRoundCheck } from 'lucide-react';
import { AuthShell } from './AuthShell';
import { Button, Input } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { api } from '../lib/api';

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

const PERSONAS = [
  { id: 'incoming_president', name: 'Riya Kapoor', role: 'Incoming President', icon: Crown, recommended: true },
  { id: 'outgoing_president', name: 'Arjun Mehta', role: 'Outgoing President', icon: UserRoundCheck },
  { id: 'treasurer', name: 'Ananya Iyer', role: 'Treasurer (outgoing)', icon: Landmark },
  { id: 'secretary', name: 'Kabir Sen', role: 'Secretary', icon: NotebookPen },
  { id: 'member', name: 'Neel Joshi', role: 'Member (restricted)', icon: User },
];

export default function Login() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [demoLoading, setDemoLoading] = useState(null);
  const { register, handleSubmit, formState: { errors, isSubmitting }, setError } = useForm({ resolver: zodResolver(schema) });

  const go = () => navigate(location.state?.from || '/app', { replace: true });

  const onSubmit = async (values) => {
    try {
      await signIn(await api.post('/auth/login', values));
      go();
    } catch (e) {
      setError('password', { message: e.message });
    }
  };

  const demo = async (persona) => {
    setDemoLoading(persona);
    try {
      await signIn(await api.post('/auth/demo', { persona }));
      go();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setDemoLoading(null);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your society's vault" footer={<>New here? <Link to="/register" className="text-brand-300 hover:text-brand-200">Create an account</Link></>}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input label="Email" type="email" autoComplete="email" placeholder="you@college.edu" {...register('email')} error={errors.email?.message} />
        <Input label="Password" type="password" autoComplete="current-password" placeholder="••••••••••" {...register('password')} error={errors.password?.message} />
        <Button type="submit" className="w-full" loading={isSubmitting}>Sign in</Button>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wider text-slate-500">
        <span className="h-px flex-1 bg-white/10" /> One-click demo <span className="h-px flex-1 bg-white/10" />
      </div>
      <div className="space-y-2">
        {PERSONAS.map((p) => (
          <button
            key={p.id}
            onClick={() => demo(p.id)}
            disabled={!!demoLoading}
            className="flex w-full items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5 text-left transition hover:border-brand-400/30 hover:bg-brand-500/[0.06] disabled:opacity-60"
          >
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-500/10 text-brand-300">
              <p.icon className="h-4 w-4" />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-medium text-white">{p.name}</span>
              <span className="block text-xs text-slate-400">{p.role}</span>
            </span>
            {p.recommended && <span className="rounded-md bg-brand-500/20 px-2 py-0.5 text-[10px] font-semibold text-brand-200">START HERE</span>}
            {demoLoading === p.id && <span className="text-xs text-slate-400">…</span>}
          </button>
        ))}
      </div>
      <p className="mt-4 text-center text-xs text-slate-500">Demo login is available in local mode only. All data is fictional.</p>
    </AuthShell>
  );
}
