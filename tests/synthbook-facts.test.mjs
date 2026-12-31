// What a page of the Synth Book says a slider does is what the engine does: the page's own sound with the slider down, and up, measured.
//   node tests/synthbook-facts.test.mjs [word]    only the rows whose page holds the word
// A row: the page, the slider, which way the measure goes as the slider goes up, and what else is set meanwhile. A page that says "raise it and it gets duller" has a row here.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ready, render } from '../tools/synthbook/bench.mjs';

const { Play } = await ready(), RATE = 48000, word = process.argv[2] || '';
const page = (/** @type {string} */ id) => { const [s, k] = id.split('/'), p = JSON.parse(readFileSync(new URL(`../ui/synthbook/pages/${s}.json`, import.meta.url), 'utf8'))[k]; assert.ok(p, 'no page ' + id); return p; };
// how bright: how fast the wave moves against how large it is, in Hz. How many heights it stands at
const bright = (/** @type {Float32Array} */ x) => { let d = 0, e = 0; for (let i = 1; i < x.length; ++i) { d += (x[i] - x[i - 1]) ** 2; e += x[i] ** 2; } return Math.sqrt(d / (e || 1)) * RATE / (2 * Math.PI); };
const heights = (/** @type {Float32Array} */ x) => new Set(Array.from(x, v => Math.round(v * 1e5))).size;
/** @typedef {[id: string, dial: string, measure: (x: Float32Array) => number, way: string, set?: Record<string, number>]} Row */
/** @type {Row[]} */
const ROWS = [
  ['skins/janggu', 'stroke', bright, 'up'],
  ['struck/gyil', 'mallet', bright, 'up'],
  ['plucked/gayageum', 'decay', (/** @type {Float32Array} */ x) => x.reduce((e, v) => e + v * v, 0), 'up'],
  ['digital/six-operator-fm', 'index', bright, 'up'],
  ['filters/low-pass-12', 'cutoff', bright, 'up'],
  ['distortion/worn-bits', 'amount1', heights, 'down'],
  ['distortion/worn-bits', 'tone', bright, 'up'],
  ['voices/sung-vowel', 'size', bright, 'up'],
  ['filters/low-pass-ladder', 'cutoff', bright, 'up'],
  ['filters/wah', 'cutoff', bright, 'up'],
  ['pitch/ring-modulator', 'waitms1', bright, 'up'],
  ['analogue/acid-bass', 'cutoff', bright, 'up'],
];
// Keep the standalone brightness comparison as well as the shared page's FM depth.
if ('digital/six-operator-fm'.includes(word)) {
  const sound = 'op:FM6.CLEAN', set = { 'patch.ops.0.fm.100': 78, 'patch.ops.0.fm.102': 3 };
  assert.ok(page('digital/six-operator-fm').of.includes(sound));
  const q = (await Play.settings(sound, set)).find((/** @type {{ name: string }} */ x) => x.name === 'bright');
  const tune = { ...Play.notesOf('C3! G3, F3, C3- E3, D3, C3- _'), bpm: 100 };
  const at = async (/** @type {number} */ v) => bright((await render(await Play.song({ sound, set }, { ...tune, set: { bright: v } }), 2.5)).l);
  assert.ok(await at(q.hi) > 1.1 * await at(q.lo), sound + ' brightness');
}
const wrong = [];
for (const [id, dial, measure, way, set = {}] of ROWS.filter(r => r[0].includes(word))) {
  const p = page(id), q = (await Play.settings(p.sound, p.set || {})).find((/** @type {{ name: string }} */ x) => x.name === dial); assert.ok(q && dial in p.dials, id + ' has no slider ' + dial);
  const tune = Play.works(p.sound) ? null : await Play.riff({ ...p, play: { riff: p.riff, bpm: p.bpm || 100 } });
  const at = async (/** @type {number} */ v) => { const o = { ...set, [dial]: v }; return measure((await render(tune ? await Play.song({ ...p, play: { riff: p.riff } }, { set: { ...p.set, ...o }, ...tune }) : await Play.through(p, { set: o }), 2.5)).l); };
  const [lo, hi] = [await at(q.lo), await at(q.hi)], good = way === 'up' ? hi > lo * 1.1 : hi < lo * 0.9;
  console.log(`${good ? 'ok  ' : 'FAIL'} ${id} ${dial}: ${lo.toFixed(0)} to ${hi.toFixed(0)}, which should go ${way}`); if (!good) wrong.push(id + ' ' + dial);
}
assert.deepEqual(wrong, []);
