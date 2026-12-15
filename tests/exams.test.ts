import { describe, expect, it } from 'vitest';
import { scoreExam, remainingSec, formatClock, timeLimitSec } from '../src/lib/exams';
import { loadContent } from '../scripts/lib/load-content';

const { bundle } = loadContent();
const byId = new Map(bundle.questions.map((q) => [q.id, q]));
const week2 = bundle.curriculum.flatMap((w) => w.days).find((d) => d.exam?.id === 'week2-exam')!.exam!;
const week1 = bundle.curriculum.flatMap((w) => w.days).find((d) => d.exam?.id === 'week1-exam')!.exam!;
const qs = week1.questionIds!.map((id) => byId.get(id)!);

describe('Week 1 exam', () => {
  it('has 40 distinct Week 1 questions', () => {
    expect(qs).toHaveLength(40);
    expect(new Set(week1.questionIds).size).toBe(40);
    for (const q of qs) expect(q.week).toBe(1);
  });
  it('spreads correct answers across A–E (16–24% each)', () => {
    for (const L of 'ABCDE') {
      const share = (100 * qs.filter((q) => q.answer === L).length) / qs.length;
      expect(share, L).toBeGreaterThanOrEqual(16);
      expect(share, L).toBeLessThanOrEqual(24);
    }
  });
  it('is timed at the PANCE pace of 60 s per question', () => {
    expect(timeLimitSec({ questionIds: week1.questionIds! })).toBe(40 * 60);
  });
});

describe('Week 2 exam', () => {
  const q2 = week2.questionIds!.map((id) => byId.get(id)!);
  it('has 50 distinct questions, mostly Week 2 with Week 1 review not seen on the Week 1 exam', () => {
    expect(new Set(week2.questionIds).size).toBe(50);
    expect(q2.filter((q) => q.week === 2)).toHaveLength(42);
    for (const q of q2.filter((x) => x.week === 1)) expect(week1.questionIds).not.toContain(q.id);
  });
  it('spreads correct answers across A–E (16–24% each)', () => {
    for (const L of 'ABCDE') {
      const share = (100 * q2.filter((q) => q.answer === L).length) / q2.length;
      expect(share, L).toBeGreaterThanOrEqual(16);
      expect(share, L).toBeLessThanOrEqual(24);
    }
  });
});

describe('Week 3 exam', () => {
  const week3 = bundle.curriculum.flatMap((w) => w.days).find((d) => d.exam?.id === 'week3-exam')!.exam!;
  const q3 = week3.questionIds!.map((id) => byId.get(id)!);
  it('has 50 distinct questions: 42 from Week 3 and review not seen on earlier exams', () => {
    expect(q3.every(Boolean)).toBe(true);
    expect(new Set(week3.questionIds).size).toBe(50);
    expect(q3.filter((q) => q.week === 3)).toHaveLength(42);
    for (const q of q3.filter((x) => x.week < 3)) {
      expect(week1.questionIds).not.toContain(q.id);
      expect(week2.questionIds).not.toContain(q.id);
    }
  });
  it('spreads correct answers across A–E (16–24% each)', () => {
    for (const L of 'ABCDE') {
      const share = (100 * q3.filter((q) => q.answer === L).length) / q3.length;
      expect(share, L).toBeGreaterThanOrEqual(16);
      expect(share, L).toBeLessThanOrEqual(24);
    }
  });
});

describe('Week 4 mixed reviews and final exam', () => {
  const days = bundle.curriculum.flatMap((w) => w.days);
  const exam = (id: string) => days.find((d) => d.exam?.id === id)!.exam!;
  const reviews = ['review-a', 'review-b', 'review-c'].map(exam);
  const final = exam('final-exam');
  const weekly = [week1, week2, exam('week3-exam')].flatMap((e) => e.questionIds!);

  it('has three 25-question reviews from Weeks 1 to 3 with no overlap', () => {
    const all = reviews.flatMap((r) => r.questionIds!);
    expect(reviews.map((r) => r.questionIds!.length)).toEqual([25, 25, 25]);
    expect(new Set(all).size).toBe(75);
    for (const r of reviews) {
      const weeks = new Set(r.questionIds!.map((id) => byId.get(id)!.week));
      expect([...weeks].sort()).toEqual([1, 2, 3]);
    }
  });

  it('has a 120-question final that repeats no mixed-review question', () => {
    expect(new Set(final.questionIds).size).toBe(120);
    const inReviews = new Set(reviews.flatMap((r) => r.questionIds!));
    expect(final.questionIds!.filter((id) => inReviews.has(id))).toEqual([]);
    // Most of the final is new to the student's exams; some weekly exam questions return as review.
    expect(final.questionIds!.filter((id) => weekly.includes(id)).length).toBeLessThan(40);
  });

  it("matches the blueprint task mix within the final exam tolerance", () => {
    const fq = final.questionIds!.map((id) => byId.get(id)!);
    const tol = bundle.targets.finalExamTaskTolerancePct;
    for (const t of bundle.blueprint.taskCategories) {
      const share = (100 * fq.filter((q) => q.taskCategoryId === t.id).length) / fq.length;
      expect(Math.abs(share - t.weightPct), t.id).toBeLessThanOrEqual(tol);
    }
    const prof = (100 * fq.filter((q) => !q.taskCategoryId).length) / fq.length;
    expect(Math.abs(prof - bundle.blueprint.professionalPractice.weightPct)).toBeLessThanOrEqual(tol);
  });

  it('spreads correct answers on the final across A–E (16–24% each)', () => {
    const fq = final.questionIds!.map((id) => byId.get(id)!);
    for (const L of 'ABCDE') {
      const share = (100 * fq.filter((q) => q.answer === L).length) / fq.length;
      expect(share, L).toBeGreaterThanOrEqual(16);
      expect(share, L).toBeLessThanOrEqual(24);
    }
  });
});

describe('exam scoring and clock', () => {
  it('counts unanswered questions as wrong and scores by category', () => {
    const [a, b, c] = qs;
    const s = scoreExam([a, b, c], { [a.id]: a.answer, [b.id]: a.answer === 'A' && b.answer === 'A' ? 'B' : (b.answer === 'A' ? 'B' : 'A') });
    expect(s).toMatchObject({ total: 3, correct: 1, unanswered: 1 });
    const totals = Object.values(s.byCategory).reduce((n, v) => n + v.total, 0);
    expect(totals).toBe(3);
  });
  it('counts down from the start time and stops at zero', () => {
    const start = 1_000_000;
    expect(remainingSec({ startedAt: start }, 2400, start)).toBe(2400);
    expect(remainingSec({ startedAt: start }, 2400, start + 61_500)).toBe(2339);
    expect(remainingSec({ startedAt: start }, 2400, start + 9_999_999)).toBe(0);
    expect(formatClock(2339)).toBe('38:59');
    expect(formatClock(5)).toBe('0:05');
  });
});
