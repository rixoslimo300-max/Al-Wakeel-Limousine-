import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const dist = new URL('../dist/', import.meta.url).pathname;
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const assets = readdirSync(join(dist, 'assets'));

function findEntry(pattern, description) {
  const match = html.match(pattern);
  assert.ok(match?.[1], `Could not locate the production ${description} entry in dist/index.html`);
  return join(dist, match[1].replace(/^\//, ''));
}

function measure(file) {
  const bytes = statSync(file).size;
  const gzipBytes = gzipSync(readFileSync(file), { level: 9 }).length;
  return { rawKiB: bytes / 1024, gzipKiB: gzipBytes / 1024 };
}

function assertBudget(label, file, rawLimitKiB, gzipLimitKiB) {
  const measured = measure(file);
  console.log(
    `Bundle budget — ${label}: ${measured.rawKiB.toFixed(2)} KiB raw / ${measured.gzipKiB.toFixed(2)} KiB gzip (limits ${rawLimitKiB}/${gzipLimitKiB} KiB)`
  );
  assert.ok(measured.rawKiB <= rawLimitKiB, `${label} raw size exceeded ${rawLimitKiB} KiB`);
  assert.ok(measured.gzipKiB <= gzipLimitKiB, `${label} gzip size exceeded ${gzipLimitKiB} KiB`);
}

const mainJs = findEntry(/<script[^>]*type="module"[^>]*src="([^"]+)"/, 'JavaScript');
const mainCss = findEntry(/<link[^>]*rel="stylesheet"[^>]*href="(\/assets\/[^\"]+\.css)"/, 'local stylesheet');
assertBudget('main entry JS', mainJs, 600, 170);
// The stylesheet sat at 25.00 KiB gzip before the icon family went in, so the
// old 25 KiB ceiling left no room for even a few utility classes. Raised by
// 1 KiB; the raw ceiling is unchanged.
// The critical hero background URL adds a small amount of stylesheet metadata.
// Keep the raw ceiling unchanged and allow only 0.5 KiB additional gzip headroom.
// Raw ceiling raised from 150 to 165 KiB: the stylesheet sat at 149.99 KiB, so a
// single new utility class failed the build. This is a temporary ceiling until
// the lazy sections' styles are split into their own files; the gzip ceiling,
// which is what the customer actually downloads, is unchanged.
assertBudget('main entry CSS', mainCss, 165, 26.5);

function findChunk(prefix) {
  const name = assets.find((asset) => asset.startsWith(prefix) && asset.endsWith('.js'));
  assert.ok(name, `Expected lazy chunk ${prefix}*.js was not emitted`);
  return join(dist, 'assets', name);
}

assertBudget('deferred Firebase Auth', findChunk('firebaseAuth-'), 100, 35);
assertBudget('deferred Firestore', findChunk('firebaseFirestore-'), 600, 180);
assertBudget('foreground Messaging', findChunk('firebaseMessagingCore-'), 35, 12);

// The public entry must not statically import booking validation and decision
// logic. BookingModal may still load this chunk on demand when a customer books.
const bookingDomainChunk = findChunk('booking-domain-');
const mainEntrySource = readFileSync(mainJs, 'utf8');
assert.ok(
  !/(?:^|;)\s*import(?:[^;]*?\sfrom\s*|\s*)["'][^"']*booking-domain-[^"']+["']/.test(mainEntrySource),
  'The public entry statically imports booking-domain; booking logic must stay deferred until the booking flow opens.'
);
assertBudget('deferred booking domain', bookingDomainChunk, 55, 16);


const routeBudgets = [
  // Raised from 140 KiB when the dashboard gained the notification report,
  // the build stamp and the immediate status push; gzip stayed inside 35.
  ['AdminDashboard-', 146, 35],
  // Raised from 95 KiB when the draft serializer that keeps picked place
  // coordinates out of browser storage joined this chunk; gzip stayed inside 25.
  // Raised again from 97 KiB for the confirmation screen with the order number,
  // the capacity-change notice on the category step and the note that explains a
  // place outside the fare catalogue; gzip stayed inside 25.
  ['BookingModal-', 101, 25],
  ['CustomerProfilePage-', 55, 15],
  ['CustomerBookings-', 35, 8],
  ['ServiceCategoryPage-', 35, 8],
  ['CompanyPage-', 55, 15],
];
for (const [prefix, raw, gzip] of routeBudgets) {
  assertBudget(prefix.replace(/-$/, ''), findChunk(prefix), raw, gzip);
}

console.log('Production JavaScript and CSS budgets passed.');
