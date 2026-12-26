// Old builds cached the HTML document and their own precaches under names this
// build no longer uses. On activation the new worker keeps only the precache it
// just created and deletes everything else, so a device that has been stuck on
// an old shell starts clean.
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (key) {
            return key.indexOf('al-wakeel-limousine-v20261219c') !== 0;
          })
          .map(function (key) { return caches.delete(key); })
      );
    })
  );
});

// A new worker installs and waits instead of taking the page over (see
// skipWaiting in vite.config.ts). The page asks for the swap only when nobody is
// reading it, and this is the message that lets the parked build become the
// active one just before that reload.
self.addEventListener('message', function (event) {
  var data = event.data || {};
  if (data.type === 'SKIP_WAITING' || data.type === 'SKIP_WAITING_UPDATE') {
    self.skipWaiting();
  }
});
