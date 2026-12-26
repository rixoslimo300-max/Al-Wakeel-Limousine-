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

/**
 * The sheet shows exactly one of these. A failure and the "your step is done"
 * card are mutually exclusive by construction, so no screen can ever tell a
 * customer both at once again.
 */
export type PushSheetView = 'permission-denied' | 'failed' | 'ios-install' | 'ready';

export function resolvePushSheetView(state: {
  permissionDenied: boolean;
  failure: boolean;
  iosInstallGuidance: boolean;
}): PushSheetView {
  if (state.permissionDenied) return 'permission-denied';
  if (state.failure) return 'failed';
  if (state.iosInstallGuidance) return 'ios-install';
  return 'ready';
}

const PUSH_FAILURE_FALLBACK = 'تعذر تفعيل الإشعارات على هذا الجهاز. يمكنك إكمال حجزك بدونها، والمحاولة مرة أخرى لاحقًا.';
const PUSH_SERVICE_FAILURE =
  'المتصفح رفض تسجيل هذا الجهاز مع خدمة إشعارات جوجل. حجزك يعمل بشكل طبيعي. جرّب «إعادة المحاولة»، ولو رجعت نفس الرسالة جرّب شبكة تانية أو أعد تشغيل الموبايل.';
const PUSH_PERMISSION_FAILURE = 'الإشعارات مرفوضة من إعدادات المتصفح. غيّر الإذن إلى «السماح» ثم حاول مرة أخرى.';

const hasArabic = (text: string) => /[\u0600-\u06FF]/.test(text);

/**
 * Which step of device registration failed. The customer sees one honest
 * sentence, and this says which step produced it so the same screen never
 * claims the setup finished while it is reporting a failure.
 */
export type PushFailureStep = 'account' | 'support' | 'permission' | 'service-worker' | 'token' | 'server' | 'unknown';

export interface PushFailureInfo {
  step: PushFailureStep;
  /** Customer-facing Arabic sentence. */
  message: string;
  /** Short technical reference, safe to show small and to quote in a screenshot. */
  code: string;
}

/** A registration failure that already knows which step it came from. */
export class PushRegistrationError extends Error {
  readonly step: PushFailureStep;
  readonly code: string;
  /** The browser's or Firebase's own words, kept for classification only. */
  readonly raw: string;

  constructor(step: PushFailureStep, message: string, code: string, raw = '') {
    super(message);
    this.name = 'PushRegistrationError';
    this.step = step;
    this.code = code;
    this.raw = raw;
  }
}

function pushFailureMessageForRaw(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes('permission') || lower.includes('notallowed') || lower.includes('denied')) {
    return PUSH_PERMISSION_FAILURE;
  }
  if (PUSH_SERVICE_CODES.some((needle) => lower.includes(needle))) return PUSH_SERVICE_FAILURE;
  return PUSH_FAILURE_FALLBACK;
}

const PUSH_SERVICE_CODES = [
  'push service',
  'registration failed',
  'aborterror',
  'messaging/failed-serviceworker-registration',
  'messaging/token-subscribe-failed',
];

/**
 * A short, non-secret reference for a failure ("messaging/token-subscribe-failed",
 * "NotAllowedError"), so a customer can screenshot it and we stop guessing about
 * a device we cannot see.
 */
export function pushFailureCode(error: unknown): string {
  const raw = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? '');
  const firebaseCode = raw.match(/messaging\/[a-z-]+/i);
  if (firebaseCode) return firebaseCode[0];
  const name = error instanceof Error ? error.name : '';
  if (name && name !== 'Error') return name;
  return 'unknown';
}

/** The step, the sentence and the reference for any push failure. */
export function describePushFailureInfo(error: unknown): PushFailureInfo {
  if (error instanceof PushRegistrationError && error.message.trim()) {
    return { step: error.step, message: error.message, code: error.code };
  }
  const raw = error instanceof PushRegistrationError
    ? error.raw
    : error instanceof Error ? `${error.name} ${error.message}` : String(error ?? '');
  if (error instanceof PushRegistrationError) {
    const fallback = pushFailureMessageForRaw(raw);
    return { step: error.step, message: fallback, code: error.code };
  }
  const lower = raw.toLowerCase();
  const message = error instanceof Error ? error.message.trim() : '';
  const code = pushFailureCode(error);
  if (message && hasArabic(message)) {
    return { step: 'unknown', message, code };
  }
  if (lower.includes('permission') || lower.includes('notallowed') || lower.includes('denied')) {
    return { step: 'permission', message: PUSH_PERMISSION_FAILURE, code };
  }
  if (PUSH_SERVICE_CODES.some((needle) => lower.includes(needle))) {
    return { step: 'token', message: PUSH_SERVICE_FAILURE, code };
  }
  return { step: 'unknown', message: PUSH_FAILURE_FALLBACK, code };
}

/**
 * Customer-facing text for a push failure. Our own errors already carry an
 * Arabic sentence; anything the browser or Firebase throws (for example
 * "Registration failed - push service error") is translated here and never
 * shown raw.
 */
export function describePushFailure(error: unknown): string {
  return describePushFailureInfo(error).message;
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
