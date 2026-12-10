import { describe, it, expect } from 'vitest';
import { loadContent, svgExists, mediaExists } from '../scripts/lib/load-content.ts';
import { checkContent } from '../scripts/lib/checks.ts';

const { bundle } = loadContent();
const bp = bundle.blueprint;
const fs = { svgExists, mediaExists };

describe('PANCE 2025 blueprint transcription', () => {
  it('is marked transcribed', () => expect(bp.source.transcribed).toBe(true));

  it('has the 14 organ systems from PDF p. 1 with their weights', () => {
    expect(Object.fromEntries(bp.contentCategories.map((c) => [c.name, c.weightPct]))).toEqual({
      'Cardiovascular System': 11, 'Dermatologic System': 4, 'Endocrine System': 6, 'Eyes, Ears, Nose, and Throat': 6,
      'Gastrointestinal System/Nutrition': 8, 'Genitourinary System': 4, 'Hematologic System': 5, 'Infectious Diseases': 7,
      'Musculoskeletal System': 8, 'Neurologic System': 7, 'Psychiatry/Behavioral Science': 7, 'Pulmonary System': 9,
      'Renal System': 5, 'Reproductive System': 7,
    });
  });

  it('content and task weights each total 100% with Professional Practice', () => {
    const pp = bp.professionalPractice.weightPct;
    expect(bp.contentCategories.reduce((s, c) => s + c.weightPct, 0) + pp).toBe(100);
    expect(bp.taskCategories.reduce((s, t) => s + t.weightPct, 0) + pp).toBe(100);
  });

  it('every topic has a PDF page within the medical-content pages (2–16) or prof pages (20–21)', () => {
    for (const c of bp.contentCategories) for (const t of c.topics) expect(t.pdfPage, t.id).toBeGreaterThanOrEqual(2);
    for (const c of bp.contentCategories) for (const t of c.topics) expect(t.pdfPage, t.id).toBeLessThanOrEqual(16);
    for (const t of bp.professionalPractice.subtopics) expect([20, 21]).toContain(t.pdfPage);
  });

  it('spot-checks known entries', () => {
    const all = bp.contentCategories.flatMap((c) => c.topics.map((t) => ({ ...t, cat: c.id })));
    const find = (id: string) => all.find((t) => t.id === id);
    expect(find('gi-appendicitis')).toMatchObject({ name: 'Appendicitis', parentGroup: 'Small intestine disorders', pdfPage: 7, genSurg: true });
    expect(find('gi-hernias')).toMatchObject({ name: 'Hernias', pdfPage: 7, genSurg: true });
    expect(find('cv-acute-coronary-syndrome')?.examples).toHaveLength(4);
    expect(find('derm-pilonidal-disease')).toMatchObject({ pdfPage: 3, genSurg: true });
    expect(find('gu-testicular-torsion')).toMatchObject({ pdfPage: 8, genSurg: true });
    expect(find('psych-personality')?.genSurg).toBe(false);
  });

  it('GI has the most in-scope topics', () => {
    const counts = bp.contentCategories.map((c) => [c.id, c.topics.filter((t) => t.genSurg).length] as const);
    const max = Math.max(...counts.map(([, n]) => n));
    expect(counts.find(([id]) => id === 'gi')?.[1]).toBe(max);
  });
});

describe('scope and task rules', () => {
  it('rejects a question mapped to an out-of-scope topic', () => {
    const b = structuredClone(bundle);
    b.questions = [{ ...b.questions[0], contentCategoryId: 'psych', blueprintTopicId: 'psych-personality' }];
    expect(checkContent(b, fs).errors.some((e) => e.includes('outside the general-surgery scope'))).toBe(true);
  });

  it('rejects a Professional Practice question that has a task category', () => {
    const b = structuredClone(bundle);
    const prof = b.questions.find((q) => q.contentCategoryId === 'prof')!;
    b.questions = [{ ...prof, taskCategoryId: 'hp' }];
    expect(checkContent(b, fs).errors.some((e) => e.includes('no task category'))).toBe(true);
  });

  it('rejects a medical question with no task category', () => {
    const b = structuredClone(bundle);
    const { taskCategoryId: _drop, ...q } = b.questions.find((q) => q.contentCategoryId === 'gi')!;
    b.questions = [q];
    expect(checkContent(b, fs).errors.some((e) => e.includes('taskCategoryId is required'))).toBe(true);
  });
});
