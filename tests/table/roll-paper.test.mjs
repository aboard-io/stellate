// The roll of paper by itself, with every index checked (tests/table/roll.cpp), and that no song can hand the engine a key it has no pipe for
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { T, start, table, peak } from './harness.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
test('keys without a pipe, one key twice at once, on and back, and a note held through the whole roll', () => {
  mkdirSync(root + 'build', { recursive: true });
  execFileSync('c++', ['-std=c++20', '-O2', '-fsanitize=undefined,bounds', '-fno-sanitize-recover=all', '-D_GLIBCXX_ASSERTIONS', root + 'tests/table/roll.cpp', '-o', root + 'build/table-roll']);
  assert.equal(String(execFileSync(root + 'build/table-roll', { stdio: ['ignore', 'pipe', 'inherit'] })).trim(), 'ok');
});
test('whatever a song says, the engine plays on', async () => {
  const s = table([['piano', 0, 0], ['out', 170, 0]], [[0, 0, 1, 0]], { from: 'KEYS', chosen: 0 }), e = await start(s, { note: null }), spec = JSON.parse(T.spec(s, e.song));
  spec.things[0].roll = { length: 64, from: 0, again: 0, parts: -1, holes: [[1, 200, 4, 90], [1, 255, 4, 90], [1, -7, 4, 90], [1.5, 128, 4, 90], [2, 60, 4, 90]] };
  e.call('setValues', [[['tracks', 0, 'inserts', 0, 'tabletop'], JSON.stringify(spec)]]);
  const b = e.render(1); assert(Number.isFinite(peak(b)) && peak(b) > 1e-3);
});
