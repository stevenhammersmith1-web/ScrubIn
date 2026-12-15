import { useState } from 'preact/hooks';
import { Page, Card, ReviewBadge, UpToDateButton } from '../components/ui';
import { EmailProgressButton } from '../components/EmailProgress';
import { questions, questionById, categoryName, dayByNumber, topicById } from '../app/content';
import { useSettings } from '../app/settings';
import { parseLocalDate, rotationDay, TOTAL_DAYS } from '../lib/rotation';
import { dayQuizQuestions } from '../lib/dayQuiz';
import { newSession, recordAnswer, saveSession, getSessions, getAnswers, missedQuestionIds, type QuizSession } from '../lib/records';
import type { Letter, Question } from '../../schemas/index.ts';
import { examDefs } from './Exam';
import { href } from '../app/router';
import { getExamProgress } from '../lib/exams';
import { shuffledKeys } from '../lib/shuffle';

const LETTERS: Letter[] = ['A', 'B', 'C', 'D', 'E'];

const pct = (c: number, t: number) => (t ? Math.round((100 * c) / t) : 0);

const knownIds = new Set(questions.map((q) => q.id));

// Tutor mode over the whole bank, or over missed questions only. Missed questions come back with
// their answers in a new random order each time, shown as A to E by position; answers are still
// recorded by the option's own key, so saved progress and the answer key are unaffected. A day's quiz
// (#/quiz/day/<n>, or today's day when no day is given) draws on that day's topics, unseen questions first.
// Custom and spaced modes come in Phase 7.
export function Quiz({ day: dayArg }: { day?: number } = {}) {
  const settings = useSettings();
  const [i, setI] = useState<number | null>(null);
  const [list, setList] = useState<Question[]>(questions);
  const [order, setOrder] = useState<Map<string, Letter[]> | null>(null);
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

  const start = (qs: Question[], title: string, shuffle = false, kind: QuizSession['kind'] = 'practice') => {
    setList(qs);
    setOrder(shuffle ? new Map(qs.map((q): [string, Letter[]] => [q.id, shuffledKeys(q.options.map((o) => o.key), q.answer)])) : null);
    setSession(newSession(title, kind));
    setI(0);
  };

  if (i === null || !session) {
    const missed = missedQuestionIds(getAnswers(), knownIds).map((id) => questionById.get(id)!);
    const recent = getSessions().filter((s) => s.total > 0).slice(-5).reverse();
    const startDate = settings.startDate ? parseLocalDate(settings.startDate) : null;
    const todayN = startDate ? rotationDay(startDate, new Date()) : 0;
    const dayN = dayArg ?? (todayN >= 1 && todayN <= TOTAL_DAYS ? todayN : undefined);
    const qDay = dayN !== undefined ? dayByNumber.get(dayN) : undefined;
    const dayQs = qDay ? dayQuizQuestions(qDay, topicById, questions, getAnswers()) : [];
    return (
      <Page title="Quiz">
        {qDay && dayQs.length > 0 && (
          <Card class="card-accent">
            <h2>Day {qDay.day} quiz</h2>
            <p class="muted">
              {qDay.title}: {dayQs.length} questions, on the day's new topics first, then spiral review. Questions you haven't
              answered come first, so take it again to see the rest.
            </p>
            <button class="btn" onClick={() => start(dayQs, `Day ${qDay.day} quiz`, false, 'daily')}>Start Day {qDay.day} quiz</button>
          </Card>
        )}
        <Card>
          <h2>Practice (tutor mode)</h2>
          <p class="muted">{questions.length} questions in the bank. Explanations show after each answer.</p>
          <button class="btn" disabled={!questions.length} onClick={() => start(questions, 'Practice')}>Start</button>
        </Card>
        <Card>
          <h2>Missed questions</h2>
          <p class="muted">
            {missed.length
              ? `${missed.length} question${missed.length > 1 ? 's' : ''} you last answered wrong, in quizzes or exams. Get one right and it leaves the list. Answers come back in a new order each time.`
              : 'Nothing to redo yet. Questions you answer wrong in quizzes or exams show up here.'}
          </p>
          <button class="btn" disabled={!missed.length} onClick={() => start(missed, 'Missed questions', true)}>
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
          <p class="muted">Custom filters and spaced review.</p>
        </Card>
      </Page>
    );
  }

  const q = list[i];
  const keys = order?.get(q.id);
  const shown = keys ? keys.map((k) => q.options.find((o) => o.key === k)!) : q.options;
  const label = (key: Letter) => (keys ? LETTERS[keys.indexOf(key)] : key);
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
        {shown.map((o) => {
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
              <span class="opt-key">{label(o.key)}</span> {o.text}
            </button>
          );
        })}
      </div>
      {answered && (
        <>
          <Card class={chosen === q.answer ? 'card-good' : 'card-bad'}>
            <h3>{chosen === q.answer ? 'Correct' : `Incorrect. The answer is ${label(q.answer)}.`}</h3>
            <p>{q.explanation}</p>
          </Card>
          <Card>
            <h3>Why the others are wrong</h3>
            <dl class="rationale">
              {shown.filter((o) => o.key !== q.answer).map((o) => (
                <>
                  <dt>{label(o.key)}. {o.text}</dt>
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
