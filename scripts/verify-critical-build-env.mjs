// Guards the published bundle against the regression that silently shipped a
// site without the Web Push key: a build that is meant to go live must contain
// the values the running site depends on. Set REQUIRE_PRODUCTION_ENV=1 on the
// publishing build (the deploy workflow does); other builds only warn, so a
// pull-request build still compiles without production secrets.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const strict = process.env.REQUIRE_PRODUCTION_ENV === '1';
const dist = join(process.cwd(), 'dist');

function walk(directory) {
  const files = [];
  for (const entry of readdirSync(directory)) {
    const full = join(directory, entry);
    if (statSync(full).isDirectory()) files.push(...walk(full));
    else files.push(full);
  }
  return files;
}

if (!statSync(dist, { throwIfNoEntry: false })) {
  console.error('Critical build environment: dist/ is missing; run the build first.');
  process.exit(1);
}

const files = walk(dist).filter((file) => /\.(js|mjs|html|json|xml|webmanifest)$/.test(file));
const contents = new Map(files.map((file) => [file, readFileSync(file, 'utf8')]));

function found(predicate) {
  for (const [file, text] of contents) if (predicate(text)) return file;
  return null;
}

const vapidKey = (process.env.VITE_FIREBASE_VAPID_KEY || '').trim();
const checks = [
  {
    name: 'Web Push VAPID key',
    ok: () => (vapidKey
      ? found((text) => text.includes(vapidKey))
      : found((text) => /BP[A-Za-z0-9_-]{70,}/.test(text))),
    detail: vapidKey
      ? 'the bundle must inline VITE_FIREBASE_VAPID_KEY so the notification control can enable'
      : 'no VITE_FIREBASE_VAPID_KEY in the environment and no VAPID key in the bundle',
  },
  {
    name: 'booking API endpoint',
    ok: () => found((text) => text.includes('al-wakeel-booking-reminders.rixos-limo300.workers.dev')),
    detail: 'the bundle must reach the booking worker',
  },
  {
    name: 'public site origin',
    ok: () => found((text) => text.includes('https://al-wakeel-limousine.pages.dev')),
    detail: 'canonical URLs, sitemap and share cards must point at the live origin',
  },
];

let failed = 0;
for (const check of checks) {
  const where = check.ok();
  if (where) {
    console.log(`Critical build environment — ${check.name}: present`);
  } else {
    failed += 1;
    const line = `Critical build environment — ${check.name} is missing: ${check.detail}`;
    if (strict) console.error(line);
    else console.warn(`${line} (not a publishing build, so this is a warning)`);
  }
}

if (failed > 0 && strict) {
  console.error(`Critical build environment verification failed (${failed} missing value(s)).`);
  process.exit(1);
}
console.log('Critical build environment verification passed.');
