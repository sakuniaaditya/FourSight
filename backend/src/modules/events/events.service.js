import { repos } from '../../db/orgRepository.js';
import { notFound } from '../../lib/errors.js';
import { newId, nowIso } from '../../lib/ids.js';
import { matchesText, paginate } from '../../lib/pagination.js';
import { can, canViewDocument } from '../../security/permissions.js';

const totals = (lines = []) => ({
  planned: lines.reduce((s, l) => s + (l.planned || 0), 0),
  actual: lines.reduce((s, l) => s + (l.actual || 0), 0),
});

/** Budgets are financial data: only roles with events:budget:read see line items. */
function shape(event, membership) {
  const t = totals(event.budget?.lines);
  if (can(membership, 'events:budget:read')) return { ...event, budget: { ...event.budget, ...t } };
  // eslint-disable-next-line no-unused-vars
  const { budget, ...rest } = event;
  return { ...rest, budget: null, budgetRestricted: true };
}

export async function listEvents(orgId, membership, query) {
  const items = (await repos.events.list(orgId))
    .filter((e) => !query.type || e.type === query.type)
    .filter((e) => !query.status || e.status === query.status)
    .filter((e) => matchesText([e.name, e.summary, e.venue, e.edition], query.q))
    .sort((a, b) => b.startDate.localeCompare(a.startDate))
    .map((e) => shape(e, membership));
  return paginate(items, query);
}

export async function getEvent(orgId, membership, id) {
  const e = await repos.events.get(orgId, id);
  if (!e) throw notFound('Event');
  const vendors = [];
  for (const vid of e.vendorIds || []) {
    const v = await repos.vendors.get(orgId, vid);
    if (v) vendors.push({ id: v.id, name: v.name, category: v.category, type: v.type });
  }
  let report = null;
  if (e.reportDocumentId) {
    const d = await repos.documents.get(orgId, e.reportDocumentId);
    if (d && canViewDocument(membership, d)) report = { id: d.id, title: d.title };
  }
  return { ...shape(e, membership), vendors, report };
}

export async function createEvent(orgId, userId, input) {
  return repos.events.put(orgId, { id: newId('evt'), orgId, ...input, createdBy: userId, createdAt: nowIso() });
}

export async function updateEvent(orgId, id, patch) {
  const e = await repos.events.get(orgId, id);
  if (!e) throw notFound('Event');
  return repos.events.put(orgId, { ...e, ...patch, updatedAt: nowIso() });
}

export async function deleteEvent(orgId, id) {
  const e = await repos.events.get(orgId, id);
  if (!e) throw notFound('Event');
  await repos.events.remove(orgId, e);
  return e;
}

export async function listTemplates(orgId) {
  return (await repos.templates.list(orgId)).sort((a, b) => a.name.localeCompare(b.name));
}

export async function createTemplate(orgId, userId, input) {
  return repos.templates.put(orgId, { id: newId('tpl'), orgId, ...input, createdBy: userId, createdAt: nowIso() });
}

/** Turn a completed event into a reusable template (procedures → steps, actuals → budget). */
export async function templateFromEvent(orgId, userId, eventId) {
  const e = await repos.events.get(orgId, eventId);
  if (!e) throw notFound('Event');
  const n = e.procedures?.length || 0;
  return createTemplate(orgId, userId, {
    name: `${e.name} playbook`,
    type: e.type,
    description: `Generated from ${e.name}${e.edition ? ` (${e.edition})` : ''}. Lessons: ${(e.lessons || [])
      .filter((l) => l.type === 'improve')
      .map((l) => l.text)
      .slice(0, 3)
      .join(' ')}`.slice(0, 2000),
    leadTimeWeeks: 8,
    steps: (e.procedures || []).map((task, i) => ({ weeksBefore: Math.max(0, Math.round(8 - (i * 8) / Math.max(1, n))), task })),
    budgetLines: (e.budget?.lines || []).map((l) => ({ item: l.item, planned: l.actual || l.planned })),
    basedOnEventId: e.id,
  });
}

export async function instantiateTemplate(orgId, userId, templateId, { name, startDate }) {
  const t = await repos.templates.get(orgId, templateId);
  if (!t) throw notFound('Template');
  return createEvent(orgId, userId, {
    name,
    edition: '',
    type: t.type,
    status: 'planned',
    startDate,
    venue: '',
    attendance: null,
    leadRole: 'event_lead',
    summary: t.description,
    budget: { lines: t.budgetLines.map((l) => ({ ...l, actual: 0 })) },
    procedures: t.steps.map((s) => `T-${s.weeksBefore}w: ${s.task}`),
    lessons: [],
    vendorIds: [],
    templateId: t.id,
  });
}
