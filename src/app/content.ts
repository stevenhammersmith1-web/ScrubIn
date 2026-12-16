// All content is bundled at build time (validated by `npm run validate` before every build).
// The app does not parse with zod at runtime, to keep the bundle small.
import type { Blueprint, Topic, Question, OralCase, Instrument, CurriculumWeek, SutureGuide, PreCaseCard, NightCase } from '../../schemas/index.ts';
import blueprintJson from '../../content/blueprint/pance-2025.json';
import instrumentsJson from '../../content/instruments/instruments.json';

const values = <T,>(mods: Record<string, unknown>) => Object.values(mods) as T[];

export const blueprint = blueprintJson as unknown as Blueprint;
export const topics = values<Topic>(import.meta.glob('../../content/topics/*.json', { eager: true, import: 'default' }));
export const questions = values<Question[]>(import.meta.glob('../../content/questions/*.json', { eager: true, import: 'default' })).flat();
export const orals = values<OralCase>(import.meta.glob('../../content/orals/*.json', { eager: true, import: 'default' }));
export const instruments = instrumentsJson as unknown as Instrument[];
export const instrumentById = new Map(instruments.map((i) => [i.id, i]));
const guides = values<SutureGuide>(import.meta.glob('../../content/instruments/suture-guide.json', { eager: true, import: 'default' }));
export const sutureGuide: SutureGuide | undefined = guides[0];
export const curriculum = values<CurriculumWeek>(import.meta.glob('../../content/curriculum/*.json', { eager: true, import: 'default' }))
  .sort((a, b) => a.week - b.week);

const svgs = import.meta.glob('../../content/instruments/svg/*.svg', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;
export const instrumentSvg = (file: string) => svgs[`../../content/instruments/svg/${file}`];
const figureSvgs = import.meta.glob('../../content/figures/*.svg', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;
export const figureSvg = (file: string) => figureSvgs[`../../content/figures/${file}`];

export const precaseCards = values<PreCaseCard>(import.meta.glob('../../content/precase/*.json', { eager: true, import: 'default' }))
  .sort((a, b) => a.title.localeCompare(b.title));
export const precaseById = new Map(precaseCards.map((c) => [c.id, c]));

export const nightCases = values<NightCase>(import.meta.glob('../../content/nightcases/*.json', { eager: true, import: 'default' }))
  .sort((a, b) => a.condition.localeCompare(b.condition));
export const nightCaseById = new Map(nightCases.map((c) => [c.id, c]));

export const topicById = new Map(topics.map((t) => [t.id, t]));
export const questionById = new Map(questions.map((q) => [q.id, q]));
export const oralById = new Map(orals.map((o) => [o.id, o]));
export const allDays = curriculum.flatMap((w) => w.days);
export const dayByNumber = new Map(allDays.map((d) => [d.day, d]));
export const categoryName = new Map([
  ...blueprint.contentCategories.map((c) => [c.id, c.name] as const),
  [blueprint.professionalPractice.id, 'Professional Practice'] as const,
]);
