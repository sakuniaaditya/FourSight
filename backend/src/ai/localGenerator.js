import { expandQuery, splitSentences, tokenize, wantsLessons } from './text.js';

export const INSUFFICIENT_MESSAGE =
  "I couldn't find enough information in the documents you have access to to answer this reliably. " +
  'Try rephrasing, or upload the relevant report, budget or handover note to the Document Library.';

/**
 * Deterministic, offline, extractive answer generator used in local demo mode.
 * It NEVER writes facts that are not present verbatim in retrieved passages:
 * every bullet is a sentence lifted from a cited source.
 */
export function generateLocal({ question, passages }) {
  if (!passages.length) return insufficient();
  // Grounding gate: the best passage must cover at least a third of the question's concepts.
  const best = passages.reduce((a, p) => (p.coverage > a.coverage ? p : a), passages[0]);
  if (best.coverage < 0.34 || best.score < 1) return insufficient();

  const qWeights = expandQuery(tokenize(question));
  const lessons = wantsLessons(question);
  const candidates = [];

  passages.slice(0, 5).forEach((p, pIdx) => {
    const lessonSection = /lesson|went wrong|mistake|improve|avoid|challenge/i.test(p.section || '');
    for (const sentence of splitSentences(p.text)) {
      const toks = new Set(tokenize(sentence));
      let s = 0;
      for (const [t, w] of qWeights) if (toks.has(t)) s += w;
      if (lessons && lessonSection) s += 1.2;
      if (lessons && /avoid|should|must|never|late|delay|overspent|ensure|always/i.test(sentence)) s += 0.6;
      s *= 1 - pIdx * 0.08; // prefer higher-ranked passages
      if (s > 0.9) candidates.push({ sentence, ref: p.ref, score: s });
    }
  });

  const sorted = candidates.sort((a, b) => b.score - a.score);
  const top = sorted[0]?.score || 0;
  const maxTotal = lessons ? 6 : 4;
  const maxPerSource = lessons ? 2 : 3;
  const picked = [];
  for (const c of sorted) {
    if (c.score < top * (lessons ? 0.4 : 0.5)) break; // keep only clearly relevant sentences
    if (picked.filter((p) => p.ref === c.ref).length >= maxPerSource) continue; // diversify sources
    const key = new Set(tokenize(c.sentence));
    const dup = picked.some((p) => {
      const other = new Set(tokenize(p.sentence));
      const inter = [...key].filter((k) => other.has(k)).length;
      return inter / Math.max(1, Math.min(key.size, other.size)) > 0.7;
    });
    if (!dup) picked.push(c);
    if (picked.length >= maxTotal) break;
  }
  if (!picked.length) return insufficient();

  const lead = lessons
    ? 'Based on previous event reports, here are the mistakes and lessons the society has recorded:'
    : "Here's what the society's records say:";
  const bullets = picked.map((p) => `- ${p.sentence.replace(/\s*\[\d+\]$/, '')} [${p.ref}]`);
  const usedRefs = [...new Set(picked.map((p) => p.ref))];
  const confidence = best.coverage >= 0.66 ? 'high' : best.coverage >= 0.45 ? 'medium' : 'low';

  return {
    answer: `${lead}\n\n${bullets.join('\n')}`,
    usedRefs,
    confidence,
    insufficient: false,
  };
}

function insufficient() {
  return { answer: INSUFFICIENT_MESSAGE, usedRefs: [], confidence: 'none', insufficient: true };
}
