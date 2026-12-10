import { describe, it, expect } from 'vitest';
import { rotationDay, parseLocalDate } from '../src/lib/rotation.ts';

const d = (s: string) => parseLocalDate(s)!;

describe('rotationDay', () => {
  // 2027-01-04 is a Monday.
  it('is 0 before the start', () => expect(rotationDay(d('2027-01-04'), d('2027-01-03'))).toBe(0));
  it('is 1 on a Monday start', () => expect(rotationDay(d('2027-01-04'), d('2027-01-04'))).toBe(1));
  it('is 5 on Friday', () => expect(rotationDay(d('2027-01-04'), d('2027-01-08'))).toBe(5));
  it('holds at 5 over the weekend', () => expect(rotationDay(d('2027-01-04'), d('2027-01-10'))).toBe(5));
  it('is 6 the next Monday', () => expect(rotationDay(d('2027-01-04'), d('2027-01-11'))).toBe(6));
  it('is 20 on the last Friday', () => expect(rotationDay(d('2027-01-04'), d('2027-01-29'))).toBe(20));
  it('starts at day 1 on the first weekday after a weekend start', () => {
    expect(rotationDay(d('2027-01-02'), d('2027-01-03'))).toBe(0); // Sat start, Sun
    expect(rotationDay(d('2027-01-02'), d('2027-01-04'))).toBe(1); // Monday
  });
  it('rejects malformed dates', () => expect(parseLocalDate('01/04/2027')).toBeNull());
});
