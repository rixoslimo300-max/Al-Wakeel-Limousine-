// Retired worker path.
//
// Devices installed before the worker moved to /sw-20261219.js still have a
// registration for this URL. When the browser checks it, it must find a worker
// that takes control and steps aside for the new one, not an old cache-first
// worker and not an HTML page: this file simply loads the current worker.
importScripts('/sw-20261219.js');
