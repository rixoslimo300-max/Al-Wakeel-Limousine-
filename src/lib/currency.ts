/**
 * One price format for the whole site.
 *
 * The screens used to print four different currencies: «جنيه مصري», «ج.م»,
 * «جنيه» and a bare number. A customer reading «2,800 ج.م» in the form and
 * «2,800 جنيه مصري» in the confirmation message cannot tell whether they are
 * the same number. `formatEgp` is the only place the suffix is written, so a
 * change of wording is one edit.
 *
 * Digits stay Western on purpose: the site is Arabic, but every price, phone
 * number and time on the booking form reads with Latin digits, and mixed
 * numeral systems inside one sentence are harder to scan.
 */
export function formatEgp(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${Math.round(value).toLocaleString('en-US')} ج.م`;
}

/** The amount alone, for places that print their own currency label beside it. */
export function formatEgpAmount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return Math.round(value).toLocaleString('en-US');
}
