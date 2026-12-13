import { describe, expect, it } from 'vitest';
import { generateLocal, INSUFFICIENT_MESSAGE } from '../../src/ai/localGenerator.js';

const passage = (ref, text, extra = {}) => ({ ref, text, section: null, score: 6, coverage: 1, ...extra });

describe('local grounded generator', () => {
  it('returns the insufficient-information response when nothing was retrieved', () => {
    const out = generateLocal({ question: 'Who catered?', passages: [] });
    expect(out.insufficient).toBe(true);
    expect(out.answer).toBe(INSUFFICIENT_MESSAGE);
    expect(out.usedRefs).toEqual([]);
  });

  it('refuses when retrieval is weak', () => {
    const out = generateLocal({ question: 'Who catered the gala?', passages: [passage(1, 'Unrelated text about chairs.', { score: 0.4, coverage: 0.1 })] });
    expect(out.insufficient).toBe(true);
  });

  it('only cites passages it actually used and every bullet has a citation', () => {
    const out = generateLocal({
      question: 'Which vendor handled the annual fest sound?',
      passages: [
        passage(1, 'The annual fest sound and lighting was handled by Pulsewave Productions for the main stage.'),
        passage(2, 'The library is open until 9 PM on weekdays for all students.', { score: 1, coverage: 0.2 }),
      ],
    });
    expect(out.insufficient).toBe(false);
    expect(out.usedRefs).toContain(1);
    expect(out.usedRefs).not.toContain(2);
    const bullets = out.answer.split('\n').filter((l) => l.startsWith('- '));
    expect(bullets.length).toBeGreaterThan(0);
    for (const b of bullets) expect(b).toMatch(/\[\d+\]$/);
  });

  it('never states content absent from the passages (extractive)', () => {
    const src = 'Catering for the annual fest was handled by Saffron Leaf Caterers across four counters.';
    const out = generateLocal({ question: 'Which caterer handled the annual fest?', passages: [passage(1, src)] });
    const sentence = out.answer.split('\n').find((l) => l.startsWith('- ')).replace(/^- /, '').replace(/ \[1\]$/, '');
    expect(src).toContain(sentence.replace(/\.$/, ''));
  });
});
