import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { document, ledger, scan, validate } from '../tools/sources/check.mjs';
import { checkPages, instrumentIds } from '../tools/sources/pages.mjs';

const data = ledger();
assert.deepEqual(validate(data), []);
assert.equal(document(data), readFileSync(new URL('../docs/SOUND-SOURCES.md', import.meta.url), 'utf8'));

const bad = structuredClone(data);
const phil = bad.sources.find(s => s.id === 'phil');
assert.ok(phil);
phil.license = '';
bad.uses = bad.uses.filter(u => !['spl-violin', 'neural9-morph', 'drum-38', 'gm-2'].includes(u.id));
assert.ok(bad.uses[0]);
bad.uses[0].sources.push('unlisted');
const errors = validate(bad).join('\n');
for (const item of ['phil missing license', 'violin.spl', 'neural9-morph.bin', 'drum-38', 'gm-2', 'unlisted'])
  assert.ok(errors.includes(item), item);

const reader = 'read("/Library/Application Support/Logic/EXS Factory Samples/Piano")';
const flag = { group: 'Evaluation', tool: 'tools/listen.py', allowCommercial: 'listen' };
assert.ok(scan(flag.tool, reader, []).length);
assert.deepEqual(scan(flag.tool, reader, [flag]), []);
assert.ok(scan('tools/train.py', reader, [{ ...flag, tool: 'tools/train.py' }]).length);
assert.ok(scan('tools/fit/train.py', "heard.library_index('oud')", []).length);
assert.ok(scan('tools/fit/guess.mjs', "learn([...kept('judge')])", data.uses).length);

// Keep historical pluck inputs visible through SPL and GM without a live sampler exception.
const installed = ['sitar', 'oud', 'koto', 'dulcimer', 'muted', 'harmonics', 'fretless', 'slap', 'pop'];
const inherited = data.uses.filter(u => installed.some(n => u.via === 'pluck-' + n));
assert.equal(inherited.length, 16);
for (const use of [...installed.map(n => data.uses.find(u => u.id === 'pluck-' + n)), ...inherited]) {
  assert.ok(use);
  assert.ok(use.sources.includes('gb'), use.id);
  assert.equal(use.verdict, 'must be redone', use.id);
  assert.ok(!use.allowCommercial, use.id);
}
const sitar = data.uses.find(u => u.id === 'pluck-sitar');
assert.ok(sitar);
assert.ok(sitar.sources.includes('sitar'));
assert.ok(scan('tools/pluck/refs.py', "heard.library_load(path)", data.uses).length);
const winds = new Set(['soprano-sax', 'alto-sax', 'tenor-sax', 'baritone-sax', 'oboe',
  'english-horn', 'bassoon', 'contrabassoon', 'trumpet', 'trombone', 'french-horn',
  'tuba', 'brass-section', 'muted-trumpet']);
for (const row of data.uses.filter(r => winds.has(r.id) || (r.via !== undefined && winds.has(r.via)))) {
  assert.ok(row.sources.includes('cd'), row.id);
  assert.equal(row.verdict, 'must be redone', row.id);
  assert.equal(row.sources.includes('phil'), ['english-horn', 'bassoon', 'contrabassoon']
    .includes(winds.has(row.id) ? row.id : (row.via ?? '')), row.id);
}
for (const id of ['gestures', 'wind-player']) {
  const row = data.uses.find(r => r.id === id);
  assert.ok(row);
  assert.equal(row.verdict, 'own terms');
  assert.ok(row.sources.includes('phil'));
}

// Per-instrument source pages cover every modeled instrument in kits/instrument-kit/instruments.json.
const ids = instrumentIds();
assert.equal(ids.length, 77);
assert.deepEqual(checkPages(data, ids), []);
/** @type {{ sources: { id: string; open?: boolean; verdict?: string }[] }} */
const guessSources = JSON.parse(readFileSync(new URL('../tools/fit/guess-sources.json', import.meta.url), 'utf8'));
const panGuess = guessSources.sources.find(s => s.id === 'steelpan');
assert.ok(panGuess);
assert.equal(panGuess.open, false);
assert.equal(panGuess.verdict, 'unknown');
assert.ok(guessSources.sources.filter(s => s.id !== 'steelpan').every(s => s.open === true && s.verdict === 'open'));
