import { useState } from 'preact/hooks';
import { Page, Card, ReviewBadge, UpToDateButton } from '../components/ui';
import { precaseCards, precaseById, topicById } from '../app/content';
import { href } from '../app/router';
import { FlipCard } from './Curriculum';

export function PreCaseList() {
  return (
    <Page title="Pre-case cards" back={href('curriculum')}>
      <Card>
        <p class="muted">One screen per operation: the key steps, the anatomy and the questions attendings tend to ask. Read it in the few minutes before you scrub.</p>
        <ul class="links">
          {precaseCards.map((c) => <li><a href={href('case', c.id)}>{c.title}</a></li>)}
        </ul>
      </Card>
    </Page>
  );
}

const TABS = [
  ['steps', 'Steps'],
  ['anatomy', 'Anatomy'],
  ['questions', 'Questions'],
] as const;

export function PreCasePage({ id }: { id: string }) {
  const c = precaseById.get(id);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('steps');
  if (!c) return <Page title="Not found" back={href('cases')}><Card>No such card.</Card></Page>;
  return (
    <Page title={c.title} back={href('cases')}>
      <div class="row"><ReviewBadge v={c.verification} /></div>
      <div class="chips" role="tablist" aria-label="Card sections">
        {TABS.map(([k, label]) => (
          <button class={`chip-btn ${tab === k ? 'on' : ''}`} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>
      <Card class="precase">
        {tab === 'steps' && <ol class="steps">{c.steps.map((s) => <li>{s}</li>)}</ol>}
        {tab === 'anatomy' && <ul class="bullets">{c.anatomy.map((s) => <li>{s}</li>)}</ul>}
        {tab === 'questions' && <div class="flips">{c.attendingQuestions.map((p) => <FlipCard q={p.q} a={p.a} />)}</div>}
      </Card>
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
