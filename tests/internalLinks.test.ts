import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8');

test('service and destination pages link to the company entity and the hub', () => {
  const service = read('src/components/ServiceCategoryPage.tsx');
  assert.match(service, /href="\/destinations\/"/);
  assert.match(service, /href="\/about\/"/);

  const destination = read('src/components/DestinationPage.tsx');
  assert.match(destination, /href="\/about\/"/);
  // The destinations crumb is a real link, not a dead span.
  assert.match(destination, /<a href="\/destinations\/"[^>]*>الوجهات<\/a>/);
});

test('the build gate requires those links in the served HTML, not only after hydration', () => {
  const gate = read('scripts/verify-seo-build.mjs');
  assert.match(gate, /must link to the company entity page/);
  assert.match(gate, /must link to the destinations hub/);
  assert.match(gate, /must link to every service category/);
  assert.ok(gate.includes("own questions as FAQPage"), 'the gate must require FAQPage markup');
});
