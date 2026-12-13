import bcrypt from 'bcryptjs';
import { getStore } from '../db/index.js';
import { memberships, orgs, users } from '../db/identityRepository.js';
import { repos } from '../db/orgRepository.js';
import { newId, nowIso } from '../lib/ids.js';
import { ROLE_LABELS } from '../security/permissions.js';
import { ingestDocument } from '../modules/documents/documents.service.js';
import { AURORA_DOCUMENTS, ORION_DOCUMENTS } from './documents.js';
import { AURORA_MEMBERS, DEMO_PASSWORD, ENGAGEMENTS, EVENTS, ORION_MEMBERS, TEMPLATES, VENDORS } from './demoData.js';

const day = 864e5;
const isoDate = (offsetDays) => new Date(Date.now() + offsetDays * day).toISOString().slice(0, 10);
const isoTs = (offsetDays) => new Date(Date.now() + offsetDays * day).toISOString();

async function createUsers(list, passwordHash) {
  const out = {};
  for (const m of list) {
    const user = { id: newId('usr'), name: m.name, email: m.email, passwordHash, createdAt: isoTs(-400) };
    await users.create(user);
    out[m.key] = user;
  }
  return out;
}

async function createOrg(org, members, people) {
  await orgs.put(org);
  for (const m of members) {
    await memberships.put({
      orgId: org.id,
      userId: people[m.key].id,
      role: m.role,
      title: ROLE_LABELS[m.role],
      status: 'active',
      leadershipStatus: m.leadershipStatus,
      joinedAt: isoTs(-380),
    });
  }
}

async function ingestAll(org, uploader, docs) {
  const map = {};
  for (const d of docs) {
    const doc = await ingestDocument({
      org,
      user: uploader,
      membership: null, // system seed
      file: { originalname: d.file, mimetype: 'text/markdown', buffer: Buffer.from(d.content, 'utf8') },
      meta: { title: d.title, category: d.category, visibility: d.visibility, year: d.year, tags: d.tags },
    });
    map[d.file] = { ...doc, eventKey: d.eventKey };
  }
  return map;
}

/**
 * Seeds two fictional societies:
 *  - Aurora Society (main demo tenant, full dataset)
 *  - Orion Robotics Club (second tenant used to prove isolation)
 */
export async function seedDemo({ reset = false } = {}) {
  const store = getStore();
  if (reset) await store.clear();
  if (await users.getByEmail(AURORA_MEMBERS[0].email)) return { skipped: true };

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const people = await createUsers([...AURORA_MEMBERS, ...ORION_MEMBERS], passwordHash);

  const aurora = {
    id: newId('org'),
    slug: 'aurora-society',
    name: 'Aurora Society',
    university: 'Meridian Institute of Technology',
    description: 'The tech & cultural society behind Spectra, the annual fest, and HackNova, the 24-hour hackathon.',
    category: 'cultural',
    academicYear: '2026-27',
    settings: { defaultDocumentVisibility: 'all', aiAnswersRequireCitations: true, handoverDeadlineDays: 30 },
    createdBy: people.arjun.id,
    createdAt: isoTs(-900),
  };
  const orion = {
    id: newId('org'),
    slug: 'orion-robotics',
    name: 'Orion Robotics Club',
    university: 'Meridian Institute of Technology',
    description: 'Robotics club running RoboWars.',
    category: 'technical',
    academicYear: '2026-27',
    settings: { defaultDocumentVisibility: 'all', aiAnswersRequireCitations: true, handoverDeadlineDays: 30 },
    createdBy: people.vikram.id,
    createdAt: isoTs(-700),
  };
  await createOrg(aurora, AURORA_MEMBERS, people);
  await createOrg(orion, ORION_MEMBERS, people);

  // Vendors & engagements
  const vendorIds = {};
  for (const v of VENDORS) {
    const { key, ...rest } = v;
    const id = newId('ven');
    vendorIds[key] = id;
    await repos.vendors.put(aurora.id, { id, orgId: aurora.id, contractEnd: null, website: '', ...rest, createdBy: people.arjun.id, createdAt: isoTs(-600) });
  }

  // Events
  const eventIds = {};
  for (const e of EVENTS) {
    const { key, vendorKeys, budget, lessons, ...rest } = e;
    const id = newId('evt');
    eventIds[key] = id;
    await repos.events.put(aurora.id, {
      id,
      orgId: aurora.id,
      ...rest,
      budget: { lines: budget.map(([item, planned, actual]) => ({ item, planned, actual })) },
      lessons: lessons.map(([type, text]) => ({ type, text })),
      vendorIds: vendorKeys.map((k) => vendorIds[k]),
      reportDocumentId: null,
      createdBy: people.sara.id,
      createdAt: isoTs(-500),
    });
  }
  for (const [vk, ek, eventName, date, kind, amount, description, outcome, rating] of ENGAGEMENTS) {
    await repos.engagements.put(aurora.id, {
      id: newId('eng'),
      orgId: aurora.id,
      vendorId: vendorIds[vk],
      eventId: eventIds[ek] || null,
      eventName,
      date,
      kind,
      amount,
      description,
      outcome,
      rating,
      createdBy: people.sara.id,
      createdAt: `${date}T12:00:00.000Z`,
    });
  }
  for (const t of TEMPLATES) {
    await repos.templates.put(aurora.id, {
      id: newId('tpl'),
      orgId: aurora.id,
      name: t.name,
      type: t.type,
      description: t.description,
      leadTimeWeeks: t.leadTimeWeeks,
      steps: t.steps.map(([weeksBefore, task]) => ({ weeksBefore, task })),
      budgetLines: t.budgetLines.map(([item, planned]) => ({ item, planned })),
      createdBy: people.sara.id,
      createdAt: isoTs(-200),
    });
  }

  // Documents (real ingestion pipeline: validate → extract → categorize → chunk → index)
  const docs = await ingestAll(aurora, people.arjun, AURORA_DOCUMENTS);
  await ingestAll(orion, people.vikram, ORION_DOCUMENTS);
  for (const d of Object.values(docs)) {
    if (!d.eventKey) continue;
    const ev = await repos.events.get(aurora.id, eventIds[d.eventKey]);
    await repos.events.put(aurora.id, { ...ev, reportDocumentId: d.id });
  }

  // Leadership transitions
  const presT = { id: newId('trn'), orgId: aurora.id, role: 'president', outgoingUserId: people.arjun.id, incomingUserId: people.riya.id, handoverDate: isoDate(33), notes: 'Handover before Spectra 2027 planning kicks off.', status: 'in_progress', createdBy: people.arjun.id, createdAt: isoTs(-40) };
  const treasT = { id: newId('trn'), orgId: aurora.id, role: 'treasurer', outgoingUserId: people.ananya.id, incomingUserId: people.dev.id, handoverDate: isoDate(18), notes: 'Signatory change must be filed with accounts office.', status: 'in_progress', createdBy: people.arjun.id, createdAt: isoTs(-35) };
  await repos.transitions.put(aurora.id, presT);
  await repos.transitions.put(aurora.id, treasT);

  // Handover checklists
  const mkList = async (list, tasks) => {
    await repos.checklists.put(aurora.id, list);
    let order = 0;
    for (const [title, category, priority, status, assignee, dueOffset, completedOffset, source] of tasks) {
      await repos.tasks.put(aurora.id, {
        id: newId('tsk'),
        orgId: aurora.id,
        checklistId: list.id,
        title,
        description: '',
        category,
        priority,
        status,
        order: order++,
        assigneeId: assignee ? people[assignee].id : null,
        dueDate: dueOffset === null ? null : isoDate(dueOffset),
        completedAt: completedOffset === null ? null : isoTs(completedOffset),
        completedBy: completedOffset === null ? null : people[assignee || 'arjun'].id,
        source: source || null,
        createdAt: isoTs(-40),
      });
    }
  };
  await mkList(
    { id: newId('chk'), orgId: aurora.id, title: 'President handover: Arjun → Riya', role: 'president', outgoingUserId: people.arjun.id, incomingUserId: people.riya.id, transitionId: presT.id, dueDate: isoDate(33), aiGenerated: false, createdBy: people.arjun.id, createdAt: isoTs(-40) },
    [
      ['Walk through the society constitution and code of conduct with the incoming President', 'knowledge', 'high', 'done', 'arjun', -30, -33],
      ['Introduce incoming President to faculty advisor and student affairs office', 'admin', 'high', 'done', 'arjun', -14, -18],
      ["Share last year's goals, outcomes and unfinished initiatives", 'knowledge', 'medium', 'done', 'arjun', -5, -6],
      ['Transfer admin access to society email, social media and drive (rotate credentials)', 'access', 'high', 'in_progress', 'arjun', 7, null],
      ['Joint renewal call with Novabyte Technologies (agreement ends 31 Jan 2027)', 'vendors', 'high', 'todo', 'arjun', 20, null, { title: 'Sponsorship Playbook & Sponsor History', type: 'document' }],
      ['Review annual calendar and confirm Spectra 2027 dates', 'events', 'medium', 'todo', null, 10, null],
    ],
  );
  await mkList(
    { id: newId('chk'), orgId: aurora.id, title: 'Treasurer handover: Ananya → Dev', role: 'treasurer', outgoingUserId: people.ananya.id, incomingUserId: people.dev.id, transitionId: treasT.id, dueDate: isoDate(18), aiGenerated: false, createdBy: people.arjun.id, createdAt: isoTs(-35) },
    [
      ['Reconcile society account balance and hand over ledger', 'finance', 'high', 'done', 'ananya', -20, -24],
      ['Transfer signatory authority with the college accounts office', 'access', 'high', 'in_progress', 'ananya', 12, null],
      ['Follow up on CloudCrate ₹25,000 receivable', 'finance', 'high', 'todo', 'ananya', -8, null],
      ['Walk through reimbursement policy and pending claims', 'finance', 'medium', 'todo', 'dev', 6, null],
      ['Share last year\'s event budgets and actuals', 'finance', 'medium', 'done', 'ananya', -10, -12],
    ],
  );

  // A little audit history for the activity feed
  const audits = [
    [-12, 'document.uploaded', people.sara, 'Event Execution Playbook (SOP) (leadership)'],
    [-6, 'handover.task_assigned', people.arjun, 'Walk through reimbursement policy → Dev Malhotra'],
    [-3, 'vendor.updated', people.sara, 'Pulsewave Productions: notes'],
    [-1, 'member.role_changed', people.arjun, 'Dev Malhotra marked incoming Treasurer'],
  ];
  for (const [off, action, actor, summary] of audits) {
    const createdAt = isoTs(off);
    await repos.audit.put(aurora.id, { id: newId('aud'), orgId: aurora.id, action, actorId: actor.id, actorName: actor.name, summary, createdAt });
  }

  store.flush?.();
  return { skipped: false, orgId: aurora.id, secondOrgId: orion.id, users: Object.keys(people).length, documents: Object.keys(docs).length, createdAt: nowIso() };
}
