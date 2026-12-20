// Guards the published bundle against the regression that silently shipped a
// site without the Web Push key: a build that is meant to go live must contain
// the values the running site depends on. The list lives in
// config/security-policy.mjs, so a new critical value is added in one place.
// Set REQUIRE_PRODUCTION_ENV=1 on the publishing build (the deploy workflow
// does); other builds only warn, so a pull-request build still compiles.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { CRITICAL_BUILD_VALUES } from '../config/security-policy.mjs';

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

const contents = walk(dist)
  .filter((file) => /\.(js|mjs|html|json|xml|webmanifest)$/.test(file))
  .map((file) => readFileSync(file, 'utf8'));

let failed = 0;
for (const value of CRITICAL_BUILD_VALUES) {
  const fromEnv = value.env ? (process.env[value.env] || '').trim() : '';
  const needles = fromEnv ? [fromEnv] : [value.needle];
  const present = needles.some((needle) => contents.some((text) => text.includes(needle)));
  if (present) {
    console.log(`Critical build environment — ${value.name}: present`);
    continue;
  }
  failed += 1;
  const line = `Critical build environment — ${value.name} is missing: ${value.detail}`;
  if (strict) console.error(line);
  else console.warn(`${line} (not a publishing build, so this is a warning)`);
}

if (failed > 0 && strict) {
  console.error(`Critical build environment verification failed (${failed} missing value(s)).`);
  process.exit(1);
}
console.log('Critical build environment verification passed.');
