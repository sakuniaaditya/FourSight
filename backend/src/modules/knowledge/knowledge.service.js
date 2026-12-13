import { z } from 'zod';
import { repos } from '../../db/orgRepository.js';
import { notFound } from '../../lib/errors.js';
import { newId, nowIso } from '../../lib/ids.js';
import { allowedVisibilities } from '../../security/permissions.js';
import { getAiProvider } from '../../ai/index.js';
import { allowedDocumentIds } from '../documents/documents.service.js';

export const askSchema = z.object({
  question: z
    .string()
    .trim()
    .min(3, 'Ask a slightly longer question')
    .max(500)
    // eslint-disable-next-line no-control-regex
    .transform((s) => s.replace(/[\u0000-\u001f\u007f]/g, ' ')),
  conversationId: z.string().max(64).optional(),
});

/**
 * Retrieval-augmented answer, authorization-first:
 *   1. compute the documents this member may read (role + visibility),
 *   2. retrieve ONLY from those documents (tenant + permission filtered),
 *   3. generate strictly from retrieved passages, returning citations.
 */
export async function ask({ org, user, membership, question, conversationId }) {
  const allowedDocs = await allowedDocumentIds(org.id, membership);
  const ai = getAiProvider();

  const raw = await ai.retrieve({
    orgId: org.id,
    query: question,
    allowedDocs,
    allowedVisibilities: allowedVisibilities(membership),
  });

  const docCache = new Map();
  const passages = [];
  for (const r of raw) {
    if (!allowedDocs.has(r.documentId)) continue; // defence in depth
    if (!docCache.has(r.documentId)) docCache.set(r.documentId, await repos.documents.get(org.id, r.documentId));
    const doc = docCache.get(r.documentId);
    if (!doc) continue;
    passages.push({ ...r, ref: passages.length + 1, title: doc.title, category: doc.category, year: doc.year });
  }

  const result = await ai.generate({ question, passages });
  const citations = passages
    .filter((p) => result.usedRefs.includes(p.ref))
    .map((p) => ({
      ref: p.ref,
      documentId: p.documentId,
      title: p.title,
      category: p.category,
      year: p.year,
      section: p.section,
      excerpt: p.text.length > 420 ? `${p.text.slice(0, 420)}…` : p.text,
      score: p.score,
    }));

  const message = {
    id: newId('msg'),
    question,
    answer: result.answer,
    citations,
    confidence: result.confidence,
    insufficient: result.insufficient,
    provider: result.provider,
    searchedDocuments: allowedDocs.size,
    createdAt: nowIso(),
  };

  let conv = conversationId ? await repos.conversations.getBySk(org.id, `CONV#${user.id}#${conversationId}`) : null;
  if (!conv) {
    conv = { id: newId('conv'), orgId: org.id, userId: user.id, title: question.slice(0, 70), messages: [], createdAt: nowIso() };
  }
  conv.messages = [...conv.messages, message].slice(-50);
  conv.updatedAt = nowIso();
  await repos.conversations.put(org.id, conv);

  return { conversationId: conv.id, ...message };
}

/** Conversations are private to their author (key includes userId). */
export async function listConversations(orgId, userId) {
  const items = await repos.conversations.list(orgId, `${userId}#`);
  return items
    .map((c) => ({ id: c.id, title: c.title, messageCount: c.messages.length, updatedAt: c.updatedAt }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getConversation(orgId, userId, id) {
  const c = await repos.conversations.getBySk(orgId, `CONV#${userId}#${id}`);
  if (!c) throw notFound('Conversation');
  return c;
}

export async function deleteConversation(orgId, userId, id) {
  const c = await getConversation(orgId, userId, id);
  await repos.conversations.remove(orgId, c);
}

export const SUGGESTED_QUESTIONS = [
  "Which vendor handled last year's annual fest?",
  'What mistakes should we avoid this year?',
  'Who sponsored our previous hackathon and what did they get?',
  'What is the reimbursement process for event expenses?',
  'What are the responsibilities of the treasurer during handover?',
  'How much did we spend on sound and lighting last year?',
];
