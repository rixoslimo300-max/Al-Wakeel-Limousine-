// Cloudflare Web Analytics is useful, but its beacon opens a second network
// request to /cdn-cgi/rum. Load it after the page has settled so telemetry does
// not compete with the hero image, local fonts, or the first interactive paint.
(() => {
  const loadBeacon = () => {
    const script = document.createElement('script');
    script.type = 'module';
    script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    script.dataset.cfBeacon = '{"token":"234f57e8bd6e4122bb35b433e0c8a077"}';
    document.head.appendChild(script);
  };

  const scheduleBeacon = () => {
    window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(loadBeacon, { timeout: 2000 });
      } else {
        loadBeacon();
      }
    }, 1500);
  };

  if (document.readyState === 'complete') {
    scheduleBeacon();
  } else {
    window.addEventListener('load', scheduleBeacon, { once: true });
  }
})();
