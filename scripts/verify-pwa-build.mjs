import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dist = join(process.cwd(), 'dist');
const manifestPath = join(dist, 'manifest.webmanifest');
const workerPath = join(dist, 'sw.js');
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

// Strict production splash screen verification
assert.match(html, /id=["']aw-startup-splash["']/, 'Production HTML must contain id="aw-startup-splash"');
assert.match(html, /id=["']aw-splash-video["']/, 'Production HTML must contain id="aw-splash-video"');
assert.match(html, /splash-reveal\.mp4/, 'Production HTML must reference the new splash-reveal.mp4 asset');
assert.match(html, /brand-lockup\.png/, 'Production HTML must reference the Al Wakeel Limousine brand-lockup.png logo');
assert.ok(html.includes('رحلة تليق بوجهتك'), 'Production HTML must contain the exact Arabic tagline "رحلة تليق بوجهتك"');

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

for (const [label, relPath] of [
  ['Splash reveal video', 'splash-reveal.mp4'],
  ['Splash poster image', 'splash-poster.jpg'],
  ['Splash fallback vehicle image', 'splash-fallback-car.jpg'],
  ['Splash brand lockup logo', 'brand-lockup.png'],
  ['Brand emblem PNG', 'brand-emblem.png'],
]) {
  const fullPath = join(dist, relPath);
  assert.ok(existsSync(fullPath), `Missing ${label} in dist output: ${relPath}`);
  assert.ok(statSync(fullPath).size > 0, `${label} in dist output is empty: ${relPath}`);
}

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
// Keep the lightweight poster and fallback assets available offline. The cinematic
// splash video remains in dist and is fetched by the page, but is deliberately not
// part of the install-time precache so first installation does not download a large video.
for (const swAsset of [
  'splash-poster.jpg',
  'splash-fallback-car.jpg',
  'brand-lockup.png',
  'brand-emblem.png',
]) {
  assert.ok(worker.includes(swAsset), `Generated service worker must precache ${swAsset}`);
}
assert.doesNotMatch(worker, /splash-reveal\.mp4/, 'Large splash video must not be included in the install-time precache');
assert.match(worker, /NetworkFirst/, 'Generated service worker must use NetworkFirst for navigation HTML');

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

console.log('PWA & Splash production artifact verification passed: manifest, standalone metadata, icons, splash video/logo/tagline, offline fallback assets, and Workbox service worker are verified; splash video is excluded from install-time precache.');
