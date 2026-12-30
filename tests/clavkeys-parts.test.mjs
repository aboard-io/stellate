// The modelled clav's own parts (docs/STRUCK.md, "Parts of the electric clavichord"; src/stellate88/StruckKeys.cpp): its two pickups, four tone
// switches, mute and rubber tips, through the whole engine.
//   node tests/clavkeys-parts.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { engine, SR } from './table/harness.mjs';

import {M} from './table/keys-harness.mjs';
const OP = { type: 'STRUCK', wave: 3, level: 80, vel: 0, pos: 64, posY: 64, posZ: 64, damp: 50, snap: 50, cons: 0 };
const song = (/** @type {object} */ op, /** @type {number[][]} */ notes) => {
  const s = M.initSong(1), p = M.newPattern('A', 32); p.notes = notes.map(([at, n, l, v]) => M.note({ s: at, n, l, v }));
  const t = M.newTrack(0, { name: 'K', mode: 0, patch: M.patch({ name: 'K', filter: 0, slop: 0, ops: [M.op({ ...OP, ...op })] }), patterns: [p], out: 0, inserts: [] });
  return Object.assign(s, { bpm: 120, tracks: [Object.assign(t, { level: 80, pan: 0, sends: [0, 0, 0] })], buses: [], mix: Object.assign(M.MIX_DEFAULTS(), { comp: 0, glue: 0, tape: 0, limiter: 0 }) });
};
/** a note of a second (or as said), so many seconds of it. then: [secs, op] changes while it rings */
const go = async (op = {}, /** @type {{n?:number,v?:number,l?:number,secs?:number,then?:[number,object]|null,blocks?:number[]}} */ { n = 45, v = 100, l = 8, secs = 1.5, then = null, blocks } = {}) => {
  const e = await engine(), s = song(op, [[0, n, l, v]]); assert.equal(e.call('setSong', JSON.stringify(s)), true); e.call('transport', { mode: 'SONG' }); e.call('play');
  if (!then) return e.render(secs, blocks).L;
  const a = e.render(then[0]).L; for (const [k, x] of Object.entries(then[1])) e.call('setValues', [[['tracks', 0, 'patch', 'ops', 0, k], x]]);
  const b = e.render(secs - then[0]).L, r = new Float32Array(a.length + b.length); r.set(a); r.set(b, a.length); return r;
};
const rms = (/** @type {Float32Array} */ x, /** @type {number} */ a, /** @type {number} */ b) => { let s = 0; for (let i = Math.round(a * SR); i < Math.round(b * SR); ++i) s += Number(x[i]) * Number(x[i]); return 10 * Math.log10(s / ((b - a) * SR) + 1e-14); };
/** the share of the sound over f, dB: a one-pole's rest */
const over = (/** @type {Float32Array} */ x, /** @type {number} */ f, a = 0, b = 0.4) => { const k = Math.exp(-2 * Math.PI * f / SR), y = new Float32Array(x.length); let l = 0; for (let i = 0; i < x.length; ++i) { l = Number(x[i]) + (l - Number(x[i])) * k; y[i] = Number(x[i]) - l; } return rms(y, a, b) - rms(x, a, b); };
const same = (/** @type {Float32Array} */ a, /** @type {Float32Array} */ b) => a.length === b.length && a.every((v, i) => v === Number(b[i]));

test('as nothing is set it is the instrument as it was: the song that says nothing and the one that says the rest are one', async () => {
  assert(same(await go(), await go({ sub: 0, breath: 0, dens: 50 })));
});
test('the pickups: over the strings is brighter than under them, both is more, one against the other loses the bottom', async () => {
  for (const n of [53, 65, 77]) { const [u, o, b, a] = await Promise.all([0, 30, 60, 90].map(cons => go({ cons }, { n }))); assert(u && o && b && a); assert(over(o, 1200) > over(u, 1200) + 0.5, 'over ' + n); assert(over(a, 1200) > over(b, 1200) + 1.5, 'against ' + n); for (const x of [u, o, b, a]) assert(rms(x, 0, 0.4) > rms(u, 0, 0.4) - (x === a ? 14 : 9), 'loud enough ' + n); }
});
test('against each other they are the thin one: quieter than both, and the lowest partial nearly gone', async () => {
  const low = (/** @type {Float32Array} */ x, /** @type {number} */ n) => { const f = 440 * 2 ** ((n - 69) / 12); let c = 0, s = 0; for (let i = Math.round(0.05 * SR); i < 0.4 * SR; ++i) { c += Number(x[i]) * Math.cos(2 * Math.PI * f * i / SR); s += Number(x[i]) * Math.sin(2 * Math.PI * f * i / SR); } return 20 * Math.log10(Math.hypot(c, s)); };
  for (const n of [39, 46, 53, 60]) { const both = await go({ cons: 60 }, { n }), against = await go({ cons: 90 }, { n }); assert(low(against, n) < low(both, n) - 15, `${n}: ${low(against, n) - low(both, n)} dB of it`); assert(rms(against, 0, 0.4) < rms(both, 0, 0.4), n + ' quieter'); }
});
test('the four tone switches add up: what each lets by is heard, and with none it is silent', async () => {
  const at = (/** @type {number} */ up) => (15 - up) * 6.25 + (up < 15 ? 3 : 0), only = await Promise.all([8, 4, 2, 1].map(up => go({ sub: at(up) }))), bright = only.map(x => over(x, 1500)); // (warm, middle, treble, brilliant)
  for (let i = 1; i < 4; ++i) assert(Number(bright[i]) > Number(bright[i - 1]) + 1, 'brighter: ' + bright.map(x => x.toFixed(1))); const none = await go({ sub: 100 }), dark = await go({ sub: at(12) }), thin = await go({ sub: at(3) });
  assert(rms(none, 0, 1) < -90, 'none: ' + rms(none, 0, 1)); assert(over(dark, 1500) < over(thin, 1500) - 1.5, over(dark, 1500) + ' ' + over(thin, 1500));
});
test('the mute: the further in, the shorter; moved while the string rings it takes hold of it', async () => {
  const fall = async (/** @type {number} */ breath) => { const x = await go({ breath }); return rms(x, 0.3, 0.5) - rms(x, 0, 0.05); }, a = [await fall(0), await fall(25), await fall(50), await fall(100)];
  for (let i = 1; i < 4; ++i) assert(Number(a[i]) < Number(a[i - 1]) - 5, 'falls: ' + a.map(x => x.toFixed(1))); assert(Number(a[3]) < -60);
  const free = await go(), held = await go({}, { then: [0.4, { breath: 100 }] }); assert(rms(held, 0.6, 0.9) < rms(free, 0.6, 0.9) - 30);
});
test('a harder touch bites: brighter, not only louder', async () => { const [a, b, c] = [over(await go({}, { v: 45 }), 1500), over(await go({}, { v: 100 }), 1500), over(await go({}, { v: 127 }), 1500)]; assert(b > a + 1 && c > b + 1, [a, b, c].join(' ')); });
test('the key let go: the string falls to the pitch of its whole length, and the yarn stops it; an old tip holds on first', async () => {
  const x = await go({}, { l: 4 }), old = await go({ dens: 100 }, { l: 4 }), dry = await go({ snap: 0 }, { l: 4 }); assert(rms(x, 0.72, 0.8) < rms(x, 0.4, 0.5) - 45, 'stopped'); assert(rms(old, 0.52, 0.56) > rms(x, 0.52, 0.56) + 3, 'it sticks'); assert(rms(x, 0.5, 0.6) > rms(dry, 0.5, 0.6), 'its going is heard');
});
test('the switches are gentle: with the warm one up a low note loses its floor and keeps its body', async () => {
  const at = (/** @type {number} */ up) => (15 - up) * 6.25 + 3; for (const n of [39, 52]) { const d = rms(await go({ sub: at(7) }, { n }), 0, 0.4) - rms(await go({}, { n }), 0, 0.4); assert(d > -7 && d < -0.3, `${n}: ${d} dB`); const one = rms(await go({ sub: at(1) }, { n }), 0, 0.4) - rms(await go({}, { n }), 0, 0.4); assert(one > -18, `the brilliant one alone, ${n}: ${one} dB`); }
});
test('all the way in, the mute leaves a chuck: gone in some thirty milliseconds', async () => { for (const n of [41, 53, 65]) { const x = await go({ breath: 100 }, { n }); assert(rms(x, 0.035, 0.05) < rms(x, 0, 0.015) - 24, `${n}: ${rms(x, 0.035, 0.05) - rms(x, 0, 0.015)}`); } });
test('what is heard at let-go is what the string still held', async () => { const after = async (/** @type {number} */ l) => { const x = await go({}, { n: 53, l, secs: 3.4 }), t = l / 8; return rms(x, t + 0.004, t + 0.03); }; assert(await after(1) > await after(24) + 3); });
test('switches thrown while it rings: heard, and no click louder than the string', async () => {
  const step = (/** @type {Float32Array} */ x, /** @type {number} */ a, /** @type {number} */ b) => { let d = 0; for (let i = Math.round(a * SR); i < b * SR; ++i) d = Math.max(d, Math.abs(Number(x[i]) - 2 * Number(x[i - 1]) + Number(x[i - 2]))); return d; }, calm = step(await go(), 0.05, 0.4);
  for (const set of [{ cons: 90 }, { cons: 30 }, { sub: 60 }, { breath: 70 }]) { const x = await go({}, { then: [0.4, set] }); assert(step(x, 0.39, 0.5) < calm * 1.5, JSON.stringify(set)); }
});
test('the same in blocks of any size', async () => { const o = { cons: 60, sub: 28, breath: 20, dens: 80 }, a = await go(o, { blocks: [128] }), b = await go(o, { blocks: [64, 128, 32] }); let d = 0; a.forEach((v, i) => { d = Math.max(d, Math.abs(v - Number(b[i]))); }); assert(d < 2e-4, 'by ' + d); });
test('the three for funk are in the library, each with its chain', () => {
  const f = /** @returns {{name:string}[]} */ (/** @type {string} */ n) => JSON.parse(readFileSync(new URL('../ui/presets/' + n + '.json', import.meta.url), 'utf8')), patches = f('patches'), chains = f('chains');
  for (const [name, chain, types] of /** @type {const} */ ([['Biting clav', 'Clav through a wah chain', ['Auto-wah', 'Edge amp']], ['Hollow clav', 'Phased clav chain', ['Track phaser']], ['Muted clav', 'Muted clav and amp chain', ['Edge amp']]])) { assert(patches.some(p => p.name === name), name); const c = chains.find(q => q.name === chain); assert(c, chain); for (const t of types) assert(JSON.stringify(c).includes(`"${t}"`), chain + ' has ' + t); }
});
