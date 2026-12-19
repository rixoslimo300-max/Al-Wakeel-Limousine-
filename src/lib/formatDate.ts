/**
 * One Arabic date formatter for the customer and admin screens.
 *
 * Date only by default; pass `withTime` where the hour matters (admin lists).
 * An unreadable value becomes an em dash instead of raw English text.
 */
export function formatDate(value?: string | null, options: { withTime?: boolean } = {}): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  if (options.withTime) return date.toLocaleString('ar-EG');
  return date.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
}
