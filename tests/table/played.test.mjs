// Two blows in one step of the Table (src/stellate88/table/Played.h).   node tests/table/played.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
test('a blow is heard from its own sample, whatever comes after it in the same step', () => {
  mkdirSync(root + 'build', { recursive: true });
  execFileSync('c++', ['-std=c++20', '-O1', root + 'tests/table/played.cpp', '-o', root + 'build/table-played']);
  assert.equal(String(execFileSync(root + 'build/table-played')).trim(), 'ok');
});
