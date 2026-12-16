import type {
  Blueprint, CoverageTargets, Topic, Question, OralCase, Instrument, CurriculumWeek, SutureGuide, PreCaseCard, NightCase,
} from '../../schemas/index.ts';

export interface ContentBundle {
  blueprint: Blueprint;
  targets: CoverageTargets;
  topics: Topic[];
  questions: Question[];
  orals: OralCase[];
  instruments: Instrument[];
  sutureGuide?: SutureGuide;
  curriculum: CurriculumWeek[];
  precase?: PreCaseCard[];
  nightcases?: NightCase[];
}

/** Any content item that carries a verification block, with its type for reports and Reviewer Mode. */
export type ReviewableItem =
  | { type: 'topic'; item: Topic }
  | { type: 'question'; item: Question }
  | { type: 'oral'; item: OralCase }
  | { type: 'instrument'; item: Instrument & { verification: NonNullable<Instrument['verification']> } }
  | { type: 'reference'; item: SutureGuide }
  | { type: 'precase'; item: PreCaseCard }
  | { type: 'nightcase'; item: NightCase };

export function reviewableItems(
  b: Pick<ContentBundle, 'topics' | 'questions' | 'orals'> & Partial<Pick<ContentBundle, 'instruments' | 'sutureGuide' | 'precase' | 'nightcases'>>,
): ReviewableItem[] {
  return [
    ...b.topics.map((item) => ({ type: 'topic' as const, item })),
    ...b.questions.map((item) => ({ type: 'question' as const, item })),
    ...b.orals.map((item) => ({ type: 'oral' as const, item })),
    ...(b.instruments ?? []).flatMap((i) => (i.verification ? [{ type: 'instrument' as const, item: { ...i, verification: i.verification } }] : [])),
    ...(b.sutureGuide ? [{ type: 'reference' as const, item: b.sutureGuide }] : []),
    ...(b.precase ?? []).map((item) => ({ type: 'precase' as const, item })),
    ...(b.nightcases ?? []).map((item) => ({ type: 'nightcase' as const, item })),
  ];
}
