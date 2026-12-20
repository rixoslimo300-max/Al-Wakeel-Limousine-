/**
 * One source for the PWA worker's identity.
 *
 * The worker's file name and the cache prefix appear in the build config, the
 * registration, the retirement shim, the edge headers and the build gate. They
 * are defined here; `scripts/verify-pwa-build.mjs` fails the build if any of
 * those places drifts from these values.
 */
export const PWA_WORKER_FILE = 'sw-20261219.js';
export const PWA_WORKER_PATH = `/${PWA_WORKER_FILE}`;
export const PWA_CACHE_ID = 'al-wakeel-limousine-v20261219c';
export const PWA_CLEANUP_SCRIPT_PATH = '/sw-cleanup.js';
export const PWA_MESSAGING_WORKER_PATH = '/firebase-messaging-sw.js';
