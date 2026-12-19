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
}

/**
 * The onboarding sheet may only stand in front of someone who is signed in,
 * has not finished or dismissed it, and is not in the middle of booking. A
 * shared /book link opens the form, so `suppressed` is true while it is open.
 */
export function shouldOpenPushOnboarding(state: PushOnboardingState): boolean {
  if (state.suppressed) return false;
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
