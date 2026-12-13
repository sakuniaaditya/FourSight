const STOP = new Set(
  `a an the and or but of to in on at for from by with about as is are was were be been being this that these those it its
  we our us you your they their them he she his her i me my what which who whom whose when where why how do does did done
  should would could can will shall may might must have has had having there here than then so such any all some each
  year years last previous this next also into over under up down out off again more most other only own same very just
  please tell know give show list let`.split(/\s+/),
);

/** Very light stemmer: good enough for keyword retrieval without dependencies. */
export function stem(w) {
  if (w.length <= 4) return w;
  return w
    .replace(/(ies)$/, 'y')
    .replace(/(sses)$/, 'ss')
    .replace(/([^s])s$/, '$1')
    .replace(/(ing|ed)$/, '')
    .replace(/(ment)$/, '');
}

export function tokenize(text) {
  return (text.toLowerCase().match(/[a-z0-9₹]+/g) || []).filter((t) => t.length > 1 && !STOP.has(t)).map(stem);
}

/** Domain synonyms so natural questions match society vocabulary. */
const SYNONYMS = {
  vendor: ['supplier', 'caterer', 'contractor', 'agency', 'partner', 'handled', 'managed', 'provided', 'production'],
  handl: ['vendor', 'managed', 'provided', 'contracted', 'production'],
  mistak: ['lesson', 'issue', 'problem', 'wrong', 'avoid', 'challenge', 'delay', 'failure', 'improve'],
  avoid: ['lesson', 'mistake', 'wrong', 'issue', 'never'],
  lesson: ['learned', 'mistake', 'improve', 'wrong', 'avoid'],
  fest: ['festival', 'annual', 'utsav'],
  sponsor: ['sponsorship', 'partner', 'brand', 'mou'],
  budget: ['cost', 'expense', 'spend', 'inr', '₹', 'amount'],
  cost: ['budget', 'expense', 'price', 'quotation'],
  contact: ['phone', 'email', 'reach', 'poc'],
  respons: ['duty', 'task', 'handover', 'owner'],
};

/**
 * Build the weighted query. Each original term forms a "group" with its synonyms;
 * coverage = share of groups matched, so "mistakes" is satisfied by "lessons learned".
 */
export function buildQuery(tokens) {
  const weights = new Map();
  const groups = [];
  for (const t of [...new Set(tokens)]) {
    weights.set(t, 1);
    const group = new Set([t]);
    for (const [key, syns] of Object.entries(SYNONYMS)) {
      if (!t.startsWith(key)) continue;
      for (const s of syns) {
        const st = stem(s);
        group.add(st);
        if (!weights.has(st)) weights.set(st, 0.45);
      }
    }
    groups.push(group);
  }
  return { weights, groups };
}

export const expandQuery = (tokens) => buildQuery(tokens).weights;

/**
 * Split passage text into answerable sentences. Headings, table rows and
 * chunk-overlap fragments (which start mid-sentence) are discarded.
 */
export function splitSentences(text) {
  return text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#') && !l.startsWith('|'))
    .flatMap((l) => {
      if (/^[-*•]|^\d+[.)]/.test(l)) return [l];
      return l.split(/(?<=[.!?])\s+(?=[A-Z₹])/);
    })
    .map((s) => s.replace(/^[-*•]\s*|^\d+[.)]\s*/, '').trim())
    .filter((s) => s.length > 25 && s.split(/\s+/).length >= 5 && /^[A-Z0-9₹"'(]/.test(s));
}

export const wantsLessons = (q) => /mistake|avoid|lesson|went wrong|improve|problem|issue|learn/i.test(q);
export const wantsRecent = (q) => /last year|this year|previous|recent|latest|last (fest|event|edition)/i.test(q);
