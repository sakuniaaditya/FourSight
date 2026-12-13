import { beforeAll, describe, expect, it } from 'vitest';
import { setupApp, EMAILS } from '../helpers.js';

let ctx;
let base;
beforeAll(async () => {
  ctx = await setupApp();
  base = `/api/orgs/${ctx.auroraId}`;
});

describe('handover management', () => {
  it('generates role-specific suggestions grounded in historical documents', async () => {
    const riya = await ctx.as(EMAILS.riya);
    const res = await riya.post(`${base}/handover/generate`).send({ role: 'event_lead' });
    expect(res.status).toBe(200);
    expect(res.body.suggestions.length).toBeGreaterThan(5);
    const fromDocs = res.body.suggestions.filter((s) => s.source?.type === 'document');
    expect(fromDocs.length).toBeGreaterThan(0);
    expect(res.body.suggestions.some((s) => /Pulsewave|Saffron/.test(s.title))).toBe(true);
  });

  it('creates a checklist, assigns tasks and tracks progress', async () => {
    const riya = await ctx.as(EMAILS.riya);
    const members = (await riya.get(`${base}/members`)).body.members;
    const sara = members.find((m) => m.email === EMAILS.sara);
    const create = await riya.post(`${base}/handover/checklists`).send({
      title: 'Event Lead handover',
      role: 'event_lead',
      dueDate: '2027-01-20',
      aiGenerated: true,
      tasks: [
        { title: 'Introduce incoming lead to Pulsewave', category: 'vendors', priority: 'high', assigneeId: sara.userId },
        { title: 'Share run-of-show templates', category: 'events' },
      ],
    });
    expect(create.status).toBe(201);
    expect(create.body.progress).toMatchObject({ total: 2, done: 0, percent: 0, unassigned: 1 });

    const t = create.body.tasks[1];
    const assign = await riya.patch(`${base}/handover/checklists/${create.body.id}/tasks/${t.id}`).send({ assigneeId: sara.userId, dueDate: '2027-01-10' });
    expect(assign.status).toBe(200);
    const done = await riya.patch(`${base}/handover/checklists/${create.body.id}/tasks/${t.id}`).send({ status: 'done' });
    expect(done.body.completedAt).toBeTruthy();
    const detail = await riya.get(`${base}/handover/checklists/${create.body.id}`);
    expect(detail.body.progress.percent).toBe(50);
  });

  it('detects missing handover information', async () => {
    const riya = await ctx.as(EMAILS.riya);
    const res = await riya.get(`${base}/handover/missing`);
    const msgs = res.body.items.map((i) => i.message).join('\n');
    expect(msgs).toMatch(/overdue/);
    expect(msgs).toMatch(/Metro Wheels Travels has no contact details/);
    expect(msgs).toMatch(/Freshers Welcome.*no (lessons|post-event report)/);
  });
});

describe('vendor & sponsor vault', () => {
  it('searches and filters sponsors', async () => {
    const riya = await ctx.as(EMAILS.riya);
    const res = await riya.get(`${base}/vendors?type=sponsor&q=novabyte`);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0]).toMatchObject({ name: 'Novabyte Technologies', engagementCount: 3, totalValue: 575000 });
  });

  it('returns full engagement history for a sponsor', async () => {
    const riya = await ctx.as(EMAILS.riya);
    const list = (await riya.get(`${base}/vendors?q=novabyte`)).body.items;
    const v = await riya.get(`${base}/vendors/${list[0].id}`);
    expect(v.body.engagements.map((e) => e.eventName)).toEqual(['HackNova 2026', 'Spectra 2026', 'Spectra 2025']);
    expect(v.body.contactName).toBe('Priya Nair');
  });

  it('supports CRUD and engagement logging, with audit trail', async () => {
    const sara = await ctx.as(EMAILS.sara);
    const created = await sara.post(`${base}/vendors`).send({ name: 'Stagecraft Rentals', type: 'vendor', category: 'sound_lighting', contactEmail: 'hi@stagecraft.example', services: ['Truss'] });
    expect(created.status).toBe(201);
    const eng = await sara.post(`${base}/vendors/${created.body.id}/engagements`).send({ eventName: 'Spectra 2027', date: '2027-02-19', kind: 'service', amount: 12000 });
    expect(eng.status).toBe(201);
    const patched = await sara.patch(`${base}/vendors/${created.body.id}`).send({ rating: 4 });
    expect(patched.body.rating).toBe(4);
    expect((await sara.delete(`${base}/vendors/${created.body.id}`)).status).toBe(403); // event lead cannot delete
    const ananya = await ctx.as(EMAILS.ananya);
    expect((await ananya.delete(`${base}/vendors/${created.body.id}`)).status).toBe(204);
    const arjun = await ctx.as(EMAILS.arjun);
    const audit = (await arjun.get(`${base}/audit?action=vendor.deleted`)).body.items;
    expect(audit[0].summary).toBe('Stagecraft Rentals');
  });

  it('paginates vendor results', async () => {
    const riya = await ctx.as(EMAILS.riya);
    const res = await riya.get(`${base}/vendors?pageSize=3&page=2`);
    expect(res.body.items).toHaveLength(3);
    expect(res.body.page).toBe(2);
  });
});

describe('events, templates and analytics', () => {
  it('creates a reusable template from an event and plans a new event from it', async () => {
    const sara = await ctx.as(EMAILS.sara);
    const events = (await sara.get(`${base}/events?status=completed`)).body.items;
    const hack = events.find((e) => e.name === 'HackNova');
    const tpl = await sara.post(`${base}/events/${hack.id}/template`);
    expect(tpl.status).toBe(201);
    expect(tpl.body.steps.length).toBeGreaterThan(0);
    const planned = await sara.post(`${base}/events/templates/${tpl.body.id}/instantiate`).send({ name: 'HackNova 2027', startDate: '2027-09-10' });
    expect(planned.status).toBe(201);
    expect(planned.body.status).toBe('planned');
  });

  it('returns analytics overview', async () => {
    const riya = await ctx.as(EMAILS.riya);
    const res = await riya.get(`${base}/analytics/overview`);
    expect(res.status).toBe(200);
    expect(res.body.headline.retentionScore).toBeGreaterThan(0);
    expect(res.body.handover.byRole.length).toBeGreaterThanOrEqual(2);
    expect(res.body.vendors.top[0].name).toBeTruthy();
  });

  it('completes a leadership transition: incoming gains role, outgoing becomes read-only alumni', async () => {
    const arjun = await ctx.as(EMAILS.arjun);
    const transitions = (await arjun.get(`${base}/transitions`)).body.items;
    const treasurer = transitions.find((t) => t.role === 'treasurer');
    const done = await arjun.post(`${base}/transitions/${treasurer.id}/complete`);
    expect(done.status).toBe(200);
    const dev = await ctx.as(EMAILS.dev);
    const me = (await dev.get('/api/auth/me')).body.organizations[0];
    expect(me.role).toBe('treasurer');
    const ananya = await ctx.as(EMAILS.ananya);
    const ananyaMe = (await ananya.get('/api/auth/me')).body.organizations[0];
    expect(ananyaMe.status).toBe('alumni');
    expect((await ananya.post(`${base}/vendors`).send({ name: 'Should Fail', type: 'vendor', category: 'other' })).status).toBe(403);
    expect((await ananya.get(`${base}/vendors`)).status).toBe(200);
  });
});
