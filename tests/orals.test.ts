import { describe, expect, it } from 'vitest';
import { loadContent } from '../scripts/lib/load-content';
import { nextSteps, oralFailed, scoreOral, startOral, toggleCheck, type OralProgress } from '../src/lib/orals';

const { bundle } = loadContent();
const c = bundle.orals.find((o) => o.id === 'oral-1-ruq-pain')!;

/** Ticks every critical action in the stages on the path. */
const tickCritical = (p: OralProgress) => {
  let out = p;
  for (const id of p.path) c.stages.find((s) => s.id === id)!.criticalActions.forEach((_, i) => { out = toggleCheck(out, id, 'critical', i); });
  return out;
};

describe('mock oral flow', () => {
  it('every case can reach its end from every stage, and every stage is reachable', () => {
    for (const o of bundle.orals) {
      const ends = (id: string, seen: string[] = []): boolean =>
        !seen.includes(id) && nextSteps(o, id).some((n) => n.goTo === null || ends(n.goTo, [...seen, id]));
      for (const s of o.stages) expect(ends(s.id), `${o.id}/${s.id}`).toBe(true);
      const reached = new Set<string>();
      const walk = (id: string) => { if (!reached.has(id)) { reached.add(id); nextSteps(o, id).forEach((n) => n.goTo && walk(n.goTo)); } };
      walk(o.stages[0].id);
      expect([...reached].sort(), o.id).toEqual(o.stages.map((s) => s.id).sort());
    }
  });
  it('offers both branches after the workup, and skips the deterioration stage on the good path', () => {
    expect(nextSteps(c, 'workup').map((n) => n.goTo)).toEqual(['drainage', 'deterioration']);
    expect(nextSteps(c, 'deterioration').map((n) => n.goTo)).toEqual(['drainage']);
    expect(nextSteps(c, 'definitive')).toEqual([{ label: 'Finish and score', goTo: null }]);
  });
  it('trauma oral: a transient responder goes to the OR or detours through the CT crash', () => {
    const t = bundle.orals.find((o) => o.id === 'oral-2-trauma-hypotension')!;
    expect(nextSteps(t, 'response').map((n) => n.goTo)).toEqual(['laparotomy', 'deterioration']);
    expect(nextSteps(t, 'deterioration').map((n) => n.goTo)).toEqual(['laparotomy']);
    expect(nextSteps(t, 'laparotomy').map((n) => n.goTo)).toEqual(['icu']);
    expect(t.rubric.reduce((a, r) => a + r.maxPoints, 0)).toBe(25);
  });
});

describe('mock oral scoring', () => {
  const path = ['presentation', 'workup', 'drainage', 'post-ercp', 'definitive'];
  const done: OralProgress = { ...startOral(c, 'self'), path, rubric: { 'Data gathering': 4, Diagnosis: 5, Management: 6, Complications: 3, Communication: 99 } };

  it('passes when every critical action is done, and caps rubric points at the maximum', () => {
    const r = scoreOral(c, tickCritical(done));
    expect(r.missedCritical).toEqual([]);
    expect(oralFailed(r)).toBe(false);
    expect(r.maxPoints).toBe(25);
    expect(r.points).toBe(4 + 5 + 6 + 3 + 5);
  });
  it('fails when a critical action is missed, whatever the points', () => {
    const r = scoreOral(c, toggleCheck(tickCritical(done), 'workup', 'critical', 0));
    expect(r.missedCritical).toEqual(['Starts broad-spectrum IV antibiotics promptly']);
    expect(oralFailed(r)).toBe(true);
  });
  it('fails when a dangerous action is ticked', () => {
    expect(oralFailed(scoreOral(c, toggleCheck(tickCritical(done), 'definitive', 'dangerous', 0)))).toBe(true);
  });
  it('does not count stages the student never reached', () => {
    const r = scoreOral(c, done);
    const visited = c.stages.filter((s) => path.includes(s.id));
    expect(r.elementsTotal).toBe(visited.reduce((n, s) => n + s.expectedElements.length, 0));
    expect(r.missedCritical).not.toContain('Arranges urgent biliary drainage tonight');
  });
});
