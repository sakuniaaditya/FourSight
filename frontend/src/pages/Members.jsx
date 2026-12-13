import { useState } from 'react';
import { ArrowRightLeft, Mail, Trash2, UserPlus, Users } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useOrgMutation, useOrgQuery } from '../hooks/useOrgApi';
import { Can } from '../components/layout/ProtectedRoute';
import { Avatar, Badge, Button, Card, CardHeader, EmptyState, ErrorState, Input, Modal, PageHeader, Select, Skeleton } from '../components/ui';
import { date, ROLES, shortDate } from '../lib/format';

const LEAD = { incoming: ['blue', 'Incoming'], outgoing: ['amber', 'Outgoing'], current: ['slate', 'Current'] };

function AddMemberModal({ open, onClose }) {
  const [f, setF] = useState({ email: '', role: 'member', leadershipStatus: 'current' });
  const add = useOrgMutation((p) => api.post(p('/members'), f), {
    invalidate: ['/members'],
    success: (r) => (r.type === 'invite' ? `Invite saved — ${f.email} joins when they register` : `${r.member.name} added`),
    onSuccess: () => {
      setF({ email: '', role: 'member', leadershipStatus: 'current' });
      onClose();
    },
  });
  return (
    <Modal open={open} onClose={onClose} title="Add member" description="Existing users are added immediately; new emails get a pending invite." footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={!/^\S+@\S+\.\S+$/.test(f.email)} loading={add.isPending} onClick={() => add.mutate()}>Add member</Button></>}>
      <div className="space-y-4">
        <Input label="Email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Role" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} options={ROLES} />
          <Select label="Leadership status" value={f.leadershipStatus} onChange={(e) => setF({ ...f, leadershipStatus: e.target.value })} options={Object.entries(LEAD).map(([v, [, l]]) => ({ value: v, label: l }))} />
        </div>
        <p className="text-xs text-slate-500">Only the President can grant President or Vice President roles.</p>
      </div>
    </Modal>
  );
}

function TransitionModal({ open, onClose, members }) {
  const [f, setF] = useState({ role: 'president', outgoingUserId: '', incomingUserId: '', handoverDate: '', notes: '' });
  const create = useOrgMutation((p) => api.post(p('/transitions'), f), { invalidate: ['/transitions', '/members', '/analytics'], success: 'Transition started', onSuccess: onClose });
  const opts = members.map((m) => ({ value: m.userId, label: `${m.name} · ${m.roleLabel}` }));
  return (
    <Modal open={open} onClose={onClose} title="Start leadership transition" description="On completion the incoming leader gets the role and the outgoing leader becomes read-only alumni." footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={!f.outgoingUserId || !f.incomingUserId || !f.handoverDate} loading={create.isPending} onClick={() => create.mutate()}>Start transition</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Role" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} options={ROLES.filter((r) => r.value !== 'member')} />
        <Input label="Handover date" type="date" value={f.handoverDate} onChange={(e) => setF({ ...f, handoverDate: e.target.value })} />
        <Select label="Outgoing leader" value={f.outgoingUserId} onChange={(e) => setF({ ...f, outgoingUserId: e.target.value })} placeholder="Select…" options={opts} />
        <Select label="Incoming leader" value={f.incomingUserId} onChange={(e) => setF({ ...f, incomingUserId: e.target.value })} placeholder="Select…" options={opts} />
        <div className="sm:col-span-2"><Input label="Notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></div>
      </div>
    </Modal>
  );
}

export default function Members() {
  const { can, user } = useAuth();
  const q = useOrgQuery('/members');
  const transitions = useOrgQuery('/transitions');
  const [addOpen, setAddOpen] = useState(false);
  const [trOpen, setTrOpen] = useState(false);
  const update = useOrgMutation((p, { userId, ...body }) => api.patch(p(`/members/${userId}`), body), { invalidate: ['/members', '/analytics'], success: 'Member updated' });
  const remove = useOrgMutation((p, userId) => api.delete(p(`/members/${userId}`)), { invalidate: ['/members'], success: 'Member removed' });
  const revoke = useOrgMutation((p, email) => api.delete(p(`/invites/${encodeURIComponent(email)}`)), { invalidate: ['/members'], success: 'Invite revoked' });
  const manage = can('members:manage');

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organization"
        title="Members & Leadership"
        description="Roles determine what each person can see and do — including which documents the AI may read for them."
        actions={
          <>
            <Can perm="transitions:manage"><Button variant="secondary" icon={ArrowRightLeft} onClick={() => setTrOpen(true)}>Start transition</Button></Can>
            <Can perm="members:manage"><Button icon={UserPlus} onClick={() => setAddOpen(true)}>Add member</Button></Can>
          </>
        }
      />

      {transitions.data?.items?.length > 0 && (
        <Card>
          <CardHeader title="Leadership transitions" icon={ArrowRightLeft} />
          <div className="grid gap-3 md:grid-cols-2">
            {transitions.data.items.map((t) => (
              <div key={t.id} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-sm">
                <Badge tone={t.status === 'completed' ? 'green' : 'blue'}>{t.status === 'completed' ? 'Completed' : 'In progress'}</Badge>
                <span className="font-medium text-white">{t.roleLabel}</span>
                <span className="truncate text-slate-400">{t.outgoingName} → {t.incomingName}</span>
                <span className="ml-auto whitespace-nowrap text-xs text-slate-500">{shortDate(t.handoverDate)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card className="p-0">
        {q.isLoading ? (
          <div className="space-y-2 p-5">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={q.refetch} />
        ) : !q.data.members.length ? (
          <EmptyState icon={Users} title="No members" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/[0.06] text-left text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3 font-medium">Member</th>
                  <th className="px-5 py-3 font-medium">Role</th>
                  <th className="px-5 py-3 font-medium">Leadership</th>
                  <th className="px-5 py-3 font-medium">Joined</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {q.data.members.map((m) => (
                  <tr key={m.userId} className="border-b border-white/[0.04] last:border-0 hover:bg-white/[0.015]">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={m.name} />
                        <div>
                          <p className="font-medium text-white">{m.name} {m.userId === user.id && <span className="text-xs text-slate-500">(you)</span>}</p>
                          <p className="text-xs text-slate-500">{m.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      {m.status === 'alumni' ? (
                        <Badge>Alumni (read-only)</Badge>
                      ) : manage ? (
                        <select value={m.role} onChange={(e) => update.mutate({ userId: m.userId, role: e.target.value })} className="field h-8 w-40 py-0 text-xs" aria-label={`Role for ${m.name}`}>
                          {ROLES.map((r) => <option key={r.value} value={r.value} className="bg-ink-850">{r.label}</option>)}
                        </select>
                      ) : (
                        <Badge tone={m.role === 'member' ? 'slate' : 'brand'}>{m.roleLabel}</Badge>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      {manage && m.status !== 'alumni' ? (
                        <select value={m.leadershipStatus} onChange={(e) => update.mutate({ userId: m.userId, leadershipStatus: e.target.value })} className="field h-8 w-32 py-0 text-xs" aria-label={`Leadership status for ${m.name}`}>
                          {Object.entries(LEAD).map(([v, [, l]]) => <option key={v} value={v} className="bg-ink-850">{l}</option>)}
                        </select>
                      ) : (
                        <Badge tone={LEAD[m.leadershipStatus]?.[0]}>{LEAD[m.leadershipStatus]?.[1]}</Badge>
                      )}
                    </td>
                    <td className="px-5 py-3 text-slate-400">{date(m.joinedAt)}</td>
                    <td className="px-5 py-3 text-right">
                      {manage && m.userId !== user.id && (
                        <button onClick={() => window.confirm(`Remove ${m.name} from the society?`) && remove.mutate(m.userId)} className="rounded p-1.5 text-slate-600 hover:text-rose-400" aria-label={`Remove ${m.name}`}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {q.data?.invites?.length > 0 && (
        <Card>
          <CardHeader title="Pending invites" icon={Mail} subtitle="They join automatically when they register with this email" />
          <ul className="divide-y divide-white/[0.05]">
            {q.data.invites.map((i) => (
              <li key={i.email} className="flex items-center gap-3 py-2.5 text-sm">
                <Mail className="h-4 w-4 text-slate-500" />
                <span className="flex-1 text-slate-200">{i.email}</span>
                <Badge>{i.roleLabel}</Badge>
                {manage && <Button size="sm" variant="ghost" onClick={() => revoke.mutate(i.email)}>Revoke</Button>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <AddMemberModal open={addOpen} onClose={() => setAddOpen(false)} />
      <TransitionModal open={trOpen} onClose={() => setTrOpen(false)} members={(q.data?.members || []).filter((m) => m.status !== 'alumni')} />
    </div>
  );
}
