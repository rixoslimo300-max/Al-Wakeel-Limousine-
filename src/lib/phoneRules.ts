/**
 * Phone rules the booking form relies on.
 *
 * Free of imports so a rule can be tested without the app's asset pipeline.
 */

/**
 * A number the office can actually call. The office takes bookings from
 * international numbers, so every country is accepted; only what is not a phone
 * number at all (too short, too long, or carrying letters) is refused. The
 * booking worker applies the same 7–16 digit rule on the server.
 */
export function isValidPhoneInput(rawPhone: string): boolean {
  const trimmed = typeof rawPhone === 'string' ? rawPhone.trim() : '';
  if (!trimmed || !/^\+?[0-9 ()-]{7,35}$/.test(trimmed)) return false;
  const digitsOnly = trimmed.replace(/\D/g, '');
  return digitsOnly.length >= 7 && digitsOnly.length <= 16;
}

/**
 * An Egyptian mobile, written locally (01x xxxx xxxx) or with the country code.
 * The booking form does not use this: it would turn away the international
 * customers the office serves.
 */
export function isValidEgyptianMobile(rawPhone: string): boolean {
  let digits = String(rawPhone ?? '').replace(/\D/g, '');
  if (digits.startsWith('0020')) digits = digits.slice(4);
  else if (digits.startsWith('20') && digits.length >= 12) digits = digits.slice(2);
  // 01x xxxx xxxx locally, or 1x xxxx xxxx once the country code is stripped.
  return /^01[0125]\d{8}$/.test(digits) || /^1[0125]\d{8}$/.test(digits);
}
