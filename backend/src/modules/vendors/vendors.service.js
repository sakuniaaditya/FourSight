import { repos } from '../../db/orgRepository.js';
import { notFound } from '../../lib/errors.js';
import { newId, nowIso } from '../../lib/ids.js';
import { matchesText, paginate } from '../../lib/pagination.js';

function summarizeEngagements(engs) {
  const sorted = [...engs].sort((a, b) => b.date.localeCompare(a.date));
  return {
    engagementCount: engs.length,
    totalValue: engs.reduce((s, e) => s + (e.amount || 0), 0),
    lastEngagedAt: sorted[0]?.date || null,
    lastEventName: sorted[0]?.eventName || null,
  };
}

export async function listVendors(orgId, query) {
  const [vendors, engs] = await Promise.all([repos.vendors.list(orgId), repos.engagements.list(orgId)]);
  let items = vendors
    .map((v) => ({ ...v, ...summarizeEngagements(engs.filter((e) => e.vendorId === v.id)) }))
    .filter((v) => !query.type || v.type === query.type)
    .filter((v) => !query.category || v.category === query.category)
    .filter((v) => !query.status || v.status === query.status)
    .filter((v) => matchesText([v.name, v.contactName, v.notes, v.category, ...(v.services || []), ...(v.tags || [])], query.q));
  const sorters = {
    name: (a, b) => a.name.localeCompare(b.name),
    recent: (a, b) => (b.lastEngagedAt || '').localeCompare(a.lastEngagedAt || ''),
    rating: (a, b) => (b.rating || 0) - (a.rating || 0),
    spend: (a, b) => b.totalValue - a.totalValue,
  };
  items = items.sort(sorters[query.sort]);
  return paginate(items, query);
}

export async function getVendor(orgId, id) {
  const v = await repos.vendors.get(orgId, id);
  if (!v) throw notFound('Vendor');
  const engagements = (await repos.engagements.list(orgId, `${id}#`)).sort((a, b) => b.date.localeCompare(a.date));
  return { ...v, ...summarizeEngagements(engagements), engagements };
}

export async function createVendor(orgId, userId, input) {
  const v = { id: newId('ven'), orgId, ...input, createdBy: userId, createdAt: nowIso() };
  return repos.vendors.put(orgId, v);
}

export async function updateVendor(orgId, id, patch) {
  const v = await repos.vendors.get(orgId, id);
  if (!v) throw notFound('Vendor');
  return repos.vendors.put(orgId, { ...v, ...patch, updatedAt: nowIso() });
}

export async function deleteVendor(orgId, id) {
  const v = await repos.vendors.get(orgId, id);
  if (!v) throw notFound('Vendor');
  for (const e of await repos.engagements.list(orgId, `${id}#`)) await repos.engagements.remove(orgId, e);
  await repos.vendors.remove(orgId, v);
  return v;
}

export async function addEngagement(orgId, vendorId, userId, input) {
  if (!(await repos.vendors.get(orgId, vendorId))) throw notFound('Vendor');
  if (input.eventId && !(await repos.events.get(orgId, input.eventId))) input.eventId = null;
  const e = { id: newId('eng'), orgId, vendorId, ...input, createdBy: userId, createdAt: nowIso() };
  return repos.engagements.put(orgId, e);
}

export async function deleteEngagement(orgId, vendorId, engagementId) {
  const e = await repos.engagements.getBySk(orgId, `ENGAGEMENT#${vendorId}#${engagementId}`);
  if (!e) throw notFound('Engagement');
  await repos.engagements.remove(orgId, e);
}

export async function vendorStats(orgId) {
  const [vendors, engs] = await Promise.all([repos.vendors.list(orgId), repos.engagements.list(orgId)]);
  const byCategory = {};
  for (const v of vendors) byCategory[v.category] = (byCategory[v.category] || 0) + 1;
  const byYear = {};
  for (const e of engs) {
    const y = e.date.slice(0, 4);
    byYear[y] ??= { year: y, sponsorship: 0, service: 0 };
    byYear[y][e.kind] += e.amount || 0;
  }
  return {
    vendors: vendors.filter((v) => v.type === 'vendor').length,
    sponsors: vendors.filter((v) => v.type === 'sponsor').length,
    active: vendors.filter((v) => v.status === 'active').length,
    engagements: engs.length,
    sponsorshipTotal: engs.filter((e) => e.kind === 'sponsorship').reduce((s, e) => s + e.amount, 0),
    serviceSpendTotal: engs.filter((e) => e.kind === 'service').reduce((s, e) => s + e.amount, 0),
    byCategory,
    byYear: Object.values(byYear).sort((a, b) => a.year.localeCompare(b.year)),
  };
}
