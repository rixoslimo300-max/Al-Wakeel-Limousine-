/**
 * A number the office can actually call: an Egyptian mobile, written locally
 * (01x xxxx xxxx) or with the country code. Anything shorter, like «123», is
 * rejected before the form sends.
 *
 * Free of imports so the rule can be tested without the app's asset pipeline.
 */
export function isValidEgyptianMobile(rawPhone: string): boolean {
  let digits = String(rawPhone ?? '').replace(/\D/g, '');
  if (digits.startsWith('0020')) digits = digits.slice(4);
  else if (digits.startsWith('20') && digits.length >= 12) digits = digits.slice(2);
  // 01x xxxx xxxx locally, or 1x xxxx xxxx once the country code is stripped.
  return /^01[0125]\d{8}$/.test(digits) || /^1[0125]\d{8}$/.test(digits);
}
