/**
 * Prints the AI answers for the demo journey against a fresh in-memory seed.
 * Usage: npm run demo:answers -w backend
 */
process.env.NODE_ENV ??= 'test';
process.env.LOCAL_PERSIST = 'false';
process.env.SEED_ON_START = 'false';
process.env.LOG_LEVEL = 'silent';
process.env.JWT_SECRET ||= 'demo-answers-script-secret-0123456789';

const { setupApp, EMAILS } = await import('../tests/helpers.js');
const ctx = await setupApp();
const riya = await ctx.as(EMAILS.riya);

const QUESTIONS = [
  "Which vendor handled last year's annual fest?",
  'What mistakes should we avoid this year?',
  'Who sponsored our previous hackathon and what did they get?',
  'How much did we spend on sound and lighting last year?',
  'What are the responsibilities of the treasurer during handover?',
  'What is the capital of Mars?',
];

for (const q of QUESTIONS) {
  const r = (await riya.post(`/api/orgs/${ctx.auroraId}/ai/ask`).send({ question: q })).body;
  console.log(`\nQ: ${q}  [confidence: ${r.confidence}]\n${r.answer}`);
  for (const c of r.citations) console.log(`   [${c.ref}] ${c.title}${c.section ? ` — ${c.section}` : ''}`);
}

const g = (await riya.post(`/api/orgs/${ctx.auroraId}/handover/generate`).send({ role: 'president' })).body;
console.log('\nAI checklist suggestions (President):');
for (const s of g.suggestions) console.log(`  - [${s.priority}] ${s.title}  <${s.source?.title}>`);
process.exit(0);
