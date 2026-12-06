import type { User } from 'firebase/auth';
import { hasSyncedAccount, markAccountSynced, clearSyncedAccountCache } from './syncedAccountCache';
export { clearSyncedAccountCache } from './syncedAccountCache';
export { formatNotificationDateTime, NOTIFICATION_TYPE_LABELS_AR, resolveNotificationType } from './notificationPresentation';
import {
  collection,
  db,
  doc,
  handleFirestoreError,
  isOfflineOrNetworkError,
  OperationType,
  setDoc,
  updateDoc,
  runTransaction,
} from './firebaseFirestore';
import type {
  Booking,
  BookingStatus,
  CampaignDelivery,
  NotificationCategory,
  NotificationRouteTarget,
  NotificationTargetScope,
  NotificationType,
  UserNotification,
} from '../types';

export const BOOKING_STATUS_LABELS_AR: Record<BookingStatus, string> = {
  pending_review: 'قيد المراجعة والتحقق',
  quote_provided: 'تم إصدار عرض السعر',
  pending_customer_approval: 'بانتظار موافقتك',
  confirmed: 'حجز مؤكد',
  in_progress: 'الرحلة قيد التنفيذ',
  completed: 'رحلة مكتملة',
  cancelled: 'حجز ملغى',
};

export const NOTIFICATION_TYPE_LABELS_AR: Record<NotificationType, string> = {
  booking_status: 'تحديث الحجز',
  assignment_confirmed: 'تخصيص المركبة والسائق',
  admin_message: 'رسالة من الإدارة',
  operational_alert: 'تنبيه تشغيلي',
};

export const NOTIFICATION_CATEGORY_LABELS_AR: Record<NotificationCategory, string> = {
  general: 'رسالة عامة',
  booking: 'تحديث حجز',
  offer: 'عرض خاص',
  service_update: 'تحديث خدمة',
};

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function sanitizeFirestoreId(raw: string, fallbackPrefix = 'notif'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  if (!cleaned) {
    return `${fallbackPrefix}-${Date.now()}`.slice(0, 128);
  }
  return cleaned.slice(0, 128);
}

export function isValidFirestoreId(value: string): boolean {
  return VALID_ID_REGEX.test(value);
}

export function hashStringCompact(input: string): string {
  // Four independently seeded 32-bit lanes provide a compact 128-bit
  // deterministic identifier, avoiding the high collision risk of the old
  // single 32-bit hash when a booking generates many lifecycle events.
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904223;
  let h4 = 2773480762;

  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ code, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ code, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ code, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ code, 2716044179);
  }

  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);

  return [h1, h2, h3, h4]
    .map((value) => (value >>> 0).toString(16).padStart(8, '0'))
    .join('');
}

export function buildBookingOperationalDedupeKey(params: {
  bookingId: string;
  eventKind: 'status' | 'assignment' | 'quote';
  signature: string;
}): string {
  return `booking:${params.bookingId}:${params.eventKind}:${params.signature}`.slice(0, 160);
}

export function buildDeterministicOperationalNotificationId(
  dedupeKey: string,
  operationNonce?: string
): string {
  const digest = hashStringCompact(dedupeKey);
  const suffix = operationNonce ? `_${sanitizeFirestoreId(operationNonce, 'op').slice(0, 24)}` : '';
  return sanitizeFirestoreId(`op_${digest}${suffix}`, 'op');
}

export function buildBookingStatusNotificationPayload(params: {
  booking: Pick<
    Booking,
    'id' | 'customerId' | 'pickupLocation' | 'dropoffLocation' | 'finalAgreedPrice'
  >;
  nextStatus: BookingStatus;
  senderUid: string;
  createdAt?: string;
}): Omit<UserNotification, 'id'> {
  const createdAt = params.createdAt || new Date().toISOString();
  const shortRef = params.booking.id.slice(0, 8);
  const statusLabel = BOOKING_STATUS_LABELS_AR[params.nextStatus] || params.nextStatus;
  const priceLine =
    params.nextStatus === 'quote_provided' &&
    typeof params.booking.finalAgreedPrice === 'number' &&
    params.booking.finalAgreedPrice > 0
      ? `\nالسعر المعتمد: ${params.booking.finalAgreedPrice.toLocaleString('en-US')} ج.م.`
      : '';

  const body = `تم تحديث حالة حجزك رقم #${shortRef} (${params.booking.pickupLocation} ← ${params.booking.dropoffLocation}) إلى: ${statusLabel}.${priceLine}`.slice(
    0,
    2000
  );

  return {
    title: `تحديث حالة الحجز #${shortRef}: ${statusLabel}`.slice(0, 120),
    body,
    category: 'booking',
    type: 'booking_status',
    createdAt,
    senderUid: params.senderUid,
    isRead: false,
    readAt: null,
    bookingId: params.booking.id,
    targetRoute: 'my-bookings',
    targetScope: 'booking_event',
    dedupeKey: buildBookingOperationalDedupeKey({
      bookingId: params.booking.id,
      eventKind: 'status',
      signature: `${params.nextStatus}:${params.booking.finalAgreedPrice ?? ''}`,
    }),
  };
}

export function buildAssignmentNotificationPayload(params: {
  booking: Pick<
    Booking,
    'id' | 'customerId' | 'pickupLocation' | 'dropoffLocation'
  >;
  vehicleModel: string;
  driverName: string;
  finalPrice?: number;
  priceNotes?: string;
  senderUid: string;
  createdAt?: string;
}): Omit<UserNotification, 'id'> {
  const createdAt = params.createdAt || new Date().toISOString();
  const shortRef = params.booking.id.slice(0, 8);
  const parts = [
    `تم استكمال ترتيبات حجزك رقم #${shortRef} (${params.booking.pickupLocation} ← ${params.booking.dropoffLocation}).`,
    typeof params.finalPrice === 'number' && params.finalPrice > 0
      ? `السعر النهائي: ${params.finalPrice.toLocaleString('en-US')} ج.م`
      : '',
    params.priceNotes?.trim() ? `ملاحظات: ${params.priceNotes.trim()}` : '',
  ].filter(Boolean);

  return {
    title: `تحديث ترتيبات الرحلة #${shortRef}`.slice(0, 120),
    body: parts.join('\n').slice(0, 2000),
    category: 'booking',
    type: 'assignment_confirmed',
    createdAt,
    senderUid: params.senderUid,
    isRead: false,
    readAt: null,
    bookingId: params.booking.id,
    targetRoute: 'my-bookings',
    targetScope: 'booking_event',
    dedupeKey: buildBookingOperationalDedupeKey({
      bookingId: params.booking.id,
      eventKind: 'assignment',
      signature: `confirmed:${params.finalPrice ?? ''}`,
    }),
  };
}

export function deduplicateAndSortNotifications(items: UserNotification[]): UserNotification[] {
  const byKey = new Map<string, UserNotification>();
  for (const item of items) {
    const key = item.dedupeKey || item.id;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, item);
      continue;
    }
    const existingTime = Date.parse(existing.createdAt) || 0;
    const nextTime = Date.parse(item.createdAt) || 0;
    if (nextTime > existingTime) {
      byKey.set(key, item);
    } else if (nextTime === existingTime && existing.isRead && !item.isRead) {
      byKey.set(key, item);
    }
  }

  return Array.from(byKey.values()).sort((a, b) => {
    const diff = (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);
    return diff !== 0 ? diff : b.id.localeCompare(a.id);
  });
}

export function resolveNotificationType(notification: Partial<UserNotification>): NotificationType {
  if (notification.type) return notification.type;
  if (notification.category === 'booking') return 'booking_status';
  if (notification.category === 'service_update') return 'operational_alert';
  return 'admin_message';
}

export function formatNotificationDateTime(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('ar-EG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function validateNotificationDraft(input: {
  title: string;
  body: string;
  recipientIds: string[];
}): { valid: boolean; reason?: string } {
  if (!input.title.trim()) {
    return { valid: false, reason: 'أدخل عنوان الإشعار.' };
  }
  if (input.title.trim().length > 120) {
    return { valid: false, reason: 'يجب ألا يتجاوز عنوان الإشعار 120 حرفًا.' };
  }
  if (!input.body.trim()) {
    return { valid: false, reason: 'أدخل نص الإشعار.' };
  }
  if (input.body.trim().length > 2000) {
    return { valid: false, reason: 'يجب ألا يتجاوز نص الإشعار 2000 حرف.' };
  }
  if (!input.recipientIds.length) {
    return { valid: false, reason: 'حدد مستلمًا واحدًا على الأقل.' };
  }
  return { valid: true };
}

export async function syncAuthenticatedCustomerAccount(user: User | null): Promise<void> {
  if (!user || user.isAnonymous) return;
  if (hasSyncedAccount(user.uid)) return;

  const displayName = (user.displayName || user.email?.split('@')[0] || 'عميل الوكيل')
    .trim()
    .slice(0, 80);

  const payload: Record<string, string> = {
    displayName,
    updatedAt: new Date().toISOString(),
  };

  if (typeof user.email === 'string' && user.email.trim().length > 0 && user.emailVerified) {
    payload.email = user.email.trim();
  }

  try {
    await setDoc(doc(db, 'customers', user.uid), payload, { merge: true });
    markAccountSynced(user.uid);
  } catch (error) {
    if (!isOfflineOrNetworkError(error)) {
      console.warn('Customer profile account sync deferred:', error);
    }
  }
}

export async function updateBookingAndDispatchNotification(params: {
  bookingId: string;
  customerId: string;
  bookingPatch: Partial<Booking>;
  buildNotification: (current: Booking) => Omit<UserNotification, 'id'> | null;
}): Promise<{ updated: boolean; notificationCreated: boolean; notificationId?: string }> {
  const { bookingId, customerId, bookingPatch, buildNotification } = params;
  if (!isValidFirestoreId(bookingId) || !isValidFirestoreId(customerId)) {
    throw new Error('Invalid booking or customer identifier.');
  }

  const bookingRef = doc(db, 'bookings', bookingId);
  return runTransaction(db, async (transaction) => {
    const bookingSnapshot = await transaction.get(bookingRef);
    if (!bookingSnapshot.exists()) {
      throw new Error('Booking no longer exists.');
    }

    const current = { id: bookingSnapshot.id, ...bookingSnapshot.data() } as Booking;
    if (current.customerId !== customerId) {
      throw new Error('Booking customer ownership changed; notification dispatch aborted.');
    }

    const notification = buildNotification(current);
    const hasBookingChanges = Object.entries(bookingPatch).some(([key, value]) => {
      const currentValue = (current as unknown as Record<string, unknown>)[key];
      return JSON.stringify(currentValue) !== JSON.stringify(value);
    });

    if (!hasBookingChanges && !notification) {
      return { updated: false, notificationCreated: false };
    }

    const nextRevision = Math.max(0, Math.floor(Number(current.notificationRevision) || 0)) +
      (notification ? 1 : 0);
    transaction.update(bookingRef, {
      ...bookingPatch,
      ...(notification ? { notificationRevision: nextRevision } : {}),
    });

    if (!notification) {
      return { updated: true, notificationCreated: false };
    }

    // The revision is persisted in the same transaction as the booking change.
    // Retrying the same action therefore cannot create a second inbox item.
    const eventKey = `booking:${bookingId}:event:${nextRevision}`;
    const notificationId = buildDeterministicOperationalNotificationId(eventKey);
    const notificationRef = doc(db, 'customers', customerId, 'inbox', notificationId);
    const notificationCreatedAt = notification.createdAt || new Date().toISOString();
    transaction.set(notificationRef, {
      ...notification,
      createdAt: notificationCreatedAt,
      dedupeKey: eventKey,
    });
    const pushQueueRef = doc(db, 'pushQueue', notificationId);
    transaction.set(pushQueueRef, {
      targetUid: customerId,
      bookingId,
      title: notification.title,
      body: notification.body,
      type: notification.type || 'booking_status',
      targetRoute: notification.targetRoute || 'my-bookings',
      createdAt: notificationCreatedAt,
      status: 'pending',
      attempts: 0,
    });

    return { updated: true, notificationCreated: true, notificationId };
  });
}

export interface CampaignDispatchResult {
  campaignId: string;
  recipientCount: number;
  deliveredIds: string[];
  failedIds: string[];
  auditSaved: boolean;
}

export async function dispatchAdminNotificationCampaign(params: {
  campaignId?: string;
  title: string;
  body: string;
  category: NotificationCategory;
  type: NotificationType;
  targetScope: 'single_user' | 'group' | 'all_users';
  targetRoute?: NotificationRouteTarget;
  recipients: Array<{ id: string; displayName?: string }>;
  senderUid: string;
  senderEmail: string;
  existingSucceededIds?: string[];
}): Promise<CampaignDispatchResult> {
  const campaignId = sanitizeFirestoreId(
    params.campaignId || (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `camp-${Date.now()}`),
    'camp'
  );
  const now = new Date().toISOString();
  const cleanTitle = params.title.trim().slice(0, 120);
  const cleanBody = params.body.trim().slice(0, 2000);
  const alreadyDelivered = new Set(params.existingSucceededIds || []);
  const pendingRecipients = params.recipients.filter((r) => !alreadyDelivered.has(r.id));

  if (!params.campaignId) {
    const campaignDocPath = `notificationCampaigns/${campaignId}`;
    try {
      await setDoc(doc(db, 'notificationCampaigns', campaignId), {
        id: campaignId,
        title: cleanTitle,
        body: cleanBody,
        category: params.category,
        type: params.type,
        targetScope: params.targetScope,
        senderUid: params.senderUid,
        senderEmail: params.senderEmail,
        recipientCount: params.recipients.length,
        deliveredCount: 0,
        failedCount: 0,
        createdAt: now,
        updatedAt: now,
      });
    } catch (error) {
      if (!isOfflineOrNetworkError(error)) {
        handleFirestoreError(error, OperationType.CREATE, campaignDocPath);
      }
      throw error;
    }
  }

  const outcomes = await Promise.allSettled(
    pendingRecipients.map(async (recipient) => {
      const notifPayload: Omit<UserNotification, 'id'> = {
        title: cleanTitle,
        body: cleanBody,
        category: params.category,
        type: params.type,
        createdAt: now,
        senderUid: params.senderUid,
        isRead: false,
        openedAt: null,
        readAt: null,
        campaignId,
        targetScope: params.targetScope,
        dedupeKey: `campaign:${campaignId}:${recipient.id}`.slice(0, 160),
        ...(params.targetRoute ? { targetRoute: params.targetRoute } : {}),
      };

      const deliveryRef = doc(db, 'notificationCampaigns', campaignId, 'deliveries', recipient.id);
      const inboxRef = doc(db, 'customers', recipient.id, 'inbox', campaignId);
      const deliveryPayload: CampaignDelivery = {
        campaignId,
        recipientUid: recipient.id,
        recipientName: (recipient.displayName || 'عميل الوكيل').slice(0, 120),
        status: 'sent',
        sentAt: now,
        isRead: false,
        openedAt: null,
        readAt: null,
      };

      // The delivery record is the idempotency authority. It is readable by
      // authorized campaign admins, unlike the customer's private inbox.
      // Commit both writes atomically so retries never reset a read receipt.
      await runTransaction(db, async (transaction) => {
        const deliverySnapshot = await transaction.get(deliveryRef);
        if (deliverySnapshot.exists() && deliverySnapshot.data().status === 'sent') {
          return;
        }

        transaction.set(inboxRef, notifPayload);
        if (deliverySnapshot.exists()) {
          transaction.update(deliveryRef, { status: 'sent', sentAt: now });
        } else {
          transaction.set(deliveryRef, deliveryPayload);
        }
      });
      return recipient.id;
    })
  );

  const newlyDelivered: string[] = [];
  const failedIds: string[] = [];

  for (let i = 0; i < outcomes.length; i += 1) {
    const recipient = pendingRecipients[i];
    const outcome = outcomes[i];
    if (outcome.status === 'fulfilled') {
      newlyDelivered.push(recipient.id);
    } else {
      failedIds.push(recipient.id);
      if (!params.campaignId) {
        try {
          await setDoc(doc(db, 'notificationCampaigns', campaignId, 'deliveries', recipient.id), {
            campaignId,
            recipientUid: recipient.id,
            recipientName: (recipient.displayName || 'عميل الوكيل').slice(0, 120),
            status: 'failed',
            sentAt: now,
            isRead: false,
            openedAt: null,
            readAt: null,
          });
        } catch {
          // Best-effort failure trace
        }
      }
    }
  }

  const deliveredIds = Array.from(new Set([...alreadyDelivered, ...newlyDelivered]));

  try {
    await updateDoc(doc(db, 'notificationCampaigns', campaignId), {
      deliveredCount: deliveredIds.length,
      failedCount: failedIds.length,
      updatedAt: new Date().toISOString(),
    });
  } catch {
    // Non-fatal counter update
  }

  let auditSaved = false;
  try {
    await setDoc(doc(db, 'auditLogs', crypto.randomUUID()), {
      action: 'message_campaign.sent',
      entityType: 'message_campaign',
      entityId: campaignId,
      adminUid: params.senderUid,
      adminEmail: params.senderEmail,
      summary: `Sent notification campaign (${params.targetScope}) to ${params.recipients.length} recipients`,
      details: JSON.stringify({
        recipientCount: params.recipients.length,
        deliveredCount: deliveredIds.length,
        failedCount: failedIds.length,
        category: params.category,
        type: params.type,
        targetScope: params.targetScope,
      }),
      createdAt: new Date().toISOString(),
    });
    auditSaved = true;
  } catch {
    auditSaved = false;
  }

  return {
    campaignId,
    recipientCount: params.recipients.length,
    deliveredIds,
    failedIds,
    auditSaved,
  };
}

export async function markUserNotificationAsOpened(
  uid: string,
  notification: UserNotification
): Promise<void> {
  if (!uid || notification.openedAt) return;
  const openedAt = new Date().toISOString();
  const inboxPath = `customers/${uid}/inbox/${notification.id}`;

  try {
    await updateDoc(doc(db, 'customers', uid, 'inbox', notification.id), { openedAt });
  } catch (error) {
    if (isOfflineOrNetworkError(error)) throw error;
    handleFirestoreError(error, OperationType.UPDATE, inboxPath);
  }

  if (notification.campaignId && isValidFirestoreId(notification.campaignId)) {
    try {
      await updateDoc(
        doc(db, 'notificationCampaigns', notification.campaignId, 'deliveries', uid),
        { openedAt }
      );
    } catch {
      // Legacy campaign delivery records may not exist; the inbox remains authoritative.
    }
  }
}

export async function markUserNotificationAsRead(
  uid: string,
  notification: UserNotification
): Promise<void> {
  if (!uid || notification.isRead) return;
  const readAt = new Date().toISOString();
  const inboxPath = `customers/${uid}/inbox/${notification.id}`;

  try {
    await updateDoc(doc(db, 'customers', uid, 'inbox', notification.id), {
      isRead: true,
      readAt,
    });
  } catch (error) {
    if (isOfflineOrNetworkError(error)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, inboxPath);
  }

  if (notification.campaignId && isValidFirestoreId(notification.campaignId)) {
    try {
      await updateDoc(
        doc(db, 'notificationCampaigns', notification.campaignId, 'deliveries', uid),
        {
          isRead: true,
          readAt,
        }
      );
    } catch {
      // Legacy campaigns before delivery tracking may not have a deliveries doc;
      // the customer inbox read state is already saved cleanly.
    }
  }
}

export async function markAllUserNotificationsAsRead(
  uid: string,
  notifications: UserNotification[]
): Promise<{ markedCount: number; failedCount: number }> {
  const unread = notifications.filter((item) => !item.isRead);
  if (!uid || unread.length === 0) {
    return { markedCount: 0, failedCount: 0 };
  }

  const results = await Promise.allSettled(
    unread.map((item) => markUserNotificationAsRead(uid, item))
  );
  const markedCount = results.filter((r) => r.status === 'fulfilled').length;
  return {
    markedCount,
    failedCount: results.length - markedCount,
  };
}

export function getNotificationsCollectionRef(uid: string) {
  return collection(db, 'customers', uid, 'inbox');
}
