// Blueprint coverage statistics for the question bank (CLAUDE.md §6). Pure, so tests and the app can use it.
import type { Blueprint, CoverageTargets, Question, Letter } from '../../schemas/index.ts';
import { LETTERS } from '../../schemas/index.ts';

export interface CoverageStats {
  total: number;
  /** matrix[categoryId][taskId] = count */
  matrix: Record<string, Record<string, number>>;
  byCategory: Record<string, number>;
  byTask: Record<string, number>;
  byBlueprintTopic: Record<string, number>;
  zeroCoverageTopics: { id: string; name: string; categoryId: string }[];
  pediatricPct: number;
  surgicalPct: number;
  letterPct: Record<Letter, number>;
  failures: string[];
}

const pct = (n: number, d: number) => (d === 0 ? 0 : (100 * n) / d);
export const round1 = (n: number) => Math.round(n * 10) / 10;

export function computeCoverage(bp: Blueprint, targets: CoverageTargets, questions: Question[]): CoverageStats {
  const categories = [...bp.contentCategories.map((c) => ({ id: c.id, name: c.name })), { id: bp.professionalPractice.id, name: 'Professional Practice' }];
  const tasks = bp.taskCategories;
  const total = questions.length;

  const matrix: CoverageStats['matrix'] = {};
  for (const c of categories) matrix[c.id] = Object.fromEntries(tasks.map((t) => [t.id, 0]));
  const byCategory: Record<string, number> = Object.fromEntries(categories.map((c) => [c.id, 0]));
  const byTask: Record<string, number> = Object.fromEntries(tasks.map((t) => [t.id, 0]));
  const byBlueprintTopic: Record<string, number> = {};
  const letters = Object.fromEntries(LETTERS.map((l) => [l, 0])) as Record<Letter, number>;

  for (const q of questions) {
    if (matrix[q.contentCategoryId]?.[q.taskCategoryId] !== undefined) matrix[q.contentCategoryId][q.taskCategoryId]++;
    byCategory[q.contentCategoryId] = (byCategory[q.contentCategoryId] ?? 0) + 1;
    byTask[q.taskCategoryId] = (byTask[q.taskCategoryId] ?? 0) + 1;
    byBlueprintTopic[q.blueprintTopicId] = (byBlueprintTopic[q.blueprintTopicId] ?? 0) + 1;
    letters[q.answer]++;
  }

  const zeroCoverageTopics = [
    ...bp.contentCategories.flatMap((c) => c.topics.map((t) => ({ id: t.id, name: t.name, categoryId: c.id }))),
    ...bp.professionalPractice.subtopics.map((t) => ({ id: t.id, name: t.name, categoryId: bp.professionalPractice.id })),
  ].filter((t) => !byBlueprintTopic[t.id]);

  const pediatricPct = pct(questions.filter((q) => q.pediatric).length, total);
  const surgicalPct = pct(questions.filter((q) => q.surgical).length, total);
  const letterPct = Object.fromEntries(LETTERS.map((l) => [l, pct(letters[l], total)])) as Record<Letter, number>;

  // ---- failures against targets ----
  const failures: string[] = [];
  if (total < targets.bankTotalMin) failures.push(`bank has ${total} questions; target ≥ ${targets.bankTotalMin}`);
  for (const c of categories)
    if (byCategory[c.id] < targets.perContentCategoryMin)
      failures.push(`${c.name}: ${byCategory[c.id]} questions; target ≥ ${targets.perContentCategoryMin}`);

  // Task mix is compared on non-professional-practice items, against task weights rescaled to 100%.
  const taskWeightSum = tasks.reduce((s, t) => s + t.weightPct, 0);
  const clinical = questions.filter((q) => q.contentCategoryId !== bp.professionalPractice.id);
  for (const t of tasks) {
    const n = clinical.filter((q) => q.taskCategoryId === t.id).length;
    const actual = pct(n, clinical.length);
    const target = pct(t.weightPct, taskWeightSum);
    if (n === 0) failures.push(`task "${t.name}" has no questions`);
    else if (Math.abs(actual - target) > targets.taskWeightTolerancePct)
      failures.push(`task "${t.name}": ${round1(actual)}% of clinical items; target ${round1(target)}% ± ${targets.taskWeightTolerancePct}`);
  }

  if (pediatricPct < targets.pediatricPct.min || pediatricPct > targets.pediatricPct.max)
    failures.push(`pediatric ${round1(pediatricPct)}%; target ${targets.pediatricPct.min}–${targets.pediatricPct.max}%`);
  if (surgicalPct < targets.surgicalPctMin) failures.push(`surgical ${round1(surgicalPct)}%; target ≥ ${targets.surgicalPctMin}%`);
  for (const l of LETTERS)
    if (letterPct[l] < targets.answerLetterPct.min || letterPct[l] > targets.answerLetterPct.max)
      failures.push(`answer ${l} is ${round1(letterPct[l])}% of keys; target ${targets.answerLetterPct.min}–${targets.answerLetterPct.max}%`);
  for (const id of targets.surgicalBlueprintTopicIds) {
    const n = byBlueprintTopic[id] ?? 0;
    if (n < targets.surgicalBlueprintTopicMinQuestions)
      failures.push(`surgical topic ${id}: ${n} questions; target ≥ ${targets.surgicalBlueprintTopicMinQuestions}`);
  }
  if (zeroCoverageTopics.length) failures.push(`${zeroCoverageTopics.length} blueprint topic(s) have zero questions`);

  return { total, matrix, byCategory, byTask, byBlueprintTopic, zeroCoverageTopics, pediatricPct, surgicalPct, letterPct, failures };
}
