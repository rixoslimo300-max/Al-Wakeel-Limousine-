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
