// Rotation day math. The student sets a start date; the app counts weekdays (Mon–Fri) from it.

/** Parses YYYY-MM-DD as a local date (not UTC), so the day doesn't shift by timezone. */
export function parseLocalDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function toIsoDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const isWeekday = (d: Date) => d.getDay() !== 0 && d.getDay() !== 6;

/**
 * Rotation day for `today` given `start` (both local dates).
 * Returns 0 before the rotation starts. Day 1 is the first weekday on or after `start`.
 * On a weekend, returns the most recent weekday's number. Values above TOTAL_DAYS mean the rotation is over.
 */
export function rotationDay(start: Date, today: Date): number {
  const s = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (t < s) return 0;
  let count = 0;
  for (const d = new Date(s); d <= t; d.setDate(d.getDate() + 1)) if (isWeekday(d)) count++;
  return count;
}

// Weeks 1 to 3 run Monday to Friday. Week 4 is short: Monday to Wednesday with the preceptor, then
// Thursday (Day 19) on the student's own for the final practice exam; the school's exam is on Friday.
export const TOTAL_DAYS = 19;
export const weekOfDay = (day: number) => Math.min(4, Math.max(1, Math.ceil(day / 5)));

/** One line for the setup screen saying what the chosen start date means for today. */
export function startDateNote(start: Date, today: Date): string {
  const n = rotationDay(start, today);
  if (n === 0) {
    const first = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    while (!isWeekday(first)) first.setDate(first.getDate() + 1);
    return `Day 1 will be ${first.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}.`;
  }
  if (n > TOTAL_DAYS) return 'That date is more than 4 weeks ago, so the app would show the rotation as finished. Check the date.';
  return `Today is Day ${n} of ${TOTAL_DAYS}. Weekends are skipped.`;
}
