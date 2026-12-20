import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

test('the content gate forbids child seats, free waiting and airport-to-airport claims', () => {
  const gate = readFileSync(join(process.cwd(), 'scripts/verify-content-consistency.mjs'), 'utf8');
  assert.ok(gate.includes('child-seat offer'));
  assert.ok(gate.includes('free-waiting claim'));
  assert.ok(gate.includes('airport-to-airport promise'));
  // The rule must tolerate the denial and the question form, and nothing else.
  assert.ok(gate.includes('لا توجد|لا يوجد|غير متاح|؟'));
});

test('the current copy passes the gate', () => {
  const output = execFileSync('node', ['scripts/verify-content-consistency.mjs'], { encoding: 'utf8' });
  assert.match(output, /Content consistency verification passed/);
});
