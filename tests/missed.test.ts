import { describe, it, expect } from 'vitest';
import { missedQuestionIds, type AnswerLog } from '../src/lib/records.ts';

const log: AnswerLog = {
  fixed: [{ at: '2027-01-05T10:00:00Z', chosen: 'A', correct: false }, { at: '2027-01-06T10:00:00Z', chosen: 'B', correct: true }],
  right: [{ at: '2027-01-05T10:01:00Z', chosen: 'C', correct: true }],
  relapsed: [{ at: '2027-01-04T09:00:00Z', chosen: 'B', correct: true }, { at: '2027-01-07T09:00:00Z', chosen: 'D', correct: false }],
  wrong: [{ at: '2027-01-05T08:00:00Z', chosen: 'E', correct: false }],
  retired: [{ at: '2027-01-05T08:30:00Z', chosen: 'E', correct: false }],
  empty: [],
};

describe('missed questions', () => {
  it('lists questions whose latest answer was wrong, oldest miss first', () => {
    expect(missedQuestionIds(log)).toEqual(['wrong', 'retired', 'relapsed']);
  });
  it('skips questions no longer in the bank', () => {
    expect(missedQuestionIds(log, new Set(['wrong', 'relapsed', 'fixed']))).toEqual(['wrong', 'relapsed']);
  });
  it('is empty for a new student', () => {
    expect(missedQuestionIds({})).toEqual([]);
  });
});
