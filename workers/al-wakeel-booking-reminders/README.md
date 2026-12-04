# Booking reminder and push-test Worker

The production Worker is deployed as `al-wakeel-booking-reminders` and runs every minute.

## Admin push test flow

1. The signed-in admin requests a test from the in-app notification control.
2. The client writes one document to `adminPushTestRequests` containing only the caller UID, the hashed FCM token document ID, creation time, and pending status.
3. Firestore rules allow creation only for the caller with active admin booking-read/booking-manage permission. The caller can read only their own result. Client updates, deletes, and collection listing are denied.
4. The Worker resolves the exact token document, verifies its UID, sends one FCM HTTP v1 message, then records `sent` or `failed` using its service-account identity.

A `sent` result means FCM accepted the message; it does not prove the operating system displayed it. The final delivery check is visual confirmation on the device.

## Secrets and scheduling

The Worker retains its existing Firebase service-account, project ID, database ID, and super-admin UID secret bindings. Never commit their values or raw FCM tokens.
