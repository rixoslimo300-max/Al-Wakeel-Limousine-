import type { NotificationType, UserNotification } from '../types';

export const NOTIFICATION_TYPE_LABELS_AR: Record<NotificationType, string> = {
  booking_status: 'تحديث الحجز',
  assignment_confirmed: 'تخصيص المركبة والسائق',
  admin_message: 'رسالة من الإدارة',
  operational_alert: 'تنبيه تشغيلي',
};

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
