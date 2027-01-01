// Old builds cached the HTML document and their own precaches under names this
// build no longer uses. On activation the new worker keeps what it still reads
// from and deletes everything else, so a device that has been stuck on an old
// shell starts clean.
//
// The keep-list is a prefix list, and it holds two entries on purpose:
//   - the current build's caches (its precache), by the shared cache id;
//   - the on-demand image cache (PWA_IMAGE_CACHE in src/lib/pwa.ts). Those
//     images are current, not stale. Deleting them made every customer download
//     the gallery again after each release.
var KEEP_CACHE_PREFIXES = [
  'al-wakeel-limousine-v20261219c',
  'al-wakeel-images-v1'
];

function shouldKeep(key) {
  return KEEP_CACHE_PREFIXES.some(function (prefix) {
    return String(key).indexOf(prefix) === 0;
  });
}

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (key) { return !shouldKeep(key); })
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
