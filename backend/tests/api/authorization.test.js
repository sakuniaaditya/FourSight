import { beforeAll, describe, expect, it } from 'vitest';
import { setupApp, EMAILS } from '../helpers.js';

let ctx;
let base;
beforeAll(async () => {
  ctx = await setupApp();
  base = `/api/orgs/${ctx.auroraId}`;
});

describe('role-based authorization (server-side)', () => {
  it('members cannot upload, delete documents or manage vendors', async () => {
    const neel = await ctx.as(EMAILS.neel);
    const up = await neel.post(`${base}/documents`).attach('file', Buffer.from('some notes for the society'), 'notes.txt');
    expect(up.status).toBe(403);
    const v = await neel.post(`${base}/vendors`).send({ name: 'Rogue Vendor', type: 'vendor', category: 'other' });
    expect(v.status).toBe(403);
    const audit = await neel.get(`${base}/audit`);
    expect(audit.status).toBe(403);
  });

  it('members can read vendors and ask the AI', async () => {
    const neel = await ctx.as(EMAILS.neel);
    expect((await neel.get(`${base}/vendors`)).status).toBe(200);
    expect((await neel.post(`${base}/ai/ask`).send({ question: 'What is the reimbursement process?' })).status).toBe(200);
  });

  it('secretary cannot escalate anyone to President (privilege escalation)', async () => {
    const kabir = await ctx.as(EMAILS.kabir);
    const members = (await kabir.get(`${base}/members`)).body.members;
    const neel = members.find((m) => m.email === EMAILS.neel);
    const res = await kabir.patch(`${base}/members/${neel.userId}`).send({ role: 'president' });
    expect(res.status).toBe(403);
    const ok = await kabir.patch(`${base}/members/${neel.userId}`).send({ role: 'event_lead' });
    expect(ok.status).toBe(200);
  });

  it('only the President can start leadership transitions', async () => {
    const riya = await ctx.as(EMAILS.riya);
    const res = await riya.post(`${base}/transitions`).send({ role: 'secretary', outgoingUserId: 'usr_a', incomingUserId: 'usr_b', handoverDate: '2027-01-01' });
    expect(res.status).toBe(403);
  });

  it('ordinary members cannot see event budget lines; finance roles can', async () => {
    const meera = await ctx.as(EMAILS.meera);
    const ev = (await meera.get(`${base}/events`)).body.items[0];
    expect(ev.budget).toBeNull();
    expect(ev.budgetRestricted).toBe(true);
    const ananya = await ctx.as(EMAILS.ananya);
    const ev2 = (await ananya.get(`${base}/events`)).body.items[0];
    expect(ev2.budget.lines.length).toBeGreaterThan(0);
  });

  it('members can only update the status of their own handover tasks', async () => {
    const dev = await ctx.as(EMAILS.dev);
    const lists = (await dev.get(`${base}/handover/checklists`)).body.items;
    const treasurer = (await dev.get(`${base}/handover/checklists/${lists.find((l) => l.role === 'treasurer').id}`)).body;
    const mine = treasurer.tasks.find((t) => t.assigneeName === 'Dev Malhotra');
    const notMine = treasurer.tasks.find((t) => t.assigneeName === 'Ananya Iyer');
    expect((await dev.patch(`${base}/handover/checklists/${treasurer.id}/tasks/${mine.id}`).send({ status: 'in_progress' })).status).toBe(200);
    expect((await dev.patch(`${base}/handover/checklists/${treasurer.id}/tasks/${notMine.id}`).send({ status: 'done' })).status).toBe(403);
    expect((await dev.patch(`${base}/handover/checklists/${treasurer.id}/tasks/${mine.id}`).send({ title: 'Renamed by member' })).status).toBe(403);
  });

  it('cannot remove the last President', async () => {
    const arjun = await ctx.as(EMAILS.arjun);
    const members = (await arjun.get(`${base}/members`)).body.members;
    const me = members.find((m) => m.email === EMAILS.arjun);
    const res = await arjun.patch(`${base}/members/${me.userId}`).send({ role: 'member' });
    expect(res.status).toBe(400);
  });

  it('validates input and strips unknown fields', async () => {
    const sara = await ctx.as(EMAILS.sara);
    const bad = await sara.post(`${base}/vendors`).send({ name: 'X', type: 'alien', category: 'other' });
    expect(bad.status).toBe(400);
    const ok = await sara.post(`${base}/vendors`).send({ name: 'Bright Tents', type: 'vendor', category: 'decor', orgId: ctx.orionId, isAdmin: true });
    expect(ok.status).toBe(201);
    expect(ok.body.orgId).toBe(ctx.auroraId);
    expect(ok.body).not.toHaveProperty('isAdmin');
  });
});
