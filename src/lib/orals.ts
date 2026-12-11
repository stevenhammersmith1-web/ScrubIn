// Mock oral scoring (CLAUDE.md §4.4, §9). Pure logic plus device storage.
import { load, save } from './storage';
import type { OralCase } from '../../schemas/index.ts';

export type OralMode = 'self' | 'preceptor';
type Stage = OralCase['stages'][number];

/** Items ticked in one stage, by their index in the stage's lists. */
export interface StageChecks { expected: number[]; critical: number[]; dangerous: number[] }
export const emptyChecks = (): StageChecks => ({ expected: [], critical: [], dangerous: [] });

export interface OralProgress {
  caseId: string;
  mode: OralMode;
  startedAt: string; // ISO
  path: string[]; // stage ids in the order visited; the last one is current
  checks: Record<string, StageChecks>;
  scoring: boolean; // true once the stages are done and the rubric is being filled in
  rubric: Record<string, number>;
}

export interface OralResult {
  id: string;
  caseId: string;
  title: string;
  at: string;
  mode: OralMode;
  points: number; // rubric total
  maxPoints: number;
  elements: number; // expected elements covered, in the stages visited
  elementsTotal: number;
  missedCritical: string[];
  dangerous: string[];
}

export const startOral = (c: OralCase, mode: OralMode, now = new Date()): OralProgress => ({
  caseId: c.id, mode, startedAt: now.toISOString(), path: [c.stages[0].id], checks: {}, scoring: false, rubric: {},
});

export interface NextStep { label: string; goTo: string | null } // null = finish the case

/** Where the case can go from a stage: its branches, otherwise the next stage in order, otherwise the end. */
export function nextSteps(c: OralCase, stageId: string): NextStep[] {
  const i = c.stages.findIndex((s) => s.id === stageId);
  const s = c.stages[i];
  if (s?.branches?.length) return s.branches.map((b) => ({ label: b.ifStudent, goTo: b.goTo }));
  const next = c.stages[i + 1];
  return [next ? { label: 'Next stage', goTo: next.id } : { label: 'Finish and score', goTo: null }];
}

export function toggleCheck(p: OralProgress, stageId: string, kind: keyof StageChecks, index: number): OralProgress {
  const cur = p.checks[stageId] ?? emptyChecks();
  const list = cur[kind].includes(index) ? cur[kind].filter((n) => n !== index) : [...cur[kind], index];
  return { ...p, checks: { ...p.checks, [stageId]: { ...cur, [kind]: list } } };
}

/** Scores only the stages the student actually went through. */
export function scoreOral(c: OralCase, p: OralProgress, now = new Date()): OralResult {
  const visited = [...new Set(p.path)].map((id) => c.stages.find((s) => s.id === id)).filter((s): s is Stage => !!s);
  let elements = 0, elementsTotal = 0;
  const missedCritical: string[] = [];
  const dangerous: string[] = [];
  for (const s of visited) {
    const k = p.checks[s.id] ?? emptyChecks();
    elements += k.expected.length;
    elementsTotal += s.expectedElements.length;
    s.criticalActions.forEach((t, i) => { if (!k.critical.includes(i)) missedCritical.push(t); });
    s.dangerousActions.forEach((t, i) => { if (k.dangerous.includes(i)) dangerous.push(t); });
  }
  const maxPoints = c.rubric.reduce((n, r) => n + r.maxPoints, 0);
  const points = c.rubric.reduce((n, r) => n + Math.min(r.maxPoints, Math.max(0, p.rubric[r.domain] ?? 0)), 0);
  return {
    id: `o${now.getTime().toString(36)}`, caseId: c.id, title: c.title, at: p.startedAt, mode: p.mode,
    points, maxPoints, elements, elementsTotal, missedCritical, dangerous,
  };
}

/** A missed critical action or any dangerous action fails the case, whatever the points (§4.4). */
export const oralFailed = (r: Pick<OralResult, 'missedCritical' | 'dangerous'>) => r.missedCritical.length > 0 || r.dangerous.length > 0;

const PROGRESS = 'oralInProgress';
const RESULTS = 'oralResults';
export const getOralProgress = () => load<OralProgress | null>(PROGRESS, null);
export const saveOralProgress = (p: OralProgress | null) => save(PROGRESS, p);
export const getOralResults = () => load<OralResult[]>(RESULTS, []);
export const addOralResult = (r: OralResult) => save(RESULTS, [...getOralResults(), r]);
