import { describe, it, expect } from 'vitest';
import { NightCase } from '../schemas/index.ts';
import { startNight, score, nightCaseEmail, ANSWER_MAX } from '../src/lib/nightcases.ts';
import appy from '../content/nightcases/night-appendicitis.json';

const c = NightCase.parse(appy);
const input = { studentName: 'Pat Lee', school: 'State PA Program', appName: 'Scrub In', now: new Date('2026-12-16T02:00:00Z') };

describe('night cases', () => {
  it('starts with an empty answer and checklist for every step', () => {
    const p = startNight(c, new Date('2026-12-16T01:00:00Z'));
    expect(p.step).toBe(0);
    expect(p.answers).toHaveLength(c.steps.length);
    expect(score(c, p)).toEqual({ covered: 0, total: c.steps.reduce((n, s) => n + s.modelAnswer.length, 0) });
  });

  it('counts ticked points once and ignores out-of-range indexes', () => {
    const p = startNight(c);
    p.covered[0] = [0, 0, 1, 99];
    expect(score(c, p).covered).toBe(2);
  });

  it('builds a write-up with answers and the points the student missed', () => {
    const p = startNight(c);
    p.answers[0] = 'Migration of pain, anorexia, LMP';
    p.covered[0] = c.steps[0].modelAnswer.map((_, i) => i).slice(1);
    p.answers[1] = 'x'.repeat(ANSWER_MAX + 50);
    const { subject, body } = nightCaseEmail(c, p, input);
    expect(subject).toBe('Scrub In night case: Appendicitis (Pat Lee)');
    expect(body).toContain('School: State PA Program');
    expect(body).toContain('My answer: Migration of pain, anorexia, LMP');
    expect(body).toContain(`Missed:\n  - ${c.steps[0].modelAnswer[0]}`);
    expect(body).toContain('My answer: (left blank)');
    expect(body).not.toContain('x'.repeat(ANSWER_MAX + 1));
    expect(body).toContain('Contains no patient information.');
  });
});
