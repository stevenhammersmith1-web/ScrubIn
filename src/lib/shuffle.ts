import type { Letter } from '../../schemas/index.ts';

// Random answer order for retried questions. The correct answer always lands in a
// different position from its original one, so position can't be remembered.
// Answers are still stored by the option's own key, never by the position shown.
export function shuffledKeys(keys: readonly Letter[], answer: Letter, rand: () => number = Math.random): Letter[] {
  const out = [...keys];
  if (out.length < 2) return out;
  const from = keys.indexOf(answer);
  for (let tries = 0; tries < 20; tries++) {
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    if (out.indexOf(answer) !== from) return out;
  }
  // Fallback: swap the answer with its neighbour.
  const at = out.indexOf(answer);
  const to = (at + 1) % out.length;
  [out[at], out[to]] = [out[to], out[at]];
  return out;
}
