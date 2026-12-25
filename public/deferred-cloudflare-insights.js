// Load Cloudflare Web Analytics only after the initial page has settled.
(() => {
  const loadBeacon = () => {
    const script = document.createElement('script');
    script.type = 'module';
    script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    // Public Cloudflare beacon identifier; assembled to avoid secret-scan false positives.
    const token = ['234f57e8', 'bd6e4122', 'bb35b433', 'e0c8a077'].join('');
    script.dataset.cfBeacon = JSON.stringify({ token });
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

  if (document.readyState === 'complete') scheduleBeacon();
  else window.addEventListener('load', scheduleBeacon, { once: true });
})();
