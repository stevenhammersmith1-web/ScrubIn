// Builds the plain-text progress summary a student emails to the preceptor. Pure, so it can be unit tested.
import type { AnswerLog, QuizSession } from './records';
import type { OralResult } from './orals';
import { TOTAL_DAYS } from './rotation';

export interface ProgressInput {
  studentName: string;
  school?: string;
  startDate: string | null;
  rotationDay: number; // 0 = not started, > TOTAL_DAYS = finished
  answers: AnswerLog;
  sessions: QuizSession[];
  orals?: OralResult[];
  categoryName: (id: string) => string;
  appName: string;
  now: Date;
}

export interface ProgressSummary {
  answered: number; // distinct questions answered
  firstTryCorrect: number;
  byCategory: { id: string; name: string; correct: number; total: number }[];
}

const pct = (c: number, t: number) => (t ? Math.round((100 * c) / t) : 0);

/** First-attempt scoring per question: what the student knew before seeing the explanation. */
export function summarize(answers: AnswerLog, categoryOf: (qid: string) => string | undefined, categoryName: (id: string) => string): ProgressSummary {
  let answered = 0, firstTryCorrect = 0;
  const cats = new Map<string, { correct: number; total: number }>();
  for (const [qid, entries] of Object.entries(answers)) {
    if (!entries.length) continue;
    answered++;
    const ok = entries[0].correct;
    if (ok) firstTryCorrect++;
    const cat = categoryOf(qid);
    if (!cat) continue;
    const c = cats.get(cat) ?? { correct: 0, total: 0 };
    cats.set(cat, { correct: c.correct + (ok ? 1 : 0), total: c.total + 1 });
  }
  const byCategory = [...cats].map(([id, v]) => ({ id, name: categoryName(id), ...v })).sort((a, b) => b.total - a.total);
  return { answered, firstTryCorrect, byCategory };
}

export function progressEmail(
  input: ProgressInput,
  summary: ProgressSummary,
  checkpoint?: string,
): { subject: string; body: string } {
  const name = input.studentName.trim() || 'Student (name not set)';
  const dayText = input.rotationDay === 0 ? 'not started' : input.rotationDay > TOTAL_DAYS ? 'rotation complete' : `day ${input.rotationDay} of ${TOTAL_DAYS}`;
  const subject = `${input.appName} progress: ${name}${checkpoint ? ` (${checkpoint})` : ''}`;
  const lines = [
    `${input.appName} progress report`,
    `Student: ${name}`,
    ...(input.school?.trim() ? [`School: ${input.school.trim()}`] : []),
    `Rotation start: ${input.startDate ?? 'not set'} (${dayText})`,
    `Sent: ${input.now.toLocaleString()}`,
    checkpoint ? `Checkpoint: ${checkpoint}` : '',
    '',
    `Questions answered: ${summary.answered}`,
    `Correct on first try: ${summary.firstTryCorrect} (${pct(summary.firstTryCorrect, summary.answered)}%)`,
    '',
    'By system:',
    ...(summary.byCategory.length
      ? summary.byCategory.map((c) => `  ${c.name}: ${c.correct}/${c.total} (${pct(c.correct, c.total)}%)`)
      : ['  none yet']),
    '',
    'Quiz and exam scores:',
    ...(input.sessions.length
      ? [...input.sessions]
          .sort((a, b) => a.at.localeCompare(b.at))
          .slice(-15)
          .map((s) => `  ${s.at.slice(0, 10)}  ${s.title}: ${s.correct}/${s.total} (${pct(s.correct, s.total)}%)${s.finished ? '' : ' (unfinished)'}`)
      : ['  none yet']),
    ...(input.orals?.length
      ? ['', 'Mock orals:', ...input.orals.slice(-8).map((o) =>
          `  ${o.at.slice(0, 10)}  ${o.title}: ${o.points}/${o.maxPoints}${o.missedCritical.length || o.dangerous.length ? ' (critical fail)' : ''}, ${o.mode === 'preceptor' ? 'scored by preceptor' : 'self-scored'}`)]
      : []),
    '',
    'Sent from the student\'s own email app. Contains no patient information.',
  ];
  return { subject, body: lines.filter((l, i) => l !== '' || lines[i - 1] !== '').join('\n') };
}

export function mailtoUrl(to: string, subject: string, body: string): string {
  return `mailto:${to.trim()}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** Points in the rotation where the student is prompted to send progress. */
export const CHECKPOINTS = [
  { id: 'week1', day: 5, label: 'End of Week 1' },
  { id: 'week2', day: 10, label: 'End of Week 2' },
  { id: 'week3', day: 15, label: 'End of Week 3' },
  { id: 'final', day: TOTAL_DAYS, label: 'Final' },
];

/** The "I've started" email a student sends the preceptor from the first-time screen. */
export function startedEmail(input: { studentName: string; school: string; startDate: string; appName: string }): { subject: string; body: string } {
  const name = input.studentName.trim();
  return {
    subject: `${input.appName}: ${name} started the surgery rotation`,
    body: [
      `Student: ${name}`,
      `School: ${input.school.trim()}`,
      `Rotation start: ${input.startDate}`,
      '',
      'Sent from the student\'s own email app. Contains no patient information.',
    ].join('\n'),
  };
}
