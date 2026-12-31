// THE TWO SYNTHBOOK PAGES THAT ARE PAGES OF THEIR OWN, the West Distributor and the mono synth: every control heard, by the measure the
// other pages have (tests/synthbook-real.test.mjs). The West Distributor is turned by its commands, its rack following; the mono synth
// by the same calls its drawing makes (ui/mono3.js, createSplHost in ui/kit/sketch-paper.js).
//   node tests/synthbook-own.test.mjs            (TABLE=file: the figures; ONLY=west or mono3)
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { M, H, lib, hear, seen, apart, Store } from './synthbook-kit.mjs';
const MARGIN = 3, TIMES = 1.6, only = process.env.ONLY, W = window, C = W.S88C, rows = [];
const A = [0, 0.0371, 0.1113], B = [0.0713, 0.1697, 0.2371];
const copy = x => JSON.parse(JSON.stringify(x));
const sound = async (song, t, keys, secs, lates) => { const l = []; for (const late of lates) l.push([await hear(song, { t, keys: keys.map(([k, a, z]) => [k, a + late, z + late]), secs: secs + late + 0.03 }), late]); return seen(l, secs); };
const row = async (page, control, kind, lo, hi, t, keys, secs) => { const a = await sound(lo, t, keys, secs, A), same = apart(a, await sound(lo, t, keys, secs, B)); rows.push({ page, control, kind, d: apart(a, await sound(hi, t, keys, secs, A)), same }); };

if (!only || only === 'west') {
  const L = W.S88WestLab, R = W.S88Racks; await C.exec('song.init', {}, { confirmed: true }); await C.exec('west.keep', {});
  const t = L.track(), first = copy(Store.state('west')), keys = [[48, 0.05, 3.4]];
  const set = o => { for (const [control, value] of Object.entries(o)) if (C.exec(typeof value === 'string' ? 'west.choose' : 'west.set', { control, value }) === false) throw new Error(control + ': ' + C.whyNot('west.set', { control, value })); };
  const back = () => { const now = Store.state('west'); for (const id of Store.get('west').keys()) { const c = Store.get('west').setting(now, id), at = s => c.path.reduce((x, k) => x[k], s); if (at(now) !== at(first)) set({ [id]: at(first) }); } };
  // a dial that turns brings each voltage round, so what is on one output is heard on the dial standing where that output is
  const POINT = { a: [-0.7, -0.7], b: [0.7, -0.7], c: [0.7, 0.7], d: [-0.7, 0.7], e: [0, 0] };
  for (const id of Store.get('west').keys()) {
    back(); const c = Store.get('west').setting(first, id), m = /^(\D+)([1-4])(?:\.(.))?$/.exec(id), o = {};
    if (m && m[1] !== 'rate') { o.orbit = 0; for (let k = 1; k <= 4; k++) o['level' + k] = k === +m[2] ? 0.9 : 0; for (const ax of ['x', 'y']) o[`compass${m[2]}.${ax}`] = m[1] === 'vs' ? POINT[m[3]][ax === 'x' ? 0 : 1] : 0; }
    if (m && m[1] === 'compass') { o[`compass${m[2]}.x`] = 0; o[`compass${m[2]}.y`] = 0; }
    if (m && (m[1] === 'mix' || m[1] === 'mute')) for (let k = 1; k <= 3; k++) o[`mix${m[2]}.${k}`] = k === +m[3] || (m[2] === '1' && m[3] === '3' && k === 1) ? 0.9 : 0;
    if (m && m[1] === 'rate') for (let k = 1; k <= 4; k++) o['level' + k] = k === +m[2] ? 0.9 : 0;
    const ends = c.names ? [c.names[0], c.names[2]] : [c.lo, c.hi]; delete o[id];
    set(o); set({ [id]: ends[0] }); const lo = copy(M.song); set({ [id]: ends[1] }); await row('west', id, c.int ? 'off/on' : 'low/high', lo, copy(M.song), t, keys, 3);
  }
  for (const [name, id, a, ch] of [['a lead to a pin', 'west.lead', { from: '1a', to: '1e' }, 1], ['a lead to the mixer', 'west.lead', { from: '1a', to: 'mix3.1' }, 3], ['a pin pressed', 'west.pin', { to: '1a' }, 1]]) {
    back(); set(Object.fromEntries([1, 2, 3, 4].map(k => ['level' + k, k === ch ? 0.9 : 0]))); const lo = copy(M.song); C.exec(id, a); await row('west', name, 'before/after', lo, copy(M.song), t, keys, 3); C.exec('west.resetLeads', {});
  }
}
if (!only || only === 'mono3') {
  for (const f of ['kit/keybed.js', 'kit/sketch-paper.js', 'mono3-dsp.js', 'mono3.js']) (0, eval)(readFileSync(new URL('../ui/' + f, import.meta.url), 'utf8'));
  const rack = { ready: async () => {}, fetchText: async (/** @type {string} */ p) => readFileSync(new URL('../ui/' + p, import.meta.url), 'utf8'), lib };
  await C.exec('song.init', {}, { confirmed: true });
  const P = W.S88Mono3, host = W.S88Sketch.createSplHost({ rack, rackPath: 'spl/racks/mono3.spl', title: '3 OSCILLATOR MONO', track: 0 }), got = await host.load(); assert.ok(got.ok, got.error);
  P.runtime.spl = host; P.runtime.splReady = true;
  // what has to be so for a control to have something to do: the wheel up for what it moves, noise on for its colour, two keys for a glide
  const GIVEN = { modMix: { mod: 1, oscMod: 1, 'mix.noise': 0.8 }, mod: { oscMod: 1 }, oscMod: { mod: 1 }, filterMod: { mod: 1 }, 'mix.noise': { 'mix.noiseOn': 1 }, 'mix.noiseOn': { 'mix.noise': 0.9 }, 'mix.noisePink': { 'mix.noiseOn': 1, 'mix.noise': 1, 'mix.osc1On': 0, 'mix.osc2On': 0, 'mix.osc3On': 0 },
    'mix.ext': { 'mix.extOn': 1 }, 'mix.extOn': { 'mix.ext': 1 }, glide: { glideOn: 1 }, glideOn: { glide: 0.9 }, kbd1: { kbd2: 0, contourAmt: 0, cutoff: 0.4 }, kbd2: { kbd1: 0, contourAmt: 0, cutoff: 0.4 }, fAtk: { contourAmt: 0.9, cutoff: 0.3 }, fDec: { contourAmt: 0.9, cutoff: 0.3 }, fSus: { contourAmt: 0.9, cutoff: 0.3 }, decayOn: { aDec: 0.75 } };
  for (const [osc, i] of [['osc.0', 0], ['osc.1', 1], ['osc.2', 2]]) for (const k of ['range', 'wave', 'freq']) GIVEN[osc + '.' + k] = Object.fromEntries([0, 1, 2].filter(j => j !== i).map(j => [`mix.osc${j + 1}On`, 0]));
  const FLAGS = ['oscMod', 'filterMod', 'osc3Ctrl', 'kbd1', 'kbd2', 'glideOn', 'decayOn', 'mix.osc1On', 'mix.osc2On', 'mix.osc3On', 'mix.noiseOn', 'mix.noisePink', 'mix.extOn'];
  const put = (s, id, v) => { if (id === 'mod') s.modWheel = v; else if (id === 'pitch') s.pitchWheel = v; else if (FLAGS.includes(id)) { const at = () => (id.startsWith('mix.') ? s.mix[id.slice(4)] : s[id]); if (!!at() !== !!v) P.toggleRocker(s, id); } else P.setParam(s, id, v); };
  const idle = () => H.wait(80), drawn = [...P.draw(W.S88Mono3Dsp.createState('lucky')).matchAll(/data-(?:knob|rocker)="([^"]+)"/g)].map(m => m[1]), ids = [...drawn, 'mod', 'pitch'];
  const S = W.S88Mono3Dsp.createState('lucky');
  for (const id of ids) {
    const s = copy(S); for (const [k, v] of Object.entries(GIVEN[id] || {})) put(s, k, v); put(s, id, 0); P.runtime.state = s; host.setParamsBatch(P.entries(s)); const lo = copy(M.song);
    put(s, id, 1); P.sync(id, s); await idle(); // (one control moved, by the call its knob makes)
    await row('mono3', id, FLAGS.includes(id) ? 'off/on' : 'low/high', lo, copy(M.song), host.info().track, /^glide/.test(id) ? [[41, 0.05, 0.62], [65, 0.6, 1.5]] : /^kbd/.test(id) ? [[72, 0.05, 1.2]] : [[45, 0.05, 1.2]], 2);
  }
}
for (const x of rows) console.log(x.page.padEnd(8), x.control.padEnd(20), x.d.toFixed(1).padStart(5), 'dB,', x.same.toFixed(1), 'with nothing changed', x.d >= MARGIN && x.d >= x.same * TIMES ? '' : '  <- NOT HEARD');
if (process.env.TABLE) writeFileSync(process.env.TABLE, ['page\tcontrol\tturned\tdB apart\tdB apart with nothing changed', ...rows.map(x => [x.page, x.control, x.kind, x.d.toFixed(1), x.same.toFixed(1)].join('\t'))].join('\n') + '\n');
const bad = rows.filter(x => !(x.d >= MARGIN && x.d >= x.same * TIMES)); assert.equal(bad.length, 0, bad.length + ' of ' + rows.length + ' controls are not heard');
console.log('synthbook own ok: ' + rows.length + ' controls heard'); process.exit(0);
