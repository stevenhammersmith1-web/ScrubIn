import { describe, it, expect } from 'vitest';
import { summarize, progressEmail, mailtoUrl, startedEmail } from '../src/lib/progress.ts';
import type { AnswerLog, QuizSession } from '../src/lib/records.ts';

const answers: AnswerLog = {
  q1: [{ at: '2027-01-05T10:00:00Z', chosen: 'A', correct: false }, { at: '2027-01-06T10:00:00Z', chosen: 'B', correct: true }],
  q2: [{ at: '2027-01-05T10:01:00Z', chosen: 'C', correct: true }],
};
const cat = (id: string) => ({ q1: 'gi', q2: 'cv' })[id];
const names = (id: string) => ({ gi: 'GI', cv: 'CV' })[id] ?? id;

describe('progress summary', () => {
  it('scores each question by its first attempt', () => {
    const s = summarize(answers, cat, names);
    expect(s.answered).toBe(2);
    expect(s.firstTryCorrect).toBe(1);
    expect(s.byCategory).toEqual(expect.arrayContaining([
      { id: 'gi', name: 'GI', correct: 0, total: 1 },
      { id: 'cv', name: 'CV', correct: 1, total: 1 },
    ]));
  });

  it('builds an email with name, checkpoint and session scores', () => {
    const sessions: QuizSession[] = [{ id: 's1', at: '2027-01-05T10:00:00Z', title: 'Practice', kind: 'practice', total: 10, correct: 7, finished: true, byCategory: {} }];
    const { subject, body } = progressEmail(
      { studentName: 'Pat Lee', school: 'Ohio State PA Program', startDate: '2027-01-04', rotationDay: 5, answers, sessions, categoryName: names, appName: 'Scrub In', now: new Date('2027-01-08T12:00:00Z') },
      summarize(answers, cat, names),
      'End of Week 1',
    );
    expect(subject).toBe('Scrub In progress: Pat Lee (End of Week 1)');
    expect(body).toContain('Student: Pat Lee');
    expect(body).toContain('School: Ohio State PA Program');
    expect(body).toContain('day 5 of 19');
    expect(body).toContain('Practice: 7/10 (70%)');
    expect(body).toContain('Correct on first try: 1 (50%)');
  });

  it('lists mock oral scores and flags critical fails', () => {
    const { body } = progressEmail(
      {
        studentName: 'Pat Lee', startDate: null, rotationDay: 10, answers, sessions: [], categoryName: names, appName: 'Scrub In', now: new Date(),
        orals: [{ id: 'o1', caseId: 'c', title: 'Mock Oral #1', at: '2027-01-15T10:00:00Z', mode: 'preceptor', points: 20, maxPoints: 25, elements: 30, elementsTotal: 35, missedCritical: ['Starts antibiotics'], dangerous: [] }],
      },
      summarize(answers, cat, names),
    );
    expect(body).toContain('Mock Oral #1: 20/25 (critical fail), scored by preceptor');
  });

  it('encodes subject and body in the mailto link', () => {
    const url = mailtoUrl('preceptor@example.com', 'A & B', 'line 1\nline 2');
    expect(url).toBe('mailto:preceptor@example.com?subject=A%20%26%20B&body=line%201%0Aline%202');
  });
});

describe('started email', () => {
  it('carries name, school and start date', () => {
    const { subject, body } = startedEmail({ studentName: ' Pat Lee ', school: 'Ohio State PA Program', startDate: '2027-01-04', appName: 'Scrub In' });
    expect(subject).toBe('Scrub In: Pat Lee started the surgery rotation');
    expect(body).toContain('Student: Pat Lee\nSchool: Ohio State PA Program\nRotation start: 2027-01-04');
  });
});
