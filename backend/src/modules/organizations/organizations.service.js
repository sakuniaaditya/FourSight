import { invites, memberships, orgs, users } from '../../db/identityRepository.js';
import { repos } from '../../db/orgRepository.js';
import { badRequest, conflict, forbidden, notFound } from '../../lib/errors.js';
import { newId, nowIso } from '../../lib/ids.js';
import { ROLE_LABELS } from '../../security/permissions.js';

const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);

const EXEC_ROLES = ['president', 'vice_president'];

export async function createOrg(user, input) {
  let slug = slugify(input.name);
  if (await orgs.getBySlug(slug)) slug = `${slug}-${newId('x').slice(-5)}`;
  const org = {
    id: newId('org'),
    slug,
    ...input,
    academicYear: '2026-27',
    settings: { defaultDocumentVisibility: 'all', aiAnswersRequireCitations: true, handoverDeadlineDays: 30 },
    createdBy: user.id,
    createdAt: nowIso(),
  };
  await orgs.put(org);
  await memberships.put({
    orgId: org.id,
    userId: user.id,
    role: 'president',
    title: ROLE_LABELS.president,
    status: 'active',
    leadershipStatus: 'current',
    joinedAt: nowIso(),
  });
  return org;
}

export async function updateOrg(org, patch) {
  const updated = { ...org, ...patch, settings: { ...org.settings, ...(patch.settings || {}) }, updatedAt: nowIso() };
  await orgs.put(updated);
  return updated;
}

export async function listMembers(orgId) {
  const ms = await memberships.listForOrg(orgId);
  const out = [];
  for (const m of ms) {
    const u = await users.getById(m.userId);
    out.push({
      userId: m.userId,
      name: u?.name || 'Unknown',
      email: u?.email,
      role: m.role,
      roleLabel: ROLE_LABELS[m.role],
      status: m.status,
      leadershipStatus: m.leadershipStatus,
      joinedAt: m.joinedAt,
    });
  }
  const pending = (await invites.listForOrg(orgId)).map((i) => ({
    email: i.email,
    role: i.role,
    roleLabel: ROLE_LABELS[i.role],
    leadershipStatus: i.leadershipStatus,
    invitedAt: i.createdAt,
  }));
  return { members: out.sort((a, b) => a.name.localeCompare(b.name)), invites: pending };
}

/** Prevent privilege escalation: only a president can grant/revoke executive roles. */
function assertCanAssign(actor, targetRole, currentRole) {
  const touchesExec = EXEC_ROLES.includes(targetRole) || EXEC_ROLES.includes(currentRole);
  if (touchesExec && actor.role !== 'president') throw forbidden('Only the President can assign executive roles');
}

export async function addMember(org, actor, { email, role, leadershipStatus }) {
  assertCanAssign(actor, role);
  const user = await users.getByEmail(email);
  if (user) {
    if (await memberships.get(org.id, user.id)) throw conflict('User is already a member');
    const m = { orgId: org.id, userId: user.id, role, title: ROLE_LABELS[role], status: 'active', leadershipStatus, joinedAt: nowIso() };
    await memberships.put(m);
    return { type: 'member', member: { userId: user.id, name: user.name, email: user.email, role, leadershipStatus } };
  }
  await invites.put({ orgId: org.id, email, role, leadershipStatus, invitedBy: actor.userId, createdAt: nowIso() });
  return { type: 'invite', invite: { email, role, leadershipStatus } };
}

async function countPresidents(orgId) {
  return (await memberships.listForOrg(orgId)).filter((m) => m.role === 'president' && m.status === 'active').length;
}

export async function updateMember(org, actor, userId, patch) {
  const m = await memberships.get(org.id, userId);
  if (!m) throw notFound('Member');
  if (patch.role) {
    assertCanAssign(actor, patch.role, m.role);
    if (m.role === 'president' && patch.role !== 'president' && (await countPresidents(org.id)) <= 1) {
      throw badRequest('An organization must keep at least one President');
    }
  }
  const updated = { ...m, ...patch, title: ROLE_LABELS[patch.role || m.role], updatedAt: nowIso() };
  await memberships.put(updated);
  return updated;
}

export async function removeMember(org, actor, userId) {
  const m = await memberships.get(org.id, userId);
  if (!m) throw notFound('Member');
  assertCanAssign(actor, m.role, m.role);
  if (m.role === 'president' && (await countPresidents(org.id)) <= 1) throw badRequest('Cannot remove the last President');
  await memberships.remove(org.id, userId);
}

export async function removeInvite(org, email) {
  await invites.remove(org.id, email);
}

// ---------- Leadership transitions ----------

export async function listTransitions(orgId) {
  const items = await repos.transitions.list(orgId);
  const enrich = async (id) => (await users.getById(id))?.name || 'Unknown';
  return Promise.all(
    items.map(async (t) => ({ ...t, outgoingName: await enrich(t.outgoingUserId), incomingName: await enrich(t.incomingUserId), roleLabel: ROLE_LABELS[t.role] })),
  );
}

export async function createTransition(org, actorUserId, input) {
  const [out, inc] = await Promise.all([memberships.get(org.id, input.outgoingUserId), memberships.get(org.id, input.incomingUserId)]);
  if (!out || !inc) throw badRequest('Both leaders must be members of this organization');
  if (input.outgoingUserId === input.incomingUserId) throw badRequest('Outgoing and incoming leader must differ');
  const t = { id: newId('trn'), orgId: org.id, ...input, status: 'in_progress', createdBy: actorUserId, createdAt: nowIso() };
  await repos.transitions.put(org.id, t);
  await memberships.put({ ...out, leadershipStatus: 'outgoing' });
  await memberships.put({ ...inc, leadershipStatus: 'incoming' });
  return t;
}

export async function completeTransition(org, transitionId) {
  const t = await repos.transitions.get(org.id, transitionId);
  if (!t) throw notFound('Transition');
  if (t.status === 'completed') throw conflict('Transition already completed');
  const [out, inc] = await Promise.all([memberships.get(org.id, t.outgoingUserId), memberships.get(org.id, t.incomingUserId)]);
  if (inc) await memberships.put({ ...inc, role: t.role, title: ROLE_LABELS[t.role], leadershipStatus: 'current', status: 'active' });
  // Outgoing leader becomes read-only alumni: institutional knowledge stays with the society.
  if (out) await memberships.put({ ...out, role: 'member', title: 'Alumni', leadershipStatus: 'current', status: 'alumni' });
  const done = { ...t, status: 'completed', completedAt: nowIso() };
  await repos.transitions.put(org.id, done);
  return done;
}
