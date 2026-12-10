// Instrument flashcards (CLAUDE.md §9): name ↔ picture ↔ use, as 4-choice cards.
import type { Instrument } from '../../schemas/index.ts';

export type FlashMode = 'picture-to-name' | 'name-to-picture' | 'use-to-name';

export interface FlashCard {
  answerId: string;
  /** The use shown as the prompt in use-to-name mode. */
  use?: string;
  /** Four instrument ids including the answer, in display order. */
  choiceIds: string[];
}

export type Rng = () => number;

export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Builds a shuffled deck with one card per quizable instrument.
 * Wrong choices come from the same category first, so cards test real distinctions
 * (Kelly vs Kocher), then from other categories to make up four.
 */
export function buildDeck(all: readonly Instrument[], mode: FlashMode, rng: Rng = Math.random, choices = 4): FlashCard[] {
  const pool = all.filter((i) => i.quizable && (mode === 'picture-to-name' || mode === 'name-to-picture' ? i.svg || i.photo : true));
  return shuffle(pool, rng).map((answer) => {
    const same = shuffle(pool.filter((i) => i.id !== answer.id && i.category === answer.category), rng);
    const other = shuffle(pool.filter((i) => i.category !== answer.category), rng);
    const wrong = [...same.slice(0, 2), ...other].slice(0, choices - 1);
    if (wrong.length < choices - 1) wrong.push(...same.slice(2, 2 + choices - 1 - wrong.length));
    const card: FlashCard = { answerId: answer.id, choiceIds: shuffle([answer, ...wrong], rng).map((i) => i.id) };
    if (mode === 'use-to-name') card.use = answer.commonUses[Math.floor(rng() * answer.commonUses.length)];
    return card;
  });
}
