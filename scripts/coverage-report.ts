// npm run coverage — general-surgery blueprint coverage matrix and target checks (CLAUDE.md §6).
// Writes reports/coverage.md and reports/coverage-matrix.csv.
// Exits 1 on any failed target when coverage-targets.json has "enforce": true (it is false until Phase 6).
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { loadContent, ROOT } from './lib/load-content.ts';
import { computeCoverage, round1, NO_TASK, type ScopeTopic } from '../src/lib/coverage.ts';
import { LETTERS } from '../schemas/index.ts';

const { bundle, errors } = loadContent();
if (errors.length) {
  console.error('Content does not validate; run `npm run validate` first.');
  process.exit(1);
}
const { blueprint: bp, targets, questions } = bundle;
const s = computeCoverage(bp, targets, questions);
const cols = [...bp.taskCategories.map((t) => ({ id: t.id, name: t.name })), { id: NO_TASK, name: 'No task (Prof. Practice)' }];
const label = (t: ScopeTopic) => (t.parentGroup ? `${t.parentGroup} › ${t.name}` : t.name);

// CSV matrix
const csv = [
  ['Content category', ...cols.map((t) => `"${t.name}"`), 'Total'].join(','),
  ...s.categories.map((c) => [`"${c.name}"`, ...cols.map((t) => s.matrix[c.id][t.id]), s.byCategory[c.id]].join(',')),
  ['Total', ...cols.map((t) => s.byTask[t.id] ?? 0), s.total].join(','),
].join('\n');

// Markdown report
const md: string[] = [];
md.push('# General-surgery blueprint coverage', '', `Generated ${new Date().toISOString().slice(0, 10)} · ${s.total} questions · ${s.scopeTopics.length} in-scope blueprint topics`, '');
md.push(`**Targets enforced:** ${targets.enforce ? 'yes (build fails on gaps)' : 'no (report only until Phase 6)'}`, '');
md.push('## Content × task matrix', '');
md.push(`| Category | ${cols.map((t) => t.name).join(' | ')} | Total |`);
md.push(`|---|${cols.map(() => '---:').join('|')}|---:|`);
for (const c of s.categories) md.push(`| ${c.name} | ${cols.map((t) => s.matrix[c.id][t.id] || '·').join(' | ')} | ${s.byCategory[c.id]} |`);
md.push('', '## Mix', '');
md.push(`- Pediatric: **${round1(s.pediatricPct)}%** (target ${targets.pediatricPct.min}–${targets.pediatricPct.max}%)`);
md.push(`- Surgical: **${round1(s.surgicalPct)}%** (target ≥ ${targets.surgicalPctMin}%)`);
md.push(`- Answer key: ${LETTERS.map((l) => `${l} ${round1(s.letterPct[l])}%`).join(' · ')} (target ${targets.answerLetterPct.min}–${targets.answerLetterPct.max}% each)`);
md.push(`- Task mix: ${s.taskMix.map((t) => `${t.name} ${round1(t.actualPct)}% (target ${round1(t.targetPct)}%)`).join(' · ')}`);
md.push('', `## In-scope topics under ${targets.genSurgTopicMinQuestions} questions (${s.underMinTopics.length} of ${s.scopeTopics.length})`, '');
for (const c of s.categories) {
  const rows = s.underMinTopics.filter((t) => t.categoryId === c.id);
  if (!rows.length) continue;
  md.push(`**${c.name}**`, '');
  for (const t of rows) md.push(`- ${t.count === 0 ? '⚠️ ' : ''}${label(t)} — ${t.count} (\`${t.id}\`, PDF p. ${t.pdfPage ?? '?'})`);
  md.push('');
}
md.push('## Failed targets', '');
md.push(s.failures.length ? s.failures.map((f) => `- ${f}`).join('\n') : 'None. ✓');
md.push('', `_The final exam's task mix (± ${targets.finalExamTaskTolerancePct}%) is checked by the exam generator tests (Phase 7)._`, '');

mkdirSync(join(ROOT, 'reports'), { recursive: true });
writeFileSync(join(ROOT, 'reports', 'coverage.md'), md.join('\n'));
writeFileSync(join(ROOT, 'reports', 'coverage-matrix.csv'), csv + '\n');

console.log(`Coverage: ${s.total} questions · ${s.scopeTopics.length} in-scope topics, ${s.zeroCoverageTopics.length} with none, ` +
  `${s.underMinTopics.length} under ${targets.genSurgTopicMinQuestions} · pediatric ${round1(s.pediatricPct)}% · surgical ${round1(s.surgicalPct)}% · ` +
  `keys ${LETTERS.map((l) => `${l}${round1(s.letterPct[l])}`).join(' ')}`);
console.log(`Failed targets: ${s.failures.length}.`);
for (const f of s.failures.slice(0, 8)) console.log(`  - ${f}`);
if (s.failures.length > 8) console.log(`  … ${s.failures.length - 8} more in reports/coverage.md`);
console.log('Wrote reports/coverage.md and reports/coverage-matrix.csv');

if (s.failures.length && targets.enforce) {
  console.error('\n✗ coverage targets not met (enforce: true)');
  process.exit(1);
}
console.log(targets.enforce ? '\n✓ all coverage targets met' : '\n(targets not enforced yet; build continues)');
