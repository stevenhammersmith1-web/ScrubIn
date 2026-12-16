// npm run validate — schema + cross-reference validation of everything in /content.
// Exits 1 on any error. Warnings are printed but do not fail.
import { loadContent, svgExists, mediaExists, figureExists } from './lib/load-content.ts';
import { checkContent } from './lib/checks.ts';

const { bundle, errors: schemaErrors, files } = loadContent();
const { errors, warnings } = schemaErrors.length
  ? { errors: [], warnings: [] }
  : checkContent(bundle, { svgExists: (n) => svgExists(n), mediaExists: (n) => mediaExists(n), figureExists: (n) => figureExists(n) });
const allErrors = [...schemaErrors, ...errors];

console.log(`Validated ${files} files: ${bundle.topics.length} topics, ${bundle.questions.length} questions, ` +
  `${bundle.orals.length} orals, ${bundle.instruments.length} instruments, ${bundle.precase?.length ?? 0} pre-case cards, ${bundle.nightcases?.length ?? 0} night cases, ${bundle.curriculum.length} curriculum weeks.`);
for (const w of warnings) console.log(`  warn  ${w}`);
for (const e of allErrors) console.error(`  ERROR ${e}`);
console.log(allErrors.length ? `\n✗ ${allErrors.length} error(s), ${warnings.length} warning(s)` : `\n✓ valid (${warnings.length} warning(s))`);
process.exit(allErrors.length ? 1 : 0);
