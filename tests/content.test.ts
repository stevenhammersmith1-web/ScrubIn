import { describe, it, expect } from 'vitest';
import { loadContent, svgExists, mediaExists, figureExists } from '../scripts/lib/load-content.ts';
import { checkContent } from '../scripts/lib/checks.ts';
import { Question } from '../schemas/index.ts';
import gi from '../content/questions/gi.json';

describe('content', () => {
  it('all content files pass schema and cross-reference checks', () => {
    const { bundle, errors } = loadContent();
    expect(errors).toEqual([]);
    const r = checkContent(bundle, { svgExists, mediaExists, figureExists });
    expect(r.errors).toEqual([]);
  });

  it('rejects a question with a missing distractor rationale', () => {
    const q = structuredClone(gi[0]) as Record<string, any>;
    delete q.distractorRationale.A;
    expect(Question.safeParse(q).success).toBe(false);
  });

  it('rejects "all of the above" options', () => {
    const q = structuredClone(gi[0]) as Record<string, any>;
    q.options[4].text = 'All of the above';
    expect(Question.safeParse(q).success).toBe(false);
  });

  it('catches a question pointing at an unknown topic', () => {
    const { bundle } = loadContent();
    bundle.questions = [{ ...bundle.questions[0], topicId: 'no-such-topic' }];
    const r = checkContent(bundle, { svgExists, mediaExists });
    expect(r.errors.some((e) => e.includes('no-such-topic'))).toBe(true);
  });
});
