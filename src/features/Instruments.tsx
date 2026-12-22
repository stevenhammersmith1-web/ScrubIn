import { useMemo, useState } from 'preact/hooks';
import { Page, Card, ReviewBadge, List } from '../components/ui';
import { instruments, instrumentById, instrumentSvg, sutureGuide } from '../app/content';
import { href } from '../app/router';
import { buildDeck, type FlashMode } from '../lib/flashcards';
import type { Instrument } from '../../schemas/index.ts';

const CATEGORIES: { id: Instrument['category']; label: string }[] = [
  { id: 'cutting', label: 'Cutting' },
  { id: 'grasping', label: 'Grasping' },
  { id: 'clamping', label: 'Clamping' },
  { id: 'retracting', label: 'Retracting' },
  { id: 'suturing', label: 'Suturing' },
  { id: 'suction', label: 'Suction' },
  { id: 'stapling', label: 'Stapling' },
  { id: 'laparoscopic', label: 'Laparoscopic' },
  { id: 'other', label: 'Other' },
];
const categoryLabel = (c: Instrument['category']) => CATEGORIES.find((x) => x.id === c)?.label ?? c;

function Picture({ i, small }: { i: Instrument; small?: boolean }) {
  const svg = i.svg ? instrumentSvg(i.svg) : undefined;
  if (!svg) return null;
  return <div class={`instrument-svg ${small ? 'thumb' : ''}`} aria-hidden={small} dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function Instruments() {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<Instrument['category'] | ''>('');
  const needle = q.trim().toLowerCase();
  const shown = instruments.filter(
    (i) =>
      (!cat || i.category === cat) &&
      (!needle || [i.name, ...i.aliases, ...i.commonUses].some((t) => t.toLowerCase().includes(needle))),
  );
  return (
    <Page title="Instruments" back={href('more')}>
      <div class="row">
        <a class="btn" href={href('flashcards')}>Flashcards</a>
        <a class="btn btn-secondary" href={href('sutures')}>Sutures and knots</a>
      </div>
      <label class="field">
        Search by name or use
        <input type="search" value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder="e.g. Kelly, bowel, fascia" />
      </label>
      <div class="chips" role="group" aria-label="Filter by category">
        <button class={`chip-btn ${cat === '' ? 'on' : ''}`} aria-pressed={cat === ''} onClick={() => setCat('')}>All</button>
        {CATEGORIES.filter((c) => instruments.some((i) => i.category === c.id)).map((c) => (
          <button class={`chip-btn ${cat === c.id ? 'on' : ''}`} aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      <p class="muted small">{shown.length} of {instruments.length} instruments</p>
      <ul class="instrument-list">
        {shown.map((i) => (
          <li>
            <a href={href('instrument', i.id)}>
              <Picture i={i} small />
              <span>
                <strong>{i.name}</strong>
                <span class="muted small">{categoryLabel(i.category)}{i.aliases.length ? ` · ${i.aliases[0]}` : ''}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </Page>
  );
}

export function InstrumentPage({ id }: { id: string }) {
  const i = instrumentById.get(id);
  if (!i) return <Page title="Not found" back={href('instruments')}><Card>No such instrument.</Card></Page>;
  return (
    <Page title={i.name} back={href('instruments')}>
      {i.verification && <div class="row"><ReviewBadge v={i.verification} /></div>}
      <Card>
        <Picture i={i} />
        <p class="eyebrow">{categoryLabel(i.category)}</p>
        {i.aliases.length > 0 && <p class="muted">Also called: {i.aliases.join(', ')}</p>}
        <p>{i.description}</p>
      </Card>
      <Card><h3>Uses</h3><List items={i.commonUses} /></Card>
      {i.handlingTips.length > 0 && <Card><h3>Handling tips</h3><List items={i.handlingTips} /></Card>}
      <p class="muted small">Drawings are simplified outlines to help you recognize the shape. Ask your scrub tech to show you the real thing.</p>
    </Page>
  );
}

const MODES: { id: FlashMode; label: string }[] = [
  { id: 'picture-to-name', label: 'Picture → name' },
  { id: 'name-to-picture', label: 'Name → picture' },
  { id: 'use-to-name', label: 'Use → name' },
];

export function Flashcards() {
  const [mode, setMode] = useState<FlashMode>('picture-to-name');
  const [round, setRound] = useState(0);
  const deck = useMemo(() => buildDeck(instruments, mode), [mode, round]);
  const [pos, setPos] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState({ right: 0, seen: 0 });
  const [missed, setMissed] = useState<string[]>([]);

  const restart = (m: FlashMode = mode) => {
    setMode(m);
    setRound((r) => r + 1);
    setPos(0);
    setPicked(null);
    setScore({ right: 0, seen: 0 });
    setMissed([]);
  };

  const card = deck[pos];
  const done = !card;
  const answer = card && instrumentById.get(card.answerId)!;

  const choose = (choiceId: string) => {
    if (picked || !card) return;
    setPicked(choiceId);
    const right = choiceId === card.answerId;
    setScore((s) => ({ right: s.right + (right ? 1 : 0), seen: s.seen + 1 }));
    if (!right) setMissed((m) => [...m, card.answerId]);
  };

  return (
    <Page title="Instrument flashcards" back={href('instruments')}>
      <div class="chips" role="group" aria-label="Card type">
        {MODES.map((m) => (
          <button class={`chip-btn ${mode === m.id ? 'on' : ''}`} aria-pressed={mode === m.id} onClick={() => restart(m.id)}>
            {m.label}
          </button>
        ))}
      </div>
      {done ? (
        <Card>
          <h2>Deck finished</h2>
          <p class="score">{score.right} / {score.seen}</p>
          {missed.length > 0 && (
            <>
              <h3>Review these</h3>
              <ul class="links">{missed.map((id) => <li><a href={href('instrument', id)}>{instrumentById.get(id)?.name}</a></li>)}</ul>
            </>
          )}
          <button class="btn" onClick={() => restart()}>Shuffle and start again</button>
        </Card>
      ) : (
        <Card>
          <p class="muted small">Card {pos + 1} of {deck.length} · {score.right} right</p>
          {mode === 'picture-to-name' && <><h2>Which instrument is this?</h2><Picture i={answer!} /></>}
          {mode === 'name-to-picture' && <h2>Which picture is the {answer!.name}?</h2>}
          {mode === 'use-to-name' && <><h2>Which instrument would you use for this?</h2><p class="prompt">{card.use}</p></>}
          <div class={mode === 'name-to-picture' ? 'options picture-options' : 'options'}>
            {card.choiceIds.map((id) => {
              const i = instrumentById.get(id)!;
              const state = !picked ? '' : id === card.answerId ? 'correct' : id === picked ? 'wrong' : 'dim';
              return (
                <button class={`option ${state}`} disabled={!!picked} onClick={() => choose(id)} aria-label={mode === 'name-to-picture' && !picked ? `Picture ${card.choiceIds.indexOf(id) + 1}` : i.name}>
                  {mode === 'name-to-picture' ? (
                    <span class="picture-choice"><Picture i={i} />{picked && <span class="small">{i.name}</span>}</span>
                  ) : (
                    i.name
                  )}
                </button>
              );
            })}
          </div>
          {picked && (
            <>
              <p class={picked === card.answerId ? 'good' : 'bad'}>
                {picked === card.answerId ? 'Correct.' : `It's the ${answer!.name}.`} {answer!.description}
              </p>
              <button class="btn" onClick={() => { setPicked(null); setPos(pos + 1); }}>
                {pos + 1 < deck.length ? 'Next card' : 'See results'}
              </button>
            </>
          )}
        </Card>
      )}
    </Page>
  );
}

function GuideFigure({ file }: { file?: string }) {
  const svg = file ? instrumentSvg(file) : undefined;
  if (!svg) return null;
  return <div class="guide-figure" dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function Sutures() {
  if (!sutureGuide) return <Page title="Sutures and knots" back={href('instruments')}><Card>Not available yet.</Card></Page>;
  const g = sutureGuide;
  return (
    <Page title={g.title} back={href('instruments')}>
      <div class="row"><ReviewBadge v={g.verification} /></div>
      <Card><p>{g.intro}</p></Card>
      {g.sections.map((s) => (
        <Card>
          <h2>{s.title}</h2>
          {s.intro && <p class="muted">{s.intro}</p>}
          {s.entries.map((e) => (
            <details class="guide-entry">
              <summary>
                {e.name}
                {e.aliases && <span class="muted small"> · {e.aliases.join(', ')}</span>}
              </summary>
              <GuideFigure file={e.svg} />
              <List items={e.facts} />
            </details>
          ))}
        </Card>
      ))}
    </Page>
  );
}
