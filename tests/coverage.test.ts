import { describe, it, expect } from 'vitest';
import { loadContent } from '../scripts/lib/load-content.ts';
import { computeCoverage } from '../src/lib/coverage.ts';

describe('computeCoverage', () => {
  const { bundle } = loadContent();
  const s = computeCoverage(bundle.blueprint, bundle.targets, bundle.questions);

  it('counts every question once in the matrix', () => {
    const sum = Object.values(s.matrix).flatMap((r) => Object.values(r)).reduce((a, b) => a + b, 0);
    expect(sum).toBe(bundle.questions.length);
  });

  it('answer-key percentages sum to 100', () => {
    expect(Object.values(s.letterPct).reduce((a, b) => a + b, 0)).toBeCloseTo(100);
  });

  it('reports a failure when the bank is below the minimum', () => {
    expect(s.failures.some((f) => f.startsWith('bank has'))).toBe(true);
  });
});
