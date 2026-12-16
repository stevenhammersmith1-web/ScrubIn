// Night cases: a made-up patient worked through at home, step by step. Pure logic plus device storage.
import { load, save } from './storage';
import type { NightCase } from '../../schemas/index.ts';

/** Longest answer kept per step, so the emailed write-up stays a sensible length. */
export const ANSWER_MAX = 700;

export interface NightProgress {
  caseId: string;
  startedAt: string; // ISO
  step: number; // index of the current step; equals steps.length once finished
  revealed: boolean; // model answer shown for the current step
  answers: string[]; // by step index
  covered: number[][]; // by step index: indexes of model-answer points the student ticked
  finishedAt?: string;
}

const KEY = 'nightcases';
export const getNightProgress = (): Record<string, NightProgress> => load<Record<string, NightProgress>>(KEY, {});
export function saveNightProgress(p: NightProgress): void {
  save(KEY, { ...getNightProgress(), [p.caseId]: p });
}
export function clearNightProgress(caseId: string): void {
  const all = getNightProgress();
  delete all[caseId];
  save(KEY, all);
}

export const startNight = (c: NightCase, now = new Date()): NightProgress => ({
  caseId: c.id, startedAt: now.toISOString(), step: 0, revealed: false, answers: c.steps.map(() => ''), covered: c.steps.map(() => []),
});

export function score(c: NightCase, p: NightProgress): { covered: number; total: number } {
  let covered = 0, total = 0;
  c.steps.forEach((s, i) => {
    total += s.modelAnswer.length;
    covered += new Set((p.covered[i] ?? []).filter((n) => n >= 0 && n < s.modelAnswer.length)).size;
  });
  return { covered, total };
}

export interface WriteUpInput {
  studentName: string;
  school?: string;
  appName: string;
  now: Date;
}

/** The plain-text write-up the student emails to the preceptor. */
export function nightCaseEmail(c: NightCase, p: NightProgress, input: WriteUpInput): { subject: string; body: string } {
  const name = input.studentName.trim() || 'Student (name not set)';
  const { covered, total } = score(c, p);
  const lines = [
    `${input.appName} night case write-up`,
    `Student: ${name}`,
    ...(input.school?.trim() ? [`School: ${input.school.trim()}`] : []),
    `Case: ${c.title}`,
    `Sent: ${input.now.toLocaleString()}`,
    `Checklist: covered ${covered} of ${total} points (self-marked)`,
    '',
    `Patient: ${c.patient}`,
  ];
  c.steps.forEach((s, i) => {
    const ticked = new Set(p.covered[i] ?? []);
    const missed = s.modelAnswer.filter((_, n) => !ticked.has(n));
    const answer = (p.answers[i] ?? '').trim().slice(0, ANSWER_MAX);
    lines.push(
      '',
      `${i + 1}. ${s.title}`,
      `Question: ${s.prompt}`,
      `My answer: ${answer || '(left blank)'}`,
      `Covered ${s.modelAnswer.length - missed.length} of ${s.modelAnswer.length}.`,
      ...(missed.length ? ['Missed:', ...missed.map((m) => `  - ${m}`)] : []),
    );
  });
  lines.push('', 'Made-up patient for study. Sent from the student\'s own email app. Contains no patient information.');
  return { subject: `${input.appName} night case: ${c.condition} (${name})`, body: lines.join('\n') };
}
