import { SITE_ORIGIN } from './site-origin.mjs';

// One source for the browser security policy and for the values a published
// build cannot go without. The headers file, the build gate and the tests all
// read this module, so adding a source is a one-line change here.
export const CONTENT_SECURITY_POLICY = {
  'default-src': ["'self'"],
  'base-uri': ["'self'"],
  'object-src': ["'none'"],
  'frame-ancestors': ["'none'"],
  'form-action': ["'self'"],
  'manifest-src': ["'self'"],
  'worker-src': ["'self'", 'blob:'],
  // Google sign-in runs inside a popup served from firebaseapp.com and loads
  // its helper script from apis.google.com; blocking either one makes Firebase
  // Auth fail with auth/internal-error.
  'frame-src': ["'self'", 'https://*.firebaseapp.com', 'https://accounts.google.com', 'https://www.google.com'],
  'script-src': ["'self'", 'https://www.gstatic.com', 'https://static.cloudflareinsights.com', 'https://apis.google.com'],
  'style-src': ["'self'", "'unsafe-inline'"],
  'font-src': ["'self'", 'data:'],
  'img-src': ["'self'", 'data:', 'blob:', 'https:'],
  'media-src': ["'self'", 'blob:', 'https:'],
  'connect-src': [
    "'self'",
    'https://www.gstatic.com',
    'https://*.googleapis.com',
    'https://*.firebaseio.com',
    'https://*.firebaseapp.com',
    'wss://*.firebaseio.com',
    'https://fcmregistrations.googleapis.com',
    'https://cloudflareinsights.com',
    'https://al-wakeel-booking-reminders.rixos-limo300.workers.dev',
    'https://al-wakeel-place-search.rixos-limo300.workers.dev',
  ],
};

export function renderContentSecurityPolicy() {
  return Object.entries(CONTENT_SECURITY_POLICY)
    .map(([directive, sources]) => `${directive} ${sources.join(' ')}`)
    .join('; ');
}

// Values the published bundle must contain. The build gate looks for each
// needle inside dist/, so a missing variable fails the publishing build instead
// of shipping a site that cannot sign people in or enable notifications.
export const CRITICAL_BUILD_VALUES = [
  {
    name: 'Web Push VAPID key',
    env: 'VITE_FIREBASE_VAPID_KEY',
    needle: 'BP[A-Za-z0-9_-]{70,}',
    detail: 'the bundle must inline VITE_FIREBASE_VAPID_KEY so the notification control can enable',
  },
  {
    name: 'booking API endpoint',
    needle: 'al-wakeel-booking-reminders.rixos-limo300.workers.dev',
    detail: 'the bundle must reach the booking worker',
  },
  {
    name: 'public site origin',
    needle: SITE_ORIGIN,
    detail: 'canonical URLs, sitemap and share cards must point at the live origin',
  },
];

const CACHE_AND_ROBOTS_RULES = `
# Hashed build output can live in the browser and at the edge forever.
/assets/*
  Cache-Control: public, max-age=31536000, immutable
  CDN-Cache-Control: public, max-age=31536000, immutable

# The document shell is revalidated on every open, and never held at the edge,
# so an installed app always starts from the deployment that is live now.
/
  Cache-Control: no-cache
  CDN-Cache-Control: no-store

/index.html
  Cache-Control: no-cache
  CDN-Cache-Control: no-store

# The worker that decides what an installed app loads must always be checked.
/sw.js
  Cache-Control: no-store

/sw-20261219.js
  Cache-Control: no-store

/manifest.webmanifest
  Cache-Control: no-cache

/*.webp
  Cache-Control: public, max-age=2592000, stale-while-revalidate=86400

/*.png
  Cache-Control: public, max-age=2592000, stale-while-revalidate=86400

/*.jpg
  Cache-Control: public, max-age=2592000, stale-while-revalidate=86400

/*.svg
  Cache-Control: public, max-age=2592000, stale-while-revalidate=86400

/*.mp4
  Cache-Control: public, max-age=2592000, stale-while-revalidate=86400

# The two font families ship with the site and never change under these names.
/fonts/*
  Cache-Control: public, max-age=31536000, immutable

/book
  X-Robots-Tag: noindex, follow
  Cache-Control: no-cache
  CDN-Cache-Control: no-store
/book/*
  X-Robots-Tag: noindex, follow
  Cache-Control: no-cache
  CDN-Cache-Control: no-store

/admin
  X-Robots-Tag: noindex, nofollow
/admin/*
  X-Robots-Tag: noindex, nofollow

# The install share link answers with its own share card, and its document is
# revalidated so a corrected card reaches the next person who opens it.
/install
  X-Robots-Tag: noindex, follow
  Cache-Control: no-cache
  CDN-Cache-Control: no-store
/install/*
  X-Robots-Tag: noindex, follow
  Cache-Control: no-cache
  CDN-Cache-Control: no-store
/profile
  X-Robots-Tag: noindex, nofollow
/profile/*
  X-Robots-Tag: noindex, nofollow
/my-bookings
  X-Robots-Tag: noindex, nofollow
/my-bookings/*
  X-Robots-Tag: noindex, nofollow
`;

// The site links to no third party that needs the full URL, so cross-origin
// requests only carry the origin. Same-origin keeps the full path for analytics.
export const REFERRER_POLICY = 'strict-origin-when-cross-origin';

// One year, subdomains included: the same value the generated _headers file
// sends for static assets, so a document and an asset answer identically.
export const STRICT_TRANSPORT_SECURITY = 'max-age=31536000; includeSubDomains';

// Nothing in src/ uses these browser capabilities, so the page denies them
// outright rather than leaving the default allow for the top-level document.
export const DENIED_BROWSER_FEATURES = [
  'accelerometer',
  'camera',
  'geolocation',
  'gyroscope',
  'magnetometer',
  'microphone',
  'payment',
  'usb',
];

export function renderPermissionsPolicy() {
  return DENIED_BROWSER_FEATURES.map((feature) => `${feature}=()`).join(', ');
}

export function renderHeadersFile() {
  return `# Generated from config/security-policy.mjs by scripts/generate-headers.mjs.
# Edit the config, then run \`npm run headers:generate\`. The build fails when
# this file and the config disagree.
/*
  Cross-Origin-Embedder-Policy: unsafe-none
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Strict-Transport-Security: ${STRICT_TRANSPORT_SECURITY}
  Referrer-Policy: ${REFERRER_POLICY}
  Permissions-Policy: ${renderPermissionsPolicy()}
  Content-Security-Policy: ${renderContentSecurityPolicy()}
${CACHE_AND_ROBOTS_RULES}`;
}
