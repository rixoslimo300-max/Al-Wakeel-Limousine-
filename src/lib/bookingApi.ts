import { auth } from "./firebaseAuth";
import { postBookingRequest } from "./bookingSubmitGuard";

// Increment when the consent wording or linked policy snapshot changes.
export const BOOKING_CONSENT_VERSION = "booking-consent-v1";

const BOOKING_API_URL =
  (import.meta as ImportMeta & { env?: ImportMetaEnv }).env?.VITE_BOOKING_API_URL ||
  "https://al-wakeel-booking-reminders.rixos-limo300.workers.dev/api/bookings";

export interface ServerBookingSubmission {
  bookingId: string;
  mode: "transfer" | "daily_rental";
  record: Record<string, unknown>;
  packageId?: string;
  additionalStops?: string[];
  places?: {
    pickup?: { latitude: number; longitude: number };
    dropoff?: { latitude: number; longitude: number };
    returnPickup?: { latitude: number; longitude: number };
    returnDropoff?: { latitude: number; longitude: number };
  };
}

export interface ServerBookingResponse {
  ok: true;
  bookingId: string;
  record: Record<string, unknown>;
  pricing?: Record<string, unknown>;
  idempotent?: boolean;
}

export async function createServerAuthoritativeBooking(
  submission: ServerBookingSubmission,
): Promise<ServerBookingResponse> {
  const user = auth.currentUser;
  if (!user) throw new Error("يلزم إنشاء جلسة عميل آمنة قبل تسجيل الحجز.");
  const idToken = await user.getIdToken();
  const response = await postBookingRequest(BOOKING_API_URL, {
    method: "POST",
    headers: {
      authorization: `Bearer ${idToken}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(submission),
    cache: "no-store",
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || payload?.ok !== true || !payload?.record) {
    const message = typeof payload?.message === "string"
      ? payload.message
      : payload?.error === "booking_id_conflict"
        ? "بيانات الطلب تغيّرت بعد محاولة إرسال سابقة. عدّل أحد الحقول ثم أعد الإرسال."
        : response.status === 401
          ? "انتهت جلسة الحجز الآمنة. أعد المحاولة."
          : payload?.error === "booking_consent_required"
            ? "تعذر التحقق من موافقتك الحالية. حدّث الصفحة، وراجع سياسة الخصوصية، ثم أعد إرسال الطلب."
            : payload?.error === "booking_rate_limited"
              ? "تم تجاوز عدد محاولات الحجز في وقت قصير. انتظر دقيقة ثم أعد المحاولة."
              : payload?.error === "booking_rate_limit_unavailable" || payload?.error === "client_identity_unavailable"
                ? "خدمة الحجز غير متاحة مؤقتًا. حاول بعد قليل."
                : payload?.error === "invalid_customer_or_trip_details"
                  ? "راجع الاسم والهاتف والمسار والموعد، ثم أعد المحاولة."
                  : "تعذر اعتماد سعر الحجز وتسجيله من الخادم. لم يتم إرسال الطلب.";
    throw new Error(message);
  }
  return payload as ServerBookingResponse;
}
