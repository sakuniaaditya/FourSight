import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { AuthShell } from './AuthShell';
import { Button, Input, Select, Textarea } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { useToast } from '../components/ui/Toast';

const schema = z.object({
  name: z.string().trim().min(3, 'At least 3 characters').max(100),
  university: z.string().trim().min(2, 'Required').max(120),
  category: z.enum(['technical', 'cultural', 'sports', 'literary', 'social', 'other']),
  description: z.string().max(1000).optional(),
});

export function CreateOrganization() {
  const { refresh, setOrgId, logout, user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema), defaultValues: { category: 'technical' } });

  const onSubmit = async (values) => {
    try {
      const org = await api.post('/orgs', values);
      setOrgId(org.id);
      await refresh();
      toast.success(`${org.name} created — you are its President`);
      navigate('/app');
    } catch (e) {
      toast.error(e.message);
    }
  };

  return (
    <AuthShell
      title="Create your society"
      subtitle={`Hi ${user?.name?.split(' ')[0] || 'there'} — you're not part of a society yet. Create one, or ask a leader to invite your email.`}
      footer={<button className="text-slate-400 hover:text-white" onClick={logout}>Sign out</button>}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input label="Society name" placeholder="e.g. Nebula Coding Club" {...register('name')} error={errors.name?.message} />
        <Input label="College / University" {...register('university')} error={errors.university?.message} />
        <Select label="Category" options={['technical', 'cultural', 'sports', 'literary', 'social', 'other'].map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }))} {...register('category')} />
        <Textarea label="Description (optional)" {...register('description')} />
        <Button type="submit" className="w-full" loading={isSubmitting}>Create society</Button>
      </form>
    </AuthShell>
  );
}
