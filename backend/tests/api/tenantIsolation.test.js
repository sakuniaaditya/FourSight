import { beforeAll, describe, expect, it } from 'vitest';
import { setupApp, EMAILS } from '../helpers.js';

let ctx;
beforeAll(async () => {
  ctx = await setupApp();
});

describe('organization-level tenant isolation', () => {
  it('a president of another society gets 404 on every Aurora endpoint', async () => {
    const vikram = await ctx.as(EMAILS.vikram);
    const base = `/api/orgs/${ctx.auroraId}`;
    for (const path of ['', '/members', '/documents', '/vendors', '/events', '/handover/checklists', '/analytics/overview', '/audit']) {
      const res = await vikram.get(`${base}${path}`);
      expect(res.status, path).toBe(404);
    }
    const ask = await vikram.post(`${base}/ai/ask`).send({ question: 'Which vendor handled the annual fest?' });
    expect(ask.status).toBe(404);
  });

  it('cannot reach another tenant resource by ID through its own org path', async () => {
    const riya = await ctx.as(EMAILS.riya);
    const vendorId = (await riya.get(`/api/orgs/${ctx.auroraId}/vendors`)).body.items[0].id;
    const docId = (await riya.get(`/api/orgs/${ctx.auroraId}/documents`)).body.items[0].id;
    const vikram = await ctx.as(EMAILS.vikram);
    expect((await vikram.get(`/api/orgs/${ctx.orionId}/vendors/${vendorId}`)).status).toBe(404);
    expect((await vikram.get(`/api/orgs/${ctx.orionId}/documents/${docId}`)).status).toBe(404);
    expect((await vikram.get(`/api/orgs/${ctx.orionId}/documents/${docId}/download`)).status).toBe(404);
    expect((await vikram.delete(`/api/orgs/${ctx.orionId}/vendors/${vendorId}`)).status).toBe(404);
  });

  it('lists only the caller organization data', async () => {
    const vikram = await ctx.as(EMAILS.vikram);
    const docs = (await vikram.get(`/api/orgs/${ctx.orionId}/documents`)).body.items;
    expect(docs.length).toBe(1);
    expect(docs.every((d) => d.orgId === ctx.orionId)).toBe(true);
    const vendors = (await vikram.get(`/api/orgs/${ctx.orionId}/vendors`)).body.items;
    expect(vendors).toHaveLength(0);
  });

  it('AI retrieval never crosses tenants (both directions)', async () => {
    const riya = await ctx.as(EMAILS.riya);
    const a = await riya.post(`/api/orgs/${ctx.auroraId}/ai/ask`).send({ question: 'Who is Zenith Robotics Supplies and what arena did they build?' });
    expect(a.status).toBe(200);
    // The question itself echoes "Zenith"; the answer and sources must not contain Orion data.
    expect(JSON.stringify({ answer: a.body.answer, citations: a.body.citations })).not.toMatch(/Zenith|Omar Siddiqui|RoboWars/);

    const vikram = await ctx.as(EMAILS.vikram);
    const b = await vikram.post(`/api/orgs/${ctx.orionId}/ai/ask`).send({ question: 'Did Pulsewave Productions handle sound and lighting for Spectra?' });
    expect(b.status).toBe(200);
    expect(JSON.stringify({ answer: b.body.answer, citations: b.body.citations })).not.toMatch(/Pulsewave|Spectra 2026|Novabyte/);
    expect(b.body.insufficient).toBe(true);
  });

  it("conversation history is private to its author", async () => {
    const riya = await ctx.as(EMAILS.riya);
    const ask = await riya.post(`/api/orgs/${ctx.auroraId}/ai/ask`).send({ question: 'What is the reimbursement process?' });
    const kabir = await ctx.as(EMAILS.kabir);
    expect((await kabir.get(`/api/orgs/${ctx.auroraId}/ai/conversations/${ask.body.conversationId}`)).status).toBe(404);
    const list = (await kabir.get(`/api/orgs/${ctx.auroraId}/ai/conversations`)).body.items;
    expect(list.find((c) => c.id === ask.body.conversationId)).toBeUndefined();
  });

  it('cannot assign a task to a user from another organization', async () => {
    const riya = await ctx.as(EMAILS.riya);
    const vikramMe = await (await ctx.as(EMAILS.vikram)).get('/api/auth/me');
    const list = (await riya.get(`/api/orgs/${ctx.auroraId}/handover/checklists`)).body.items[0];
    const detail = (await riya.get(`/api/orgs/${ctx.auroraId}/handover/checklists/${list.id}`)).body;
    const res = await riya
      .patch(`/api/orgs/${ctx.auroraId}/handover/checklists/${list.id}/tasks/${detail.tasks[0].id}`)
      .send({ assigneeId: vikramMe.body.user.id });
    expect(res.status).toBe(400);
  });
});
