/** Date helpers over the native `Date`. They replace the few moment.js calls the app made (epoch seconds,
 * adding a duration, a difference, formatting for a datetime-local input), so the library is not needed. */

export type DurationUnit = 'hours' | 'days' | 'weeks' | 'months' | 'years';

/** The current time as Unix epoch seconds, the unit of the session `expire` claim. */
export function nowEpochSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

/** `from` (now by default) plus `amount` of `unit`, calendar-aware and in local time like moment's `add`:
 * a month added to Jan 31 lands on the last day of February instead of spilling into March. */
export function addDuration(amount: number, unit: DurationUnit, from: Date = new Date()): Date {
  const date = new Date(from.getTime());
  switch (unit) {
    case 'hours':
      date.setHours(date.getHours() + amount);
      break;
    case 'days':
      date.setDate(date.getDate() + amount);
      break;
    case 'weeks':
      date.setDate(date.getDate() + amount * 7);
      break;
    case 'months':
    case 'years': {
      const day = date.getDate();
      // Go to the 1st first so setMonth cannot overflow, then clamp the day to the target month
      date.setDate(1);
      date.setMonth(date.getMonth() + (unit === 'years' ? amount * 12 : amount));
      date.setDate(Math.min(day, new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()));
      break;
    }
  }
  return date;
}

/** Whole `unit`s from `start` to `end`, truncated towards zero like moment's `diff`. */
export function diffIn(unit: 'hours' | 'days' | 'months', start: Date, end: Date): number {
  if (unit === 'months') {
    let months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
    // The last month only counts once the day and time of day of the start have been reached
    const shifted = addDuration(months, 'months', start);
    if (months > 0 && shifted > end) months--;
    else if (months < 0 && shifted < end) months++;
    return months;
  }
  const ms = unit === 'hours' ? 3_600_000 : 86_400_000;
  return Math.trunc((end.getTime() - start.getTime()) / ms);
}

/** A date string as the `YYYY-MM-DDTHH:mm` (local time) a `datetime-local` input takes, or '' when it does not parse.
 * A bare `YYYY-MM-DD` is read as local midnight, not UTC. */
export function toDateTimeLocal(raw: string): string {
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00` : raw);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
