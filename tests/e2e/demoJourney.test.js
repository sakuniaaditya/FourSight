/**
 * Critical end-to-end user journey (API level, local demo mode, no AWS):
 * the 11-step demo from the brief, executed exactly as the UI does it.
 */
import { describe, expect, it } from 'vitest';
import { setupApp } from '../../backend/tests/helpers.js';

describe('Demo journey: incoming president takes over Aurora Society', () => {
  it('runs the full handover journey end-to-end', async () => {
    const { api, auroraId } = await setupApp();
    const base = `/api/orgs/${auroraId}`;

    // 1. Incoming president logs in (one-click demo)
    const login = await api.post('/api/auth/demo').send({ persona: 'incoming_president' });
    expect(login.status).toBe(200);
    const auth = { Authorization: `Bearer ${login.body.token}` };
    const me = await api.get('/api/auth/me').set(auth);
    expect(me.body.organizations[0]).toMatchObject({ id: auroraId, leadershipStatus: 'incoming' });

    // 2–4. Opens AI Society Memory; asks about last year's fest vendor
    expect((await api.get(`${base}/ai/suggestions`).set(auth)).body.items.length).toBeGreaterThan(0);
    const q1 = await api.post(`${base}/ai/ask`).set(auth).send({ question: "Which vendor handled last year's annual fest?" });
    expect(q1.body.answer).toMatch(/Pulsewave Productions/);
    expect(q1.body.citations[0].title).toMatch(/Spectra 2026/);

    // 5–6. Asks about mistakes to avoid; gets lessons from historical reports
    const q2 = await api.post(`${base}/ai/ask`).set(auth).send({ question: 'What mistakes should we avoid this year?', conversationId: q1.body.conversationId });
    expect(q2.body.insufficient).toBe(false);
    expect(new Set(q2.body.citations.map((c) => c.documentId)).size).toBeGreaterThanOrEqual(2);

    // 7. Generates a role-specific handover checklist
    const gen = await api.post(`${base}/handover/generate`).set(auth).send({ role: 'president' });
    expect(gen.body.suggestions.some((s) => s.source?.type === 'document')).toBe(true);
    const members = (await api.get(`${base}/members`).set(auth)).body.members;
    const arjun = members.find((m) => m.name === 'Arjun Mehta');
    const riya = members.find((m) => m.name === 'Riya Kapoor');
    const created = await api.post(`${base}/handover/checklists`).set(auth).send({
      title: 'President handover — AI',
      role: 'president',
      outgoingUserId: arjun.userId,
      incomingUserId: riya.userId,
      aiGenerated: true,
      tasks: gen.body.suggestions.slice(0, 8).map(({ title, category, priority, source }) => ({ title, category, priority, source })),
    });
    expect(created.status).toBe(201);

    // 8. Assigns responsibilities
    for (const t of created.body.tasks.slice(0, 3)) {
      const r = await api.patch(`${base}/handover/checklists/${created.body.id}/tasks/${t.id}`).set(auth).send({ assigneeId: arjun.userId, dueDate: '2027-01-10' });
      expect(r.status).toBe(200);
    }
    await api.patch(`${base}/handover/checklists/${created.body.id}/tasks/${created.body.tasks[0].id}`).set(auth).send({ status: 'done' });

    // 9–10. Opens vendor directory, finds previous sponsor + engagement history
    const sponsors = await api.get(`${base}/vendors`).query({ type: 'sponsor', q: 'Novabyte' }).set(auth);
    const sponsor = await api.get(`${base}/vendors/${sponsors.body.items[0].id}`).set(auth);
    expect(sponsor.body.contactName).toBe('Priya Nair');
    expect(sponsor.body.engagements.length).toBe(3);

    // 11. Tracks the transition through the dashboard
    const dash = await api.get(`${base}/analytics/overview`).set(auth);
    const row = dash.body.handover.byRole.find((r) => r.checklistId === created.body.id);
    expect(row.done).toBe(1);
    expect(dash.body.headline.activeTransitions).toBe(2);
    expect(dash.body.headline.aiQueries).toBeGreaterThanOrEqual(2);
  });
});
