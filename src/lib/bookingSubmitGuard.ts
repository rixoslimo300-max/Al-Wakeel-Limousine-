/**
 * The one guard around the booking POST.
 *
 * A worker that accepts the connection and then stalls used to leave the
 * customer on a spinner with no message at all until the browser gave up. The
 * submit now fails at a fixed deadline with a sentence the form shows as-is
 * (the form displays any Arabic error message verbatim).
 */

export const BOOKING_SUBMIT_TIMEOUT_MS = 20_000;

export const BOOKING_SUBMIT_TIMEOUT_MESSAGE_AR =
  'انتهت مهلة اعتماد الطلب من الخادم، ولم يتم إرسال الطلب أو تسجيله. حاول مرة أخرى بعد قليل.';

export async function postBookingRequest(
  input: string,
  init: RequestInit,
  timeoutMs: number = BOOKING_SUBMIT_TIMEOUT_MS,
): Promise<Response> {
  try {
    return await fetch(input, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new Error(BOOKING_SUBMIT_TIMEOUT_MESSAGE_AR);
    }
    throw error;
  }
}
