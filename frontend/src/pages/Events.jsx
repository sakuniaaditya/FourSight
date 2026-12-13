import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarPlus, CalendarRange, CheckCircle2, Copy, FileText, Lightbulb, ListChecks, Lock, MapPin, Rocket, Store, Users, XCircle } from 'lucide-react';
import { api } from '../lib/api';
import { useOrgMutation, useOrgQuery } from '../hooks/useOrgApi';
import { Can } from '../components/layout/ProtectedRoute';
import { Badge, Button, Card, Drawer, EmptyState, ErrorState, Input, Modal, PageHeader, Select, Skeleton, Spinner, Tabs, Textarea } from '../components/ui';
import { compactInr, date, inr, titleCase } from '../lib/format';

const TYPES = ['fest', 'hackathon', 'workshop', 'competition', 'cultural', 'outreach', 'other'];
const STATUS_TONE = { completed: 'green', planned: 'blue', cancelled: 'rose' };

function EventDrawer({ id, onClose }) {
  const q = useOrgQuery(`/events/${id}`, null, { enabled: !!id });
  const toTemplate = useOrgMutation((p) => api.post(p(`/events/${id}/template`)), { invalidate: ['/events'], success: (t) => `Template "${t.name}" created` });
  const e = q.data;
  return (
    <Drawer open={!!id} onClose={onClose} title={e ? `${e.name} ${e.edition}` : 'Event'} subtitle={e && <div className="flex gap-2"><Badge tone={STATUS_TONE[e.status]}>{titleCase(e.status)}</Badge><Badge>{titleCase(e.type)}</Badge></div>}>
      {q.isLoading && <Spinner />}
      {q.error && <ErrorState error={q.error} />}
      {e && (
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-3 text-sm">
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"><CalendarRange className="mb-1 h-4 w-4 text-slate-500" />{date(e.startDate)}</div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"><MapPin className="mb-1 h-4 w-4 text-slate-500" />{e.venue || '—'}</div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"><Users className="mb-1 h-4 w-4 text-slate-500" />{e.attendance?.toLocaleString() ?? '—'}</div>
          </div>
          {e.summary && <p className="text-sm text-slate-300">{e.summary}</p>}
          {e.report ? (
            <Link to={`/app/documents?doc=${e.report.id}`} className="flex items-center gap-2 rounded-xl border border-electric-400/20 bg-electric-500/[0.05] p-3 text-sm text-electric-300 hover:bg-electric-500/10"><FileText className="h-4 w-4" /> {e.report.title}</Link>
          ) : e.status === 'completed' ? (
            <p className="rounded-xl border border-amber-400/20 bg-amber-500/[0.05] p-3 text-sm text-amber-200">No post-event report linked — upload one so next year&apos;s team can learn from it.</p>
          ) : null}

          <div>
            <p className="label">Budget</p>
            {e.budgetRestricted ? (
              <p className="flex items-center gap-2 text-sm text-slate-500"><Lock className="h-4 w-4" />Budgets are visible to the Treasurer, Event Lead and executives.</p>
            ) : e.budget?.lines?.length ? (
              <>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={e.budget.lines} margin={{ left: -10 }}>
                      <CartesianGrid stroke="rgba(255,255,255,.05)" vertical={false} />
                      <XAxis dataKey="item" tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis tickFormatter={compactInr} tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <Tooltip formatter={(v) => inr(v)} cursor={{ fill: 'rgba(255,255,255,.03)' }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="planned" name="Planned" fill="#3a4174" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="actual" name="Actual" fill="#9673ff" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 flex justify-between rounded-xl bg-white/[0.03] px-4 py-2 text-sm">
                  <span className="text-slate-400">Planned {inr(e.budget.planned)}</span>
                  <span className={e.budget.actual > e.budget.planned ? 'text-rose-300' : 'text-emerald-300'}>Actual {inr(e.budget.actual)}</span>
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-500">No budget recorded.</p>
            )}
          </div>

          {e.lessons?.length > 0 && (
            <div>
              <p className="label">Lessons learned</p>
              <ul className="space-y-2">
                {e.lessons.map((l, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm">
                    {l.type === 'went_well' ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />}
                    <span className="text-slate-300">{l.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {e.procedures?.length > 0 && (
            <div>
              <p className="label">Execution procedure</p>
              <ol className="space-y-1.5">
                {e.procedures.map((p, i) => (
                  <li key={i} className="flex gap-3 text-sm text-slate-300"><span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-white/[0.05] text-[11px] text-slate-400">{i + 1}</span>{p}</li>
                ))}
              </ol>
            </div>
          )}
          {e.vendors?.length > 0 && (
            <div>
              <p className="label">Vendors & sponsors</p>
              <div className="flex flex-wrap gap-2">
                {e.vendors.map((v) => <Link key={v.id} to={`/app/vendors?focus=${v.id}`}><Badge tone={v.type === 'sponsor' ? 'brand' : 'blue'} icon={Store}>{v.name}</Badge></Link>)}
              </div>
            </div>
          )}
          <Can perm="events:write">
            <Button variant="secondary" icon={Copy} loading={toTemplate.isPending} onClick={() => toTemplate.mutate()}>Save as reusable template</Button>
          </Can>
        </div>
      )}
    </Drawer>
  );
}

function NewEventModal({ open, onClose, template }) {
  const [f, setF] = useState({ name: '', edition: '', type: 'fest', startDate: '', venue: '', summary: '' });
  const create = useOrgMutation(
    (p) => (template ? api.post(p(`/events/templates/${template.id}/instantiate`), { name: f.name, startDate: f.startDate }) : api.post(p('/events'), { ...f, status: 'planned' })),
    { invalidate: ['/events'], success: 'Event planned', onSuccess: onClose },
  );
  return (
    <Modal open={open} onClose={onClose} title={template ? `Plan from "${template.name}"` : 'Plan a new event'} description={template ? 'Steps and budget lines are copied from the template.' : undefined} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={f.name.length < 2 || !f.startDate} loading={create.isPending} onClick={() => create.mutate()}>Create event</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Input label="Event name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <Input label="Start date" type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} />
        {!template && (
          <>
            <Select label="Type" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} options={TYPES.map((t) => ({ value: t, label: titleCase(t) }))} />
            <Input label="Edition" value={f.edition} onChange={(e) => setF({ ...f, edition: e.target.value })} />
            <Input label="Venue" value={f.venue} onChange={(e) => setF({ ...f, venue: e.target.value })} />
            <div className="sm:col-span-2"><Textarea label="Summary" value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} /></div>
          </>
        )}
      </div>
    </Modal>
  );
}

export default function Events() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState('events');
  const [status, setStatus] = useState('');
  const [modal, setModal] = useState({ open: false, template: null });
  const events = useOrgQuery('/events', { status, pageSize: 50 });
  const templates = useOrgQuery('/events/templates');
  const focus = params.get('focus');

  return (
    <div>
      <PageHeader eyebrow="Historical knowledge" title="Events & History" description="Past events, budgets, execution procedures and lessons learned — plus reusable templates for the next edition." actions={<Can perm="events:write"><Button icon={CalendarPlus} onClick={() => setModal({ open: true, template: null })}>Plan event</Button></Can>} />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onChange={setTab} tabs={[{ value: 'events', label: 'Timeline', count: events.data?.total }, { value: 'templates', label: 'Templates', count: templates.data?.items?.length }]} />
        {tab === 'events' && <Select value={status} onChange={(e) => setStatus(e.target.value)} placeholder="All statuses" options={['completed', 'planned', 'cancelled'].map((s) => ({ value: s, label: titleCase(s) }))} />}
      </div>

      {tab === 'events' ? (
        events.isLoading ? (
          <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28" />)}</div>
        ) : events.error ? (
          <ErrorState error={events.error} onRetry={events.refetch} />
        ) : !events.data.items.length ? (
          <EmptyState icon={CalendarRange} title="No events yet" />
        ) : (
          <div className="relative space-y-4 pl-6 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-gradient-to-b before:from-brand-400/60 before:to-transparent">
            {events.data.items.map((e) => (
              <button key={e.id} onClick={() => setParams({ focus: e.id })} className="surface relative block w-full p-5 text-left transition hover:border-brand-400/20">
                <span className={`absolute -left-[23px] top-6 h-3.5 w-3.5 rounded-full border-2 border-ink-950 ${e.status === 'planned' ? 'bg-electric-400' : 'bg-brand-400'}`} />
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-white">{e.name} {e.edition}</h3>
                      <Badge tone={STATUS_TONE[e.status]}>{titleCase(e.status)}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">{date(e.startDate)} · {titleCase(e.type)}{e.venue ? ` · ${e.venue}` : ''}{e.attendance ? ` · ${e.attendance.toLocaleString()} attendees` : ''}</p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {e.lessons?.length > 0 && <Badge icon={Lightbulb}>{e.lessons.length} lessons</Badge>}
                    {e.procedures?.length > 0 && <Badge icon={ListChecks}>{e.procedures.length} steps</Badge>}
                    {e.budget && <Badge tone={e.budget.actual > e.budget.planned && e.status === 'completed' ? 'rose' : 'slate'}>{compactInr(e.status === 'completed' ? e.budget.actual : e.budget.planned)}</Badge>}
                    {e.status === 'completed' && !e.reportDocumentId && <Badge tone="amber">No report</Badge>}
                  </div>
                </div>
                {e.summary && <p className="mt-3 line-clamp-2 text-sm text-slate-400">{e.summary}</p>}
              </button>
            ))}
          </div>
        )
      ) : templates.isLoading ? (
        <Skeleton className="h-60" />
      ) : !templates.data?.items?.length ? (
        <EmptyState icon={Copy} title="No templates" description="Open a completed event and save it as a template." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {templates.data.items.map((t) => (
            <Card key={t.id} className="flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-white">{t.name}</h3>
                  <p className="text-xs text-slate-400">{titleCase(t.type)} · {t.leadTimeWeeks} weeks lead time · {compactInr(t.budgetLines.reduce((s, l) => s + l.planned, 0))} baseline budget</p>
                </div>
                <Can perm="events:write"><Button size="sm" icon={Rocket} onClick={() => setModal({ open: true, template: t })}>Use</Button></Can>
              </div>
              {t.description && <p className="mt-3 text-sm text-slate-400">{t.description}</p>}
              <ol className="mt-4 space-y-2">
                {t.steps.map((s, i) => (
                  <li key={i} className="flex items-center gap-3 text-sm">
                    <span className="w-14 shrink-0 rounded-md bg-brand-500/10 px-2 py-0.5 text-center text-[11px] font-semibold text-brand-200">T-{s.weeksBefore}w</span>
                    <span className="text-slate-300">{s.task}</span>
                  </li>
                ))}
              </ol>
            </Card>
          ))}
        </div>
      )}

      <EventDrawer id={focus} onClose={() => setParams({})} />
      <NewEventModal key={modal.template?.id || 'new'} open={modal.open} template={modal.template} onClose={() => setModal({ open: false, template: null })} />
    </div>
  );
}
