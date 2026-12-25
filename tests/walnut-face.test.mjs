// The face of Walnut (ui/spl/faces/walnut.spl) held to its sound: the filter it draws is the filter the engine has, and
// the shape of a note it draws is the way the filter really moves.
//   node tests/walnut-face.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { M, Hosts, engine, init, mountRack, clone } from './hosts-kit.mjs';
(0, eval)(readFileSync(new URL('../ui/kit/fx-shapes.js', import.meta.url), 'utf8'));
const S = globalThis.S88FxShapes || globalThis.window.S88FxShapes, O = globalThis.S88Ops || globalThis.window.S88Ops, SR = 48000, KEY = 41; // (the F where the keys move nothing)
const db = v => 20 * Math.log10(v + 1e-12);

await init(2); await mountRack('walnut', 0);
const rack = clone(M.song), face = Hosts.nativeFace(rack, 0);
assert.equal(face.type, 'walnut'); assert.equal(face.p.length, 16); assert(face.p.every(v => v >= 0 && v <= 100));
/** the rack with its knobs so, in the words of its panel */
function set(values) {
  let s = clone(rack);
  for (const [name, v] of Object.entries(values)) { const p = Hosts.panelParams(s, 0).find(q => q.node.endsWith('.i_' + name)); assert(p, name); const r = Hosts.setOps(s, 0, p.key, v); assert(!r.error, r.error); s = O.applyAll(s, r.ops); }
  for (const m of s.micro) { m.juice = 0; if (m.graph) m.graph.juice = 0; }
  return s;
}
async function play(values, seconds) { const e = await engine(Hosts.expand(set(values))); e.midi(0x90, KEY, 100); return e.play(seconds); }
/** how loud X is at HZ, from A to B seconds, over a third of an octave */
function band(x, hz, a, b) {
  let sum = 0, n = 0; const size = 4096;
  for (let at = Math.round(a * SR); at + size < b * SR; at += size / 2) for (let j = -3; j <= 3; ++j) {
    const w = 2 * Math.PI * hz * 2 ** (j / 18) / SR; let re = 0, im = 0;
    for (let i = 0; i < size; ++i) { const h = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / size), v = x[at + i] * h; re += v * Math.cos(w * i); im += v * Math.sin(w * i); }
    sum += re * re + im * im; ++n;
  }
  return Math.sqrt(sum / n);
}

// ---- the filter: quiet noise through it, against the same noise with the filter wide open
const still = { vol1: 0, vol2: 0, vol3: 0, noise: 20, feedback: 0, contour: 0, emphasis: 0, cutoff: 28160, loud_attack: 0.001, loud_sustain: 100 };
const open = await play(still, 6), HZ = [80, 125, 200, 315, 500, 800, 1250, 2000, 3150]; let worst = 0;
for (const [cutoff, emphasis] of [[500, 0], [500, 30], [1000, 50], [250, 20], [2000, 60]]) {
  const x = await play({ ...still, cutoff, emphasis }, 6), loop = S.ladderLoop(emphasis / 10), row = [];
  for (const hz of HZ) { const want = S.ladder(hz, cutoff, loop) - S.ladder(hz, 28160, 0); if (want < -36) continue; const got = db(band(x, hz, 0.5, 6)) - db(band(open, hz, 0.5, 6)), off = got - want; row.push(off.toFixed(2)); worst = Math.max(worst, Math.abs(off)); }
  if (process.env.SHOW) console.log(cutoff, emphasis, row.join(' '));
}
assert(worst < 1, 'the filter as drawn: ' + worst.toFixed(2) + ' dB off'); console.log('ok   the filter it draws is the engine\'s, within ' + worst.toFixed(2) + ' dB');

// ---- the note: with Emphasis up the filter sings where it is, so its pitch says where the contour has it
/** the pitch at T seconds, by the crossings of 60 ms round it */
function pitch(x, t) { const a = Math.round((t - 0.03) * SR), b = Math.round((t + 0.03) * SR); let first = -1, last = -1, n = -1; for (let i = a + 1; i < b; ++i) if (x[i - 1] < 0 && x[i] >= 0) { const q = i - 1 + x[i - 1] / (x[i - 1] - x[i]); if (first < 0) first = q; last = q; ++n; } return n * SR / (last - first); }
// (it sings a little flat the higher it is. So first: what it sings at where the cutoff is known)
const sings = []; for (let o = 0; o <= 2.5; o += 0.5) sings.push([Math.log2(pitch(await play({ ...still, noise: 0, cutoff: 300 * 2 ** o, emphasis: 95 }, 2), 1.7)), o]);
const cutoffOf = hz => { const v = Math.log2(hz); let i = 1; while (i < sings.length - 1 && sings[i][0] < v) ++i; const [a, b] = [sings[i - 1], sings[i]]; return a[1] + (v - a[0]) * (b[1] - a[1]) / (b[0] - a[0]); };
let far = 0;
for (const c of [{ attack: 0.4, decay: 1.5, sustain: 0.3 }, { attack: 0.1, decay: 3, sustain: 0 }, { attack: 1, decay: 0.9, sustain: 0.6 }]) {
  const at = 300, contour = 25, line = [];
  const x = await play({ ...still, noise: 0, cutoff: at, emphasis: 95, contour, attack: c.attack, decay: c.decay, sustain: c.sustain * 100 }, 2.6);
  for (let t = 0.25; t < 2.5; t += 0.15) { const got = cutoffOf(pitch(x, t)) / (contour / 10), want = S.contourAt(t, c); line.push((got - want).toFixed(3)); far = Math.max(far, Math.abs(got - want)); }
  if (process.env.SHOW) console.log(JSON.stringify(c), line.join(' '));
}
assert(far < 0.03, 'the contour as drawn: ' + far.toFixed(3) + ' of its height off'); console.log('ok   the shape of a note is the filter\'s, within ' + (100 * far).toFixed(1) + ' % of its height');
process.exit(0);
