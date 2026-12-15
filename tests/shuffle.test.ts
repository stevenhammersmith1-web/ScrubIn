import { describe, it, expect } from 'vitest';
import { shuffledKeys } from '../src/lib/shuffle';
import type { Letter } from '../schemas/index.ts';

const keys: Letter[] = ['A', 'B', 'C', 'D', 'E'];

describe('shuffledKeys', () => {
  it('keeps every option exactly once', () => {
    for (let n = 0; n < 200; n++) expect([...shuffledKeys(keys, 'C')].sort()).toEqual(keys);
  });
  it('always moves the correct answer to a new position', () => {
    for (const ans of keys) for (let n = 0; n < 200; n++) expect(shuffledKeys(keys, ans).indexOf(ans)).not.toBe(keys.indexOf(ans));
  });
  it('still moves the answer when the random source never changes the order', () => {
    const out = shuffledKeys(keys, 'B', () => 0.999999);
    expect(out.indexOf('B')).not.toBe(1);
    expect([...out].sort()).toEqual(keys);
  });
  it('handles a single option', () => {
    expect(shuffledKeys(['A'], 'A')).toEqual(['A']);
  });
});
