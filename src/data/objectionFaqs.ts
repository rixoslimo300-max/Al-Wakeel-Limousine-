/**
 * The three questions a customer asks before deciding, answered from the
 * company's own published policy — nothing here is new policy.
 *
 * - Advance notice: the booking form itself enforces two hours for a standard
 *   trip and four hours for an airport route (shared/pricing-fares.js
 *   BOOKING_TIMING_MINUTES, enforced by validateTripSection in
 *   src/lib/whatsappBooking.ts).
 * - Changes and cancellation: /changes-cancellation/.
 * - Waiting: /waiting-emergencies/, which states plainly that no free waiting
 *   period is published and any cost is agreed before execution.
 *
 * The same objects are appended to the service-category questions and to each
 * destination page, so the visible text and the FAQPage markup stay identical.
 */
export interface ObjectionFaqItem {
  question: string;
  answer: string;
}

export const OBJECTION_FAQ_ITEMS: ObjectionFaqItem[] = [
  {
    question: 'قبل الموعد بكام لازم أحجز؟',
    answer:
      'الحد الأدنى الذي يقبله نموذج الحجز ساعتان قبل موعد التحرك في الرحلات العادية، وأربع ساعات في الرحلات المرتبطة بمطار. المواعيد الأقرب من ذلك لا يقبلها النموذج؛ للاستفسار عن إمكانية ترتيب خاص تواصل معنا على الرقم المنشور أو واتساب.',
  },
  {
    question: 'أقدر أعدّل أو ألغي الموعد بعد الحجز؟',
    answer:
      'التعديل أو الإلغاء يتم بالتواصل المباشر على الرقم المنشور أو واتساب مع ذكر بيانات الحجز. قبول التعديل يخضع لتوافر الخدمة وقت طلب التغيير، وقد تستلزم التفاصيل الجديدة إعادة مراجعة السعر، وأي رسوم تُوضح وتُتفق قبل التنفيذ. التفاصيل في صفحة «التعديل والإلغاء».',
  },
  {
    question: 'هل فيه وقت انتظار مجاني بعد الوصول؟',
    answer:
      'لا توجد مدة انتظار مجانية معلنة. تُحدد مدة الانتظار وطريقة احتسابها، إن وجدت، عند تأكيد الحجز بحسب طبيعة الرحلة ومكان التنفيذ، وأي تكلفة مرتبطة بها تُوضح قبل اعتمادها. التفاصيل في صفحة «الانتظار والظروف الطارئة».',
  },
];
