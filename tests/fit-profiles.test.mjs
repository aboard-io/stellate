// Measured registers and confidence, independent of local audio libraries.
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { spawnSync } from 'node:child_process';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const profile = levels => Buffer.concat(levels.map((n, i) => {
  const row = Buffer.alloc(43, (12 + n) * 17);
  row[0] = 48 + i * 12;
  return row;
})).toString('base64');
const context = { atob, S88FitReferences: {
  rising: [profile([-6, 0, 3])], flat: [profile([-2, -2, -2])], dark: [profile([-8, -8, -8])]
} };
runInNewContext(read('ui/fit-guess.js'), context);
const {guess} = context.S88FitGuess;
function note(key, value) {
  const row = new Float32Array(88).fill(value);
  row[86] = (key - 60) / 18;
  return row;
}
const phrase = [note(54, -1), note(60, 0), note(72, 1)];
const heard = guess(phrase);
assert.equal(heard[0].name, 'rising');
assert.equal(heard[0].p, .8);
assert.equal(guess([phrase[0]])[0].name, 'rising', 'midpoint is interpolated');
assert.equal(guess([phrase[0], phrase[0], phrase[0]])[0].p, 0);
assert.equal(guess(phrase, ['flat'])[0].p, 0, 'filtering cannot confer confidence');
assert.ok(guess([note(36,-2)])[0].error > guess([note(48,-2)])[0].error);
for (const row of phrase) { row.fill(100,83,86); row[87] = -100; }
assert.deepEqual(guess(phrase), heard);
phrase[0][0] = 10;
const capped = guess(phrase);
phrase[0][0] = 10000;
assert.deepEqual(guess(phrase), capped);
const profiles = read('ui/fit-references.js');
assert.ok(profiles.length < 40000);
const catalog = {};
runInNewContext(profiles, catalog);
for (const name of ['Recorder', 'Tenor sax', 'Alto sax', 'Banjo']) {
  const sources = catalog.S88FitReferences[name];
  assert.ok(sources.length >= 2, name);
  for (const source of sources) assert.equal(Buffer.from(source, 'base64').length, 129);
}

// Reference-only drift must trip the cache check, even with identical worker bytes.
const scratch = mkdtempSync(join(tmpdir(), 's88-fit-'));
try {
  for (const dir of ['tools', 'ui']) mkdirSync(join(scratch, dir));
  const check = join(scratch, 'tools/cache_tags.mjs');
  writeFileSync(check, read('tools/cache_tags.mjs'));
  writeFileSync(join(scratch, 'ui/start.js'), "'fit-worker.js?1'");
  writeFileSync(join(scratch, 'ui/fit-worker.js'), '// unchanged worker');
  const refs = join(scratch, 'ui/fit-references.js');
  writeFileSync(refs, profiles);
  const run = (...args) => spawnSync(process.execPath, [check, ...args], {encoding:'utf8'});
  assert.equal(run('--write').status, 0);
  assert.equal(run().status, 0);
  writeFileSync(refs, profiles + '\n');
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /fit-worker/);
} finally {
  rmSync(scratch, {recursive:true, force:true});
}
console.log('Register interpolation, robust distances, voting, study profiles and cache drift passed');
