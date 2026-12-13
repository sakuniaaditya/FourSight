import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Ban, Building, CalendarDays, Globe, Handshake, Mail, Pencil, Phone, Plus, Search, Store, Trash2, User } from 'lucide-react';
import { api } from '../lib/api';
import { useOrgMutation, useOrgQuery } from '../hooks/useOrgApi';
import { Can } from '../components/layout/ProtectedRoute';
import { Badge, Button, Card, Drawer, EmptyState, ErrorState, Input, Modal, PageHeader, Pagination, Select, Skeleton, Spinner, StatCard, Stars, Tabs, Textarea } from '../components/ui';
import { compactInr, date, inr, titleCase, VENDOR_CATEGORIES } from '../lib/format';

const STATUS = { active: ['green', 'Active'], inactive: ['slate', 'Inactive'], do_not_use: ['rose', 'Do not use'] };

const vendorSchema = z.object({
  name: z.string().trim().min(2, 'Required').max(120),
  type: z.enum(['vendor', 'sponsor']),
  category: z.enum(VENDOR_CATEGORIES),
  contactName: z.string().max(100).optional(),
  contactEmail: z.string().email('Invalid email').or(z.literal('')).optional(),
  contactPhone: z.string().regex(/^$|^[+\d][\d\s-]{6,20}$/, 'Invalid phone').optional(),
  website: z.string().url('Must be a URL').or(z.literal('')).optional(),
  services: z.string().optional(),
  pricingNotes: z.string().max(1000).optional(),
  rating: z.string().optional(),
  status: z.enum(['active', 'inactive', 'do_not_use']),
  contractEnd: z.string().optional(),
  relationshipOwnerRole: z.enum(['president', 'vice_president', 'secretary', 'treasurer', 'event_lead']),
  notes: z.string().max(4000).optional(),
});

function VendorForm({ open, onClose, vendor }) {
  const editing = !!vendor;
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(vendorSchema) });
  useEffect(() => {
    if (!open) return;
    reset(
      vendor
        ? { ...vendor, services: (vendor.services || []).join(', '), rating: vendor.rating ? String(vendor.rating) : '', contractEnd: vendor.contractEnd || '' }
        : { type: 'vendor', category: 'sound_lighting', status: 'active', relationshipOwnerRole: 'event_lead', rating: '' },
    );
  }, [open, vendor, reset]);

  const save = useOrgMutation(
    (p, values) => {
      const body = {
        ...values,
        services: (values.services || '').split(',').map((s) => s.trim()).filter(Boolean),
        rating: values.rating ? Number(values.rating) : null,
        contractEnd: values.contractEnd || null,
      };
      return editing ? api.patch(p(`/vendors/${vendor.id}`), body) : api.post(p('/vendors'), body);
    },
    { invalidate: ['/vendors', '/analytics'], success: editing ? 'Vendor updated' : 'Vendor added', onSuccess: onClose },
  );

  return (
    <Modal open={open} onClose={onClose} wide title={editing ? `Edit ${vendor.name}` : 'Add vendor or sponsor'} description="Records belong to the society and survive every leadership change." footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={save.isPending} onClick={handleSubmit((v) => save.mutate(v))}>{editing ? 'Save changes' : 'Add to vault'}</Button></>}>
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => e.preventDefault()}>
        <div className="sm:col-span-2"><Input label="Name" {...register('name')} error={errors.name?.message} /></div>
        <Select label="Type" options={[{ value: 'vendor', label: 'Vendor' }, { value: 'sponsor', label: 'Sponsor' }]} {...register('type')} />
        <Select label="Category" options={VENDOR_CATEGORIES.map((c) => ({ value: c, label: titleCase(c) }))} {...register('category')} />
        <Input label="Contact person" {...register('contactName')} />
        <Input label="Contact email" type="email" {...register('contactEmail')} error={errors.contactEmail?.message} />
        <Input label="Contact phone" {...register('contactPhone')} error={errors.contactPhone?.message} />
        <Input label="Website" placeholder="https://" {...register('website')} error={errors.website?.message} />
        <div className="sm:col-span-2"><Input label="Services (comma separated)" {...register('services')} /></div>
        <Select label="Status" options={Object.entries(STATUS).map(([v, [, l]]) => ({ value: v, label: l }))} {...register('status')} />
        <Select label="Rating" placeholder="Unrated" options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: '★'.repeat(n) }))} {...register('rating')} />
        <Select label="Relationship owner (role)" options={[['president', 'President'], ['vice_president', 'Vice President'], ['secretary', 'Secretary'], ['treasurer', 'Treasurer'], ['event_lead', 'Event Lead']].map(([v, l]) => ({ value: v, label: l }))} {...register('relationshipOwnerRole')} />
        <Input label="Agreement ends" type="date" {...register('contractEnd')} />
        <div className="sm:col-span-2"><Textarea label="Pricing notes" {...register('pricingNotes')} /></div>
        <div className="sm:col-span-2"><Textarea label="Notes & lessons" {...register('notes')} /></div>
      </form>
    </Modal>
  );
}

function EngagementForm({ vendorId, type, onDone }) {
  const [f, setF] = useState({ eventName: '', date: new Date().toISOString().slice(0, 10), amount: '', description: '', outcome: '' });
  const add = useOrgMutation((p) => api.post(p(`/vendors/${vendorId}/engagements`), { ...f, amount: Number(f.amount) || 0, kind: type === 'sponsor' ? 'sponsorship' : 'service' }), { invalidate: ['/vendors', '/analytics'], success: 'Engagement recorded', onSuccess: onDone });
  return (
    <div className="space-y-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Event" value={f.eventName} onChange={(e) => setF({ ...f, eventName: e.target.value })} />
        <Input label="Date" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        <Input label={type === 'sponsor' ? 'Sponsorship (₹)' : 'Amount paid (₹)'} type="number" min={0} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
        <Input label="Outcome" value={f.outcome} onChange={(e) => setF({ ...f, outcome: e.target.value })} />
      </div>
      <Input label="Description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onDone}>Cancel</Button>
        <Button size="sm" disabled={f.eventName.length < 2} loading={add.isPending} onClick={() => add.mutate()}>Save engagement</Button>
      </div>
    </div>
  );
}

function VendorDrawer({ id, onClose, onEdit }) {
  const q = useOrgQuery(`/vendors/${id}`, null, { enabled: !!id });
  const [adding, setAdding] = useState(false);
  const del = useOrgMutation((p) => api.delete(p(`/vendors/${id}`)), { invalidate: ['/vendors', '/analytics'], success: 'Vendor deleted', onSuccess: onClose });
  const v = q.data;
  return (
    <Drawer open={!!id} onClose={onClose} title={v?.name || 'Vendor'} subtitle={v && <div className="flex flex-wrap gap-2"><Badge tone={v.type === 'sponsor' ? 'brand' : 'blue'}>{titleCase(v.type)}</Badge><Badge>{titleCase(v.category)}</Badge><Badge tone={STATUS[v.status][0]}>{STATUS[v.status][1]}</Badge></div>}>
      {q.isLoading && <Spinner />}
      {q.error && <ErrorState error={q.error} />}
      {v && (
        <div className="space-y-6">
          {v.status === 'do_not_use' && <div className="flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200"><Ban className="mt-0.5 h-4 w-4 shrink-0" />Marked do-not-use. Read the notes before contacting.</div>}
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"><p className="text-[11px] uppercase text-slate-500">Engagements</p><p className="font-display text-xl font-bold text-white">{v.engagementCount}</p></div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"><p className="text-[11px] uppercase text-slate-500">{v.type === 'sponsor' ? 'Raised' : 'Spent'}</p><p className="font-display text-xl font-bold text-white">{compactInr(v.totalValue)}</p></div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"><p className="text-[11px] uppercase text-slate-500">Rating</p><div className="mt-1"><Stars value={v.rating} /></div></div>
          </div>
          <div className="space-y-2.5 text-sm">
            <p className="label">Contact</p>
            {v.contactName && <p className="flex items-center gap-2 text-slate-200"><User className="h-4 w-4 text-slate-500" />{v.contactName}</p>}
            {v.contactEmail && <a href={`mailto:${v.contactEmail}`} className="flex items-center gap-2 text-electric-300 hover:underline"><Mail className="h-4 w-4 text-slate-500" />{v.contactEmail}</a>}
            {v.contactPhone && <p className="flex items-center gap-2 text-slate-200"><Phone className="h-4 w-4 text-slate-500" />{v.contactPhone}</p>}
            {v.website && <a href={v.website} target="_blank" rel="noreferrer noopener" className="flex items-center gap-2 text-electric-300 hover:underline"><Globe className="h-4 w-4 text-slate-500" />{v.website}</a>}
            {!v.contactName && !v.contactEmail && !v.contactPhone && <p className="text-amber-300">No contact details on record — this knowledge was lost in a past handover.</p>}
            <p className="flex items-center gap-2 text-slate-400"><Building className="h-4 w-4 text-slate-500" />Relationship owned by the society · managed by {titleCase(v.relationshipOwnerRole)}</p>
            {v.contractEnd && <p className="flex items-center gap-2 text-slate-400"><CalendarDays className="h-4 w-4 text-slate-500" />Agreement ends {date(v.contractEnd)}</p>}
          </div>
          {v.services?.length > 0 && <div><p className="label">Services</p><div className="flex flex-wrap gap-1.5">{v.services.map((s) => <Badge key={s}>{s}</Badge>)}</div></div>}
          {v.pricingNotes && <div><p className="label">Pricing</p><p className="text-sm text-slate-300">{v.pricingNotes}</p></div>}
          {v.notes && <div><p className="label">Notes & lessons</p><p className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-sm text-slate-300">{v.notes}</p></div>}

          <div>
            <div className="mb-3 flex items-center justify-between">
              <p className="label mb-0">Engagement history</p>
              <Can perm="vendors:write">{!adding && <Button size="sm" variant="secondary" icon={Plus} onClick={() => setAdding(true)}>Record</Button>}</Can>
            </div>
            {adding && <div className="mb-4"><EngagementForm vendorId={v.id} type={v.type} onDone={() => setAdding(false)} /></div>}
            {v.engagements.length ? (
              <ol className="relative space-y-4 border-l border-white/[0.08] pl-5">
                {v.engagements.map((e) => (
                  <li key={e.id} className="relative">
                    <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-ink-900 bg-electric-400" />
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-medium text-white">{e.eventName}</p>
                      <span className="text-sm font-semibold text-slate-200">{inr(e.amount)}</span>
                    </div>
                    <p className="text-xs text-slate-500">{date(e.date)} · {titleCase(e.kind)}</p>
                    {e.description && <p className="mt-1 text-sm text-slate-400">{e.description}</p>}
                    {e.outcome && <p className="mt-0.5 text-xs text-slate-500">Outcome: {e.outcome}</p>}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-slate-500">No engagements recorded yet.</p>
            )}
          </div>

          <div className="flex gap-2 border-t border-white/[0.06] pt-5">
            <Can perm="vendors:write"><Button variant="secondary" icon={Pencil} onClick={() => onEdit(v)}>Edit</Button></Can>
            <Can perm="vendors:delete"><Button variant="danger" icon={Trash2} loading={del.isPending} onClick={() => window.confirm(`Delete ${v.name} and its history?`) && del.mutate()}>Delete</Button></Can>
          </div>
        </div>
      )}
    </Drawer>
  );
}

export default function Vendors() {
  const [params, setParams] = useSearchParams();
  const [type, setType] = useState('');
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('recent');
  const [page, setPage] = useState(1);
  const [form, setForm] = useState({ open: false, vendor: null });
  const focus = params.get('focus');

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(q); setPage(1); }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const list = useOrgQuery('/vendors', { type, q: debounced, category, status, sort, page, pageSize: 12 }, { placeholderData: (p) => p });
  const stats = useOrgQuery('/vendors/stats');
  const s = stats.data;

  return (
    <div>
      <PageHeader eyebrow="Relationships" title="Vendor & Sponsor Vault" description="Contacts, pricing, engagement history and hard-won notes — owned by the society, not by individuals." actions={<Can perm="vendors:write"><Button icon={Plus} onClick={() => setForm({ open: true, vendor: null })}>Add vendor / sponsor</Button></Can>} />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Vendors" value={s?.vendors ?? '—'} icon={Store} tone="blue" hint={`${s?.active ?? 0} active relationships`} />
        <StatCard label="Sponsors" value={s?.sponsors ?? '—'} icon={Handshake} />
        <StatCard label="Sponsorship raised" value={compactInr(s?.sponsorshipTotal)} tone="green" hint="All-time, recorded" />
        <StatCard label="Vendor spend" value={compactInr(s?.serviceSpendTotal)} tone="amber" hint={`${s?.engagements ?? 0} engagements`} />
      </div>

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <Tabs value={type} onChange={(v) => { setType(v); setPage(1); }} tabs={[{ value: '', label: 'All' }, { value: 'vendor', label: 'Vendors' }, { value: 'sponsor', label: 'Sponsors' }]} />
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search names, services, notes, tags…" className="field pl-9" aria-label="Search vendors" />
        </div>
        <div className="flex gap-2">
          <Select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} placeholder="All categories" options={VENDOR_CATEGORIES.map((c) => ({ value: c, label: titleCase(c) }))} />
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} placeholder="Any status" options={Object.entries(STATUS).map(([v, [, l]]) => ({ value: v, label: l }))} />
          <Select value={sort} onChange={(e) => setSort(e.target.value)} options={[{ value: 'recent', label: 'Recently engaged' }, { value: 'name', label: 'Name' }, { value: 'rating', label: 'Rating' }, { value: 'spend', label: 'Total value' }]} />
        </div>
      </div>

      {list.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-52" />)}</div>
      ) : list.error ? (
        <ErrorState error={list.error} onRetry={list.refetch} />
      ) : !list.data.items.length ? (
        <EmptyState icon={Store} title="No vendors match" description="Adjust filters or add the first record." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {list.data.items.map((v) => (
              <button key={v.id} onClick={() => setParams({ focus: v.id })} className="surface group flex flex-col p-5 text-left transition hover:-translate-y-0.5 hover:border-brand-400/20">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-semibold text-white">{v.name}</h3>
                    <p className="text-xs text-slate-400">{titleCase(v.category)}</p>
                  </div>
                  <Badge tone={v.type === 'sponsor' ? 'brand' : 'blue'}>{titleCase(v.type)}</Badge>
                </div>
                <div className="mt-4 space-y-1.5 text-sm text-slate-300">
                  <p className="flex items-center gap-2 truncate"><User className="h-3.5 w-3.5 text-slate-500" />{v.contactName || <span className="text-amber-300">No contact on record</span>}</p>
                  <p className="flex items-center gap-2 truncate text-slate-400"><CalendarDays className="h-3.5 w-3.5 text-slate-500" />{v.lastEngagedAt ? `${v.lastEventName} · ${date(v.lastEngagedAt)}` : 'Never engaged'}</p>
                </div>
                <div className="mt-auto flex items-center justify-between border-t border-white/[0.05] pt-3 mt-4">
                  <Stars value={v.rating} />
                  <div className="flex items-center gap-2">
                    {v.status !== 'active' && <Badge tone={STATUS[v.status][0]}>{STATUS[v.status][1]}</Badge>}
                    <span className="text-sm font-semibold text-white">{compactInr(v.totalValue)}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
          <Pagination page={list.data.page} totalPages={list.data.totalPages} onChange={setPage} />
        </>
      )}

      <VendorDrawer id={focus} onClose={() => setParams({})} onEdit={(v) => setForm({ open: true, vendor: v })} />
      <VendorForm open={form.open} vendor={form.vendor} onClose={() => setForm({ open: false, vendor: null })} />
    </div>
  );
}
