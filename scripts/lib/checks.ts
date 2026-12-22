// Cross-reference and quality checks that schemas alone can't express.
// Pure: takes a parsed bundle and file-existence callbacks, returns errors (block) and warnings (report only).
import type { ContentBundle } from '../../src/lib/content-types.ts';
import { reviewableItems } from '../../src/lib/content-types.ts';

export interface CheckResult {
  errors: string[];
  warnings: string[];
}

// A number with a clinical unit, a percentage or a threshold: these need reviewer priority (CLAUDE.md §7.5).
const HIGH_RISK_PATTERN =
  /\d\s*(mg|mcg|µg|g\b|kg|mL|L\b|units?|U\/|mEq|mmol|mm Hg|mmHg|%|°C|°F|\/min|\/mm³|cm|mm\b|hours?|days?)/i;

export function blueprintIndex(bp: ContentBundle['blueprint']) {
  const categoryIds = new Set([...bp.contentCategories.map((c) => c.id), bp.professionalPractice.id]);
  const topicToCategory = new Map<string, string>();
  const inScope = new Set<string>();
  for (const c of bp.contentCategories)
    for (const t of c.topics) {
      topicToCategory.set(t.id, c.id);
      if (t.genSurg) inScope.add(t.id);
    }
  for (const t of bp.professionalPractice.subtopics) {
    topicToCategory.set(t.id, bp.professionalPractice.id);
    if (t.genSurg) inScope.add(t.id);
  }
  const taskIds = new Set(bp.taskCategories.map((t) => t.id));
  return { categoryIds, topicToCategory, taskIds, inScope };
}

export function checkContent(
  b: ContentBundle,
  fs: { svgExists: (n: string) => boolean; mediaExists: (n: string) => boolean; figureExists?: (n: string) => boolean },
): CheckResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const { blueprint: bp } = b;
  const { categoryIds, topicToCategory, taskIds, inScope } = blueprintIndex(bp);
  const profId = bp.professionalPractice.id;
  // Everything the app teaches must sit in the general-surgery scope (genSurg: true in the blueprint).
  const scopeCheck = (where: string, bt: string) => {
    if (topicToCategory.has(bt) && !inScope.has(bt)) errors.push(`${where}: blueprint topic "${bt}" is outside the general-surgery scope`);
  };

  // --- blueprint ---
  const allBpIds = [...categoryIds, ...topicToCategory.keys(), ...taskIds];
  for (const dup of duplicates(allBpIds)) errors.push(`blueprint: duplicate id "${dup}"`);
  const contentPct = bp.contentCategories.reduce((s, c) => s + c.weightPct, 0) + bp.professionalPractice.weightPct;
  if (Math.abs(contentPct - 100) > 0.01) warnings.push(`blueprint: content weights + professional practice = ${contentPct}%, expected 100%`);
  const taskPct = bp.taskCategories.reduce((s, t) => s + t.weightPct, 0) + bp.professionalPractice.weightPct;
  if (Math.abs(taskPct - 100) > 0.01) warnings.push(`blueprint: task weights + professional practice = ${taskPct}%, expected 100%`);
  if (bp.source.transcribed) {
    for (const c of bp.contentCategories)
      for (const t of c.topics) if (!t.pdfPage) errors.push(`blueprint: topic ${t.id} has no pdfPage`);
    for (const t of bp.professionalPractice.subtopics) if (!t.pdfPage) errors.push(`blueprint: topic ${t.id} has no pdfPage`);
  } else {
    warnings.push('blueprint: not yet transcribed from the NCCPA PDF (Phase 1)');
  }
  if (inScope.size === 0) errors.push('blueprint: no topics are marked genSurg: true');

  // --- ids unique per type ---
  for (const [type, ids] of [
    ['topic', b.topics.map((t) => t.id)],
    ['question', b.questions.map((q) => q.id)],
    ['oral', b.orals.map((o) => o.id)],
    ['instrument', b.instruments.map((i) => i.id)],
    ['pre-case card', (b.precase ?? []).map((c) => c.id)],
    ['night case', (b.nightcases ?? []).map((c) => c.id)],
  ] as const)
    for (const dup of duplicates(ids)) errors.push(`${type}: duplicate id "${dup}"`);

  const topicById = new Map(b.topics.map((t) => [t.id, t]));
  const oralIds = new Set(b.orals.map((o) => o.id));

  // --- topics ---
  for (const t of b.topics)
    for (const bt of t.blueprintTopicIds) {
      if (!topicToCategory.has(bt)) errors.push(`topic ${t.id}: unknown blueprint topic "${bt}"`);
      scopeCheck(`topic ${t.id}`, bt);
    }

  // --- questions ---
  for (const q of b.questions) {
    const where = `question ${q.id}`;
    if (!categoryIds.has(q.contentCategoryId)) errors.push(`${where}: unknown contentCategoryId "${q.contentCategoryId}"`);
    if (q.contentCategoryId === profId) {
      if (q.taskCategoryId) errors.push(`${where}: Professional Practice questions have no task category (PDF p. 1)`);
    } else if (!q.taskCategoryId) errors.push(`${where}: taskCategoryId is required`);
    else if (!taskIds.has(q.taskCategoryId)) errors.push(`${where}: unknown taskCategoryId "${q.taskCategoryId}"`);
    scopeCheck(where, q.blueprintTopicId);
    const cat = topicToCategory.get(q.blueprintTopicId);
    if (!cat) errors.push(`${where}: unknown blueprintTopicId "${q.blueprintTopicId}"`);
    else if (cat !== q.contentCategoryId)
      errors.push(`${where}: blueprint topic "${q.blueprintTopicId}" belongs to "${cat}", not "${q.contentCategoryId}"`);
    if (q.topicId && !topicById.has(q.topicId)) errors.push(`${where}: unknown topicId "${q.topicId}"`);
    // PANCE / board item-writing style (CLAUDE.md §4.3)
    if (!q.stem.trim().endsWith('?')) errors.push(`${where}: stem must end with a lead-in question ("Which of the following…?")`);
    if (!/\b\d+-(year|month|week|day)-old\b/.test(q.stem)) warnings.push(`${where}: vignette gives no age ("a 45-year-old…")`);
    for (const o of q.options)
      if (/\b(always|never)\b/i.test(o.text)) warnings.push(`${where}: option ${o.key} uses an absolute ("always"/"never"), a testwise cue`);
    const lens = q.options.map((o) => o.text.length);
    const correctLen = q.options.find((o) => o.key === q.answer)!.text.length;
    const othersMean = (lens.reduce((a, b) => a + b, 0) - correctLen) / 4;
    if (correctLen === Math.max(...lens) && correctLen > 1.6 * othersMean)
      warnings.push(`${where}: the correct option is much longer than the others, a testwise cue`);
    const texts = q.options.map((o) => o.text.trim().toLowerCase());
    if (new Set(texts).size !== texts.length) errors.push(`${where}: duplicate option text`);
    if (q.distractorRationale[q.answer]?.trim())
      warnings.push(`${where}: distractorRationale has an entry for the correct answer ${q.answer}; it belongs in explanation`);
  }

  // --- orals ---
  for (const o of b.orals) {
    for (const bt of o.blueprintTopicIds) {
      if (!topicToCategory.has(bt)) errors.push(`oral ${o.id}: unknown blueprint topic "${bt}"`);
      scopeCheck(`oral ${o.id}`, bt);
    }
    for (const t of o.topicIds) if (!topicById.has(t)) errors.push(`oral ${o.id}: unknown topic "${t}"`);
  }

  // --- pre-case cards ---
  for (const c of b.precase ?? []) for (const t of c.topicIds) if (!topicById.has(t)) errors.push(`pre-case card ${c.id}: unknown topic "${t}"`);

  // --- night cases ---
  for (const c of b.nightcases ?? []) for (const t of c.topicIds) if (!topicById.has(t)) errors.push(`night case ${c.id}: unknown topic "${t}"`);

  // --- instruments ---
  for (const i of b.instruments) {
    if (i.svg && !fs.svgExists(i.svg)) errors.push(`instrument ${i.id}: missing svg file ${i.svg}`);
    if (i.photo && !fs.mediaExists(i.photo)) errors.push(`instrument ${i.id}: missing photo ${i.photo}`);
    if (!i.svg && !i.photo && i.quizable) warnings.push(`instrument ${i.id}: quizable but has no picture`);
  }
  for (const s of b.sutureGuide?.sections ?? [])
    for (const e of s.entries)
      if (e.svg && !fs.svgExists(e.svg)) errors.push(`suture guide ${s.id}/${e.id}: missing svg file ${e.svg}`);

  // --- curriculum ---
  const seenDays = new Set<number>();
  for (const w of b.curriculum) {
    for (const d of w.days) {
      if (seenDays.has(d.day)) errors.push(`curriculum: day ${d.day} appears twice`);
      seenDays.add(d.day);
      if (Math.ceil(d.day / 5) !== w.week) errors.push(`curriculum: day ${d.day} is in week ${w.week}`);
      for (const tid of d.topicIds) {
        const t = topicById.get(tid);
        if (!t) errors.push(`curriculum day ${d.day}: unknown topic "${tid}"`);
        else if (!t.days.includes(d.day)) errors.push(`curriculum day ${d.day}: topic ${tid} does not list day ${d.day} in its days`);
      }
      for (const oid of d.oralIds ?? []) if (!oralIds.has(oid)) errors.push(`curriculum day ${d.day}: unknown oral "${oid}"`);
      for (const fig of d.figures ?? [])
        if (fs.figureExists && !fs.figureExists(fig.svg)) errors.push(`curriculum day ${d.day}: missing figure file ${fig.svg}`);
      const ex = d.exam;
      if (ex?.questionIds) {
        const known = new Set(b.questions.map((q) => q.id));
        for (const qid of ex.questionIds) if (!known.has(qid)) errors.push(`exam ${ex.id}: unknown question "${qid}"`);
        for (const dup of duplicates(ex.questionIds)) errors.push(`exam ${ex.id}: question "${dup}" appears twice`);
        if (ex.questionIds.length !== ex.questionCount)
          errors.push(`exam ${ex.id}: has ${ex.questionIds.length} questions but questionCount is ${ex.questionCount}`);
        const late = b.questions.filter((q) => ex.questionIds!.includes(q.id) && q.week > w.week);
        for (const q of late) errors.push(`exam ${ex.id}: question ${q.id} is from week ${q.week}, after this exam`);
      }
    }
  }
  for (const t of b.topics)
    for (const day of t.days) {
      const d = b.curriculum.flatMap((w) => w.days).find((x) => x.day === day);
      if (!d?.topicIds.includes(t.id)) warnings.push(`topic ${t.id}: lists day ${day} but that curriculum day doesn't include it`);
    }

  // --- verification hygiene ---
  for (const { type, item } of reviewableItems(b)) {
    const text = JSON.stringify({ ...item, verification: undefined });
    if (HIGH_RISK_PATTERN.test(text) && !item.verification.highRisk)
      warnings.push(`${type} ${item.id}: contains a number with a unit but is not tagged highRisk`);
  }

  return { errors, warnings };
}

function duplicates(ids: string[]): string[] {
  const seen = new Set<string>();
  const dups = new Set<string>();
  for (const id of ids) (seen.has(id) ? dups : seen).add(id);
  return [...dups];
}
