// npm run coverage — blueprint coverage matrix and target checks (CLAUDE.md §6).
// Writes reports/coverage.md and reports/coverage-matrix.csv.
// Exits 1 on any failed target when coverage-targets.json has "enforce": true (it is false until Phase 6).
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { loadContent, ROOT } from './lib/load-content.ts';
import { computeCoverage, round1 } from '../src/lib/coverage.ts';
import { LETTERS } from '../schemas/index.ts';

const { bundle, errors } = loadContent();
if (errors.length) {
  console.error('Content does not validate; run `npm run validate` first.');
  process.exit(1);
}
const { blueprint: bp, targets, questions } = bundle;
const s = computeCoverage(bp, targets, questions);

const cats = [...bp.contentCategories.map((c) => ({ id: c.id, name: c.name })), { id: bp.professionalPractice.id, name: 'Professional Practice' }];
const tasks = bp.taskCategories;

// CSV matrix
const csv = [
  ['Content category', ...tasks.map((t) => t.name), 'Total'].join(','),
  ...cats.map((c) => [`"${c.name}"`, ...tasks.map((t) => s.matrix[c.id][t.id]), s.byCategory[c.id]].join(',')),
  ['Total', ...tasks.map((t) => s.byTask[t.id] ?? 0), s.total].join(','),
].join('\n');

// Markdown report
const md: string[] = [];
md.push('# Blueprint coverage report', '', `Generated ${new Date().toISOString().slice(0, 10)} · ${s.total} questions`, '');
if (!bp.source.transcribed) md.push('> **Blueprint is a Phase 0 placeholder.** Topic coverage is meaningless until Phase 1.', '');
md.push(`**Targets enforced:** ${targets.enforce ? 'yes (build fails on gaps)' : 'no (report only until Phase 6)'}`, '');
md.push('## Content × task matrix', '');
md.push(`| Category | ${tasks.map((t) => t.name).join(' | ')} | Total | Target |`);
md.push(`|---|${tasks.map(() => '---:').join('|')}|---:|---:|`);
for (const c of cats) {
  const n = s.byCategory[c.id];
  const flag = n < targets.perContentCategoryMin ? ' ⚠️' : '';
  md.push(`| ${c.name} | ${tasks.map((t) => s.matrix[c.id][t.id] || '·').join(' | ')} | ${n}${flag} | ≥ ${targets.perContentCategoryMin} |`);
}
md.push('', '## Mix', '');
md.push(`- Pediatric: **${round1(s.pediatricPct)}%** (target ${targets.pediatricPct.min}–${targets.pediatricPct.max}%)`);
md.push(`- Surgical: **${round1(s.surgicalPct)}%** (target ≥ ${targets.surgicalPctMin}%)`);
md.push(`- Answer key: ${LETTERS.map((l) => `${l} ${round1(s.letterPct[l])}%`).join(' · ')} (target ${targets.answerLetterPct.min}–${targets.answerLetterPct.max}% each)`);
md.push('', '## Blueprint topics with zero questions', '');
md.push(s.zeroCoverageTopics.length ? s.zeroCoverageTopics.map((t) => `- ⚠️ **${t.name}** (\`${t.id}\`, ${t.categoryId})`).join('\n') : 'None.');
md.push('', '## Failed targets', '');
md.push(s.failures.length ? s.failures.map((f) => `- ${f}`).join('\n') : 'None. ✓');
md.push('', '_Final-exam blueprint weighting (± ' + targets.finalExamWeightTolerancePct + '%) is checked by the exam generator tests (Phase 7)._', '');

mkdirSync(join(ROOT, 'reports'), { recursive: true });
writeFileSync(join(ROOT, 'reports', 'coverage.md'), md.join('\n'));
writeFileSync(join(ROOT, 'reports', 'coverage-matrix.csv'), csv + '\n');

console.log(`Coverage: ${s.total} questions · pediatric ${round1(s.pediatricPct)}% · surgical ${round1(s.surgicalPct)}% · ` +
  `keys ${LETTERS.map((l) => `${l}${round1(s.letterPct[l])}`).join(' ')}`);
console.log(`Zero-coverage blueprint topics: ${s.zeroCoverageTopics.length}. Failed targets: ${s.failures.length}.`);
for (const f of s.failures.slice(0, 8)) console.log(`  - ${f}`);
if (s.failures.length > 8) console.log(`  … ${s.failures.length - 8} more in reports/coverage.md`);
console.log('Wrote reports/coverage.md and reports/coverage-matrix.csv');

if (s.failures.length && targets.enforce) {
  console.error('\n✗ coverage targets not met (enforce: true)');
  process.exit(1);
}
console.log(targets.enforce ? '\n✓ all coverage targets met' : '\n(targets not enforced yet; build continues)');
