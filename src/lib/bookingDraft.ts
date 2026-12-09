export const BOOKING_DRAFT_TTL_MS = 6 * 60 * 60 * 1000;

/**
 * Drafts are tab-scoped but may survive a long-lived tab. Require a finite,
 * future expiry within the supported six-hour retention window.
 */
export function isBookingDraftExpiryValid(expiresAt: unknown, now = Date.now()): expiresAt is number {
  return typeof expiresAt === "number" &&
    Number.isFinite(expiresAt) &&
    expiresAt > now &&
    expiresAt <= now + BOOKING_DRAFT_TTL_MS;
}
