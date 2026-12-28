// The bodies of the Table (src/stellate88/table/Bodies.h), without a page or a song: tests/table/bodies.cpp does it, on this machine and,
// where there is a compiler for it, as the browser has it. Both move to the same bits.   node tests/table/bodies.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
const ends = (env, run, folder) => { execFileSync('sh', ['tests/table/bodies.sh', folder], { env: { ...process.env, ...env } }); const r = spawnSync(...run, { encoding: 'utf8' }); console.log(r.stdout); assert.equal(r.status, 0, r.stdout + r.stderr); return r.stdout.trim().split('\n').at(-1); };
test('a blow falls when it should, a heap comes to rest, a picture goes on the same, and the browser moves as this machine does', () => {
  const here = ends({}, ['build/bodies/bodies', []], 'build/bodies');
  if (spawnSync('em++', ['--version']).status !== 0) { console.log('(no em++: the browser was not asked)'); return; }
  assert.equal(ends({ CC: 'emcc', CXX: 'em++' }, ['node', ['build/bodies-wasm/bodies.js']], 'build/bodies-wasm'), here);
});
