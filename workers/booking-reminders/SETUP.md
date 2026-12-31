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
- `FIRESTORE_DATABASE_ID`: `ai-studio-b275346b-7a44-492c-932b-7c87a20b5557` (also in `wrangler.toml` under `[vars]`)

`FIRESTORE_DATABASE_ID` is required. When it is missing the Worker refuses the request with a 503 (`firestore_database_unavailable`) and logs why, and `/health` answers 503 with `ok: false`; it never falls back to `(default)`, because that database is not the one the panel and the site read.

Cron runs every minute. It sends a new-booking alert once, then 24-hour, 12-hour, and due-time reminders for outbound and return legs. Cancelled and completed bookings are skipped. Duplicate alerts are suppressed by deterministic document IDs. The same cron also dispatches due documents from `scheduledNotificationCampaigns` into each selected customer's `inbox`, records per-recipient delivery status under `notificationCampaigns/{campaignId}/deliveries`, retries partial failures without overwriting existing read receipts, and respects cancellation before dispatch.

After saving both secrets, check the Worker logs for successful scheduled runs and verify a test booking creates notifications under `adminNotifications`. The PWA dashboard reads each manager's own alert feed.

## Firebase Cloud Messaging (FCM) push delivery

The Worker now sends background push notifications for new manager booking alerts and customer booking-received queue items. Device tokens are stored in the private top-level `fcmTokens` collection; customers can enqueue only a push receipt for their own booking.

Before enabling the feature:

1. In Firebase Console → Project settings → Cloud Messaging → Web configuration, create or copy the **Web Push certificate key pair** and copy the **public VAPID key**.
2. In Cloudflare Pages → `al-wakeel-limousine` → Settings → Environment variables, add `VITE_FIREBASE_VAPID_KEY` with that public VAPID key for **Production**. Add the same variable to Preview only if preview deployments should register push devices. Redeploy Pages after changing a build-time variable.
3. In Google Cloud IAM, grant the Worker service account the **Firebase Cloud Messaging API Admin** role in addition to **Cloud Datastore User**. Ensure the Firebase Cloud Messaging API is enabled for the project.
4. The Worker requests both the Datastore and Firebase Messaging OAuth scopes. Keep `FIREBASE_SERVICE_ACCOUNT_JSON` and `SUPER_ADMIN_UID` as Cloudflare secrets; never add them to Git or the client build.
5. Deploy the updated Worker and verify logs show no FCM permission errors. Enable notifications from the customer notification center or admin alert panel on each device.

The browser asks for notification permission only after the user presses the explicit **تفعيل** control. The existing PWA Workbox service worker imports `/firebase-messaging-sw.js`; do not register a second root-scoped service worker, as that would replace the PWA worker. Android notification sound/vibration is controlled by the device and browser notification settings and cannot be guaranteed by page audio code.

