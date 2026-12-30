import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// The worker's identity has one source: src/lib/pwa.ts. Everything that has to
// repeat it (the retirement shim, the edge headers) is checked against it here.
const pwaSource = readFileSync(join(process.cwd(), 'src/lib/pwa.ts'), 'utf8');
const readConstant = (name) => {
  const match = new RegExp(`${name} = '([^']+)'`).exec(pwaSource);
  assert.ok(match, `src/lib/pwa.ts must define ${name}`);
  return match[1];
};
const workerFile = readConstant('PWA_WORKER_FILE');
const cacheId = readConstant('PWA_CACHE_ID');

const dist = join(process.cwd(), 'dist');
const manifestPath = join(dist, 'manifest.webmanifest');
const workerPath = join(dist, workerFile);
const htmlPath = join(dist, 'index.html');

for (const [label, path] of [
  ['PWA manifest', manifestPath],
  ['Generated service worker', workerPath],
  ['Production HTML', htmlPath],
]) {
  assert.ok(existsSync(path), `Missing ${label}: ${path}`);
  assert.ok(statSync(path).size > 0, `${label} is empty`);
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
assert.equal(manifest.display, 'standalone', 'PWA must launch in standalone mode');
assert.equal(manifest.start_url, '/', 'PWA start_url must resolve to the site root');
assert.equal(manifest.scope, '/', 'PWA scope must cover the site root');
assert.equal(manifest.dir, 'rtl', 'Arabic PWA direction must be RTL');
assert.equal(manifest.lang, 'ar-EG', 'PWA language must be Egyptian Arabic');
assert.ok(manifest.name && manifest.short_name, 'PWA name and short name are required');
assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2, 'At least two PWA icons are required');

let hasMaskableIcon = false;
for (const icon of manifest.icons) {
  assert.ok(icon.src && icon.sizes && icon.type, 'Every PWA icon needs src, sizes and type');
  const iconPath = join(dist, icon.src.replace(/^\//, ''));
  assert.ok(existsSync(iconPath), `Manifest icon is missing from production output: ${icon.src}`);
  assert.ok(statSync(iconPath).size > 0, `Manifest icon is empty: ${icon.src}`);
  if ((icon.purpose || '').split(/\s+/).includes('maskable')) hasMaskableIcon = true;
}
assert.ok(hasMaskableIcon, 'A maskable PWA icon is required');
assert.ok(manifest.icons.some((icon) => icon.src === '/brand-app-icon.svg'), 'The refreshed Al Wakeel app icon must be used by the manifest');

const html = readFileSync(htmlPath, 'utf8');
assert.match(html, /rel=["']manifest["']/, 'Production HTML must link the generated web manifest');
assert.match(html, /name=["']theme-color["']/, 'Production HTML must define the browser theme color');

// Verify the startup splash implementation and its media remain completely absent.
assert.doesNotMatch(html, /aw-startup-splash|aw-splash-video|splash-reveal\.mp4/, 'Splash overlay/video markup must remain removed');

for (const obsoletePattern of [
  /aw-startup-content/,
  /aw-startup-emblem/,
  /aw-startup-arrive/,
  /AL WAKEEL LIMOUSINE · SINCE 2014/,
]) {
  assert.doesNotMatch(
    html,
    obsoletePattern,
    `Obsolete splash implementation detected in production HTML: ${obsoletePattern}`
  );
}

for (const removedSplashAsset of ['splash-reveal.mp4', 'splash-poster.jpg', 'splash-fallback-car.jpg', 'brand-lockup.png']) {
  assert.ok(!existsSync(join(dist, removedSplashAsset)), `Removed splash asset must not be emitted: ${removedSplashAsset}`);
}

const appEntry = readFileSync(join(process.cwd(), 'src/main.tsx'), 'utf8');
assert.ok(appEntry.includes('/Googlebot|Google-InspectionTool|GoogleOther|Google-Read-Aloud/i'),
  'Google Search inspection crawlers must not attempt Service Worker registration');
assert.ok(appEntry.includes('if (import.meta.env.PROD && !isGoogleSearchCrawler)'),
  'Production Service Worker registration must be guarded for Google crawler sandboxes');

const worker = readFileSync(workerPath, 'utf8');
const viteConfig = readFileSync(join(process.cwd(), 'vite.config.ts'), 'utf8');
assert.match(viteConfig, /globPatterns:\s*\['\*\*\/\*\.\{js,css,ico,svg,woff,woff2\}'\]/,
  'Only application code, styles, icons and fonts may enter the install-time precache by glob');
assert.match(viteConfig, /request\.destination === 'image'[\s\S]*?handler: 'CacheFirst'[\s\S]*?cacheName: 'al-wakeel-images-v1'/,
  'Gallery images must be cached on demand rather than during PWA installation');
const messagingWorkerPath = join(dist, 'firebase-messaging-sw.js');
assert.ok(existsSync(messagingWorkerPath), 'Firebase Messaging service worker handler must be copied to production output');
const messagingWorker = readFileSync(messagingWorkerPath, 'utf8');
assert.match(messagingWorker, /onBackgroundMessage/, 'Firebase Messaging background handler must be present in production output');
assert.match(worker, /firebase-messaging-sw\.js/, 'Generated PWA service worker must import the Firebase Messaging handler');
assert.match(worker, /precacheAndRoute|precache/i, 'Generated service worker must include a precache manifest');
// The splash media and splash-only logo are no longer copied or precached.
for (const removedSplashAsset of ['splash-reveal.mp4', 'splash-poster.jpg', 'splash-fallback-car.jpg', 'brand-lockup.png']) {
  assert.ok(!worker.includes(removedSplashAsset), `Removed splash asset must not be precached: ${removedSplashAsset}`);
}
assert.match(viteConfig, /request\.mode === 'navigate'[\s\S]*?handler: 'NetworkOnly'/,
  'Navigation documents must bypass stale runtime HTML caches');
assert.match(worker, /NetworkOnly/, 'Generated service worker must fetch navigation HTML from the current deployment');
assert.doesNotMatch(worker, /navigate[^;]{0,180}NetworkFirst/, 'Navigation HTML must not fall back to a stale cached document');

// Measure the actual generated Workbox manifest, not the whole dist directory.
const precacheCall = worker.match(/precacheAndRoute\((\[[\s\S]*?\])/);
assert.ok(precacheCall, 'Generated Workbox service worker must expose its literal precache manifest');
const precachePaths = [...precacheCall[1].matchAll(/url:\s*["']([^"']+)["']/g)]
  .map((match) => decodeURIComponent(match[1].split('?')[0]).replace(/^\/+/, ''));
const uniquePrecachePaths = [...new Set(precachePaths)];
assert.ok(uniquePrecachePaths.length > 0, 'Generated Workbox precache manifest must expose measurable file URLs');
const precacheBytes = uniquePrecachePaths.reduce((total, relativePath) => {
  const assetPath = join(dist, relativePath);
  assert.ok(existsSync(assetPath), `Precached asset is missing from dist: ${relativePath}`);
  return total + statSync(assetPath).size;
}, 0);
const precacheBudgetBytes = 4 * 1024 * 1024;
assert.ok(precacheBytes <= precacheBudgetBytes,
  `PWA install precache exceeds the 4 MiB budget: ${(precacheBytes / 1024).toFixed(1)} KiB`);
console.log(`Measured Workbox precache: ${uniquePrecachePaths.length} files, ${(precacheBytes / 1024).toFixed(1)} KiB (budget: 4096 KiB).`);

console.log('PWA production artifact verification passed: manifest, standalone metadata, icons, retained brand assets, and Workbox service worker verified; splash media is fully removed.');

// The retirement shim and the edge headers must name the same worker.
const shim = readFileSync(join(process.cwd(), 'public/sw.js'), 'utf8');
assert.ok(shim.includes(`importScripts('/${workerFile}')`), 'public/sw.js must load the current worker');
const headers = readFileSync(join(process.cwd(), 'public/_headers'), 'utf8');
assert.ok(headers.includes(`/${workerFile}`), 'public/_headers must cover the current worker');
const cleanup = readFileSync(join(process.cwd(), 'public/sw-cleanup.js'), 'utf8');
assert.ok(cleanup.includes(cacheId), 'public/sw-cleanup.js must keep the current cache and drop the rest');
const generatedWorker = readFileSync(workerPath, 'utf8');
assert.ok(generatedWorker.includes(cacheId), 'The generated worker must use the shared cache id');
