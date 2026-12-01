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

const worker = readFileSync(workerPath, 'utf8');
assert.match(worker, /precacheAndRoute|precache/i, 'Generated service worker must include a precache manifest');

console.log('PWA production artifact verification passed: manifest, standalone metadata, icons, HTML link and Workbox service worker are present.');
