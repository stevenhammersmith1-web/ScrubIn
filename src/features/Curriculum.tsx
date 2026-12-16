import { Page, Card, ReviewBadge, UpToDateButton, List } from '../components/ui';
import { curriculum, dayByNumber, topicById, oralById, precaseCards, nightCases } from '../app/content';
import { href } from '../app/router';
import { useState } from 'preact/hooks';
import { Figures } from '../components/Figures';

export function Curriculum() {
  return (
    <Page title="Curriculum">
      {precaseCards.length > 0 && (
        <Card>
          <h2>Pre-case cards</h2>
          <p class="muted">Steps, anatomy and likely attending questions for {precaseCards.length} common operations. Read one before you scrub.</p>
          <a class="btn btn-secondary" href={href('cases')}>Open pre-case cards</a>
        </Card>
      )}
      {nightCases.length > 0 && (
        <Card>
          <h2>Night cases</h2>
          <p class="muted">Saw a big case today? Work through a similar made-up patient tonight and email your write-up. {nightCases.length} cases, open any day.</p>
          <a class="btn btn-secondary" href={href('night')}>Open night cases</a>
        </Card>
      )}
      {curriculum.map((w) => (
        <Card>
          <p class="eyebrow">Week {w.week}</p>
          <h2>{w.title}</h2>
          <ul class="links">
            {w.days.map((d) => (
              <li>
                <a href={href('day', d.day)}>
                  <span class="day-num">Day {d.day}</span> {d.title}
                  {d.exam && <span class="chip">Exam</span>}
                </a>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </Page>
  );
}

const TOOL_LABELS = { instruments: 'Instrument library', flashcards: 'Instrument flashcards', sutures: 'Sutures, needles and knots' } as const;

export function DayPage({ n }: { n: number }) {
  const d = dayByNumber.get(n);
  if (!d) return <Page title="Not found" back={href('curriculum')}><Card>No such day.</Card></Page>;
  return (
    <Page title={`Day ${d.day}: ${d.title}`} back={href('curriculum')}>
      <Card>
        <p>{d.focus}</p>
      </Card>
      {d.topicIds.length > 0 ? (
        <Card>
          <h3>Topics</h3>
          <ul class="links">{d.topicIds.map((id) => <li><a href={href('topic', id)}>{topicById.get(id)?.title ?? id}</a></li>)}</ul>
        </Card>
      ) : !(d.exam?.questionIds || d.oralIds?.length) && (
        <Card>
          <h3>Topics</h3>
          <p class="muted">Content for this day is written in a later phase.</p>
        </Card>
      )}
      {d.figures && d.figures.length > 0 && <Figures figures={d.figures} />}
      {d.tools && d.tools.length > 0 && (
        <Card>
          <h3>Study tools for today</h3>
          {d.tools.map((t) => <a class="btn btn-secondary tool-btn" href={href(t)}>{TOOL_LABELS[t]}</a>)}
        </Card>
      )}
      {(d.exam?.questionIds || d.oralIds?.length || d.quiz.todayCount + d.quiz.spiralCount > 0) && (
        <Card>
          <h3>Test yourself</h3>
          {d.quiz.todayCount + d.quiz.spiralCount > 0 && <a class="btn" href={href('quiz', 'day', d.day)}>Day {d.day} quiz</a>}
          {d.exam?.questionIds && <a class="btn" href={href('exam', d.exam.id)}>{d.exam.title}</a>}
          {d.oralIds?.map((id) => <a class="btn btn-secondary" href={href('oral', id)}>{oralById.get(id)?.title ?? id}</a>)}
        </Card>
      )}
      {d.verifyTask && <Card><h3>Verify one fact in UpToDate</h3><p>{d.verifyTask}</p></Card>}
    </Page>
  );
}

export function FlipCard({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <button class={`flip ${open ? 'open' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open}>
      <span class="flip-q">{q}</span>
      {open ? <span class="flip-a">{a}</span> : <span class="flip-hint">Tap to reveal</span>}
    </button>
  );
}

export function TopicPage({ id }: { id: string }) {
  const t = topicById.get(id);
  if (!t) return <Page title="Not found" back={href('curriculum')}><Card>No such topic.</Card></Page>;
  return (
    <Page title={t.title} back={href('day', t.days[0])}>
      <div class="row"><ReviewBadge v={t.verification} /></div>
      <Card><p>{t.summary}</p></Card>
      <Card><h3>Key points</h3><List items={t.keyPoints} /></Card>
      <Card><h3>Presentation</h3><List items={t.presentation} /></Card>
      <Card><h3>Workup</h3><List items={t.workup} /></Card>
      <Card><h3>Management</h3><List items={t.management} /></Card>
      <Card><h3>Complications</h3><List items={t.complications} /></Card>
      {t.localProtocol && <Card class="card-accent"><h3>Local protocol</h3><p>{t.localProtocol}</p></Card>}
      <Card>
        <h3>Attending questions</h3>
        <div class="flips">{t.pimpQuestions.map((p) => <FlipCard q={p.q} a={p.a} />)}</div>
      </Card>
      <Card><h3>Pearls</h3><List items={t.pearls} /></Card>
      {precaseCards.some((c) => c.topicIds.includes(t.id)) && (
        <Card>
          <h3>Before you scrub</h3>
          <ul class="links">
            {precaseCards.filter((c) => c.topicIds.includes(t.id)).map((c) => <li><a href={href('case', c.id)}>Pre-case card: {c.title}</a></li>)}
          </ul>
        </Card>
      )}
      {nightCases.some((c) => c.topicIds.includes(t.id)) && (
        <Card>
          <h3>Work a case tonight</h3>
          <ul class="links">
            {nightCases.filter((c) => c.topicIds.includes(t.id)).map((c) => <li><a href={href('night', c.id)}>Night case: {c.condition}</a></li>)}
          </ul>
        </Card>
      )}
      <UpToDateButton query={t.verification.uptodateQuery} />
    </Page>
  );
}
