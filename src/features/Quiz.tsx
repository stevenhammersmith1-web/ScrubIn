import { useState } from 'preact/hooks';
import { Page, Card, ReviewBadge, UpToDateButton } from '../components/ui';
import { questions, categoryName } from '../app/content';
import { load, save } from '../lib/storage';
import type { Letter, Question } from '../../schemas/index.ts';

type AnswerLog = Record<string, { at: string; chosen: Letter; correct: boolean }[]>;

function record(q: Question, chosen: Letter) {
  const log = load<AnswerLog>('answers', {});
  (log[q.id] ??= []).push({ at: new Date().toISOString(), chosen, correct: chosen === q.answer });
  save('answers', log);
}

// Phase 0: tutor mode over the whole bank. Daily/custom/missed/spaced/exam modes come in Phase 7.
export function Quiz() {
  const [i, setI] = useState<number | null>(null);
  const [chosen, setChosen] = useState<Letter | null>(null);

  if (i === null) {
    return (
      <Page title="Quiz">
        <Card>
          <h2>Practice (tutor mode)</h2>
          <p class="muted">{questions.length} questions in the bank. Explanations show after each answer.</p>
          <button class="btn" disabled={!questions.length} onClick={() => setI(0)}>Start</button>
        </Card>
        <Card>
          <h3>Coming in Phase 7</h3>
          <p class="muted">Daily quiz, custom filters, missed questions, spaced review, weekly exams and the timed final exam.</p>
        </Card>
      </Page>
    );
  }

  const q = questions[i];
  const done = chosen !== null;
  const next = () => {
    setChosen(null);
    setI(i + 1 < questions.length ? i + 1 : null);
  };

  return (
    <Page title={`Question ${i + 1} of ${questions.length}`}>
      <div class="row">
        <span class="chip">{categoryName.get(q.contentCategoryId) ?? q.contentCategoryId}</span>
        <ReviewBadge v={q.verification} />
      </div>
      <Card><p class="stem">{q.stem}</p></Card>
      <div class="options" role="group" aria-label="Answer options">
        {q.options.map((o) => {
          const state = !done ? '' : o.key === q.answer ? 'correct' : o.key === chosen ? 'wrong' : 'dim';
          return (
            <button
              class={`option ${state}`}
              disabled={done}
              onClick={() => {
                setChosen(o.key);
                record(q, o.key);
              }}
            >
              <span class="opt-key">{o.key}</span> {o.text}
            </button>
          );
        })}
      </div>
      {done && (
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
          <button class="btn" onClick={next}>{i + 1 < questions.length ? 'Next question' : 'Finish'}</button>
        </>
      )}
    </Page>
  );
}
