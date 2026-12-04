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
messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || 'الوكيل لخدمات الليموزين';
  const options = {
    body: payload.notification?.body || 'لديك تحديث جديد',
    icon: '/pwa-192x192.png',
    badge: '/brand-app-icon.svg',
    tag: payload.data?.eventId || payload.data?.bookingId || 'alwakeel-notification',
    renotify: true,
    data: { url: payload.data?.url || '/' }
  };
  return self.registration.showNotification(title, options);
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
