import { memberships, users } from '../../db/identityRepository.js';
import { repos } from '../../db/orgRepository.js';
import { canViewDocument, ROLE_LABELS } from '../../security/permissions.js';
import { detectMissingInformation } from '../handover/handover.service.js';

const REQUIRED_CATEGORIES = ['event_report', 'budget', 'policy', 'procedure', 'vendor', 'sponsorship', 'handover', 'meeting_minutes'];
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

function weekKey(d) {
  const date = new Date(d);
  const day = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - day);
  return date.toISOString().slice(0, 10);
}

export async function overview(org, membership) {
  const orgId = org.id;
  const [allDocs, tasks, lists, vendors, engs, events, ms, audit, transitions] = await Promise.all([
    repos.documents.list(orgId),
    repos.tasks.list(orgId),
    repos.checklists.list(orgId),
    repos.vendors.list(orgId),
    repos.engagements.list(orgId),
    repos.events.list(orgId),
    memberships.listForOrg(orgId),
    repos.audit.list(orgId),
    repos.transitions.list(orgId),
  ]);
  const docs = allDocs.filter((d) => canViewDocument(membership, d));
  const today = new Date().toISOString().slice(0, 10);

  // Handover
  const done = tasks.filter((t) => t.status === 'done');
  const statusDist = ['todo', 'in_progress', 'blocked', 'done'].map((s) => ({ status: s, count: tasks.filter((t) => t.status === s).length }));
  const byRole = lists.map((l) => {
    const ts = tasks.filter((t) => t.checklistId === l.id);
    return { role: ROLE_LABELS[l.role], checklistId: l.id, total: ts.length, done: ts.filter((t) => t.status === 'done').length, percent: pct(ts.filter((t) => t.status === 'done').length, ts.length) };
  });
  const weeks = [];
  for (let i = 7; i >= 0; i--) weeks.push(weekKey(Date.now() - i * 7 * 864e5));
  const completionTrend = weeks.map((w) => ({
    week: w,
    completed: done.filter((t) => t.completedAt && weekKey(t.completedAt) === w).length,
  }));
  let cumulative = done.filter((t) => t.completedAt && weekKey(t.completedAt) < weeks[0]).length;
  for (const w of completionTrend) {
    cumulative += w.completed;
    w.cumulative = cumulative;
  }

  // Pending responsibilities
  const names = new Map();
  for (const m of ms) names.set(m.userId, (await users.getById(m.userId))?.name);
  const pending = tasks
    .filter((t) => t.status !== 'done')
    .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
    .slice(0, 8)
    .map((t) => ({
      id: t.id,
      checklistId: t.checklistId,
      title: t.title,
      priority: t.priority,
      status: t.status,
      dueDate: t.dueDate,
      overdue: !!t.dueDate && t.dueDate < today,
      assigneeName: names.get(t.assigneeId) || null,
      role: ROLE_LABELS[lists.find((l) => l.id === t.checklistId)?.role] || null,
    }));

  // Knowledge coverage
  const coveredCats = REQUIRED_CATEGORIES.filter((c) => docs.some((d) => d.category === c));
  const completedEvents = events.filter((e) => e.status === 'completed');
  const eventsWithReports = completedEvents.filter((e) => e.reportDocumentId).length;
  const eventsWithLessons = completedEvents.filter((e) => e.lessons?.length).length;
  const vendorsWithContacts = vendors.filter((v) => v.contactEmail || v.contactPhone).length;
  const byCategory = {};
  for (const d of docs) byCategory[d.category] = (byCategory[d.category] || 0) + 1;
  const byYear = {};
  for (const d of docs) byYear[d.year] = (byYear[d.year] || 0) + 1;

  const coverage = {
    categoryCoverage: pct(coveredCats.length, REQUIRED_CATEGORIES.length),
    eventReportCoverage: pct(eventsWithReports, completedEvents.length),
    lessonsCoverage: pct(eventsWithLessons, completedEvents.length),
    vendorContactCoverage: pct(vendorsWithContacts, vendors.length),
    handoverCompletion: pct(done.length, tasks.length),
  };
  // Knowledge retention score: weighted composite of how much institutional memory is captured.
  const retentionScore = Math.round(
    coverage.categoryCoverage * 0.25 +
      coverage.eventReportCoverage * 0.2 +
      coverage.lessonsCoverage * 0.15 +
      coverage.vendorContactCoverage * 0.15 +
      coverage.handoverCompletion * 0.25,
  );

  // Vendor engagement
  const vendorYear = {};
  for (const e of engs) {
    const y = e.date.slice(0, 4);
    vendorYear[y] ??= { year: y, sponsorship: 0, service: 0, count: 0 };
    vendorYear[y][e.kind] += e.amount || 0;
    vendorYear[y].count += 1;
  }
  const topVendors = vendors
    .map((v) => {
      const es = engs.filter((e) => e.vendorId === v.id);
      return { id: v.id, name: v.name, type: v.type, engagements: es.length, value: es.reduce((s, e) => s + e.amount, 0) };
    })
    .sort((a, b) => b.engagements - a.engagements || b.value - a.value)
    .slice(0, 6);

  const aiQueries = audit.filter((a) => a.action === 'ai.query');
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
  const missing = await detectMissingInformation(org);
  const activeTransitions = transitions.filter((t) => t.status === 'in_progress');

  return {
    headline: {
      retentionScore,
      handoverPercent: coverage.handoverCompletion,
      documents: docs.length,
      vendors: vendors.filter((v) => v.type === 'vendor').length,
      sponsors: vendors.filter((v) => v.type === 'sponsor').length,
      pendingTasks: tasks.filter((t) => t.status !== 'done').length,
      overdueTasks: tasks.filter((t) => t.status !== 'done' && t.dueDate && t.dueDate < today).length,
      members: ms.length,
      events: events.length,
      aiQueries: aiQueries.length,
      aiQueriesThisWeek: aiQueries.filter((a) => a.createdAt >= weekAgo).length,
      missingInfo: missing.length,
      activeTransitions: activeTransitions.length,
    },
    handover: { statusDist, byRole, completionTrend },
    pending,
    coverage,
    documents: {
      byCategory: Object.entries(byCategory).map(([category, count]) => ({ category, count })),
      byYear: Object.entries(byYear).map(([year, count]) => ({ year, count })).sort((a, b) => a.year - b.year),
      totalWords: docs.reduce((s, d) => s + (d.wordCount || 0), 0),
      missingCategories: REQUIRED_CATEGORIES.filter((c) => !coveredCats.includes(c)),
    },
    vendors: { byYear: Object.values(vendorYear).sort((a, b) => a.year.localeCompare(b.year)), top: topVendors },
    missing: missing.slice(0, 6),
    recentActivity: audit
      .slice(-8)
      .reverse()
      .map((a) => ({ id: a.id, action: a.action, actorName: a.actorName, summary: a.summary, createdAt: a.createdAt })),
  };
}
