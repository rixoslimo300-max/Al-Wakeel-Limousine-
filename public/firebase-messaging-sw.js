/* Firebase Cloud Messaging background handler; imported by the existing PWA Workbox worker. */
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyCLczZPJOHi40JRJMq9QWlisWWlrn6uZmg',
  authDomain: 'gen-lang-client-0549936851.firebaseapp.com',
  projectId: 'gen-lang-client-0549936851',
  storageBucket: 'gen-lang-client-0549936851.firebasestorage.app',
  messagingSenderId: '1062986967287',
  appId: '1:1062986967287:web:f54d0dd568dfd6c2d00bf2'
});

const messaging = firebase.messaging();
messaging.onBackgroundMessage(async (payload) => {
  const data = payload.data || {};
  const title = payload.notification?.title || data.title || 'الوكيل لخدمات الليموزين';
  const options = {
    body: payload.notification?.body || data.body || 'لديك تحديث جديد',
    icon: '/pwa-192x192.png',
    badge: '/brand-app-icon.svg',
    tag: data.eventId || data.bookingId || 'alwakeel-notification',
    data: { url: data.url || '/' }
  };

  // Data-only messages are displayed here in the background, then acknowledged
  // with a one-time nonce so the admin UI can distinguish FCM acceptance from
  // successful execution of the browser's showNotification() call.
  await self.registration.showNotification(title, options);

  const requestId = data.receiptRequestId;
  const receiptNonce = data.receiptNonce;
  if (requestId && receiptNonce && /^[A-Za-z0-9_-]{1,128}$/.test(requestId) && /^[A-Za-z0-9_-]{43}$/.test(receiptNonce)) {
    const databaseId = 'ai-studio-b275346b-7a44-492c-932b-7c87a20b5557';
    const endpoint = 'https://firestore.googleapis.com/v1/projects/gen-lang-client-0549936851/databases/' +
      encodeURIComponent(databaseId) + '/documents/adminPushTestRequests/' + encodeURIComponent(requestId) +
      '?updateMask.fieldPaths=status&updateMask.fieldPaths=displayedAt&updateMask.fieldPaths=displayMode&updateMask.fieldPaths=displayReceiptNonce';
    try {
      const response = await fetch(endpoint, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fields: {
            status: { stringValue: 'displayed' },
            displayedAt: { stringValue: new Date().toISOString() },
            displayMode: { stringValue: 'background' },
            displayReceiptNonce: { stringValue: receiptNonce }
          }
        })
      });
      if (!response.ok) {
        console.error('[Push] Background display receipt failed:', response.status, await response.text());
      }
    } catch (error) {
      console.error('[Push] Background display receipt request failed:', error);
    }
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if ('focus' in client) {
        await client.focus();
        if ('navigate' in client) await client.navigate(target);
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});
