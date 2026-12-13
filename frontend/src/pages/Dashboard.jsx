import { Link, useNavigate } from 'react-router-dom';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { AlertTriangle, ArrowRight, BookOpenText, Brain, CalendarClock, CheckCircle2, ClipboardCheck, History, ShieldAlert, Sparkles, Store, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOrgQuery } from '../hooks/useOrgApi';
import { Avatar, Badge, Button, Card, CardHeader, EmptyState, ErrorState, PageSkeleton, Progress, Ring, StatCard } from '../components/ui';
import { daysUntil, shortDate, timeAgo, titleCase } from '../lib/format';

const SEVERITY = { high: 'rose', medium: 'amber', low: 'slate' };

export default function Dashboard() {
  const { user, currentOrg } = useAuth();
  const navigate = useNavigate();
  const overview = useOrgQuery('/analytics/overview');
  const transitions = useOrgQuery('/transitions');

  if (overview.isLoading) return <PageSkeleton />;
  if (overview.error) return <ErrorState error={overview.error} onRetry={overview.refetch} />;
  const d = overview.data;
  const h = d.headline;
  const myTransition = transitions.data?.items?.find((t) => t.status === 'in_progress' && (t.incomingUserId === user.id || t.outgoingUserId === user.id));
  const firstName = user.name.split(' ')[0];

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="surface relative overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="pointer-events-none absolute bottom-[-40%] left-[30%] h-60 w-60 rounded-full bg-electric-500/10 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-300">{currentOrg.name} · {currentOrg.roleLabel}</p>
            <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Welcome back, {firstName}</h1>
            {myTransition ? (
              <p className="mt-2 text-sm text-slate-300">
                {myTransition.incomingUserId === user.id ? (
                  <>You are taking over as <b className="text-white">{myTransition.roleLabel}</b> from {myTransition.outgoingName}.</>
                ) : (
                  <>You are handing over <b className="text-white">{myTransition.roleLabel}</b> to {myTransition.incomingName}.</>
                )}{' '}
                Handover date: <b className="text-white">{shortDate(myTransition.handoverDate)}</b> ({daysUntil(myTransition.handoverDate)} days left).
              </p>
            ) : (
              <p className="mt-2 text-sm text-slate-400">Here&apos;s the state of your society&apos;s institutional memory.</p>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              <Button icon={Brain} onClick={() => navigate('/app/memory')}>Ask the Society Memory</Button>
              <Button variant="secondary" icon={ClipboardCheck} onClick={() => navigate('/app/handover')}>Handover checklists</Button>
              <Button variant="ghost" icon={Store} onClick={() => navigate('/app/vendors')}>Vendor vault</Button>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <Ring value={h.retentionScore} size={132} label="Retention" />
            <div className="space-y-2 text-sm">
              <p className="text-slate-400">Knowledge retention score</p>
              <p className="max-w-[200px] text-xs text-slate-500">Composite of document coverage, event reports, lessons, vendor contacts and handover completion.</p>
            </div>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Handover complete" value={`${h.handoverPercent}%`} icon={CheckCircle2} tone="green" hint={`${h.activeTransitions} active transitions`} />
        <StatCard label="Pending tasks" value={h.pendingTasks} icon={CalendarClock} tone={h.overdueTasks ? 'rose' : 'amber'} hint={h.overdueTasks ? `${h.overdueTasks} overdue` : 'None overdue'} />
        <StatCard label="Knowledge base" value={h.documents} icon={BookOpenText} tone="blue" hint={`${(d.documents.totalWords / 1000).toFixed(1)}k words indexed`} />
        <StatCard label="Vendors & sponsors" value={h.vendors + h.sponsors} icon={Store} hint={`${h.sponsors} sponsors · ${h.vendors} vendors`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Handover by role */}
        <Card className="xl:col-span-2">
          <CardHeader title="Transition tracker" subtitle="Handover progress by role" icon={ClipboardCheck} action={<Link to="/app/handover" className="text-xs text-brand-300 hover:text-brand-200">View all</Link>} />
          {d.handover.byRole.length ? (
            <div className="space-y-4">
              {d.handover.byRole.map((r) => (
                <button key={r.checklistId} onClick={() => navigate(`/app/handover?checklist=${r.checklistId}`)} className="block w-full text-left">
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-200">{r.role}</span>
                    <span className="text-slate-400">{r.done}/{r.total} tasks · <b className="text-white">{r.percent}%</b></span>
                  </div>
                  <Progress value={r.percent} tone={r.percent === 100 ? 'green' : 'brand'} />
                </button>
              ))}
              <div className="h-36 pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={d.handover.completionTrend} margin={{ left: 0, right: 0, top: 8, bottom: 0 }}>
                    <defs>
                      <linearGradient id="trend" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#7c4dff" stopOpacity={0.5} />
                        <stop offset="100%" stopColor="#7c4dff" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="week" tickFormatter={shortDate} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip labelFormatter={(l) => `Week of ${shortDate(l)}`} formatter={(v) => [v, 'Tasks completed (cumulative)']} />
                    <Area type="monotone" dataKey="cumulative" stroke="#9673ff" strokeWidth={2} fill="url(#trend)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : (
            <EmptyState icon={ClipboardCheck} title="No handover checklists yet" description="Generate one with AI from your society's history." action={<Button onClick={() => navigate('/app/handover')}>Create checklist</Button>} />
          )}
        </Card>

        {/* Missing info */}
        <Card>
          <CardHeader title="Knowledge gaps" subtitle="Capture these before seniors leave" icon={ShieldAlert} />
          {d.missing.length ? (
            <ul className="space-y-2.5">
              {d.missing.map((m) => (
                <li key={m.id}>
                  <Link to={m.link} className="flex items-start gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] p-3 transition hover:border-white/10 hover:bg-white/[0.04]">
                    <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${m.severity === 'high' ? 'text-rose-400' : m.severity === 'medium' ? 'text-amber-400' : 'text-slate-400'}`} />
                    <span className="flex-1 text-sm text-slate-300">{m.message}</span>
                    <Badge tone={SEVERITY[m.severity]}>{m.severity}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={CheckCircle2} title="No gaps detected" description="Your society's memory looks complete." />
          )}
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Pending responsibilities" subtitle="Next handover tasks by due date" icon={CalendarClock} />
          {d.pending.length ? (
            <div className="divide-y divide-white/[0.05]">
              {d.pending.map((t) => (
                <Link key={t.id} to={`/app/handover?checklist=${t.checklistId}`} className="flex items-center gap-4 py-3 transition hover:bg-white/[0.02]">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${t.priority === 'high' ? 'bg-rose-400' : t.priority === 'medium' ? 'bg-amber-400' : 'bg-slate-500'}`} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-slate-200">{t.title}</p>
                    <p className="text-xs text-slate-500">{t.role} · {titleCase(t.status)}</p>
                  </div>
                  {t.assigneeName ? (
                    <span className="hidden items-center gap-2 text-xs text-slate-400 sm:flex"><Avatar name={t.assigneeName} size="sm" />{t.assigneeName}</span>
                  ) : (
                    <Badge tone="amber">Unassigned</Badge>
                  )}
                  <Badge tone={t.overdue ? 'rose' : 'slate'}>{t.overdue ? 'Overdue' : shortDate(t.dueDate)}</Badge>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState title="Nothing pending" description="All handover tasks are done." />
          )}
        </Card>

        <Card>
          <CardHeader title="Recent activity" subtitle="Audit trail" icon={History} />
          <ol className="relative space-y-4 border-l border-white/[0.06] pl-5">
            {d.recentActivity.map((a) => (
              <li key={a.id} className="relative">
                <span className="absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full border-2 border-ink-900 bg-brand-400" />
                <p className="text-sm text-slate-200">
                  <b className="font-medium text-white">{a.actorName}</b> <span className="text-slate-400">{a.action.replace('.', ' · ').replace(/_/g, ' ')}</span>
                </p>
                {a.summary && <p className="truncate text-xs text-slate-500">{a.summary}</p>}
                <p className="text-[11px] text-slate-600">{timeAgo(a.createdAt)}</p>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          { icon: Sparkles, title: 'Generate a handover checklist', body: 'AI builds a role-specific list from past events and lessons.', to: '/app/handover' },
          { icon: Users, title: 'Invite the incoming team', body: 'Add members and mark incoming / outgoing leaders.', to: '/app/members' },
          { icon: BookOpenText, title: 'Upload an event report', body: 'Every report makes the AI smarter for next year.', to: '/app/documents' },
        ].map((q) => (
          <Link key={q.title} to={q.to} className="surface group flex items-start gap-4 p-5 transition hover:border-brand-400/20">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-500/10 text-brand-300"><q.icon className="h-5 w-5" /></span>
            <span className="flex-1">
              <span className="block text-sm font-semibold text-white">{q.title}</span>
              <span className="mt-0.5 block text-xs text-slate-400">{q.body}</span>
            </span>
            <ArrowRight className="h-4 w-4 text-slate-600 transition group-hover:translate-x-0.5 group-hover:text-brand-300" />
          </Link>
        ))}
      </div>
    </div>
  );
}
