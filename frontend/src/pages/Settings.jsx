import { useEffect, useState } from 'react';
import { Building2, History, Lock, Save, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useOrgMutation, useOrgQuery } from '../hooks/useOrgApi';
import { Badge, Button, Card, CardHeader, ErrorState, Input, PageHeader, PageSkeleton, Pagination, Select, Textarea } from '../components/ui';
import { timeAgo, VISIBILITY } from '../lib/format';

const PERMISSION_GROUPS = [
  ['Documents', ['documents:read', 'documents:upload', 'documents:delete']],
  ['AI & Handover', ['ai:ask', 'handover:read', 'handover:manage']],
  ['Vendors & Events', ['vendors:write', 'vendors:delete', 'events:write', 'events:budget:read']],
  ['Administration', ['org:manage', 'members:manage', 'transitions:manage', 'audit:read']],
];

function AuditLog() {
  const [page, setPage] = useState(1);
  const q = useOrgQuery('/audit', { page, pageSize: 10 }, { placeholderData: (p) => p });
  if (q.error) return <ErrorState error={q.error} />;
  return (
    <Card>
      <CardHeader title="Audit log" subtitle="Sensitive operations — uploads, downloads, role changes, AI queries" icon={History} />
      <div className="divide-y divide-white/[0.05]">
        {(q.data?.items || []).map((a) => (
          <div key={a.id} className="flex items-center gap-3 py-2.5 text-sm">
            <Badge tone={a.action.startsWith('member') || a.action.startsWith('transition') ? 'amber' : a.action.startsWith('ai') ? 'brand' : 'slate'}>{a.action}</Badge>
            <span className="min-w-0 flex-1 truncate text-slate-300">{a.summary}</span>
            <span className="whitespace-nowrap text-xs text-slate-500">{a.actorName} · {timeAgo(a.createdAt)}</span>
          </div>
        ))}
      </div>
      {q.data && <Pagination page={q.data.page} totalPages={q.data.totalPages} onChange={setPage} />}
    </Card>
  );
}

export default function Settings() {
  const { currentOrg, can, mode, aiProvider, refresh } = useAuth();
  const org = useOrgQuery('');
  const [form, setForm] = useState(null);
  useEffect(() => {
    if (org.data) setForm({ name: org.data.name, university: org.data.university, description: org.data.description || '', academicYear: org.data.academicYear || '', settings: { ...org.data.settings } });
  }, [org.data]);
  const save = useOrgMutation((p) => api.patch(p(''), form), { invalidate: [''], success: 'Settings saved', onSuccess: refresh });

  if (org.isLoading || !form) return <PageSkeleton />;
  if (org.error) return <ErrorState error={org.error} />;
  const editable = can('org:manage');

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Organization" title="Settings" description="Society profile, knowledge defaults and security posture." actions={editable && <Button icon={Save} loading={save.isPending} onClick={() => save.mutate()}>Save changes</Button>} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Society profile" icon={Building2} />
          <fieldset disabled={!editable} className="space-y-4">
            <Input label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Input label="College / University" value={form.university} onChange={(e) => setForm({ ...form, university: e.target.value })} />
            <Input label="Academic year" placeholder="2026-27" value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })} />
            <Textarea label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </fieldset>
        </Card>
        <Card>
          <CardHeader title="Knowledge & handover defaults" icon={ShieldCheck} />
          <fieldset disabled={!editable} className="space-y-4">
            <Select label="Default document visibility" value={form.settings.defaultDocumentVisibility} onChange={(e) => setForm({ ...form, settings: { ...form.settings, defaultDocumentVisibility: e.target.value } })} options={Object.entries(VISIBILITY).map(([v, o]) => ({ value: v, label: o.label }))} />
            <Input label="Handover deadline (days after election)" type="number" min={7} max={120} value={form.settings.handoverDeadlineDays} onChange={(e) => setForm({ ...form, settings: { ...form.settings, handoverDeadlineDays: Number(e.target.value) } })} />
            <label className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-sm text-slate-300">
              <input type="checkbox" className="accent-brand-500" checked={form.settings.aiAnswersRequireCitations} onChange={(e) => setForm({ ...form, settings: { ...form.settings, aiAnswersRequireCitations: e.target.checked } })} />
              AI answers must cite sources (ungrounded answers are refused)
            </label>
          </fieldset>
          {!editable && <p className="mt-3 flex items-center gap-2 text-xs text-slate-500"><Lock className="h-3.5 w-3.5" />Only the President and Vice President can change settings.</p>}
        </Card>
      </div>

      <Card>
        <CardHeader title="Your access" subtitle={`${currentOrg.roleLabel} · enforced server-side on every request`} icon={Lock} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {PERMISSION_GROUPS.map(([group, perms]) => (
            <div key={group} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">{group}</p>
              <ul className="space-y-1.5 text-sm">
                {perms.map((p) => (
                  <li key={p} className="flex items-center gap-2">
                    <span className={can(p) ? 'text-emerald-400' : 'text-slate-600'}>{can(p) ? '✓' : '✕'}</span>
                    <span className={can(p) ? 'text-slate-200' : 'text-slate-500'}>{p}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <Badge tone={mode === 'aws' ? 'green' : 'amber'}>{mode === 'aws' ? 'AWS mode · Cognito · DynamoDB · S3 (KMS)' : 'Local demo mode'}</Badge>
          <Badge tone="brand">AI: {aiProvider === 'bedrock' ? 'Amazon Bedrock' : 'Local grounded engine'}</Badge>
        </div>
      </Card>

      {can('audit:read') && <AuditLog />}
    </div>
  );
}
