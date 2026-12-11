import { useState } from 'preact/hooks';
import { Page, Card, ReviewBadge, UpToDateButton } from '../components/ui';
import { EmailProgressButton } from '../components/EmailProgress';
import { orals, oralById } from '../app/content';
import { href } from '../app/router';
import {
  type OralMode, type OralProgress, type OralResult, type StageChecks, emptyChecks, startOral, nextSteps, toggleCheck,
  scoreOral, oralFailed, getOralProgress, saveOralProgress, getOralResults, addOralResult,
} from '../lib/orals';
import type { OralCase } from '../../schemas/index.ts';

const MODE_LABEL: Record<OralMode, string> = { self: 'Self-scored', preceptor: 'Preceptor-scored' };
type Update = (edit: (p: OralProgress) => OralProgress) => void;
const ordered = [...orals].sort((a, b) => a.difficulty - b.difficulty || a.id.localeCompare(b.id));

export function Orals() {
  const results = getOralResults();
  const open = getOralProgress();
  return (
    <Page title="Mock orals">
      <Card>
        <p class="muted">Talk through each stage out loud, as you would with an attending. Score yourself, or hand the phone to your preceptor.</p>
      </Card>
      {ordered.map((o) => {
        const last = results.filter((r) => r.caseId === o.id).at(-1);
        return (
          <Card>
            <h2><a href={href('oral', o.id)}>{o.title}</a></h2>
            <p class="muted">{o.durationMin} min</p>
            {last && <p class="small">Last score: {last.points}/{last.maxPoints}{oralFailed(last) ? ' · critical miss' : ''} ({MODE_LABEL[last.mode].toLowerCase()})</p>}
            <ReviewBadge v={o.verification} />
            <a class="btn" href={href('oral', o.id)}>{open?.caseId === o.id ? 'Resume' : last ? 'Do it again' : 'Open case'}</a>
          </Card>
        );
      })}
    </Page>
  );
}

export function OralRunner({ id }: { id: string }) {
  const c = oralById.get(id);
  const [progress, setProgress] = useState<OralProgress | null>(() => {
    const p = getOralProgress();
    return p && p.caseId === id ? p : null;
  });
  const [result, setResult] = useState<OralResult | null>(null);
  if (!c) return <Page title="Not found" back={href('orals')}><Card>No such case.</Card></Page>;

  // Edits apply to the latest state, not the last render, so quick taps in a row are all kept.
  const update: Update = (edit) =>
    setProgress((prev) => {
      if (!prev) return prev;
      const next = edit(prev);
      saveOralProgress(next);
      return next;
    });
  const begin = (mode: OralMode) => {
    const other = getOralProgress();
    if (other && other.caseId !== c.id && !confirm('You have another case in progress. Start this one and lose that progress?')) return;
    setResult(null);
    const p = startOral(c, mode);
    setProgress(p);
    saveOralProgress(p);
    scrollTo(0, 0);
  };

  if (result) return <Summary c={c} r={result} onAgain={() => setResult(null)} />;
  if (!progress) return <Intro c={c} onBegin={begin} />;
  if (progress.scoring)
    return (
      <Rubric
        c={c}
        p={progress}
        onChange={update}
        onDone={() => {
          const r = scoreOral(c, progress);
          addOralResult(r);
          saveOralProgress(null);
          setProgress(null);
          setResult(r);
          scrollTo(0, 0);
        }}
      />
    );
  // The key resets revealed data and the open answer key when the stage changes.
  return <StageView key={progress.path.length} c={c} p={progress} onChange={update} onQuit={() => { saveOralProgress(null); setProgress(null); }} />;
}

function Intro({ c, onBegin }: { c: OralCase; onBegin: (m: OralMode) => void }) {
  return (
    <Page title={c.title} back={href('orals')}>
      <div class="row"><ReviewBadge v={c.verification} /></div>
      <Card>
        <h2>On your own</h2>
        <p>Read the attending's question and answer out loud. Ask for the data you want. Then open the checklist and tick only what you really said.</p>
        <button class="btn" onClick={() => onBegin('self')}>Start: score myself</button>
      </Card>
      <Card>
        <h2>With your preceptor</h2>
        <p>The preceptor holds the phone, reads the questions aloud, gives data when the student asks for it, and ticks items as they are said. The student should not see the screen.</p>
        <button class="btn btn-secondary" onClick={() => onBegin('preceptor')}>Start: Preceptor mode</button>
      </Card>
      <p class="muted small">About {c.durationMin} minutes. Missing a critical action, or choosing a dangerous one, fails the case whatever the points.</p>
    </Page>
  );
}

function CheckList({ title, kind, items, checks, onToggle }: {
  title: string; kind: keyof StageChecks; items: string[]; checks: StageChecks; onToggle: (kind: keyof StageChecks, i: number) => void;
}) {
  if (!items.length) return null;
  return (
    <fieldset class={`checks checks-${kind}`}>
      <legend>{title}</legend>
      {items.map((t, i) => (
        <label class="check">
          <input type="checkbox" checked={checks[kind].includes(i)} onChange={() => onToggle(kind, i)} />
          <span>{t}</span>
        </label>
      ))}
    </fieldset>
  );
}

function StageView({ c, p, onChange, onQuit }: { c: OralCase; p: OralProgress; onChange: Update; onQuit: () => void }) {
  const s = c.stages.find((x) => x.id === p.path.at(-1)) ?? c.stages[0];
  const preceptor = p.mode === 'preceptor';
  const checks = p.checks[s.id] ?? emptyChecks();
  const [revealed, setRevealed] = useState<string[]>([]);
  const ticked = checks.expected.length + checks.critical.length + checks.dangerous.length > 0;
  const [showKey, setShowKey] = useState(preceptor || ticked);
  const steps = nextSteps(c, s.id);

  const toggle = (k: keyof StageChecks, i: number) => onChange((q) => toggleCheck(q, s.id, k, i));
  const move = (goTo: string | null) => {
    onChange((q) => (goTo === null ? { ...q, scoring: true } : { ...q, path: [...q.path, goTo] }));
    scrollTo(0, 0);
  };

  return (
    <Page title={c.title} back={href('orals')}>
      <p class="eyebrow">Stage {p.path.length} · {MODE_LABEL[p.mode]}</p>
      <Card class="card-accent">
        {preceptor && <p class="eyebrow">Read aloud</p>}
        <p class="examiner">“{s.examinerPrompt}”</p>
      </Card>

      {!!s.revealOnRequest?.length && (
        <Card>
          <h3>{preceptor ? 'Give only when asked' : 'Request data'}</h3>
          {s.revealOnRequest.map((r) =>
            preceptor || revealed.includes(r.label) ? (
              <div class="reveal"><strong>{r.label}</strong><p>{r.content}</p></div>
            ) : (
              <button class="btn btn-secondary" onClick={() => setRevealed([...revealed, r.label])}>{r.label}</button>
            ),
          )}
        </Card>
      )}

      {!showKey ? (
        <Card>
          <p class="muted">Finish your answer out loud first. The checklist shows what the attending wanted to hear.</p>
          <button class="btn" onClick={() => setShowKey(true)}>I've answered: show the checklist</button>
        </Card>
      ) : (
        <>
          <Card>
            <CheckList title="Critical actions (must do)" kind="critical" items={s.criticalActions} checks={checks} onToggle={toggle} />
            <CheckList title="Expected in a strong answer" kind="expected" items={s.expectedElements} checks={checks} onToggle={toggle} />
            <CheckList title="Dangerous actions (tick only if said)" kind="dangerous" items={s.dangerousActions} checks={checks} onToggle={toggle} />
          </Card>
          {s.followUpPimps.length > 0 && (
            <Card>
              <h3>Follow-up questions</h3>
              {s.followUpPimps.map((f) => <details class="guide-entry" open={preceptor}><summary>{f.q}</summary><p>{f.a}</p></details>)}
            </Card>
          )}
          {steps.length > 1 || (steps[0].label !== 'Next stage' && steps[0].goTo !== null) ? (
            <Card>
              <h3>{preceptor ? 'What did the student do?' : 'What did you do?'}</h3>
              {steps.map((n) => <button class="btn btn-secondary" onClick={() => move(n.goTo)}>{n.label}</button>)}
            </Card>
          ) : (
            <button class="btn" onClick={() => move(steps[0].goTo)}>{steps[0].label}</button>
          )}
        </>
      )}
      <div class="row">
        {p.path.length > 1 && <button class="btn btn-secondary" onClick={() => { onChange((q) => ({ ...q, path: q.path.slice(0, -1) })); scrollTo(0, 0); }}>Back one stage</button>}
        <button class="btn btn-danger" onClick={() => { if (confirm('End this case without a score?')) onQuit(); }}>End case</button>
      </div>
    </Page>
  );
}

function Rubric({ c, p, onChange, onDone }: { c: OralCase; p: OralProgress; onChange: Update; onDone: () => void }) {
  const complete = c.rubric.every((r) => p.rubric[r.domain] !== undefined);
  const preview = scoreOral(c, p);
  return (
    <Page title="Score the case" back={href('orals')}>
      <Card>
        <p>Checklist: <strong>{preview.elements} of {preview.elementsTotal}</strong> expected items. {p.mode === 'preceptor' ? 'Rate the student' : 'Rate yourself'} in each area.</p>
      </Card>
      {c.rubric.map((r) => (
        <Card>
          <h3 id={`r-${r.domain}`}>{r.domain}</h3>
          <div class="chips" role="group" aria-labelledby={`r-${r.domain}`}>
            {Array.from({ length: r.maxPoints + 1 }, (_, n) => (
              <button
                class={`chip-btn ${p.rubric[r.domain] === n ? 'on' : ''}`}
                aria-pressed={p.rubric[r.domain] === n}
                onClick={() => onChange((q) => ({ ...q, rubric: { ...q.rubric, [r.domain]: n } }))}
              >
                {n}
              </button>
            ))}
          </div>
        </Card>
      ))}
      <button class="btn" disabled={!complete} onClick={onDone}>{complete ? 'See the result' : 'Rate every area to finish'}</button>
      <button class="btn btn-secondary" onClick={() => onChange((q) => ({ ...q, scoring: false }))}>Back to the last stage</button>
    </Page>
  );
}

function Summary({ c, r, onAgain }: { c: OralCase; r: OralResult; onAgain: () => void }) {
  const failed = oralFailed(r);
  return (
    <Page title="Result" back={href('orals')}>
      <Card class={failed ? 'card-bad' : 'card-good'}>
        <p class="eyebrow">{r.title} · {MODE_LABEL[r.mode]}</p>
        <p class="score">{r.points}/{r.maxPoints}</p>
        <p>{r.elements} of {r.elementsTotal} expected items covered.</p>
        <p><strong>{failed ? 'Critical fail: review the items below.' : 'All critical actions done, and nothing dangerous.'}</strong></p>
      </Card>
      {r.missedCritical.length > 0 && <Card><h3>Critical actions missed</h3><ul class="bullets">{r.missedCritical.map((t) => <li>{t}</li>)}</ul></Card>}
      {r.dangerous.length > 0 && <Card><h3>Dangerous actions chosen</h3><ul class="bullets">{r.dangerous.map((t) => <li>{t}</li>)}</ul></Card>}
      <Card><h3>Debrief</h3><p>{c.debrief}</p></Card>
      <Card><h3>Send it to your preceptor</h3><EmailProgressButton /></Card>
      <UpToDateButton query={c.verification.uptodateQuery} />
      <div class="row">
        <button class="btn btn-secondary" onClick={onAgain}>Do it again</button>
        <a class="btn btn-secondary" href={href('orals')}>All cases</a>
      </div>
    </Page>
  );
}
