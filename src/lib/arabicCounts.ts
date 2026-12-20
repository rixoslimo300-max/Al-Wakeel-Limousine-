/**
 * Arabic counts, written the way they are said: «بدون حقائب»، «حقيبة واحدة»،
 * «حقيبتان»، «5 حقائب». A number followed by a bare plural («1 حقائب») reads
 * wrong to every Arabic speaker.
 *
 * Free of imports so the rule can be tested without the app's asset pipeline.
 */
export function countLuggageAr(count: number | null | undefined): string {
  if (typeof count !== 'number' || !Number.isFinite(count)) return '—';
  if (count <= 0) return 'بدون حقائب';
  if (count === 1) return 'حقيبة واحدة';
  if (count === 2) return 'حقيبتان';
  return `${count} حقائب`;
}

export function countPassengersAr(count: number | null | undefined): string {
  if (typeof count !== 'number' || !Number.isFinite(count)) return '—';
  if (count <= 0) return 'بدون ركاب';
  if (count === 1) return 'راكب واحد';
  if (count === 2) return 'راكبان';
  return `${count} ركاب`;
}
