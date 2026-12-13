import { repos } from '../db/orgRepository.js';
import { buildQuery, tokenize, wantsLessons, wantsRecent } from './text.js';

/**
 * BM25 retrieval over the organization's indexed chunks.
 *
 * SECURITY: `allowedDocs` is computed by the caller from the user's role BEFORE
 * retrieval; chunks of any other document are discarded before scoring, so they
 * can never reach the generator or the response.
 */
export async function retrieveLocal({ orgId, query, allowedDocs, topK = 6 }) {
  const allChunks = await repos.chunks.list(orgId);
  const chunks = allChunks.filter((c) => c.orgId === orgId && allowedDocs.has(c.documentId));
  if (!chunks.length) return [];

  const { weights, groups } = buildQuery(tokenize(query));
  if (!groups.length) return [];

  const docs = chunks.map((c) => {
    const toks = tokenize(`${c.section || ''} ${c.text}`);
    const tf = new Map();
    for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
    return { c, tf, len: toks.length };
  });
  const N = docs.length;
  const avgLen = docs.reduce((s, d) => s + d.len, 0) / N || 1;
  const df = new Map();
  for (const d of docs) for (const t of d.tf.keys()) df.set(t, (df.get(t) || 0) + 1);

  const k1 = 1.4;
  const b = 0.72;
  const lessons = wantsLessons(query);
  const recent = wantsRecent(query);
  const newestYear = Math.max(...chunks.map((c) => c.docYear || 0));

  const scored = docs.map(({ c, tf, len }) => {
    let score = 0;
    for (const [t, w] of weights) {
      const f = tf.get(t);
      if (!f) continue;
      const n = df.get(t) || 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      score += w * idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * len) / avgLen)));
    }
    const matchedGroups = groups.filter((g) => [...g].some((t) => tf.has(t))).length;
    if (lessons && /lesson|went wrong|mistake|improve|avoid/i.test(`${c.section} ${c.text.slice(0, 200)}`)) score *= 1.6;
    if (recent && newestYear && c.docYear === newestYear) score *= 1.35;
    return { chunk: c, score, coverage: matchedGroups / groups.length };
  });

  return scored
    .filter((s) => s.score > 0 && s.coverage > 0)
    .sort((a, b2) => b2.score * (0.5 + b2.coverage) - a.score * (0.5 + a.coverage))
    .slice(0, topK)
    .map((s) => ({
      documentId: s.chunk.documentId,
      chunkIndex: s.chunk.index,
      section: s.chunk.section,
      text: s.chunk.text,
      score: Number(s.score.toFixed(3)),
      coverage: Number(s.coverage.toFixed(3)),
    }));
}
