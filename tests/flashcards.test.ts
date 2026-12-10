import { describe, expect, it } from 'vitest';
import { buildDeck, type FlashMode } from '../src/lib/flashcards';
import { loadContent } from '../scripts/lib/load-content';

const { bundle } = loadContent();
const quizable = bundle.instruments.filter((i) => i.quizable);

// Deterministic generator so failures can be reproduced.
function seeded(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

describe('instrument flashcards', () => {
  it('has at least 40 instruments, each with a drawing (Phase 2)', () => {
    expect(bundle.instruments.length).toBeGreaterThanOrEqual(40);
    for (const i of bundle.instruments) expect(i.svg || i.photo, i.id).toBeTruthy();
  });

  for (const mode of ['picture-to-name', 'name-to-picture', 'use-to-name'] as FlashMode[]) {
    it(`${mode}: one card per instrument, four distinct choices including the answer`, () => {
      const deck = buildDeck(bundle.instruments, mode, seeded(7));
      expect(deck.map((c) => c.answerId).sort()).toEqual(quizable.map((i) => i.id).sort());
      for (const c of deck) {
        expect(c.choiceIds).toHaveLength(4);
        expect(new Set(c.choiceIds).size).toBe(4);
        expect(c.choiceIds).toContain(c.answerId);
        if (mode === 'use-to-name') expect(bundle.instruments.find((i) => i.id === c.answerId)!.commonUses).toContain(c.use);
      }
    });
  }

  it('prefers wrong choices from the same category', () => {
    const deck = buildDeck(bundle.instruments, 'picture-to-name', seeded(3));
    const cat = new Map(bundle.instruments.map((i) => [i.id, i.category]));
    const kelly = deck.find((c) => c.answerId === 'kelly-clamp')!;
    expect(kelly.choiceIds.filter((id) => id !== 'kelly-clamp' && cat.get(id) === 'clamping')).toHaveLength(2);
  });

  it('the suture guide loads and is marked for review', () => {
    expect(bundle.sutureGuide?.sections.length).toBeGreaterThan(0);
    expect(bundle.sutureGuide?.verification.highRisk).toBe(true);
  });
});
