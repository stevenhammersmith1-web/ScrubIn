// Builds a day's quiz: questions on the topics first taught that day, then spiral review from topics
// taught on earlier days (the day's revisited topics first, then any earlier topic). When a day has
// fewer new-topic questions than planned, spiral review makes up the difference. Questions the student has never answered come first, so taking the quiz again
// brings up the ones not yet seen. Pure, so it can be unit tested.
import type { CurriculumWeek, Question, Topic } from '../../schemas/index.ts';
import type { AnswerLog } from './records';

type CurriculumDay = CurriculumWeek['days'][number];

export interface DayQuizParts { today: Question[]; spiral: Question[] }

const pick = (pool: Question[], n: number, answers: AnswerLog, rand: () => number, preferred?: Set<string>): Question[] => {
  const keyed = pool.map((q) => ({
    q,
    pref: preferred && !(q.topicId && preferred.has(q.topicId)) ? 1 : 0,
    seen: answers[q.id]?.length ? 1 : 0,
    r: rand(),
  }));
  keyed.sort((a, b) => a.pref - b.pref || a.seen - b.seen || a.r - b.r);
  return keyed.slice(0, n).map((k) => k.q);
};

export function dayQuizParts(
  day: Pick<CurriculumDay, 'day' | 'topicIds' | 'quiz'>,
  topicById: ReadonlyMap<string, Pick<Topic, 'id' | 'days'>>,
  questions: readonly Question[],
  answers: AnswerLog,
  rand: () => number = Math.random,
): DayQuizParts {
  const isNew = (id: string) => topicById.get(id)?.days[0] === day.day;
  const newIds = new Set(day.topicIds.filter(isNew));
  const revisited = new Set(day.topicIds.filter((id) => !isNew(id)));
  const earlier = (id: string) => (topicById.get(id)?.days[0] ?? Infinity) < day.day;
  const today = pick(questions.filter((q) => q.topicId && newIds.has(q.topicId)), day.quiz.todayCount, answers, rand);
  const spiralCount = day.quiz.spiralCount + day.quiz.todayCount - today.length;
  const spiral = pick(questions.filter((q) => q.topicId && earlier(q.topicId)), spiralCount, answers, rand, revisited);
  return { today, spiral };
}

export const dayQuizQuestions = (...args: Parameters<typeof dayQuizParts>): Question[] => {
  const { today, spiral } = dayQuizParts(...args);
  return [...today, ...spiral];
};
