import { useState } from 'preact/hooks';
import { Page, Card, ReviewBadge, UpToDateButton, List } from '../components/ui';
import { nightCases, nightCaseById, topicById } from '../app/content';
import { href } from '../app/router';
import { useSettings } from '../app/settings';
import { APP_NAME } from '../app/config';
import { mailtoUrl } from '../lib/progress';
import {
  ANSWER_MAX, getNightProgress, saveNightProgress, clearNightProgress, startNight, score, nightCaseEmail, type NightProgress,
} from '../lib/nightcases';
import type { NightCase } from '../../schemas/index.ts';

function MadeUpNote() {
  return (
    <p class="muted small">
      This is a made-up patient. Write only about this case, and never type anything about a real patient.
    </p>
  );
}

export function NightCaseList() {
  const progress = getNightProgress();
  return (
    <Page title="Night cases" back={href('curriculum')}>
      <Card>
        <p>
          Saw one of these with your preceptor today? Work through a similar patient tonight, whatever day of the rotation it is.
          Write your answer at each step, check it against the model answer, then email your write-up to your preceptor.
        </p>
        <MadeUpNote />
      </Card>
      <Card>
        <ul class="links">
          {nightCases.map((c) => {
            const p = progress[c.id];
            const done = p?.finishedAt ? score(c, p) : null;
            return (
              <li>
                <a href={href('night', c.id)}>
                  {c.condition}
                  {done ? <span class="chip">{done.covered}/{done.total}</span> : p ? <span class="chip chip-warn">In progress</span> : null}
                </a>
              </li>
            );
          })}
        </ul>
      </Card>
    </Page>
  );
}

export function NightCasePage({ id }: { id: string }) {
  const c = nightCaseById.get(id);
  const [p, setP] = useState<NightProgress | null>(() => (c ? getNightProgress()[c.id] ?? null : null));
  if (!c) return <Page title="Not found" back={href('night')}><Card>No such case.</Card></Page>;

  const update = (next: NightProgress) => {
    saveNightProgress(next);
    setP(next);
  };

  return (
    <Page title={c.title} back={href('night')}>
      <div class="row"><ReviewBadge v={c.verification} /></div>
      <Card class="card-accent">
        <p><strong>{c.patient}</strong></p>
        <MadeUpNote />
      </Card>
      {!p ? (
        <Card>
          <p class="muted">{c.steps.length} steps, about 30 to 45 minutes. Your answers stay on this phone until you email them.</p>
          <button class="btn" onClick={() => update(startNight(c))}>Start the case</button>
        </Card>
      ) : p.finishedAt ? (
        <Finished c={c} p={p} onRestart={() => { clearNightProgress(c.id); setP(null); }} />
      ) : (
        <>
          {c.steps.slice(0, p.step).map((s, i) => (
            <details class="card night-done">
              <summary>Step {i + 1}: {s.title} <span class="chip">{(p.covered[i] ?? []).length}/{s.modelAnswer.length}</span></summary>
              <StepReview c={c} p={p} i={i} />
            </details>
          ))}
          <CurrentStep c={c} p={p} update={update} />
        </>
      )}
      <p class="muted small">
        Read more:{' '}
        {c.topicIds.map((t, n) => (
          <>{n > 0 && ' · '}<a href={href('topic', t)}>{topicById.get(t)?.title ?? t}</a></>
        ))}
      </p>
      <UpToDateButton query={c.verification.uptodateQuery} />
    </Page>
  );
}

function CurrentStep({ c, p, update }: { c: NightCase; p: NightProgress; update: (p: NightProgress) => void }) {
  const i = p.step;
  const s = c.steps[i];
  const answer = p.answers[i] ?? '';
  const ticked = new Set(p.covered[i] ?? []);
  const last = i === c.steps.length - 1;
  const setAnswer = (v: string) => update({ ...p, answers: p.answers.map((a, n) => (n === i ? v.slice(0, ANSWER_MAX) : a)) });
  const toggle = (n: number) => {
    const next = new Set(ticked);
    if (next.has(n)) next.delete(n); else next.add(n);
    update({ ...p, covered: p.covered.map((cv, k) => (k === i ? [...next].sort((a, b) => a - b) : cv)) });
  };
  return (
    <Card>
      <p class="eyebrow">Step {i + 1} of {c.steps.length}</p>
      <h2>{s.title}</h2>
      {s.findings && s.findings.length > 0 && (
        <div class="night-findings">
          <h3>New information</h3>
          <List items={s.findings} />
        </div>
      )}
      <p><strong>{s.prompt}</strong></p>
      {p.revealed ? (
        <div class="night-answer">
          <h3>Your answer</h3>
          <p class="stem">{answer}</p>
        </div>
      ) : (
        <>
          <label class="field">
            Your answer
            <textarea rows={6} maxLength={ANSWER_MAX} value={answer} onInput={(e) => setAnswer(e.currentTarget.value)} />
          </label>
          <p class="muted small">{answer.length}/{ANSWER_MAX} characters. Short notes are fine.</p>
        </>
      )}
      {!p.revealed ? (
        <button class="btn" disabled={!answer.trim()} onClick={() => update({ ...p, revealed: true })}>
          {answer.trim() ? 'Check my answer' : 'Write your answer first'}
        </button>
      ) : (
        <>
          <fieldset class="checks">
            <legend>Model answer: tick what you covered</legend>
            {s.modelAnswer.map((m, n) => (
              <label class="check">
                <input type="checkbox" checked={ticked.has(n)} onChange={() => toggle(n)} />
                <span>{m}</span>
              </label>
            ))}
          </fieldset>
          <button
            class="btn"
            onClick={() => update(last
              ? { ...p, step: c.steps.length, revealed: false, finishedAt: new Date().toISOString() }
              : { ...p, step: i + 1, revealed: false })}
          >
            {last ? 'Finish the case' : 'Next step'}
          </button>
        </>
      )}
    </Card>
  );
}

function StepReview({ c, p, i }: { c: NightCase; p: NightProgress; i: number }) {
  const s = c.steps[i];
  const ticked = new Set(p.covered[i] ?? []);
  return (
    <div class="night-review">
      {s.findings && s.findings.length > 0 && <List items={s.findings} />}
      <p><strong>{s.prompt}</strong></p>
      <p class="stem">{(p.answers[i] ?? '').trim() || '(left blank)'}</p>
      <ul class="bullets">
        {s.modelAnswer.map((m, n) => <li class={ticked.has(n) ? 'night-hit' : 'night-miss'}>{ticked.has(n) ? '✓ ' : '✗ '}{m}</li>)}
      </ul>
    </div>
  );
}

function Finished({ c, p, onRestart }: { c: NightCase; p: NightProgress; onRestart: () => void }) {
  const s = useSettings();
  const [copied, setCopied] = useState(false);
  const { covered, total } = score(c, p);
  const email = () => nightCaseEmail(c, p, { studentName: s.studentName, school: s.school, appName: APP_NAME, now: new Date() });
  const copy = async () => {
    const { subject, body } = email();
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${body}`);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <>
      <Card class="card-accent">
        <h2>Case done</h2>
        <p>You covered <strong>{covered} of {total}</strong> points in the model answers.</p>
        {s.preceptorEmail.trim() ? (
          <>
            <button class="btn" onClick={() => { const { subject, body } = email(); location.href = mailtoUrl(s.preceptorEmail, subject, body); }}>
              Email my write-up
            </button>
            <p class="muted small">Opens your email app with your answers filled in. Check it, then press Send. To: {s.preceptorEmail}</p>
          </>
        ) : (
          <p class="muted">Add your preceptor's email in More → Settings to send your write-up.</p>
        )}
        <button class="btn btn-secondary" onClick={copy}>{copied ? 'Copied' : 'Copy my write-up'}</button>
      </Card>
      {c.steps.map((st, i) => (
        <details class="card night-done">
          <summary>Step {i + 1}: {st.title} <span class="chip">{(p.covered[i] ?? []).length}/{st.modelAnswer.length}</span></summary>
          <StepReview c={c} p={p} i={i} />
        </details>
      ))}
      <button class="btn btn-secondary" onClick={() => { if (confirm('Clear your answers and start this case again?')) onRestart(); }}>Start over</button>
    </>
  );
}
