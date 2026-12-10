// Weekly exams with a fixed question set (Phase 2). Exam mode: timed, explanations at the end (CLAUDE.md §9).
import { load, save } from './storage';
import type { Letter, Question } from '../../schemas/index.ts';

/** PANCE pace: 60 seconds per question. */
export const SECONDS_PER_QUESTION = 60;

export interface ExamDef {
  id: string;
  title: string;
  day: number;
  questionIds: string[];
}

export interface ExamProgress {
  examId: string;
  sessionId: string;
  startedAt: number; // epoch ms
  answers: Record<string, Letter>;
  pos: number;
}

export const timeLimitSec = (exam: Pick<ExamDef, 'questionIds'>) => exam.questionIds.length * SECONDS_PER_QUESTION;

export function remainingSec(p: Pick<ExamProgress, 'startedAt'>, limitSec: number, now = Date.now()): number {
  return Math.max(0, Math.ceil(limitSec - (now - p.startedAt) / 1000));
}

export const formatClock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

export interface ExamScore {
  correct: number;
  total: number;
  unanswered: number;
  byCategory: Record<string, { correct: number; total: number }>;
}

/** Scores every question in the exam; unanswered questions count as wrong. */
export function scoreExam(qs: readonly Question[], answers: Record<string, Letter>): ExamScore {
  const s: ExamScore = { correct: 0, total: qs.length, unanswered: 0, byCategory: {} };
  for (const q of qs) {
    const right = answers[q.id] === q.answer;
    if (!answers[q.id]) s.unanswered++;
    if (right) s.correct++;
    const c = (s.byCategory[q.contentCategoryId] ??= { correct: 0, total: 0 });
    c.total++;
    if (right) c.correct++;
  }
  return s;
}

const KEY = 'examInProgress';
export const getExamProgress = () => load<ExamProgress | null>(KEY, null);
export const saveExamProgress = (p: ExamProgress) => save(KEY, p);
export const clearExamProgress = () => save(KEY, null);
