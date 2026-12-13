import { useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3, BookOpenText, Brain, CheckCircle2, ShieldCheck, Store, Table2 } from 'lucide-react';
import { useOrgQuery } from '../hooks/useOrgApi';
import { Card, CardHeader, ErrorState, PageHeader, PageSkeleton, Progress, Ring, StatCard, Tabs } from '../components/ui';
import { axis, grid, SERIES, STATUS_COLORS, tooltipCursor } from '../lib/chart';
import { compactInr, inr, shortDate, titleCase } from '../lib/format';

function ChartOrTable({ view, chart, rows, columns }) {
  if (view === 'chart') return chart;
  return (
    <div className="max-h-64 overflow-auto">
      <table className="w-full text-sm">
        <thead><tr className="text-left text-xs uppercase tracking-wider text-slate-500">{columns.map((c) => <th key={c.key} className="pb-2 font-medium">{c.label}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-white/[0.05]">{columns.map((c) => <td key={c.key} className="py-2 text-slate-300">{c.format ? c.format(r[c.key]) : r[c.key]}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export default function Analytics() {
  const q = useOrgQuery('/analytics/overview');
  const [view, setView] = useState('chart');
  if (q.isLoading) return <PageSkeleton />;
  if (q.error) return <ErrorState error={q.error} onRetry={q.refetch} />;
  const d = q.data;
  const h = d.headline;
  const docCats = [...d.documents.byCategory].map((c) => ({ ...c, label: titleCase(c.category) })).sort((a, b) => b.count - a.count);
  const status = d.handover.statusDist.map((s) => ({ ...s, label: titleCase(s.status) }));
  const coverage = [
    ['Document category coverage', d.coverage.categoryCoverage, 'Required knowledge categories with at least one document'],
    ['Event reports linked', d.coverage.eventReportCoverage, 'Completed events with a post-event report'],
    ['Lessons captured', d.coverage.lessonsCoverage, 'Completed events with lessons learned'],
    ['Vendor contacts on record', d.coverage.vendorContactCoverage, 'Vendors & sponsors with an email or phone'],
    ['Handover completion', d.coverage.handoverCompletion, 'Handover tasks marked done'],
  ];

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Insights" title="Analytics" description="How much of the society's knowledge is captured, and how the transition is progressing." actions={<Tabs value={view} onChange={setView} tabs={[{ value: 'chart', label: 'Charts' }, { value: 'table', label: 'Tables' }]} />} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Handover completion" value={`${h.handoverPercent}%`} icon={CheckCircle2} tone="green" hint={`${h.pendingTasks} pending · ${h.overdueTasks} overdue`} />
        <StatCard label="Documents indexed" value={h.documents} icon={BookOpenText} tone="blue" hint={`${d.documents.missingCategories.length} categories missing`} />
        <StatCard label="AI questions answered" value={h.aiQueries} icon={Brain} hint={`${h.aiQueriesThisWeek} this week`} />
        <StatCard label="Relationships" value={h.vendors + h.sponsors} icon={Store} tone="amber" hint={`${h.sponsors} sponsors`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="flex flex-col items-center justify-center text-center">
          <CardHeader title="Knowledge retention score" icon={ShieldCheck} />
          <Ring value={h.retentionScore} size={170} stroke={14} label="Retained" />
          <p className="mt-4 max-w-xs text-xs text-slate-400">Weighted: categories 25% · handover 25% · event reports 20% · lessons 15% · vendor contacts 15%.</p>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title="Knowledge-base coverage" subtitle="Where institutional memory is still thin" icon={BarChart3} />
          <div className="space-y-4">
            {coverage.map(([label, value, hint]) => (
              <div key={label}>
                <div className="mb-1.5 flex justify-between text-sm"><span className="text-slate-200">{label}</span><span className="font-semibold text-white">{value}%</span></div>
                <Progress value={value} tone={value >= 80 ? 'green' : value >= 50 ? 'brand' : 'amber'} />
                <p className="mt-1 text-[11px] text-slate-500">{hint}</p>
              </div>
            ))}
            {d.documents.missingCategories.length > 0 && <p className="text-xs text-amber-300">Missing: {d.documents.missingCategories.map(titleCase).join(', ')}</p>}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Handover tasks by status" subtitle="All active checklists" />
          <ChartOrTable view={view} rows={status} columns={[{ key: 'label', label: 'Status' }, { key: 'count', label: 'Tasks' }]} chart={
            <div className="h-64">
              <ResponsiveContainer>
                <BarChart data={status} layout="vertical" margin={{ left: 10, right: 40 }}>
                  <XAxis type="number" hide allowDecimals={false} />
                  <YAxis type="category" dataKey="label" width={90} {...axis} />
                  <Tooltip cursor={tooltipCursor} formatter={(v) => [v, 'Tasks']} />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={22}>
                    {status.map((s) => <Cell key={s.status} fill={STATUS_COLORS[s.status]} />)}
                    <LabelList dataKey="count" position="right" fill="#e2e8f0" fontSize={12} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          } />
        </Card>
        <Card>
          <CardHeader title="Handover completion trend" subtitle="Cumulative tasks completed, last 8 weeks" />
          <ChartOrTable view={view} rows={d.handover.completionTrend} columns={[{ key: 'week', label: 'Week of', format: shortDate }, { key: 'completed', label: 'Completed' }, { key: 'cumulative', label: 'Cumulative' }]} chart={
            <div className="h-64">
              <ResponsiveContainer>
                <AreaChart data={d.handover.completionTrend} margin={{ left: -20, right: 10, top: 10 }}>
                  <defs><linearGradient id="cum" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={SERIES[0]} stopOpacity={0.45} /><stop offset="100%" stopColor={SERIES[0]} stopOpacity={0} /></linearGradient></defs>
                  <CartesianGrid {...grid} />
                  <XAxis dataKey="week" tickFormatter={shortDate} {...axis} />
                  <YAxis allowDecimals={false} {...axis} />
                  <Tooltip labelFormatter={(l) => `Week of ${shortDate(l)}`} />
                  <Area type="monotone" dataKey="cumulative" name="Cumulative completed" stroke={SERIES[0]} strokeWidth={2} fill="url(#cum)" activeDot={{ r: 5 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          } />
        </Card>
        <Card>
          <CardHeader title="Documents by category" subtitle="Documents you can access" />
          <ChartOrTable view={view} rows={docCats} columns={[{ key: 'label', label: 'Category' }, { key: 'count', label: 'Documents' }]} chart={
            <div className="h-64">
              <ResponsiveContainer>
                <BarChart data={docCats} layout="vertical" margin={{ left: 10, right: 36 }}>
                  <XAxis type="number" hide allowDecimals={false} />
                  <YAxis type="category" dataKey="label" width={120} {...axis} />
                  <Tooltip cursor={tooltipCursor} formatter={(v) => [v, 'Documents']} />
                  <Bar dataKey="count" fill={SERIES[0]} radius={[0, 4, 4, 0]} barSize={16}>
                    <LabelList dataKey="count" position="right" fill="#e2e8f0" fontSize={12} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          } />
        </Card>
        <Card>
          <CardHeader title="Vendor & sponsor value by year" subtitle="Sponsorship raised vs. vendor spend (₹)" />
          <ChartOrTable view={view} rows={d.vendors.byYear} columns={[{ key: 'year', label: 'Year' }, { key: 'sponsorship', label: 'Sponsorship', format: inr }, { key: 'service', label: 'Vendor spend', format: inr }, { key: 'count', label: 'Engagements' }]} chart={
            <div className="h-64">
              <ResponsiveContainer>
                <BarChart data={d.vendors.byYear} margin={{ left: -6, right: 10, top: 18 }} barGap={2}>
                  <CartesianGrid {...grid} />
                  <XAxis dataKey="year" {...axis} />
                  <YAxis tickFormatter={compactInr} {...axis} />
                  <Tooltip cursor={tooltipCursor} formatter={(v) => inr(v)} />
                  <Legend wrapperStyle={{ fontSize: 12, color: '#cbd5e1' }} />
                  <Bar dataKey="sponsorship" name="Sponsorship raised" fill={SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={36}>
                    <LabelList dataKey="sponsorship" position="top" formatter={compactInr} fill="#cbd5e1" fontSize={11} />
                  </Bar>
                  <Bar dataKey="service" name="Vendor spend" fill={SERIES[1]} radius={[4, 4, 0, 0]} maxBarSize={36}>
                    <LabelList dataKey="service" position="top" formatter={compactInr} fill="#cbd5e1" fontSize={11} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          } />
        </Card>
      </div>

      <Card>
        <CardHeader title="Most engaged relationships" subtitle="By number of engagements" icon={Table2} />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs uppercase tracking-wider text-slate-500"><th className="pb-2 font-medium">Name</th><th className="pb-2 font-medium">Type</th><th className="pb-2 font-medium">Engagements</th><th className="pb-2 text-right font-medium">Total value</th></tr></thead>
            <tbody>
              {d.vendors.top.map((v) => (
                <tr key={v.id} className="border-t border-white/[0.05]">
                  <td className="py-2.5 text-white">{v.name}</td>
                  <td className="py-2.5 text-slate-400">{titleCase(v.type)}</td>
                  <td className="py-2.5"><div className="flex items-center gap-2"><div className="h-1.5 rounded-full bg-brand-400" style={{ width: `${v.engagements * 24}px` }} /><span className="text-slate-300">{v.engagements}</span></div></td>
                  <td className="py-2.5 text-right text-slate-200">{inr(v.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
