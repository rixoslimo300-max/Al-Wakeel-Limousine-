// Google sign-in behaviour depends on the browser it runs in. Two things are
// decided here so every entry point agrees: whether this is an embedded
// in-app browser (where Google refuses OAuth outright), and how a Firebase
// failure is described to the customer in Arabic.

export type InAppBrowser = { inApp: boolean; label: string };

const IN_APP_BROWSERS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /FBAN|FBAV|FB_IAB|Instagram/i, label: 'فيسبوك أو إنستجرام' },
  { pattern: /WhatsApp/i, label: 'واتساب' },
  { pattern: /Telegram/i, label: 'تليجرام' },
  { pattern: /TikTok|musical_ly|BytedanceWebview/i, label: 'تيك توك' },
  { pattern: /Snapchat/i, label: 'سناب شات' },
  { pattern: /LinkedInApp/i, label: 'لينكدإن' },
  { pattern: /GSA\//i, label: 'تطبيق بحث جوجل' },
  { pattern: /; wv\)/i, label: 'تطبيق مدمج' },
];

export function detectInAppBrowser(userAgent: string): InAppBrowser {
  const ua = typeof userAgent === 'string' ? userAgent : '';
  for (const entry of IN_APP_BROWSERS) {
    if (entry.pattern.test(ua)) return { inApp: true, label: entry.label };
  }
  return { inApp: false, label: '' };
}

export function inAppBrowserMessage(label: string): string {
  const where = label ? `من داخل ${label}` : 'من داخل تطبيق مدمج';
  return `أنت تفتح الموقع ${where}، وتسجيل الدخول بجوجل مايشتغلش جوه التطبيقات دي. اضغط قائمة المتصفح (⋮) فوق واختار «فتح في كروم» أو «فتح في سفاري»، وبعدها سجّل الدخول من هناك.`;
}

// Popup failures that mean "this browser will not show the Google window".
// These retry through a full-page redirect instead, which works everywhere.
const REDIRECT_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
  'auth/internal-error',
  'auth/operation-not-supported-in-this-environment',
  'auth/web-storage-unsupported',
  'auth/network-request-failed',
]);

export function shouldRetryWithRedirect(code: string): boolean {
  return REDIRECT_FALLBACK_CODES.has(code);
}

export function describeGoogleAuthFailure(error: unknown): string {
  const code = typeof (error as { code?: unknown })?.code === 'string'
    ? String((error as { code?: string }).code)
    : '';
  if (code === 'auth/in-app-browser') {
    const message = error instanceof Error ? error.message : '';
    const isCustomerWording = /[\u0600-\u06FF]/.test(message) && !/auth\//.test(message);
    return isCustomerWording ? message : inAppBrowserMessage('');
  }
  if (code === 'auth/not-ready') {
    return 'جارٍ تجهيز تسجيل الدخول. حاول مرة أخرى بعد لحظة.';
  }
  if (code === 'auth/popup-blocked') {
    return 'المتصفح منع نافذة جوجل. اسمح بالنوافذ المنبثقة لهذا الموقع، أو افتح الموقع في كروم، ثم حاول مرة أخرى.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'أُغلقت نافذة جوجل قبل اكتمال الدخول. حاول مرة أخرى.';
  }
  if (code === 'auth/internal-error') {
    return 'تعذر إكمال تسجيل الدخول من هذا المتصفح. افتح الموقع في كروم أو سفاري وحاول مرة أخرى.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'عنوان الموقع الحالي غير معتمد لإتمام الدخول بجوجل.';
  }
  if (code === 'auth/network-request-failed') {
    return 'الشبكة قطعت الاتصال أثناء تسجيل الدخول. تحقق من الإنترنت وحاول مرة أخرى.';
  }
  if (code === 'auth/too-many-requests') {
    return 'محاولات دخول كثيرة في وقت قصير. استنى دقيقة وحاول مرة أخرى.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'تسجيل الدخول بجوجل غير مفعّل حاليًا. حاول بعد قليل أو تواصل معنا.';
  }
  return 'تعذر تسجيل الدخول. حاول مرة أخرى، ولو المشكلة استمرت افتح الموقع في كروم أو سفاري.';
}
