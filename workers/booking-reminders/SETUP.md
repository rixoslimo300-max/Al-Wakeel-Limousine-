# Booking reminder Worker activation

The Worker is deployed as `al-wakeel-booking-reminders` with a one-minute Cron Trigger. It intentionally does not process bookings until its two required Cloudflare secrets are configured.

## Required secrets

In Cloudflare Dashboard:

1. Open **Workers & Pages** → **al-wakeel-booking-reminders** → **Settings** → **Variables and Secrets**.
2. Add a secret named `FIREBASE_SERVICE_ACCOUNT_JSON`. Its value must be the complete JSON key for a service account in Firebase project `gen-lang-client-0549936851`.
3. Add a secret named `SUPER_ADMIN_UID`. Its value is the Firebase Authentication UID of the verified owner account `eyad.marine30@gmail.com`.

Do not put either value in Git, source files, tickets, or ChatGPT messages.

## Firebase service account permissions

Create the service account in Google Cloud Console for the same Firebase project and grant the **Cloud Datastore User** role so the Worker can read bookings/adminUsers and create manager alert documents in Firestore. Generate a JSON key and paste the full JSON into the Cloudflare secret field. Keep the key private.

## Existing Worker configuration

The Worker already has these non-secret bindings:

- `FIREBASE_PROJECT_ID`: `gen-lang-client-0549936851`
- `FIRESTORE_DATABASE_ID`: `ai-studio-b275346b-7a44-492c-932b-7c87a20b5557`

Cron runs every minute. It sends a new-booking alert once, then 24-hour, 12-hour, and due-time reminders for outbound and return legs. Cancelled and completed bookings are skipped. Duplicate alerts are suppressed by deterministic document IDs. The same cron also dispatches due documents from `scheduledNotificationCampaigns` into each selected customer's `inbox`, records per-recipient delivery status under `notificationCampaigns/{campaignId}/deliveries`, retries partial failures without overwriting existing read receipts, and respects cancellation before dispatch.

After saving both secrets, check the Worker logs for successful scheduled runs and verify a test booking creates notifications under `adminNotifications`. The PWA dashboard reads each manager's own alert feed.
