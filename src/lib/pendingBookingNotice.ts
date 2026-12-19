/**
 * What the customer is told when their booking did not reach the worker but is
 * kept on the device. The queue retries by itself; the wording only promises
 * an automatic send while that is still true.
 */
export interface PendingBookingNotice {
  text: string;
  /** False once the queue has given up and a person has to follow up. */
  promisesAutomaticSend: boolean;
}

export function describePendingBookingNotice(entry: { abandoned?: boolean } | null | undefined): PendingBookingNotice {
  if (entry?.abandoned) {
    return {
      text: 'طلبك محفوظ عندنا، لكن الإرسال التلقائي وقف بعد عدة محاولات. فريقنا هيتواصل معك لتأكيد الحجز.',
      promisesAutomaticSend: false,
    };
  }
  return {
    text: 'طلبك محفوظ وسيتم إرساله تلقائياً',
    promisesAutomaticSend: true,
  };
}
