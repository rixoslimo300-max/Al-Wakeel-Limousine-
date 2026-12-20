/**
 * The push opt-in is a courtesy, never a gate. These helpers keep it out of a
 * customer's way and keep browser internals out of what a customer reads.
 */

export interface PushOnboardingState {
  signedIn: boolean;
  anonymous: boolean;
  completed: boolean;
  permissionGranted: boolean;
  dismissedThisSession: boolean;
  suppressed: boolean;
  /**
   * The customer already answered the browser prompt with "block". Asking again
   * cannot succeed: the browser will not show the prompt a second time. The
   * in-app inbox stays the path, and the settings card still explains how to
   * undo it.
   */
  permissionDenied?: boolean;
}

/**
 * The onboarding sheet may only stand in front of someone who is signed in,
 * has not finished or dismissed it, and is not in the middle of booking. A
 * shared /book link opens the form, so `suppressed` is true while it is open.
 */
export function shouldOpenPushOnboarding(state: PushOnboardingState): boolean {
  if (state.suppressed) return false;
  if (state.permissionDenied) return false;
  if (!state.signedIn || state.anonymous) return false;
  if (state.dismissedThisSession) return false;
  return !state.completed || !state.permissionGranted;
}

const PUSH_FAILURE_FALLBACK = 'تعذر تفعيل الإشعارات على هذا الجهاز. يمكنك إكمال حجزك بدونها، والمحاولة مرة أخرى لاحقًا.';
const PUSH_SERVICE_FAILURE =
  'خدمة الإشعارات غير متاحة على هذا الجهاز الآن. حجزك يعمل بشكل طبيعي، ويمكنك المحاولة مرة أخرى لاحقًا.';
const PUSH_PERMISSION_FAILURE = 'الإشعارات مرفوضة من إعدادات المتصفح. غيّر الإذن إلى «السماح» ثم حاول مرة أخرى.';

const hasArabic = (text: string) => /[\u0600-\u06FF]/.test(text);

/**
 * Customer-facing text for a push failure. Our own errors already carry an
 * Arabic sentence; anything the browser or Firebase throws (for example
 * "Registration failed - push service error") is translated here and never
 * shown raw.
 */
export function describePushFailure(error: unknown): string {
  const raw = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? '');
  const message = error instanceof Error ? error.message.trim() : '';
  if (message && hasArabic(message)) return message;

  const lower = raw.toLowerCase();
  if (lower.includes('permission') || lower.includes('notallowed') || lower.includes('denied')) {
    return PUSH_PERMISSION_FAILURE;
  }
  if (
    lower.includes('push service') ||
    lower.includes('registration failed') ||
    lower.includes('aborterror') ||
    lower.includes('messaging/failed-serviceworker-registration') ||
    lower.includes('messaging/token-subscribe-failed')
  ) {
    return PUSH_SERVICE_FAILURE;
  }
  return PUSH_FAILURE_FALLBACK;
}

/**
 * On iOS, web push only works for a web app added to the Home Screen. Safari in
 * a normal tab has no push support at all, so the enable button there is a dead
 * end and the honest answer is the install instruction.
 */
export function needsIosInstallGuidance(params: { userAgent: string; standalone: boolean }): boolean {
  const ua = params.userAgent || '';
  const isIos = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && /Mobile/i.test(ua));
  if (!isIos) return false;
  return params.standalone !== true;
}
