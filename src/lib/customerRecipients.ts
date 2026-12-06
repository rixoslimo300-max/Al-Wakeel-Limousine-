import type { Booking } from '../types';

export interface CustomerRecipient {
  id: string;
  displayName?: string;
  phone?: string;
  email?: string;
  source: 'profile' | 'booking';
}

/**
 * Combines current customer profiles with historical booking identities.
 * Profile data remains authoritative; booking details fill gaps and recover
 * customer UIDs whose profile document predates directory synchronization.
 */
export function mergeCustomerRecipients(
  profiles: CustomerRecipient[],
  bookings: Booking[],
): CustomerRecipient[] {
  const byUid = new Map<string, CustomerRecipient>();
  profiles.forEach((profile) => byUid.set(profile.id, { ...profile, source: 'profile' }));

  [...bookings]
    .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))
    .forEach((booking) => {
      if (!booking.customerId) return;
      const existing = byUid.get(booking.customerId);
      if (existing) {
        byUid.set(booking.customerId, {
          ...existing,
          displayName: existing.displayName || booking.customerName || 'عميل الوكيل',
          phone: existing.phone || booking.customerPhone || '',
          email: existing.email || booking.customerEmail || '',
        });
      } else {
        byUid.set(booking.customerId, {
          id: booking.customerId,
          displayName: booking.customerName || 'عميل من حجز سابق',
          phone: booking.customerPhone || '',
          email: booking.customerEmail || '',
          source: 'booking',
        });
      }
    });

  return Array.from(byUid.values()).sort((a, b) =>
    (a.displayName || '').localeCompare(b.displayName || '', 'ar')
  );
}
