import { useState } from 'preact/hooks';
import { Page, Card, ReviewBadge, UpToDateButton } from '../components/ui';
import { EmailProgressButton } from '../components/EmailProgress';
import { questions, questionById, categoryName } from '../app/content';
import { newSession, recordAnswer, saveSession, getSessions, getAnswers, missedQuestionIds, type QuizSession } from '../lib/records';
import type { Letter, Question } from '../../schemas/index.ts';
import { examDefs } from './Exam';
import { href } from '../app/router';
import { getExamProgress } from '../lib/exams';

const pct = (c: number, t: number) => (t ? Math.round((100 * c) / t) : 0);

const knownIds = new Set(questions.map((q) => q.id));

// Tutor mode over the whole bank, or over missed questions only. Daily/custom/spaced modes come in Phase 7.
export function Quiz() {
  const [i, setI] = useState<number | null>(null);
  const [list, setList] = useState<Question[]>(questions);
  const [chosen, setChosen] = useState<Letter | null>(null);
  const [session, setSession] = useState<QuizSession | null>(null);
  const [done, setDone] = useState<QuizSession | null>(null);

  if (done) {
    return (
      <Page title="Quiz complete">
        <Card class="card-accent">
          <p class="eyebrow">{done.title}</p>
          <p class="score">{done.correct} / {done.total} ({pct(done.correct, done.total)}%)</p>
          <ul class="bullets">
            {Object.entries(done.byCategory).map(([id, v]) => (
              <li>{categoryName.get(id) ?? id}: {v.correct}/{v.total}</li>
            ))}
          </ul>
        </Card>
        <Card>
          <h3>Send this score</h3>
          <EmailProgressButton label="Email scores to preceptor" />
        </Card>
        <button class="btn btn-secondary" onClick={() => setDone(null)}>Back to Quiz</button>
      </Page>
    );
  }

  const start = (qs: Question[], title: string) => {
    setList(qs);
    setSession(newSession(title, 'practice'));
    setI(0);
  };

  if (i === null || !session) {
    const missed = missedQuestionIds(getAnswers(), knownIds).map((id) => questionById.get(id)!);
    const recent = getSessions().filter((s) => s.total > 0).slice(-5).reverse();
    return (
      <Page title="Quiz">
        <Card>
          <h2>Practice (tutor mode)</h2>
          <p class="muted">{questions.length} questions in the bank. Explanations show after each answer.</p>
          <button class="btn" disabled={!questions.length} onClick={() => start(questions, 'Practice')}>Start</button>
        </Card>
        <Card>
          <h2>Missed questions</h2>
          <p class="muted">
            {missed.length
              ? `${missed.length} question${missed.length > 1 ? 's' : ''} you last answered wrong, in quizzes or exams. Get one right and it leaves the list.`
              : 'Nothing to redo yet. Questions you answer wrong in quizzes or exams show up here.'}
          </p>
          <button class="btn" disabled={!missed.length} onClick={() => start(missed, 'Missed questions')}>
            Redo missed questions
          </button>
        </Card>
        {examDefs.length > 0 && (
          <Card>
            <h2>Exams (timed)</h2>
            <p class="muted">One minute per question, explanations at the end.</p>
            {examDefs.map((e) => (
              <a class="btn btn-secondary tool-btn" href={href('exam', e.id)}>
                {e.title} · {e.questionIds.length} questions{getExamProgress()?.examId === e.id ? ' · resume' : ''}
              </a>
            ))}
          </Card>
        )}
        {recent.length > 0 && (
          <Card>
            <h3>Recent scores</h3>
            <ul class="bullets">
              {recent.map((s) => <li>{s.at.slice(0, 10)} {s.title}: {s.correct}/{s.total} ({pct(s.correct, s.total)}%){s.finished ? '' : ' · unfinished'}</li>)}
            </ul>
          </Card>
        )}
        <Card>
          <h3>Coming in Phase 7</h3>
          <p class="muted">Daily quiz, custom filters and spaced review.</p>
        </Card>
      </Page>
    );
  }

  const q = list[i];
  const answered = chosen !== null;
  const last = i + 1 >= list.length;
  const next = () => {
    setChosen(null);
    if (!last) return setI(i + 1);
    const finished = { ...session, finished: true };
    saveSession(finished);
    setDone(finished);
    setSession(null);
    setI(null);
  };

  return (
    <Page title={`Question ${i + 1} of ${list.length}`}>
      <div class="row">
        <span class="chip">{categoryName.get(q.contentCategoryId) ?? q.contentCategoryId}</span>
        <ReviewBadge v={q.verification} />
      </div>
      <Card><p class="stem">{q.stem}</p></Card>
      <div class="options" role="group" aria-label="Answer options">
        {q.options.map((o) => {
          const state = !answered ? '' : o.key === q.answer ? 'correct' : o.key === chosen ? 'wrong' : 'dim';
          return (
            <button
              class={`option ${state}`}
              disabled={answered}
              onClick={() => {
                setChosen(o.key);
                setSession(recordAnswer(session, q, o.key));
              }}
            >
              <span class="opt-key">{o.key}</span> {o.text}
            </button>
          );
        })}
      </div>
      {answered && (
        <>
          <Card class={chosen === q.answer ? 'card-good' : 'card-bad'}>
            <h3>{chosen === q.answer ? 'Correct' : `Incorrect. The answer is ${q.answer}.`}</h3>
            <p>{q.explanation}</p>
          </Card>
          <Card>
            <h3>Why the others are wrong</h3>
            <dl class="rationale">
              {q.options.filter((o) => o.key !== q.answer).map((o) => (
                <>
                  <dt>{o.key}. {o.text}</dt>
                  <dd>{q.distractorRationale[o.key]}</dd>
                </>
              ))}
            </dl>
          </Card>
          <UpToDateButton query={q.verification.uptodateQuery} />
          <button class="btn" onClick={next}>{last ? 'Finish and see score' : 'Next question'}</button>
        </>
      )}
    </Page>
  );
}
