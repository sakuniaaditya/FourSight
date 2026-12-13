import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowRightLeft, BookOpen, CheckCircle2, Circle, CircleDot, ClipboardCheck, FileText, Plus, Sparkles, Store, Trash2, UserCheck, Wand2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useOrgMutation, useOrgQuery } from '../hooks/useOrgApi';
import { Can } from '../components/layout/ProtectedRoute';
import { Avatar, Badge, Button, Card, CardHeader, cx, EmptyState, ErrorState, Input, Modal, PageHeader, Progress, Select, Skeleton, Spinner } from '../components/ui';
import { daysUntil, ROLES, shortDate, titleCase } from '../lib/format';

const PRIORITY = { high: 'rose', medium: 'amber', low: 'slate' };
const STATUS_ICON = { todo: Circle, in_progress: CircleDot, blocked: AlertTriangle, done: CheckCircle2 };
const SOURCE_ICON = { document: FileText, vendor: Store, template: BookOpen };

function GenerateModal({ open, onClose, members, onCreated }) {
  const [role, setRole] = useState('president');
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [form, setForm] = useState({ title: '', outgoingUserId: '', incomingUserId: '', dueDate: '' });

  const generate = useOrgMutation((p) => api.post(p('/handover/generate'), { role, includeHistory: true }), {
    onSuccess: (r) => {
      setResult(r);
      setSelected(new Set(r.suggestions.map((_, i) => i)));
      setForm((f) => ({ ...f, title: `${r.roleLabel} handover ${new Date().getFullYear()}-${String(new Date().getFullYear() + 1).slice(2)}` }));
    },
  });
  const create = useOrgMutation(
    (p) =>
      api.post(p('/handover/checklists'), {
        title: form.title,
        role,
        outgoingUserId: form.outgoingUserId || null,
        incomingUserId: form.incomingUserId || null,
        dueDate: form.dueDate || null,
        aiGenerated: true,
        tasks: result.suggestions.filter((_, i) => selected.has(i)).map(({ title, description, category, priority, source }) => ({ title, description, category, priority, source, dueDate: form.dueDate || null })),
      }),
    { invalidate: ['/handover', '/analytics'], success: 'Checklist created', onSuccess: (c) => { onCreated(c.id); close(); } },
  );

  const close = () => {
    setResult(null);
    onClose();
  };
  const toggle = (i) => setSelected((s) => { const n = new Set(s); n.has(i) ? n.delete(i) : n.add(i); return n; });
  const memberOpts = members.map((m) => ({ value: m.userId, label: `${m.name} · ${m.roleLabel}` }));

  return (
    <Modal open={open} onClose={close} wide title="Generate handover checklist" description="AI combines role responsibilities with lessons from previous events, vendor relationships and event templates." footer={result ? <><Button variant="ghost" onClick={() => setResult(null)}>Back</Button><Button icon={ClipboardCheck} disabled={!selected.size || form.title.length < 3} loading={create.isPending} onClick={() => create.mutate()}>Create with {selected.size} tasks</Button></> : <Button icon={Wand2} loading={generate.isPending} onClick={() => generate.mutate()}>Generate suggestions</Button>}>
      {!result ? (
        <div className="space-y-4">
          <Select label="Role being handed over" value={role} onChange={(e) => setRole(e.target.value)} options={ROLES} />
          <div className="rounded-xl border border-brand-400/20 bg-brand-500/[0.06] p-4 text-sm text-slate-300">
            <Sparkles className="mb-2 h-4 w-4 text-brand-300" />
            Suggestions are built only from documents you are permitted to read. Each item shows where it came from.
          </div>
          {generate.isPending && <div className="flex items-center gap-2 text-sm text-slate-400"><Spinner className="h-4 w-4" /> Mining historical reports…</div>}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{result.suggestions.length} suggestions for <b className="text-white">{result.roleLabel}</b> · {result.sourcesUsed} documents analysed</span>
            <button className="text-brand-300" onClick={() => setSelected(selected.size === result.suggestions.length ? new Set() : new Set(result.suggestions.map((_, i) => i)))}>{selected.size === result.suggestions.length ? 'Clear all' : 'Select all'}</button>
          </div>
          <ul className="max-h-[34vh] space-y-2 overflow-y-auto pr-1">
            {result.suggestions.map((s, i) => {
              const SIcon = SOURCE_ICON[s.source?.type] || Sparkles;
              return (
                <li key={i}>
                  <label className={cx('flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition', selected.has(i) ? 'border-brand-400/30 bg-brand-500/[0.06]' : 'border-white/[0.06] bg-white/[0.02] opacity-70')}>
                    <input type="checkbox" checked={selected.has(i)} onChange={() => toggle(i)} className="mt-1 accent-brand-500" />
                    <span className="flex-1">
                      <span className="block text-sm text-white">{s.title}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge tone={PRIORITY[s.priority]}>{s.priority}</Badge>
                        <Badge>{titleCase(s.category)}</Badge>
                        <span className="flex items-center gap-1 text-[11px] text-slate-500"><SIcon className="h-3 w-3" />{s.source?.title}</span>
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><Input label="Checklist title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <Select label="Outgoing leader" value={form.outgoingUserId} onChange={(e) => setForm({ ...form, outgoingUserId: e.target.value })} placeholder="—" options={memberOpts} />
            <Select label="Incoming leader" value={form.incomingUserId} onChange={(e) => setForm({ ...form, incomingUserId: e.target.value })} placeholder="—" options={memberOpts} />
            <Input label="Handover deadline" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
          </div>
        </div>
      )}
    </Modal>
  );
}

function TaskRow({ task, checklistId, members, canManage, userId }) {
  const update = useOrgMutation((p, body) => api.patch(p(`/handover/checklists/${checklistId}/tasks/${task.id}`), body), { invalidate: ['/handover', '/analytics'] });
  const remove = useOrgMutation((p) => api.delete(p(`/handover/checklists/${checklistId}/tasks/${task.id}`)), { invalidate: ['/handover', '/analytics'], success: 'Task removed' });
  const Icon = STATUS_ICON[task.status];
  const canEditStatus = canManage || task.assigneeId === userId;
  const overdue = task.status !== 'done' && task.dueDate && daysUntil(task.dueDate) < 0;
  const SIcon = SOURCE_ICON[task.source?.type];

  return (
    <div className={cx('group grid grid-cols-[auto,1fr] gap-3 border-b border-white/[0.05] px-1 py-3.5 last:border-0 sm:grid-cols-[auto,1fr,auto]', task.status === 'done' && 'opacity-60')}>
      <button disabled={!canEditStatus || update.isPending} onClick={() => update.mutate({ status: task.status === 'done' ? 'todo' : 'done' })} className={cx('mt-0.5 transition disabled:cursor-not-allowed', task.status === 'done' ? 'text-emerald-400' : task.status === 'blocked' ? 'text-rose-400' : task.status === 'in_progress' ? 'text-electric-300' : 'text-slate-500 hover:text-brand-300')} aria-label="Toggle done">
        <Icon className="h-5 w-5" />
      </button>
      <div className="min-w-0">
        <p className={cx('text-sm text-slate-100', task.status === 'done' && 'line-through')}>{task.title}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <Badge tone={PRIORITY[task.priority]}>{task.priority}</Badge>
          <Badge>{titleCase(task.category)}</Badge>
          {task.source?.title && SIcon && <span className="flex items-center gap-1 text-[11px] text-slate-500"><SIcon className="h-3 w-3" />{task.source.title}</span>}
          {overdue && <Badge tone="rose">Overdue</Badge>}
        </div>
      </div>
      <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:justify-end">
        {canEditStatus && (
          <select value={task.status} onChange={(e) => update.mutate({ status: e.target.value })} className="field h-8 w-auto py-0 text-xs" aria-label="Status">
            {['todo', 'in_progress', 'blocked', 'done'].map((s) => <option key={s} value={s} className="bg-ink-850">{titleCase(s)}</option>)}
          </select>
        )}
        {canManage ? (
          <>
            <select value={task.assigneeId || ''} onChange={(e) => update.mutate({ assigneeId: e.target.value || null })} className="field h-8 w-40 py-0 text-xs" aria-label="Assignee">
              <option value="" className="bg-ink-850">Unassigned</option>
              {members.map((m) => <option key={m.userId} value={m.userId} className="bg-ink-850">{m.name}</option>)}
            </select>
            <input type="date" value={task.dueDate || ''} onChange={(e) => update.mutate({ dueDate: e.target.value || null })} className="field h-8 w-36 py-0 text-xs" aria-label="Due date" />
            <button onClick={() => remove.mutate()} className="rounded p-1.5 text-slate-600 opacity-0 transition hover:text-rose-400 group-hover:opacity-100" aria-label="Delete task"><Trash2 className="h-4 w-4" /></button>
          </>
        ) : (
          <span className="flex items-center gap-2 text-xs text-slate-400">
            {task.assigneeName ? <><Avatar name={task.assigneeName} size="sm" />{task.assigneeName}</> : <Badge tone="amber">Unassigned</Badge>}
            <Badge>{shortDate(task.dueDate)}</Badge>
          </span>
        )}
      </div>
    </div>
  );
}

function ChecklistDetail({ id, members }) {
  const { can, user } = useAuth();
  const canManage = can('handover:manage');
  const q = useOrgQuery(`/handover/checklists/${id}`);
  const [newTask, setNewTask] = useState('');
  const [filter, setFilter] = useState('all');
  const add = useOrgMutation((p, title) => api.post(p(`/handover/checklists/${id}/tasks`), { title, category: 'knowledge', priority: 'medium' }), { invalidate: ['/handover', '/analytics'], onSuccess: () => setNewTask('') });
  const del = useOrgMutation((p) => api.delete(p(`/handover/checklists/${id}`)), { invalidate: ['/handover', '/analytics'], success: 'Checklist deleted' });

  if (q.isLoading) return <Skeleton className="h-96" />;
  if (q.error) return <ErrorState error={q.error} onRetry={q.refetch} />;
  const c = q.data;
  const tasks = c.tasks.filter((t) => filter === 'all' || (filter === 'open' ? t.status !== 'done' : filter === 'mine' ? t.assigneeId === user.id : t.status === 'done'));
  const dl = daysUntil(c.dueDate);

  return (
    <Card className="p-0">
      <div className="border-b border-white/[0.06] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold">{c.title}</h2>
              {c.aiGenerated && <Badge tone="brand" icon={Sparkles}>AI-generated</Badge>}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-slate-400">
              <Badge tone="blue">{c.roleLabel}</Badge>
              {(c.outgoingName || c.incomingName) && (
                <span className="flex items-center gap-1.5">
                  {c.outgoingName || '—'} <ArrowRightLeft className="h-3.5 w-3.5 text-brand-300" /> {c.incomingName || '—'}
                </span>
              )}
              {c.dueDate && <span>· Due {shortDate(c.dueDate)} {dl !== null && <span className={dl < 0 ? 'text-rose-400' : dl < 14 ? 'text-amber-300' : ''}>({dl < 0 ? `${-dl}d overdue` : `${dl}d left`})</span>}</span>}
            </div>
          </div>
          <Can perm="handover:manage">
            <Button size="sm" variant="ghost" icon={Trash2} onClick={() => window.confirm('Delete this checklist and all its tasks?') && del.mutate()}>Delete</Button>
          </Can>
        </div>
        <div className="mt-4 flex items-center gap-4">
          <Progress value={c.progress.percent} tone={c.progress.percent === 100 ? 'green' : 'brand'} />
          <span className="whitespace-nowrap text-sm font-semibold text-white">{c.progress.percent}%</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-400">
          <span>{c.progress.done}/{c.progress.total} done</span>
          <span>{c.progress.inProgress} in progress</span>
          {c.progress.overdue > 0 && <span className="text-rose-400">{c.progress.overdue} overdue</span>}
          {c.progress.unassigned > 0 && <span className="text-amber-300">{c.progress.unassigned} unassigned</span>}
        </div>
      </div>
      <div className="flex items-center gap-1 border-b border-white/[0.06] px-5 py-2">
        {['all', 'open', 'mine', 'done'].map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={cx('rounded-lg px-3 py-1 text-xs font-medium capitalize', filter === f ? 'bg-white/[0.08] text-white' : 'text-slate-400 hover:text-white')}>{f}</button>
        ))}
      </div>
      <div className="px-5">
        {tasks.length ? tasks.map((t) => <TaskRow key={t.id} task={t} checklistId={c.id} members={members} canManage={canManage} userId={user.id} />) : <p className="py-10 text-center text-sm text-slate-500">No tasks in this view.</p>}
      </div>
      <Can perm="handover:manage">
        <form onSubmit={(e) => { e.preventDefault(); if (newTask.trim().length >= 3) add.mutate(newTask.trim()); }} className="flex gap-2 border-t border-white/[0.06] p-4">
          <input value={newTask} onChange={(e) => setNewTask(e.target.value)} placeholder="Add a responsibility…" className="field" maxLength={200} aria-label="New task" />
          <Button type="submit" variant="secondary" icon={Plus} loading={add.isPending}>Add</Button>
        </form>
      </Can>
    </Card>
  );
}

export default function Handover() {
  const [params, setParams] = useSearchParams();
  const [genOpen, setGenOpen] = useState(false);
  const { can } = useAuth();
  const lists = useOrgQuery('/handover/checklists');
  const members = useOrgQuery('/members');
  const missing = useOrgQuery('/handover/missing');
  const transitions = useOrgQuery('/transitions');
  const complete = useOrgMutation((p, id) => api.post(p(`/transitions/${id}/complete`)), { invalidate: ['/transitions', '/members', '/handover', '/analytics'], success: 'Transition completed — roles updated' });

  const items = useMemo(() => lists.data?.items || [], [lists.data]);
  const selected = params.get('checklist') || items[0]?.id;
  useEffect(() => {
    if (!params.get('checklist') && items[0]) setParams({ checklist: items[0].id }, { replace: true });
  }, [items, params, setParams]);
  const memberList = (members.data?.members || []).filter((m) => m.status !== 'alumni');

  return (
    <div>
      <PageHeader
        eyebrow="Intelligent handover"
        title="Handover Checklists"
        description="Role-specific responsibilities, owners and deadlines — so nothing leaves with the outgoing team."
        actions={<Can perm="handover:manage"><Button icon={Sparkles} onClick={() => setGenOpen(true)}>Generate with AI</Button></Can>}
      />

      {transitions.data?.items?.some((t) => t.status === 'in_progress') && (
        <div className="mb-6 grid gap-4 md:grid-cols-2">
          {transitions.data.items.filter((t) => t.status === 'in_progress').map((t) => (
            <Card key={t.id} className="flex items-center gap-4">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-electric-500/10 text-electric-300"><UserCheck className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white">{t.roleLabel} transition</p>
                <p className="truncate text-xs text-slate-400">{t.outgoingName} → {t.incomingName} · handover {shortDate(t.handoverDate)}</p>
              </div>
              {can('transitions:manage') && <Button size="sm" variant="secondary" loading={complete.isPending} onClick={() => window.confirm(`Complete the ${t.roleLabel} transition? ${t.incomingName} becomes ${t.roleLabel}; ${t.outgoingName} becomes read-only alumni.`) && complete.mutate(t.id)}>Complete</Button>}
            </Card>
          ))}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[320px,1fr]">
        <div className="space-y-4">
          {lists.isLoading ? (
            [0, 1].map((i) => <Skeleton key={i} className="h-28" />)
          ) : lists.error ? (
            <ErrorState error={lists.error} onRetry={lists.refetch} />
          ) : items.length === 0 ? (
            <EmptyState icon={ClipboardCheck} title="No checklists" description="Generate one from your society's history." action={can('handover:manage') && <Button icon={Sparkles} onClick={() => setGenOpen(true)}>Generate</Button>} />
          ) : (
            items.map((l) => (
              <button key={l.id} onClick={() => setParams({ checklist: l.id })} className={cx('surface block w-full p-4 text-left transition', selected === l.id ? 'border-brand-400/30 ring-1 ring-brand-400/20' : 'hover:border-white/10')}>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-white">{l.title}</span>
                  <span className="text-sm font-bold text-white">{l.progress.percent}%</span>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">{l.roleLabel}{l.dueDate ? ` · due ${shortDate(l.dueDate)}` : ''}</p>
                <Progress value={l.progress.percent} className="mt-3" tone={l.progress.percent === 100 ? 'green' : 'brand'} />
                {(l.progress.overdue > 0 || l.progress.unassigned > 0) && (
                  <div className="mt-2 flex gap-2 text-[11px]">
                    {l.progress.overdue > 0 && <span className="text-rose-400">{l.progress.overdue} overdue</span>}
                    {l.progress.unassigned > 0 && <span className="text-amber-300">{l.progress.unassigned} unassigned</span>}
                  </div>
                )}
              </button>
            ))
          )}

          <Card>
            <CardHeader title="Missing information" subtitle="Detected gaps" icon={AlertTriangle} />
            {missing.isLoading ? <Spinner /> : (
              <ul className="space-y-2">
                {(missing.data?.items || []).slice(0, 8).map((m) => (
                  <li key={m.id} className="flex items-start gap-2 text-xs text-slate-300">
                    <span className={cx('mt-1 h-1.5 w-1.5 shrink-0 rounded-full', m.severity === 'high' ? 'bg-rose-400' : m.severity === 'medium' ? 'bg-amber-400' : 'bg-slate-500')} />
                    {m.message}
                  </li>
                ))}
                {missing.data?.items?.length === 0 && <li className="text-xs text-slate-500">No gaps detected 🎉</li>}
              </ul>
            )}
          </Card>
        </div>

        <div>{selected ? <ChecklistDetail key={selected} id={selected} members={memberList} /> : !lists.isLoading && <EmptyState title="Select a checklist" />}</div>
      </div>

      <GenerateModal open={genOpen} onClose={() => setGenOpen(false)} members={memberList} onCreated={(id) => setParams({ checklist: id })} />
    </div>
  );
}
