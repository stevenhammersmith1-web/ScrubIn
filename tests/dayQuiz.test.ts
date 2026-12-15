import { describe, it, expect } from 'vitest';
import { dayQuizParts, dayQuizQuestions } from '../src/lib/dayQuiz';
import { loadContent } from '../scripts/lib/load-content';
import { TOTAL_DAYS } from '../src/lib/rotation';

const { bundle } = loadContent();
const topicById = new Map(bundle.topics.map((t) => [t.id, t]));
const days = bundle.curriculum.flatMap((w) => w.days);
const day = (n: number) => days.find((d) => d.day === n)!;

describe('day quiz', () => {
  it('uses only questions on the day\'s topics, new topics first', () => {
    const { today, spiral } = dayQuizParts(day(16), topicById, bundle.questions, {});
    expect(today).toHaveLength(12);
    expect(spiral).toHaveLength(3);
    const newTopics = ['leak-dehiscence-fistula', 'postop-medical-complications', 'sepsis-shock'];
    for (const q of today) expect(newTopics).toContain(q.topicId);
    for (const q of spiral) expect(['postop-fever-wounds', 'venous-disease']).toContain(q.topicId);
  });

  it('brings up unseen questions first, so a second try covers the rest', () => {
    const first = dayQuizParts(day(16), topicById, bundle.questions, {}).today;
    const answers = Object.fromEntries(first.map((q) => [q.id, [{ at: '2027-01-25T10:00:00Z', chosen: q.answer, correct: true }]]));
    const second = dayQuizParts(day(16), topicById, bundle.questions, answers).today;
    const firstIds = new Set(first.map((q) => q.id));
    expect(second.filter((q) => !firstIds.has(q.id))).toHaveLength(6); // 18 new-topic questions in all
  });

  it('gives every Week 4 teaching day its new-topic questions, and Thursday no quiz', () => {
    expect(dayQuizParts(day(17), topicById, bundle.questions, {}).today).toHaveLength(12);
    expect(dayQuizParts(day(18), topicById, bundle.questions, {}).today).toHaveLength(13);
    expect(dayQuizQuestions(day(19), topicById, bundle.questions, {})).toHaveLength(0);
  });

  it('ends the rotation on Thursday, Day 19, with the final exam', () => {
    expect(TOTAL_DAYS).toBe(19);
    expect(Math.max(...days.map((d) => d.day))).toBe(TOTAL_DAYS);
    expect(day(19).exam?.id).toBe('final-exam');
    expect(day(18).oralIds).toContain('oral-2-trauma-hypotension');
  });

  it('offers a quiz with questions on every day that promises one', () => {
    for (const d of days) {
      if (d.quiz.todayCount + d.quiz.spiralCount === 0) continue;
      expect(dayQuizQuestions(d, topicById, bundle.questions, {}).length, `day ${d.day}`).toBeGreaterThan(0);
    }
  });
});

describe('day quiz spiral review', () => {
  it('draws spiral review only from topics taught on earlier days', () => {
    for (const d of days) {
      const { spiral } = dayQuizParts(d, topicById, bundle.questions, {});
      for (const q of spiral) expect(topicById.get(q.topicId!)!.days[0], `day ${d.day}`).toBeLessThan(d.day);
    }
  });

  it('keeps the planned length when a day has few new-topic questions', () => {
    const d = day(18); // 13 planned, 13 available
    expect(dayQuizQuestions(d, topicById, bundle.questions, {})).toHaveLength(15);
    expect(dayQuizQuestions(day(2), topicById, bundle.questions, {}).length).toBeGreaterThan(0); // Day 2 has no questions of its own yet
  });
});
