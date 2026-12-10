// Blueprint coverage statistics for the question bank (CLAUDE.md §6). Pure, so tests and the app can use it.
// Scope is general surgery: only blueprint topics with genSurg: true count toward coverage.
import type { Blueprint, CoverageTargets, Question, Letter } from '../../schemas/index.ts';
import { LETTERS } from '../../schemas/index.ts';

/** Column key for Professional Practice questions, which have no task category. */
export const NO_TASK = '(none)';

export interface ScopeTopic {
  id: string;
  name: string;
  parentGroup?: string;
  categoryId: string;
  pdfPage?: number;
}

export interface CoverageStats {
  total: number;
  /** Content categories that have at least one in-scope topic, plus Professional Practice. */
  categories: { id: string; name: string }[];
  /** matrix[categoryId][taskId | NO_TASK] = count */
  matrix: Record<string, Record<string, number>>;
  byCategory: Record<string, number>;
  byTask: Record<string, number>;
  byBlueprintTopic: Record<string, number>;
  scopeTopics: ScopeTopic[];
  zeroCoverageTopics: ScopeTopic[];
  underMinTopics: (ScopeTopic & { count: number })[];
  pediatricPct: number;
  surgicalPct: number;
  letterPct: Record<Letter, number>;
  /** actual vs target % for each task, over questions that carry a task */
  taskMix: { id: string; name: string; actualPct: number; targetPct: number }[];
  failures: string[];
}

const pct = (n: number, d: number) => (d === 0 ? 0 : (100 * n) / d);
export const round1 = (n: number) => Math.round(n * 10) / 10;

export function scopeTopics(bp: Blueprint): ScopeTopic[] {
  return [
    ...bp.contentCategories.flatMap((c) =>
      c.topics.filter((t) => t.genSurg).map((t) => ({ id: t.id, name: t.name, parentGroup: t.parentGroup, categoryId: c.id, pdfPage: t.pdfPage })),
    ),
    ...bp.professionalPractice.subtopics
      .filter((t) => t.genSurg)
      .map((t) => ({ id: t.id, name: t.name, categoryId: bp.professionalPractice.id, pdfPage: t.pdfPage })),
  ];
}

export function computeCoverage(bp: Blueprint, targets: CoverageTargets, questions: Question[]): CoverageStats {
  const scope = scopeTopics(bp);
  const scopeCats = new Set(scope.map((t) => t.categoryId));
  const categories = [
    ...bp.contentCategories.filter((c) => scopeCats.has(c.id)).map((c) => ({ id: c.id, name: c.name })),
    { id: bp.professionalPractice.id, name: 'Professional Practice' },
  ];
  const tasks = bp.taskCategories;
  const columns = [...tasks.map((t) => t.id), NO_TASK];
  const total = questions.length;

  const matrix: CoverageStats['matrix'] = {};
  for (const c of categories) matrix[c.id] = Object.fromEntries(columns.map((t) => [t, 0]));
  const byCategory: Record<string, number> = Object.fromEntries(categories.map((c) => [c.id, 0]));
  const byTask: Record<string, number> = Object.fromEntries(columns.map((t) => [t, 0]));
  const byBlueprintTopic: Record<string, number> = {};
  const letters = Object.fromEntries(LETTERS.map((l) => [l, 0])) as Record<Letter, number>;

  for (const q of questions) {
    const task = q.taskCategoryId ?? NO_TASK;
    if (matrix[q.contentCategoryId]?.[task] !== undefined) matrix[q.contentCategoryId][task]++;
    byCategory[q.contentCategoryId] = (byCategory[q.contentCategoryId] ?? 0) + 1;
    byTask[task] = (byTask[task] ?? 0) + 1;
    byBlueprintTopic[q.blueprintTopicId] = (byBlueprintTopic[q.blueprintTopicId] ?? 0) + 1;
    letters[q.answer]++;
  }

  const zeroCoverageTopics = scope.filter((t) => !byBlueprintTopic[t.id]);
  const underMinTopics = scope
    .map((t) => ({ ...t, count: byBlueprintTopic[t.id] ?? 0 }))
    .filter((t) => t.count < targets.genSurgTopicMinQuestions);
  const pediatricPct = pct(questions.filter((q) => q.pediatric).length, total);
  const surgicalPct = pct(questions.filter((q) => q.surgical).length, total);
  const letterPct = Object.fromEntries(LETTERS.map((l) => [l, pct(letters[l], total)])) as Record<Letter, number>;

  // Task mix: questions with a task, against the task weights rescaled to 100%.
  const taskWeightSum = tasks.reduce((s, t) => s + t.weightPct, 0);
  const withTask = questions.filter((q) => q.taskCategoryId);
  const taskMix = tasks.map((t) => ({
    id: t.id,
    name: t.name,
    actualPct: pct(withTask.filter((q) => q.taskCategoryId === t.id).length, withTask.length),
    targetPct: pct(t.weightPct, taskWeightSum),
  }));

  // ---- failures against targets ----
  const failures: string[] = [];
  if (total < targets.bankTotalMin) failures.push(`bank has ${total} questions; target ≥ ${targets.bankTotalMin}`);
  for (const t of taskMix) {
    if (t.actualPct === 0) failures.push(`task "${t.name}" has no questions`);
    else if (Math.abs(t.actualPct - t.targetPct) > targets.taskWeightTolerancePct)
      failures.push(`task "${t.name}": ${round1(t.actualPct)}% of items; target ${round1(t.targetPct)}% ± ${targets.taskWeightTolerancePct}`);
  }
  if (pediatricPct < targets.pediatricPct.min || pediatricPct > targets.pediatricPct.max)
    failures.push(`pediatric ${round1(pediatricPct)}%; target ${targets.pediatricPct.min}–${targets.pediatricPct.max}%`);
  if (surgicalPct < targets.surgicalPctMin) failures.push(`surgical ${round1(surgicalPct)}%; target ≥ ${targets.surgicalPctMin}%`);
  for (const l of LETTERS)
    if (letterPct[l] < targets.answerLetterPct.min || letterPct[l] > targets.answerLetterPct.max)
      failures.push(`answer ${l} is ${round1(letterPct[l])}% of keys; target ${targets.answerLetterPct.min}–${targets.answerLetterPct.max}%`);
  if (underMinTopics.length)
    failures.push(`${underMinTopics.length} of ${scope.length} in-scope topics have < ${targets.genSurgTopicMinQuestions} questions (${zeroCoverageTopics.length} have none)`);

  return {
    total, categories, matrix, byCategory, byTask, byBlueprintTopic, scopeTopics: scope, zeroCoverageTopics, underMinTopics,
    pediatricPct, surgicalPct, letterPct, taskMix, failures,
  };
}
