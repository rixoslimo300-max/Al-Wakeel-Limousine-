import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

// A "${...}" written inside a plain quoted string reaches the customer exactly
// as typed. This walks the source character by character, so template literals,
// comments and JSX text are all handled correctly.
const ROOT = join(process.cwd(), 'src');

function walk(directory: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory)) {
    const full = join(directory, entry);
    if (statSync(full).isDirectory()) files.push(...walk(full));
    else if (/\.(tsx?|jsx?)$/.test(entry)) files.push(full);
  }
  return files;
}

export function findUnevaluatedInterpolations(source: string): number[] {
  const lines: number[] = [];
  let line = 1;
  let index = 0;
  let quote: '"' | "'" | '`' | null = null;
  let inLineComment = false;
  let inBlockComment = false;
  while (index < source.length) {
    const char = source[index];
    const next = source[index + 1];
    if (char === '\n') {
      line += 1;
      inLineComment = false;
      index += 1;
      continue;
    }
    if (inLineComment) { index += 1; continue; }
    if (inBlockComment) {
      if (char === '*' && next === '/') { inBlockComment = false; index += 2; continue; }
      index += 1;
      continue;
    }
    if (quote) {
      if (char === '\\') { index += 2; continue; }
      if (char === quote) { quote = null; index += 1; continue; }
      // Only single and double quoted strings are reported.
      if (quote !== '`' && char === '$' && next === '{') lines.push(line);
      index += 1;
      continue;
    }
    if (char === '/' && next === '/') { inLineComment = true; index += 2; continue; }
    if (char === '/' && next === '*') { inBlockComment = true; index += 2; continue; }
    if (char === '"' || char === "'" || char === '`') { quote = char; index += 1; continue; }
    index += 1;
  }
  return lines;
}

test('no customer-facing string prints an unevaluated ${...}', () => {
  const offenders: string[] = [];
  for (const file of walk(ROOT)) {
    for (const line of findUnevaluatedInterpolations(readFileSync(file, 'utf8'))) {
      offenders.push(`${file.replace(`${process.cwd()}/`, '')}:${line}`);
    }
  }
  assert.deepEqual(offenders, [], `strings with an unevaluated interpolation:\n${offenders.join('\n')}`);
});

test('the scanner itself catches a quoted interpolation and ignores a template one', () => {
  assert.deepEqual(findUnevaluatedInterpolations("const a = 'x ${name} y';"), [1]);
  assert.deepEqual(findUnevaluatedInterpolations('const a = `x ${name} y`;'), []);
  assert.deepEqual(findUnevaluatedInterpolations("// '${name}'\nconst a = 1;"), []);
});
