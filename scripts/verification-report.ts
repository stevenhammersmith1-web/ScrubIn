// npm run verification — lists every content item not yet verified, high-risk first (CLAUDE.md §7).
// Writes reports/verification.md and reports/verification.csv.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { loadContent, ROOT } from './lib/load-content.ts';
import { reviewableItems } from '../src/lib/content-types.ts';
import { uptodateLink } from '../src/app/config.ts';

const { bundle, errors } = loadContent();
if (errors.length) {
  console.error('Content does not validate; run `npm run validate` first.');
  process.exit(1);
}
const items = reviewableItems(bundle);
const pending = items
  .filter(({ item }) => item.verification.status !== 'verified')
  .sort((a, b) => Number(!!b.item.verification.highRisk) - Number(!!a.item.verification.highRisk));

const counts = items.reduce<Record<string, number>>((m, { item }) => ((m[item.verification.status] = (m[item.verification.status] ?? 0) + 1), m), {});
const esc = (s: string) => `"${s.replaceAll('"', '""')}"`;

const csv = ['type,id,status,highRisk,uptodateQuery,uptodateLink,notes',
  ...pending.map(({ type, item: { id, verification: v } }) =>
    [type, id, v.status, v.highRisk ? 'yes' : '', esc(v.uptodateQuery), uptodateLink(v.uptodateQuery), esc(v.notes ?? '')].join(','))];

const md = ['# Verification report', '', `Generated ${new Date().toISOString().slice(0, 10)}`, '',
  `Status: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(' · ')} · total ${items.length}`, '',
  '| Type | ID | Status | High risk | UpToDate |', '|---|---|---|---|---|',
  ...pending.map(({ type, item: { id, verification: v } }) =>
    `| ${type} | \`${id}\` | ${v.status} | ${v.highRisk ? '⚠️' : ''} | [${v.uptodateQuery}](${uptodateLink(v.uptodateQuery)}) |`), ''];

mkdirSync(join(ROOT, 'reports'), { recursive: true });
writeFileSync(join(ROOT, 'reports', 'verification.md'), md.join('\n'));
writeFileSync(join(ROOT, 'reports', 'verification.csv'), csv.join('\n') + '\n');
console.log(`Verification: ${pending.length} of ${items.length} items not verified ` +
  `(${pending.filter((p) => p.item.verification.highRisk).length} high-risk). Wrote reports/verification.md and .csv`);
