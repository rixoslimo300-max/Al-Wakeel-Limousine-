// Old builds of this app cached the HTML document in a runtime cache named
// al-wakeel-html-pages-v2 (NetworkFirst with a 3 second timeout). On a slow
// mobile network that cached shell could win, so an installed app kept loading
// an old bundle while the site was already updated. Workbox only cleans its own
// precaches, so this drops the legacy document cache on activation.
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (key) {
            return key.indexOf('al-wakeel-html-pages') === 0 || key.indexOf('al-wakeel-limousine-v') === 0 && key.indexOf('precache') === -1;
          })
          .map(function (key) { return caches.delete(key); })
      );
    })
  );
});
