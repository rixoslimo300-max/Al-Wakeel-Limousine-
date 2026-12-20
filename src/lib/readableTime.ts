/**
 * How a stored `HH:MM` reads to a customer: «6:45 مساءً».
 *
 * The booking form, the review and the WhatsApp message all print this line, so
 * it lives on its own with no assets or components behind it and can be tested
 * directly.
 */
const clean = (value: string | undefined | null) => (typeof value === 'string' ? value.trim() : '');

export function formatReadableTime(timeStr: string): string {
  const trimmed = clean(timeStr);
  if (!trimmed) return '';
  const match = /^(\d{2}):(\d{2})$/.exec(trimmed);
  if (!match) return trimmed;
  const hours = Number(match[1]);
  const minutes = match[2];
  const minuteValue = Number(minutes);
  if (Number.isNaN(hours) || hours < 0 || hours > 23 || minuteValue < 0 || minuteValue > 59) return trimmed;
  const period = hours >= 12 ? 'مساءً' : 'صباحاً';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${minutes} ${period}`;
}
