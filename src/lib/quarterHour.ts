/**
 * Customers book on the quarter hour; 6:07 is not a time anyone means. These
 * are the only minutes the time control offers, and a stored value off the
 * quarter is snapped to the nearest one instead of being shown as a choice the
 * control no longer has.
 *
 * Kept free of imports so it can be tested without the app's asset pipeline.
 */
export const QUARTER_HOUR_MINUTES = ['00', '15', '30', '45'] as const;

export function snapMinuteToQuarter(minute: string): string {
  const clean = String(minute ?? '').trim();
  if (!/^\d{2}$/.test(clean)) return clean;
  const value = Number(clean);
  if (Number.isNaN(value) || value < 0 || value > 59) return clean;
  // Never rolls into the next hour: 23:55 stays on the same day at :45.
  const snapped = Math.min(45, Math.round(value / 15) * 15);
  return String(snapped).padStart(2, '0');
}
