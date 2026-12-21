/**
 * Booking times are Cairo wall-clock times.
 *
 * The customer picks «٢٣ ديسمبر ١٠:٠٠ ص» for a car that will be waiting in
 * Alexandria, whichever device he books from. The form used to read that time in
 * the device's own zone, so a customer in London could have a valid-looking time
 * refused by the server, which has always measured against Africa/Cairo. Both
 * sides now use this file.
 */

const CAIRO_TIME_ZONE = 'Africa/Cairo';

function cairoOffsetMinutes(utcMilliseconds: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: CAIRO_TIME_ZONE,
    timeZoneName: 'longOffset',
  }).formatToParts(new Date(utcMilliseconds));
  const name = parts.find((part) => part.type === 'timeZoneName')?.value || 'GMT+02:00';
  const match = name.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  if (!match) return 120;
  return (Number(match[2]) * 60 + Number(match[3] || 0)) * (match[1] === '-' ? -1 : 1);
}

/**
 * The instant a Cairo wall-clock date and time refers to, or null when the input
 * is not a complete `YYYY-MM-DD` + `HH:MM` pair. Two passes handle the hour the
 * offset changes, so a booking inside the transition still lands on a real time.
 */
export function cairoWallClockToEpoch(dateValue: string, timeValue: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue) || !/^\d{2}:\d{2}$/.test(timeValue)) return null;
  const [year, month, day] = dateValue.split('-').map(Number);
  const [hour, minute] = timeValue.split(':').map(Number);
  if (![year, month, day, hour, minute].every(Number.isFinite)) return null;
  const naive = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const firstGuess = naive - cairoOffsetMinutes(naive) * 60_000;
  return naive - cairoOffsetMinutes(firstGuess) * 60_000;
}

/** The Cairo calendar date (`YYYY-MM-DD`) of an instant. */
export function cairoDateInputValue(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: CAIRO_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

/** Cairo wall-clock `HH:MM` of an instant. */
export function cairoTimeInputValue(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: CAIRO_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.hour}:${value.minute}`;
}
