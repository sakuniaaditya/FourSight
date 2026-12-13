import * as service from './organizations.service.js';
import { recordAudit, listAudit } from '../audit/audit.service.js';
import { paginationSchema } from '../../lib/pagination.js';

export async function create(req, res) {
  const org = await service.createOrg(req.user, req.body);
  await recordAudit(req, 'org.created', { targetType: 'organization', targetId: org.id, summary: org.name, meta: { orgId: org.id } });
  res.status(201).json(org);
}

export const get = async (req, res) => res.json({ ...req.org, myRole: req.membership.role, permissions: req.permissions });

export async function update(req, res) {
  const org = await service.updateOrg(req.org, req.body);
  await recordAudit(req, 'org.updated', { targetType: 'organization', targetId: org.id, summary: Object.keys(req.body).join(', ') });
  res.json(org);
}

export const listMembers = async (req, res) => res.json(await service.listMembers(req.org.id));

export async function addMember(req, res) {
  const result = await service.addMember(req.org, req.membership, req.body);
  await recordAudit(req, 'member.added', { targetType: 'member', targetId: req.body.email, summary: `${req.body.email} as ${req.body.role}` });
  res.status(201).json(result);
}

export async function updateMember(req, res) {
  const m = await service.updateMember(req.org, req.membership, req.params.userId, req.body);
  await recordAudit(req, 'member.role_changed', { targetType: 'member', targetId: req.params.userId, summary: JSON.stringify(req.body) });
  res.json(m);
}

export async function removeMember(req, res) {
  await service.removeMember(req.org, req.membership, req.params.userId);
  await recordAudit(req, 'member.removed', { targetType: 'member', targetId: req.params.userId });
  res.status(204).end();
}

export async function removeInvite(req, res) {
  await service.removeInvite(req.org, req.params.email);
  res.status(204).end();
}

export const listTransitions = async (req, res) => res.json({ items: await service.listTransitions(req.org.id) });

export async function createTransition(req, res) {
  const t = await service.createTransition(req.org, req.user.id, req.body);
  await recordAudit(req, 'transition.created', { targetType: 'transition', targetId: t.id, summary: t.role });
  res.status(201).json(t);
}

export async function completeTransition(req, res) {
  const t = await service.completeTransition(req.org, req.params.transitionId);
  await recordAudit(req, 'transition.completed', { targetType: 'transition', targetId: t.id, summary: t.role });
  res.json(t);
}

export async function audit(req, res) {
  const q = paginationSchema.parse(req.query);
  res.json(await listAudit(req.org.id, { ...q, action: req.query.action?.toString() }));
}
