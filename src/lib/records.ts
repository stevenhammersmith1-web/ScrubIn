// Answer history and quiz sessions, stored on the device.
import { load, save } from './storage';
import type { Letter, Question } from '../../schemas/index.ts';

export interface AnswerEntry { at: string; chosen: Letter; correct: boolean; sessionId?: string }
export type AnswerLog = Record<string, AnswerEntry[]>;

export interface QuizSession {
  id: string;
  at: string; // start time, ISO
  title: string; // e.g. "Practice", "Week 1 exam"
  kind: 'practice' | 'daily' | 'exam';
  total: number; // questions answered so far
  correct: number;
  finished: boolean;
  byCategory: Record<string, { correct: number; total: number }>;
}

export const getAnswers = () => load<AnswerLog>('answers', {});
export const getSessions = () => load<QuizSession[]>('sessions', []);

export function newSession(title: string, kind: QuizSession['kind']): QuizSession {
  return { id: `s${Date.now().toString(36)}`, at: new Date().toISOString(), title, kind, total: 0, correct: 0, finished: false, byCategory: {} };
}

/** Records one answer in the log and in the session, and saves both. Returns the updated session. */
export function recordAnswer(session: QuizSession, q: Question, chosen: Letter): QuizSession {
  const correct = chosen === q.answer;
  const log = getAnswers();
  (log[q.id] ??= []).push({ at: new Date().toISOString(), chosen, correct, sessionId: session.id });
  save('answers', log);

  const cat = session.byCategory[q.contentCategoryId] ?? { correct: 0, total: 0 };
  const next: QuizSession = {
    ...session,
    total: session.total + 1,
    correct: session.correct + (correct ? 1 : 0),
    byCategory: { ...session.byCategory, [q.contentCategoryId]: { correct: cat.correct + (correct ? 1 : 0), total: cat.total + 1 } },
  };
  saveSession(next);
  return next;
}

export function saveSession(s: QuizSession): void {
  const all = getSessions().filter((x) => x.id !== s.id);
  save('sessions', [...all, s]);
}

export const getCheckpointsSent = () => load<Record<string, string>>('checkpointsSent', {});
export function markCheckpointSent(id: string): void {
  save('checkpointsSent', { ...getCheckpointsSent(), [id]: new Date().toISOString() });
}

/** Adds a finished exam's answers to the answer log (unanswered questions are not logged). */
export function logExamAnswers(sessionId: string, qs: readonly Question[], answers: Record<string, Letter>): void {
  const log = getAnswers();
  const at = new Date().toISOString();
  for (const q of qs) {
    const chosen = answers[q.id];
    if (chosen) (log[q.id] ??= []).push({ at, chosen, correct: chosen === q.answer, sessionId });
  }
  save('answers', log);
}
