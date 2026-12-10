import { useState } from 'preact/hooks';
import { Page, Card, ReviewBadge, List } from '../components/ui';
import { orals, oralById } from '../app/content';
import { href } from '../app/router';

export function Orals() {
  return (
    <Page title="Mock orals">
      {orals.map((o) => (
        <Card>
          <h2><a href={href('oral', o.id)}>{o.title}</a></h2>
          <p class="muted">{o.durationMin} min · {o.stages.length} stages</p>
          <ReviewBadge v={o.verification} />
        </Card>
      ))}
      <Card>
        <p class="muted">Scoring, preceptor mode and the debrief summary arrive with Mock Oral #1 in Phase 3.</p>
      </Card>
    </Page>
  );
}

// Phase 0: steps through stages with reveal-on-request data. Self-scoring comes in Phase 3.
export function OralRunner({ id }: { id: string }) {
  const c = oralById.get(id);
  const [stage, setStage] = useState(0);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [showKey, setShowKey] = useState(false);
  if (!c) return <Page title="Not found" back={href('orals')}><Card>No such case.</Card></Page>;
  const s = c.stages[stage];
  const go = (n: number) => {
    setStage(n);
    setRevealed(new Set());
    setShowKey(false);
  };

  return (
    <Page title={c.title} back={href('orals')}>
      <p class="eyebrow">Stage {stage + 1} of {c.stages.length}</p>
      <Card class="card-accent"><p class="examiner">“{s.examinerPrompt}”</p></Card>
      {s.revealOnRequest?.map((r) => (
        <Card>
          {revealed.has(r.label) ? (
            <><h3>{r.label}</h3><p>{r.content}</p></>
          ) : (
            <button class="btn btn-secondary" onClick={() => setRevealed(new Set([...revealed, r.label]))}>Request: {r.label}</button>
          )}
        </Card>
      ))}
      <button class="btn btn-secondary" onClick={() => setShowKey(!showKey)}>{showKey ? 'Hide' : 'Show'} what a strong answer includes</button>
      {showKey && (
        <Card>
          <h3>Expected elements</h3><List items={s.expectedElements} />
          {s.criticalActions.length > 0 && <><h3>Critical actions</h3><List items={s.criticalActions} /></>}
          {s.dangerousActions.length > 0 && <><h3>Dangerous actions (auto-fail)</h3><List items={s.dangerousActions} /></>}
        </Card>
      )}
      <div class="row">
        {stage > 0 && <button class="btn btn-secondary" onClick={() => go(stage - 1)}>Previous stage</button>}
        {stage + 1 < c.stages.length ? (
          <button class="btn" onClick={() => go(stage + 1)}>Next stage</button>
        ) : (
          <Card><h3>Debrief</h3><p>{c.debrief}</p></Card>
        )}
      </div>
    </Page>
  );
}
