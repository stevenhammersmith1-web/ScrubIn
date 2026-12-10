import { useEffect, useMemo, useState } from 'preact/hooks';
import { Page, Card, ReviewBadge, UpToDateButton } from '../components/ui';
import { EmailProgressButton } from '../components/EmailProgress';
import { allDays, questionById, categoryName } from '../app/content';
import { href } from '../app/router';
import { newSession, saveSession, logExamAnswers, type QuizSession } from '../lib/records';
import {
  type ExamDef, type ExamProgress, timeLimitSec, remainingSec, formatClock, scoreExam,
  getExamProgress, saveExamProgress, clearExamProgress,
} from '../lib/exams';
import type { Letter, Question } from '../../schemas/index.ts';

/** Exams that have a fixed question set (weekly exams). */
export const examDefs: ExamDef[] = allDays.flatMap((d) =>
  d.exam?.questionIds ? [{ id: d.exam.id, title: d.exam.title, day: d.day, questionIds: d.exam.questionIds }] : [],
);
const examById = new Map(examDefs.map((e) => [e.id, e]));
const pct = (c: number, t: number) => (t ? Math.round((100 * c) / t) : 0);

export function ExamPage({ id }: { id: string }) {
  const exam = examById.get(id);
  const qs = useMemo(() => (exam ? exam.questionIds.map((q) => questionById.get(q)!).filter(Boolean) : []), [exam]);
  const [progress, setProgress] = useState<ExamProgress | null>(() => {
    const p = getExamProgress();
    return p && p.examId === id ? p : null;
  });
  const [result, setResult] = useState<{ session: QuizSession; answers: Record<string, Letter> } | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!progress) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [progress]);

  const limit = exam ? timeLimitSec(exam) : 0;
  const timeUp = !!progress && remainingSec(progress, limit, now) === 0;
  useEffect(() => {
    if (timeUp && progress) submit(progress);
  }, [timeUp]);

  if (!exam) return <Page title="Not found" back={href('quiz')}><Card>No such exam.</Card></Page>;
  const other = getExamProgress();

  function submit(p: ExamProgress) {
    if (!exam) return;
    const s = scoreExam(qs, p.answers);
    const session: QuizSession = {
      ...newSession(exam.title, 'exam'),
      id: p.sessionId,
      at: new Date(p.startedAt).toISOString(),
      total: s.total,
      correct: s.correct,
      finished: true,
      byCategory: s.byCategory,
    };
    logExamAnswers(p.sessionId, qs, p.answers);
    saveSession(session);
    clearExamProgress();
    setProgress(null);
    setResult({ session, answers: p.answers });
  }

  if (result) return <ExamResults exam={exam} qs={qs} session={result.session} answers={result.answers} />;

  if (!progress) {
    return (
      <Page title={exam.title} back={href('quiz')}>
        <Card>
          <p>{qs.length} questions · {formatClock(limit)} ({limit / 60} minutes, the PANCE pace of 1 minute per question).</p>
          <ul class="bullets">
            <li>Explanations are shown after you submit, not during the exam.</li>
            <li>You can go back and change answers until you submit.</li>
            <li>The exam submits itself when time runs out. Unanswered questions count as wrong.</li>
            <li>Your place is saved if you leave the app or lock your phone; the clock keeps running.</li>
          </ul>
          {other && other.examId !== id && <p class="muted">Starting this exam discards your unfinished {examById.get(other.examId)?.title ?? 'exam'}.</p>}
          <button
            class="btn"
            onClick={() => {
              const p: ExamProgress = { examId: id, sessionId: `s${Date.now().toString(36)}`, startedAt: Date.now(), answers: {}, pos: 0 };
              saveExamProgress(p);
              setNow(Date.now());
              setProgress(p);
            }}
          >
            Start exam
          </button>
        </Card>
      </Page>
    );
  }

  const left = remainingSec(progress, limit, now);
  const q = qs[progress.pos];
  const update = (p: Partial<ExamProgress>) => {
    const next = { ...progress, ...p };
    saveExamProgress(next);
    setProgress(next);
  };
  const answeredCount = Object.keys(progress.answers).length;
  const lastQ = progress.pos + 1 >= qs.length;

  return (
    <Page title={`${exam.title}: ${progress.pos + 1} of ${qs.length}`}>
      <div class="row exam-bar">
        <span class={`chip ${left < 300 ? 'chip-warn' : ''}`} role="timer" aria-label={`Time left ${formatClock(left)}`}>⏱ {formatClock(left)}</span>
        <span class="muted small">{answeredCount} answered</span>
      </div>
      <Card><p class="stem">{q.stem}</p></Card>
      <div class="options" role="radiogroup" aria-label="Answer options">
        {q.options.map((o) => {
          const on = progress.answers[q.id] === o.key;
          return (
            <button class={`option ${on ? 'selected' : ''}`} role="radio" aria-checked={on} onClick={() => update({ answers: { ...progress.answers, [q.id]: o.key } })}>
              <span class="opt-key">{o.key}</span> {o.text}
            </button>
          );
        })}
      </div>
      <div class="row">
        <button class="btn btn-secondary" disabled={progress.pos === 0} onClick={() => update({ pos: progress.pos - 1 })}>Previous</button>
        {!lastQ && <button class="btn" onClick={() => update({ pos: progress.pos + 1 })}>Next</button>}
      </div>
      <button
        class={lastQ ? 'btn' : 'btn btn-secondary'}
        onClick={() => {
          const missing = qs.length - answeredCount;
          if (confirm(missing ? `Submit with ${missing} unanswered question${missing > 1 ? 's' : ''}? They count as wrong.` : 'Submit the exam and see your score?')) submit(progress);
        }}
      >
        Submit exam
      </button>
      <details class="jump">
        <summary>Jump to a question</summary>
        <div class="jump-grid">
          {qs.map((x, n) => (
            <button class={`jump-btn ${progress.answers[x.id] ? 'done' : ''} ${n === progress.pos ? 'here' : ''}`} onClick={() => update({ pos: n })} aria-label={`Question ${n + 1}${progress.answers[x.id] ? ', answered' : ''}`}>
              {n + 1}
            </button>
          ))}
        </div>
      </details>
    </Page>
  );
}

function ExamResults({ exam, qs, session, answers }: { exam: ExamDef; qs: Question[]; session: QuizSession; answers: Record<string, Letter> }) {
  const [onlyWrong, setOnlyWrong] = useState(true);
  const shown = qs.filter((q) => !onlyWrong || answers[q.id] !== q.answer);
  return (
    <Page title={`${exam.title} results`} back={href('quiz')}>
      <Card class="card-accent">
        <p class="score">{session.correct} / {session.total} ({pct(session.correct, session.total)}%)</p>
        <ul class="bullets">
          {Object.entries(session.byCategory).map(([id, v]) => <li>{categoryName.get(id) ?? id}: {v.correct}/{v.total}</li>)}
        </ul>
      </Card>
      <Card>
        <h3>Send this score</h3>
        <EmailProgressButton label="Email scores to preceptor" />
      </Card>
      <div class="chips" role="group" aria-label="Review filter">
        <button class={`chip-btn ${onlyWrong ? 'on' : ''}`} aria-pressed={onlyWrong} onClick={() => setOnlyWrong(true)}>Missed only</button>
        <button class={`chip-btn ${!onlyWrong ? 'on' : ''}`} aria-pressed={!onlyWrong} onClick={() => setOnlyWrong(false)}>All questions</button>
      </div>
      {shown.length === 0 && <Card><p>No missed questions. Well done.</p></Card>}
      {shown.map((q) => {
        const mine = answers[q.id];
        return (
          <Card class={mine === q.answer ? 'card-good' : 'card-bad'}>
            <div class="row"><span class="chip">Q{qs.indexOf(q) + 1}</span><ReviewBadge v={q.verification} /></div>
            <p class="stem">{q.stem}</p>
            <p><strong>Your answer:</strong> {mine ? `${mine}. ${q.options.find((o) => o.key === mine)?.text}` : 'none'}</p>
            <p><strong>Correct:</strong> {q.answer}. {q.options.find((o) => o.key === q.answer)?.text}</p>
            <p>{q.explanation}</p>
            <details>
              <summary>Why the others are wrong</summary>
              <dl class="rationale">
                {q.options.filter((o) => o.key !== q.answer).map((o) => (<><dt>{o.key}. {o.text}</dt><dd>{q.distractorRationale[o.key]}</dd></>))}
              </dl>
            </details>
            <UpToDateButton query={q.verification.uptodateQuery} />
          </Card>
        );
      })}
    </Page>
  );
}
