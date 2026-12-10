import type {
  Blueprint, CoverageTargets, Topic, Question, OralCase, Instrument, CurriculumWeek,
} from '../../schemas/index.ts';

export interface ContentBundle {
  blueprint: Blueprint;
  targets: CoverageTargets;
  topics: Topic[];
  questions: Question[];
  orals: OralCase[];
  instruments: Instrument[];
  curriculum: CurriculumWeek[];
}

/** Any content item that carries a verification block, with its type for reports and Reviewer Mode. */
export type ReviewableItem =
  | { type: 'topic'; item: Topic }
  | { type: 'question'; item: Question }
  | { type: 'oral'; item: OralCase };

export function reviewableItems(b: Pick<ContentBundle, 'topics' | 'questions' | 'orals'>): ReviewableItem[] {
  return [
    ...b.topics.map((item) => ({ type: 'topic' as const, item })),
    ...b.questions.map((item) => ({ type: 'question' as const, item })),
    ...b.orals.map((item) => ({ type: 'oral' as const, item })),
  ];
}
