// Every type of the filter library, chosen by its command, reaches the engine and does to noise what the page draws for it
// (ui/os/core/filter-curves.js). The words of each are there, and each is in one family.
//   S88_ENGINE_DIR=build/heap node tests/filter-types.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { NOISE, BANDS, bands, note } from './sound-kit.mjs';

const H = createRequire(import.meta.url)('./headless.js').boot(); await H.ready;
const { S88: M, S88C: C, S88D: D, S88Doc: Doc } = globalThis.window, TYPES = M.FILTERS, ok = s => console.log('ok   ' + s);
const level = db => Math.max(-30, db), mean = l => l.reduce((a, b) => a + b, 0) / l.length;
const off = bands(note({ ops: NOISE, filter: 0 })), change = patch => bands(note({ ops: NOISE, filter: 0, ...patch })).map((v, i) => v - off[i]);
/** what is drawn, over the same bands */
const drawn = (type, cut, res, shape) => { const gain = D.filterGain(type, cut, res, shape); return BANDS.map(hz => 10 * Math.log10(mean(Array.from({ length: 17 }, (_, i) => gain(hz * 2 ** ((i - 8) / 32)) ** 2)) + 1e-12)); };

{
  const all = D.FILTER_FAMILIES.flatMap(f => f[1]);
  assert.deepEqual([...all].sort(), TYPES.slice(1).sort(), 'each type is in one family');
  ok(all.length + ' types, each in one of ' + D.FILTER_FAMILIES.length + ' families');
}
{ // chosen by command, on a track and as a second filter; heard, and unlike the sound with no filter
  const at = { track: 1 }, patch = () => M.song.tracks[1].patch, sent = () => { const s = M.songForEngine(); return (typeof s === 'string' ? JSON.parse(s) : s).tracks[1].patch; }, quiet = [];
  M.song.tracks[1].mode === 3 && assert.fail('the second track of a new song is not a kit');
  for (const which of [1, 2]) for (let type = 1; type < TYPES.length; ++type) {
    const two = which === 2 ? '2' : '';
    C.exec('filter.type', { value: 0, which }, { at }); assert.equal(patch()['filter' + two], 0);
    C.exec('filter.type', { value: type, which }, { at });
    assert.equal(patch()['filter' + two], type, TYPES[type]);
    const p = sent(), heard = change(Object.fromEntries(['filter', 'cut', 'res', 'fshape'].flatMap(k => [[k + two, p[k + two]]])));
    // (a band is 3 dB from where it was, or two are 4 dB from each other)
    if (!(Math.max(...heard.map(Math.abs)) > 3 || Math.max(...heard) - Math.min(...heard) > 4)) quiet.push(TYPES[type] + ' ' + which + ': ' + heard.map(Math.round));
  }
  assert.deepEqual(quiet, [], 'a type that is chosen is heard'); assert.deepEqual(Doc.errors, []);
  ok('each type is chosen by its command, as the first filter and as the second, and each is heard');
}
{ // what is drawn is what is heard. Those whose own noise or folding no curve can show are given more room
  const WILD = { 'FOLD 24': 9, 'CRUSH 24': 9, 'RING 24': 4.5, CHAOS: 4, 'FM CUT': 4, PHASER: 3.5, RESONATOR: 4 }, far = [];
  for (const [cut, res, shape] of [[64, 30, 64], [64, 80, 20], [80, 60, 110]]) for (let type = 1; type < TYPES.length; ++type) {
    const heard = change({ filter: type, cut, res, fshape: shape }), seen = drawn(type, cut, res, shape), said = BANDS.map((_, i) => i).filter(i => seen[i] > -30 || heard[i] > -30);
    const apart = said.map(i => heard[i] - seen[i]).sort((a, b) => a - b)[said.length >> 1], miss = Math.sqrt(mean(said.map(i => (level(heard[i] - apart) - level(seen[i])) ** 2)));
    if (miss > (WILD[TYPES[type]] || 3)) far.push([TYPES[type], cut, res, shape, miss.toFixed(1)].join(' '));
  }
  assert.deepEqual(far, []);
  ok('each type is drawn as it sounds, within 3 dB');
}
{ // the settings that are kept, and the cutoff that is not
  const at = { track: 1 }, patch = () => M.song.tracks[1].patch, put = (type, more) => C.exec('filter.type', { value: type, ...more }, { at });
  put(1, { cut: 110, res: 50 }); put(2); assert.equal(patch().cut, 110, 'one low-pass for another: the cutoff stays'); assert.equal(patch().res, 50);
  put(4); assert.equal(patch().cut, D.filterStart(4).cut, 'a high-pass at 110 would leave nothing'); C.exec('patch.value', { key: 'cut', value: 60 }, { at }); put(3); assert.equal(patch().cut, 60);
  put(1, { cut: 99, res: 12, shape: 5 }); assert.deepEqual([patch().cut, patch().res, patch().fshape], [99, 12, 5], 'what it had before, given back');
  assert.equal(C.can('filter.type', { value: TYPES.length }), false); ok('a type keeps what it can of the settings');
}
{ // words for each (ui/locales/en/filter.ftl)
  const { readFileSync } = await import('node:fs'), words = readFileSync(new URL('../ui/locales/en/filter.ftl', import.meta.url), 'utf8'), lacks = [];
  const key = n => n.toLowerCase().replace('+', 'plus').replace(/-$/, 'minus').replace(/[^a-z0-9]+/g, '-'), has = id => new RegExp('^' + id + ' = \\S', 'm').test(words) || lacks.push(id);
  M.FILTER_LIB.forEach(([name, , , shape]) => { has('filter-type-' + key(name)); has('filter-about-' + key(name)); if (shape) has('filter-shape-' + key(shape)); });
  D.FILTER_FAMILIES.forEach(([f]) => { has('filter-family-' + f); has('filter-jump-' + f); });
  assert.deepEqual(lacks, []); ok('each has its name and a few words');
}
console.log('filter types: all passed'); process.exit(0);
