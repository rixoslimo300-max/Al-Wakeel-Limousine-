// Release self-heal for the deploy window described in index.html.
// Loaded as an external file so the Content Security Policy can stay strict:
// an inline copy would need an inline-script exception.
(function () {
  var KEY = 'aw-boot-recovery';
  var RETRY_WINDOW_MS = 60000;

  // Only this origin's module scripts are part of the app. A third-party
  // module script (the Cloudflare beacon, blocked by an adblocker or
  // briefly unreachable) must never trigger the recovery reload.
  function isAppScript(target) {
    if (!target || target.tagName !== 'SCRIPT' || target.type !== 'module') return false;
    var src = target.src;
    if (!src) return false;
    try {
      return new URL(src, window.location.href).origin === window.location.origin;
    } catch (error) {
      return false;
    }
  }

  function reloadOnce() {
    // The booking form marks itself while it is open: reloading then would throw
    // away everything the customer typed.
    try {
      if (window.sessionStorage.getItem('aw-form-open') === '1') return;
    } catch (error) {
      /* storage unavailable: fall through to the normal recovery */
    }
    try {
      var last = Number(window.sessionStorage.getItem(KEY) || 0);
      if (last && Date.now() - last < RETRY_WINDOW_MS) return;
      window.sessionStorage.setItem(KEY, String(Date.now()));
      // A recovery reload must not drop the reader at the top of the page
      // either: the app reads this and puts them back (src/lib/scrollRestore.ts).
      try {
        window.sessionStorage.setItem('aw:update-reload-scroll', JSON.stringify({
          path: window.location.pathname + window.location.search,
          y: Math.round(window.scrollY || 0),
          at: Date.now()
        }));
      } catch (ignored) { /* no place to remember: the reload still matters */ }
      window.location.reload();
    } catch (error) {
      if (window.location.search.indexOf('awboot=1') === -1) {
        // Keep the visitor's own query parameters (campaign, source, dates).
        var params = new URLSearchParams(window.location.search);
        params.set('awboot', '1');
        window.location.replace(
          window.location.pathname + '?' + params.toString() + window.location.hash
        );
      }
    }
  }

  window.addEventListener('error', function (event) {
    if (isAppScript(event.target)) reloadOnce();
  }, true);

  window.addEventListener('unhandledrejection', function (event) {
    var reason = event && event.reason;
    var message = reason && (reason.message || String(reason));
    if (typeof message === 'string' && /dynamically imported module|module script failed|error loading dynamically imported module/i.test(message)) {
      reloadOnce();
    }
  });
})();
