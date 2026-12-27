// An LFO as it is drawn is an LFO as it is heard: every shape, its points, its skew and how rounded it is, the cubes made for it at any
// place in them, when it begins and how often it turns. The engine says each control block what the wave gives (its status); one is
// listened to as well, as the pitch of a sine.
//   S88_ENGINE_DIR=build/lfo node tests/lfo.test.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url), base = resolve(process.env.S88_ENGINE_DIR || 'ui', 's88engine');
globalThis.window = globalThis;
require('../ui/model.js');
const M = globalThis.S88, S88Engine = require(base + '.js'), wasmBinary = readFileSync(base + '.wasm'), SR = 48000, N = 128;
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const demo = JSON.parse(readFileSync(new URL('../ui/songs/river.json', import.meta.url), 'utf8'));

const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
const text = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
m._s88_init(SR, N);
const call = (cmd, ...args) => { const a = text(cmd), b = text(JSON.stringify(args)), r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return JSON.parse(r); };
let gone = 0;
const go = () => { ++gone; m._s88_process(N); };
/** a note for SECS: what LFO 1 gave, [[seconds, phase, value]], and the sound */
function play(lfo, { secs = 1, mod = [{ src: 2, dst: 'OP A PITCH', amt: 50, via: 0 }], again = 0, wait = 0 } = {}) {
  const s = JSON.parse(JSON.stringify(demo)); s.bpm = 120;
  s.tracks[1].patch = M.patch({ ops: [M.op({ type: 'OSC', wave: 0, level: 100, env: { a: 0, d: 0, s: 100, r: 10 } })], filter: 0, slop: 0, lfo: [lfo], mod });
  if (call('setSong', JSON.stringify(s)) !== true) throw new Error('setSong');
  call('allOff'); for (let i = 0; i < 40; ++i) go();
  if (again) { call('noteOn', 1, 84, 100); for (let i = 0; i < again; ++i) go(); call('noteOff', 1, 84, 64); for (let i = 0; i < wait; ++i) go(); }
  call('noteOn', 1, 84, 100);
  const now = [], sound = [];
  for (let b = 0; b < secs * SR / N; ++b) {
    go(); sound.push(...m.HEAPF32.subarray(m._s88_out_left() >> 2, (m._s88_out_left() >> 2) + N));
    const st = JSON.parse(m.UTF8ToString(m._s88_status(0))), l = st.lfoNow?.[1]?.[0]; if (l) now.push([b * N / SR, l[0], l[1]]);
  }
  return { now, sound };
}
const HZ2 = Math.log2(2 / 0.02) / 12 * 127; // (the rate that turns twice in a second)
/** the largest difference between what the engine gave and what is drawn, away from the jumps */
const apart = (l, now) => {
  const pic = M.lfoPicture({ ...l, phase: 0 }, 1, 2048), at = p => pic[Math.round(p * 2048) % 2048];
  let far = 0;
  for (const [, p, v] of now) {
    const near = [-0.006, 0, 0.006].map(d => at((p + d + 1) % 1));
    far = Math.max(far, Math.max(Math.min(...near) - v, v - Math.max(...near)));
  }
  return far;
};

// ---- drawn = heard
for (const [name, l] of [
  ...[0, 1, 2, 3, 4, 5, 8, 9, 10].map(shape => [M.LFO_SHAPES[shape], { shape }]),
  ['a skewed sine', { shape: 0, skew: 70 }], ['a narrow square', { shape: 4, skew: -80 }],
  ['a line through points', { shape: 11, pts: [[0, -100, 0], [250, 80, 60], [400, 80, 0], [400, -20, 0], [900, 100, -80]] }],
  ['one that goes on over its end', { shape: 11, pts: [[200, 100, 40], [700, -100, -40]] }],
  ['one point', { shape: 11, pts: [[300, 40, 0]] }],
  ['drawn steps', { shape: 11, steps: [100, -100, 50, 0, -50, 20, 80, -80, 1, 2, 3, 4, 5, 6, 7, 8], glide: 50 }],
]) { const L = { rate: HZ2, ...l }, d = apart(L, play(L).now); check(d < 0.02, `${name}: heard as drawn (${d.toFixed(4)})`); }

// ---- the cubes for LFOs, at their corners and between
for (const table of Object.keys(M.SLOW)) {
  let worst = 0;
  for (const [pos, posY, posZ] of [[0, 0, 0], [127, 0, 0], [0, 127, 0], [0, 0, 127], [127, 127, 127], [30, 90, 50]]) { const L = { shape: 13, table, pos, posY, posZ, rate: HZ2 }; worst = Math.max(worst, apart(L, play(L).now)); }
  check(worst < 0.04, `${table}: heard as drawn at six places (${worst.toFixed(4)})`);
}
// (another LFO moves its point, each way)
for (const [axis, key] of [['SHAPE', 'pos'], ['Y', 'posY'], ['Z', 'posZ']]) {
  const L = { shape: 13, table: 'LFO RAMPS', pos: key === 'posZ' ? 127 : 0, posY: 0, posZ: 0, rate: HZ2 }, to = { ...L, [key]: 127 }, moved = play(L, { mod: [{ src: 2, dst: 'OP A PITCH', amt: 50, via: 0 }, { src: 5, dst: 'LFO 1 ' + axis, amt: 100, via: 0 }, { src: 5, dst: 'LFO 1 ' + axis, amt: 100, via: 0 }] }).now.filter(q => q[0] > 0.05);
  check(apart(to, moved) < 0.04 && apart(L, moved) > 0.5, `LFO 1 ${axis} is moved by a route, and the shape goes with it`);
}

// ---- rounded: as its picture, once it has gone round
{ const L = { shape: 4, glide: 50, rate: HZ2 }, now = play(L, { secs: 2 }).now, d = apart(L, now.filter(q => q[0] > 1)); check(d < 0.05, `a rounded square: heard as drawn (${d.toFixed(4)})`); check(Math.max(...now.slice(1).map((q, i) => Math.abs(q[2] - now[i][2]))) < 0.2, 'and it no longer jumps'); }

// ---- when it runs
{ const now = play({ shape: 2, rate: HZ2, wait: 300, delay: 200 }).now, at = s => now.find(q => q[0] >= s);
  check(now.filter(q => q[0] < 0.29).every(q => q[2] === 0) && Math.abs(at(0.31)[1]) < 0.05, 'it waits, and its turn begins when it does');
  check(Math.abs(at(0.4)[2]) <= 0.55 && Math.abs(at(0.79)[2]) > 0.9, 'and then comes in'); }
{ const now = play({ shape: 2, rate: HZ2, once: 1 }, { secs: 1.5 }).now; check(now.at(-1)[2] > 0.99 && now.filter(q => q[0] > 0.52).every(q => q[2] > 0.99), 'once: one turn, and it stays where it ends'); }
{ const now = play({ shape: 2, rate: HZ2, phase: 90 }).now; check(Math.abs(now[1][1] - 0.25) < 0.03, 'it starts at its phase'); }
{ const l = { shape: 2, rate: HZ2, retrig: 0, share: 1 }, first = () => { const from = gone; const { now } = play(l, { secs: 0.01 }); return [now[0][1], from]; }; // (nothing of the notes before is left: only the time)
  const [a, at] = first(); for (let i = 0; i < 77; ++i) go();
  const [b, then] = first(), turns = (then - at) * N / SR * 2; check(Math.abs(((b - a - turns) % 1 + 1.5) % 1 - 0.5) < 0.01, 'shared: it goes on between the notes'); }

// ---- listened to: the pitch of a sine goes as the line does
{ const L = { shape: 11, pts: [[0, -100, 0], [500, 100, 50], [1000, -100, -50]], rate: HZ2 - 127 / 12 }, { sound } = play(L), cross = [];
  for (let i = 1; i < sound.length; ++i) if (sound[i - 1] < 0 && sound[i] >= 0) cross.push(i - sound[i] / (sound[i] - sound[i - 1]));
  let far = 0;
  for (let i = 60; i < cross.length - 1; ++i) { const hz = SR / (cross[i + 1] - cross[i]), p = ((cross[i] + cross[i + 1]) / 2 / SR) % 1; far = Math.max(far, Math.abs(12 * Math.log2(hz / 1046.5) - 12 * M.lfoPoints(L.pts, p))); }
  check(far < 1, `the pitch of a sine follows the points, of 24 semitones within ${far.toFixed(2)}`); }

// ---- the song's side
{ const l = M.lfo({ shape: 11, pts: [[0, 1, 2], [500, 3, 4]], skew: 20, wait: 100, once: 1 }), back = M.patch(JSON.parse(JSON.stringify({ lfo: [l] }))).lfo[0]; check(JSON.stringify(back) === JSON.stringify(l), 'its settings are kept'); check(!('pts' in M.lfo({})) && !('skew' in M.lfo({})), 'and are not there where they say nothing'); }
process.exit(failures ? 1 : 0);
