// Measured registers and confidence, independent of local audio libraries.
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { spawnSync } from 'node:child_process';

/** @typedef {{ name: string, error: number, p: number }} GuessResult */
/** @typedef {{ guess: (heard: readonly Float32Array[], allowed?: readonly string[] | null) => GuessResult[] }} FitGuessApi */
/** @param {string} f */
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
/** @param {number[]} levels */
const profile = levels => Buffer.concat(levels.map((n, i) => {
  const row = Buffer.alloc(43, (12 + n) * 17);
  row[0] = 48 + i * 12;
  return row;
})).toString('base64');
/** @type {{ atob: typeof atob, S88FitReferences: Record<string, string[]>, S88FitGuess?: FitGuessApi }} */
const context = { atob, S88FitReferences: {
  rising: [profile([-6, 0, 3])], flat: [profile([-2, -2, -2])], dark: [profile([-8, -8, -8])]
} };
runInNewContext(read('ui/fit-guess.js'), context);
assert.ok(context.S88FitGuess);
const {guess} = context.S88FitGuess;
/** @param {number} key @param {number} value */
function note(key, value) {
  const row = new Float32Array(88).fill(value);
  row[86] = (key - 60) / 18;
  return row;
}
/** @type {[Float32Array, Float32Array, Float32Array]} */
const phrase = [note(54, -1), note(60, 0), note(72, 1)];
const heard = guess(phrase);
assert.ok(heard[0]);
assert.equal(heard[0].name, 'rising');
assert.equal(heard[0].p, .8);
assert.equal(guess([phrase[0]])[0]?.name, 'rising', 'midpoint is interpolated');
assert.equal(guess([phrase[0], phrase[0], phrase[0]])[0]?.p, 0);
assert.equal(guess(phrase, ['flat'])[0]?.p, 0, 'filtering cannot confer confidence');
assert.ok((guess([note(36,-2)])[0]?.error ?? -Infinity) > (guess([note(48,-2)])[0]?.error ?? Infinity));
for (const row of phrase) { row.fill(100,83,86); row[87] = -100; }
assert.deepEqual(guess(phrase), heard);
phrase[0][0] = 10;
const capped = guess(phrase);
phrase[0][0] = 10000;
assert.deepEqual(guess(phrase), capped);
// Two of three pitches used to launch a fit even when the third
// disagreed. Repeating the same favourable key cannot break that tie.
for (const n of [1, 5]) {
  /** @type {Float32Array[]} */
  const split = [...Array(n).fill(note(72,1)), note(48,-2), note(60,-2/3)];
  assert.equal(guess(split)[0]?.name, 'rising');
  assert.equal(guess(split)[0]?.p, 0);
}
const profiles = read('ui/fit-references.js');
assert.ok(profiles.length < 40000);
/** @type {{ S88FitReferences?: Record<string, string[]> }} */
const catalog = {};
runInNewContext(profiles, catalog);
const catalogRefs = catalog.S88FitReferences;
assert.ok(catalogRefs);
for (const name of ['Recorder', 'Tenor sax', 'Alto sax', 'Banjo']) {
  /** @type {string[] | undefined} */
  const sources = catalogRefs[name];
  assert.ok(sources && sources.length >= 2, name);
  for (const source of sources) assert.equal(Buffer.from(source, 'base64').length, 129);
}

const { manifest, LEARN, verifyStudy } = await import('../tools/fit/guess-study.mjs');
const credits = read('ui/CREDITS.txt');
assert.deepEqual(manifest.profiles.map(p => [p.name,p.path]), LEARN.map(([n,,p]) => [n,p]));
const curves = new Set();
for (const name of ['Cornett', 'Shehnai', 'Blown bottle', 'Whistle', 'Melodic tom']) {
  /** @type {string[] | undefined} */
  const profiles = catalogRefs[name];
  assert.ok(profiles, name);
  for (const curve of profiles) assert.equal(Buffer.from(curve, 'base64').length, 129);
  for (const [i] of (manifest.factoryVariants[name] || []).entries()) {
    assert.ok(profiles[i+1], name);
    curves.add(name + '/' + (i+1));
  }
}
for (const name of manifest.performanceProfiles) {
  const list = catalogRefs[name];
  assert.ok(list?.length);
  if (list.length > 1) curves.add(name + '/' + (list.length - 1));
}
for (const entry of manifest.profiles) {
  const {name,source} = entry;
  const index = 'index' in entry ? entry.index : null;
  const s = manifest.sources.find(s => s.id === source);
  assert.ok(s && 'url' in s && typeof s.url === 'string' && s.url
    && 'license' in s && typeof s.license === 'string' && s.license && !/NC/.test(s.license));
  if (s.license.startsWith('CC BY')) {
    assert.ok('credit' in s && typeof s.credit === 'string' && credits.includes(s.credit + ' (' + s.license + ')'));
  }
  if (index == null) continue;
  assert.ok(typeof index === 'number' && index > 0 && catalogRefs[name]?.[index]);
  curves.add(name + '/' + index);
}
assert.equal(curves.size, Object.values(catalogRefs).reduce((n,v) => n + v.length - 1, 0));
for (const id of ['jrhodes3d','saxes-mtg']) {
  const s = manifest.sources.find(s => s.id === id);
  assert.ok(s && 'license' in s && typeof s.license === 'string' && typeof s.sha256 === 'string');
  assert.equal(s.license, 'CC BY 4.0');
  assert.match(s.sha256, /^[a-f0-9]{64}$/);
}

// Reference-only drift must trip the cache check, even with identical worker bytes.
const scratch = mkdtempSync(join(tmpdir(), 's88-fit-'));
try {
  const license = manifest.sources.find(s => s.file)?.file;
  assert.ok(license);
  mkdirSync(join(scratch,license,'..'), {recursive:true});
  writeFileSync(join(scratch,license), 'a different edition');
  assert.throws(() => verifyStudy(scratch), /changed study license/);
  for (const dir of ['tools', 'ui']) mkdirSync(join(scratch, dir));
  const check = join(scratch, 'tools/cache_tags.mjs');
  writeFileSync(check, read('tools/cache_tags.mjs'));
  writeFileSync(join(scratch, 'ui/start.js'), "'fit-worker.js?1'");
  writeFileSync(join(scratch, 'ui/fit-worker.js'), '// unchanged worker');
  const refs = join(scratch, 'ui/fit-references.js');
  writeFileSync(refs, profiles);
  /** @param {...string} args */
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
