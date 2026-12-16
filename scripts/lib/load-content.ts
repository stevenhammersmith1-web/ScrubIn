// Reads every content JSON file from disk and parses it with the zod schemas.
// Returns the parsed bundle plus schema errors (with file paths), so callers can report them all at once.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { ZodType } from 'zod';
import {
  Blueprint, CoverageTargets, Topic, QuestionFile, OralCase, InstrumentFile, CurriculumWeek, SutureGuide, PreCaseCard, NightCase,
} from '../../schemas/index.ts';
import type { ContentBundle } from '../../src/lib/content-types.ts';

export const ROOT = join(import.meta.dirname, '..', '..');
export const CONTENT = join(ROOT, 'content');

export interface LoadResult {
  bundle: ContentBundle;
  errors: string[];
  files: number;
}

function jsonFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => join(dir, f));
}

export function loadContent(contentDir = CONTENT): LoadResult {
  const errors: string[] = [];
  let files = 0;
  const rel = (p: string) => relative(ROOT, p).replaceAll('\\', '/');

  function parse<T>(file: string, schema: ZodType<T>): T | undefined {
    files++;
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(file, 'utf8'));
    } catch (e) {
      errors.push(`${rel(file)}: invalid JSON (${(e as Error).message})`);
      return undefined;
    }
    const r = schema.safeParse(raw);
    if (!r.success) {
      for (const issue of r.error.issues) errors.push(`${rel(file)} @ ${issue.path.join('.') || '(root)'}: ${issue.message}`);
      return undefined;
    }
    return r.data;
  }

  const blueprint = parse(join(contentDir, 'blueprint', 'pance-2025.json'), Blueprint);
  const targets = parse(join(contentDir, 'blueprint', 'coverage-targets.json'), CoverageTargets);
  const topics = jsonFiles(join(contentDir, 'topics')).flatMap((f) => parse(f, Topic) ?? []);
  const questions = jsonFiles(join(contentDir, 'questions')).flatMap((f) => parse(f, QuestionFile) ?? []);
  const orals = jsonFiles(join(contentDir, 'orals')).flatMap((f) => parse(f, OralCase) ?? []);
  const instrumentsFile = join(contentDir, 'instruments', 'instruments.json');
  const instruments = existsSync(instrumentsFile) ? parse(instrumentsFile, InstrumentFile) ?? [] : [];
  const guideFile = join(contentDir, 'instruments', 'suture-guide.json');
  const sutureGuide = existsSync(guideFile) ? parse(guideFile, SutureGuide) : undefined;
  const curriculum = jsonFiles(join(contentDir, 'curriculum'))
    .flatMap((f) => parse(f, CurriculumWeek) ?? [])
    .sort((a, b) => a.week - b.week);

  const precase = jsonFiles(join(contentDir, 'precase')).flatMap((f) => parse(f, PreCaseCard) ?? []);
  const nightcases = jsonFiles(join(contentDir, 'nightcases')).flatMap((f) => parse(f, NightCase) ?? []);

  if (!blueprint || !targets) {
    errors.push('blueprint or coverage targets failed to load; cross-reference checks skipped');
  }

  return {
    bundle: { blueprint: blueprint!, targets: targets!, topics, questions, orals, instruments, sutureGuide, curriculum, precase, nightcases },
    errors,
    files,
  };
}

export function svgExists(name: string, contentDir = CONTENT): boolean {
  return existsSync(join(contentDir, 'instruments', 'svg', name));
}
export function figureExists(name: string, contentDir = CONTENT): boolean {
  return existsSync(join(contentDir, 'figures', name));
}
export function mediaExists(name: string, contentDir = CONTENT): boolean {
  return existsSync(join(contentDir, 'media', name));
}
