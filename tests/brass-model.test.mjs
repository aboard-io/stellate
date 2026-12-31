// The simulated brass (BRASS: TRUMPET, FLUGEL, TROMBONE, HORN, TUBA; src/stellate88/Brass.cpp, docs/WIND.md 9) through
// the wasm engine, measured with tools/wind_measure.mjs: finite, silent after the release, the same twice; silent below
// the breath's threshold and speaking above it, louder and brighter blown harder; every instrument in tune over its
// range, a few semitones over it and an octave under it; the lips choose the slot (LIP a slot up or down cracks to the
// next slot) and, moved slowly, lip the note down and up before it jumps; a slur on a MONO track; the trombone's slide
// follows a bend where the trumpet's lips cannot; the wave steepens more for the trombone and trumpet than the
// flugelhorn at the same pitch, and BRASS sets how much; the mutes and the horn's hand; the half valve chokes and
// hisses; the flutter; the tongue; a chord on one horn; the section; the same at 44.1 and 96 kHz with every control at its end;
// and what a voice costs.
//   node tests/brass-model.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyse, fft, releaseClick } from '../tools/wind_measure.mjs';
import { resonator } from '../tools/instruments/resonator.mjs';
import presetLibrary from '../ui/library.js';
const { named } = presetLibrary;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const dir = resolve(process.env.S88_ENGINE_DIR || join(root, 'ui'));
const S88Engine = require(join(dir, 's88engine.js'));
const wasmBinary = readFileSync(join(dir, 's88engine.wasm'));
const patches = JSON.parse(readFileSync(join(root, 'ui/presets/patches.json'), 'utf8'));
let sr = 48000;
const block = 128;

/** Plays `notes` ([{t, key, vel, off}], seconds) on a fresh engine, patch `preset` with operator A's fields `op`
 * changed and the patch's `patch` fields; the track MONO if `mono`; `bends` [[t, semitones]] as MIDI pitch bend
 * (the engine's range: 2 semitones); `wheel` [[t, 0..127]] as the mod wheel. Returns the left channel. */
async function play({ preset = 'Trumpet, model', op = {}, patch: pp = {}, notes, secs, mono = false, bends = [], wheel = [] }) {
  const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(sr, block);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); m._s88_call(a, b); m._free(a); m._free(b); };
  const found = named(patches, preset);
  assert(found, 'a preset named ' + preset);
  const patch = Object.keys(op).length ? resonator(found.patch, op) : structuredClone(found.patch);
  Object.assign(patch, pp);
  call('setSong', JSON.stringify({ v: 5, tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: mono ? 1 : 0 }] }));
  const total = Math.ceil(secs * sr / block) * block, out = new Float32Array(total);
  const ev = [];
  for (const n of notes) { ev.push([n.t, 0x90, n.key, n.vel ?? 100]); ev.push([n.off, 0x80, n.key, 0]); }
  for (const [t, v] of wheel) ev.push([t, 0xB0, 1, Math.max(0, Math.min(127, Math.round(v)))]); // (the mod wheel, CC 1)
  for (const [t, st] of bends) { const v = Math.max(0, Math.min(16383, Math.round(8192 + st / 2 * 8192))); ev.push([t, 0xE0, v & 127, v >> 7]); }
  ev.sort((a, b) => a[0] - b[0]);
  for (let i = 0, e = 0; i < total; i += block) {
    while (e < ev.length && ev[e][0] * sr < i + block) { m._s88_midi(0, ev[e][1], ev[e][2], ev[e][3]); ++e; }
    m._s88_process(block);
    const p = m._s88_out_left() >> 2;
    out.set(m.HEAPF32.subarray(p, p + block), i);
  }
  return out;
}
const note = (key, opt = {}) => play({ notes: [{ t: 0, key, vel: opt.vel ?? 100, off: opt.dur ?? 1.5 }], secs: (opt.dur ?? 1.5) + (opt.tail ?? 0.5), ...opt });
// the same note n times over on one engine, 1.5 s each
const strokes = async (key, n, opt = {}) => {
  const at = Array.from({ length: n }, (_, i) => i * 2), x = await play({ ...opt, notes: at.map(t => ({ t, key, vel: 100, off: t + 1.5 })), secs: n * 2 });
  return at.map(t => x.subarray(Math.round(t * sr), Math.round((t + 2) * sr)));
};
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
const hz = key => 440 * 2 ** ((key - 69) / 12);
const cents = (f, key) => 1200 * Math.log2(f / hz(key));
const rmsDb = (x, a, b) => { let s = 0; for (let i = Math.round(a * sr); i < Math.round(b * sr); ++i) s += x[i] * x[i]; return 10 * Math.log10(s / Math.max(1, Math.round((b - a) * sr)) + 1e-30); };
const sustain = (x, key, dur = 1.5) => analyse(x.subarray(Math.round(0.3 * sr), Math.round(dur * sr)), sr, { f0: hz(key), maxH: 60 }).summary;
// the pitch (cents off `key`) through a render, a frame each 5 ms (NaN where unvoiced), and the frames' times (s)
const frames = (x, key, a, b) => analyse(x.subarray(Math.round(a * sr), Math.round(b * sr)), sr, { f0: hz(key) }).frames;
const track = (x, key, a, b) => frames(x, key, a, b).map(f => f.voiced ? 1200 * Math.log2(f.f0 / hz(key)) : NaN);
const results = [];
const check = (what, ok, detail) => { results.push([(ok ? "" : "FAIL ") + what, detail]); if (!process.env.SOFT) assert(ok, `${what}: ${detail}`); };
const MODELS = [['Trumpet, model', 52, 84], ['Flugelhorn, model', 52, 82], ['Trombone, model', 40, 77], ['French horn, model', 35, 77], ['Tuba, model', 26, 65]];

// 1. Finite, under full scale, silent after the release, deterministic
{
  const a = await note(65, { tail: 1 }), b = await note(65, { tail: 1 });
  check('finite', a.every(Number.isFinite), 'every sample a number');
  const peak = a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  check('peak under full scale', peak < 1 && peak > 0.02, 'peak ' + peak.toFixed(3));
  check('silent after the release', rmsDb(a, 2.3, 2.5) < -80, rmsDb(a, 1.85, 2.0).toFixed(1) + ' dB 350 ms after the release, ' + rmsDb(a, 2.3, 2.5).toFixed(1) + ' dB 800 ms after');
  check('deterministic', a.every((v, i) => v === b[i]), 'two renders the same to the sample');
}

// 2. The breath's threshold: too little and the lips do not speak; harder, louder and brighter
{
  const lv = [];
  for (const pos of [5, 20, 40, 60, 90, 127]) {
    const x = await note(65, { op: { pos } }), s = sustain(x, 65);
    lv.push({ pos, level: +rmsDb(x, 0.5, 1.4).toFixed(1), f0: s.f0 || 0, centroid: s.centroid?.harmonics });
  }
  const at = p => lv.find(r => r.pos === p);
  check('no tone at the least breath', at(5).level < -60 || !(Math.abs(cents(at(5).f0, 65)) < 50), `BREATH 5: ${at(5).level} dBFS`);
  check('a tone by BREATH 20', at(20).level > -69 && Math.abs(cents(at(20).f0, 65)) < 30, `BREATH 20: ${at(20).level} dBFS, ${Math.round(cents(at(20).f0, 65))} c`);
  check('louder blown harder', at(127).level > at(60).level + 6, lv.map(r => r.pos + ':' + r.level).join(' ') + ' dBFS');
  check('brighter blown harder', at(127).centroid > at(60).centroid * 1.1, `centroid ${at(60).centroid} -> ${at(127).centroid} harmonics`);
}

// 3. Each instrument in tune over its range, every third semitone, a few semitones over it, and an octave under it
// (the instrument made bigger)
for (const [preset, lo, hi] of MODELS) {
  // (a player's notes differ: one may stray a little, and the note is in tune if six of them are in the middle)
  const off = [], strays = [];
  for (let key = lo - 12; key <= hi + 4; key += 3) {
    const six = (await strokes(key, 6, { preset })).map(x => cents(sustain(x, key).f0, key));
    off.push([key, Math.round(mean(six))]);
    if (key >= lo) strays.push([key, Math.round(six.reduce((m, c) => (Math.abs(c) > Math.abs(m) ? c : m), 0))]);
  }
  const inRange = off.filter(([k]) => k >= lo), under = off.filter(([k]) => k < lo);
  results.push([preset + ' over its top', off.filter(([k]) => k > hi).map(([k, c]) => k + ':' + c).join(' ')]);
  const worst = a => a.reduce((m, [, c]) => Math.max(m, Number.isFinite(c) ? Math.abs(c) : 1e9), 0);
  check(preset + ' in tune', worst(inRange) < 10, inRange.map(([k, c]) => k + ':' + c).join(' '));
  // (the tuba's lowest, 37 Hz, strays by 7 cents or so and now and then by 25: the ear is that much coarser there)
  check(preset + ': no note far out', strays.every(([k, c]) => k > hi || Math.abs(c) < (k < 28 ? 30 : 20)), strays.map(([k, c]) => k + ':' + c).join(' '));
  check(preset + ' an octave under', worst(under) < 30, under.map(([k, c]) => k + ':' + c).join(' '));
}

// 4. The lips choose the slot: LIP up or down a slot from the middle and the open B-flat (slot 4) cracks to the
// next slot up (D, +386 c) or down (F, -498 c); a little off the middle, the note bends but holds
{
  const c = async posY => Math.round(cents(sustain(await note(70, { op: { posY } }), 70).f0, 70));
  const up = await c(100), down = await c(10), near = await c(76);
  check('LIP up cracks to the slot over', Math.abs(up - 386) < 40, `LIP 100: ${up} c`);
  check('LIP down falls to the slot under', Math.abs(down + 498) < 40, `LIP 10: ${down} c`);
  check('LIP a little up bends the note, holding it', near > 0 && near < 60, `LIP 76: ${near} c`);
}

// 4b. Lipping: LIP moved slowly from the middle (the mod wheel to TABLE Y), the note bends down, and up, before it
// jumps to the next slot (the inward second mode lets it go under the bore's resonance: Boutin et al. 2020)
{
  const lip = async amt => {
    const wheel = []; for (let i = 0; i <= 52; ++i) wheel.push([0.4 + i * 0.05, i / 52 * 127]);
    const x = await play({ notes: [{ t: 0, key: 70, off: 3.1 }], secs: 3.3, wheel, patch: { mod: [{ src: 7, dst: 'TABLE Y', amt }] } });
    const tr = track(x, 70, 0.3, 3.1), c0 = tr.slice(5, 15).filter(Number.isFinite).sort((a, b) => a - b)[4];
    let ext = c0;
    for (let i = 15, prev = c0; i < tr.length; ++i) { if (!Number.isFinite(tr[i]) || Math.abs(tr[i] - prev) > 30) break; prev = tr[i]; ext = amt < 0 ? Math.min(ext, tr[i]) : Math.max(ext, tr[i]); }
    return { bend: Math.round(ext - c0), end: Math.round(tr.slice(-20).filter(Number.isFinite).sort((a, b) => a - b)[5]) };
  };
  const dn = await lip(-50), up = await lip(50);
  check('LIP lips the note down, then it falls a slot', dn.bend < -15 && Math.abs(dn.end + 498) < 40, `down ${dn.bend} c before it falls to ${dn.end} c`);
  check('LIP lips the note up, then it cracks a slot', up.bend > 15 && Math.abs(up.end - 386) < 40, `up +${up.bend} c before it cracks to ${up.end} c`);
}

// 5. A lip slur on a MONO track: F4 to B-flat4 on the open horn, slot 3 to slot 4, no tongue
{
  const notes = [{ t: 0, key: 65, vel: 100, off: 0.85 }, { t: 0.8, key: 70, vel: 100, off: 1.6 }];
  const x = await play({ notes, secs: 2, mono: true });
  let dip = 0;
  for (let t = 0.75; t < 1.0; t += 0.005) dip = Math.min(dip, rmsDb(x, t, t + 0.01) - rmsDb(x, 0.6, 0.7));
  const fr = frames(x, 70, 0.8, 1.3), tr = fr.map(f => f.voiced ? 1200 * Math.log2(f.f0 / hz(70)) : NaN);
  const at = tr.findIndex((c, i) => tr.slice(i, i + 10).every(v => Math.abs(v) < 25)), ms = at < 0 ? NaN : Math.round(fr[at].t * 1000);
  check('a lip slur reaches the slot', ms < 120, `on the new note (within 25 c, held) ${ms} ms after the key`);
  check('a lip slur holds the tone', dip > -20, `deepest dip ${dip.toFixed(1)} dB at the change`);
}

// 6. The slide follows the bend, continuously, and so does a valved horn's tubing: every one reaches the pitch
{
  const bends = []; for (let i = 0; i <= 20; ++i) bends.push([0.5 + i * 0.04, -2 * i / 20]);
  const tb = await play({ preset: 'Trombone, model', notes: [{ t: 0, key: 53, off: 2 }], secs: 2.2, bends });
  const tr = track(tb, 53, 0.45, 1.9).filter(c => Math.abs(c) < 600); // (an octave off is the pitch tracker's, not the slide's)
  let jump = 0; for (let i = 1; i < tr.length; ++i) jump = Math.max(jump, Math.abs(tr[i] - tr[i - 1]));
  const end = tr.slice(-20).sort((a, b) => a - b)[10];
  check('the slide glides', jump < 30 && Math.abs(end + 200) < 15, `bent 2 semitones down over 0.8 s: ends at ${Math.round(end)} c, the largest step ${jump.toFixed(1)} c in 5 ms`);
  const tp = await play({ notes: [{ t: 0, key: 70, off: 2 }], secs: 2.2, bends });
  const end2 = track(tp, 70, 1.5, 1.9).filter(Number.isFinite).sort((a, b) => a - b);
  const e2 = end2[end2.length >> 1];
  check('the trumpet reaches a bend of a tone', Math.abs(e2 + 200) < 15, `the same bend on the trumpet: ${Math.round(e2)} c`);
}

// 7. The steepening: the upper harmonics grow faster than the first as the breath grows, more for the trombone and
// trumpet than the flugelhorn at the same pitch (B-flat 4; the shock distance goes as the frequency, Hamilton and
// Blackstock, so instruments are compared on one note); BRASS 0 takes it out
{
  const slope = async (preset, key, op = {}) => {
    const a = sustain(await note(key, { preset, op: { pos: 70, ...op } }), key), b = sustain(await note(key, { preset, op: { pos: 127, ...op } }), key);
    const d = h => (b.harmonicsDb[h] - a.harmonicsDb[h]) / Math.max(0.5, b.harmonicsDb[0] - a.harmonicsDb[0]);
    return { s9: +d(8).toFixed(1), c: [a.centroid.harmonics, b.centroid.harmonics] };
  };
  const tb = await slope('Trombone, model', 70), tp = await slope('Trumpet, model', 70), fl = await slope('Flugelhorn, model', 70);
  const hn = await slope('French horn, model', 70), tu = await slope('Tuba, model', 65), tb58 = await slope('Trombone, model', 58);
  results.push(['brassiness, the others', `horn ${hn.s9} (B-flat 4), tuba ${tu.s9} (F4), trombone ${tb58.s9} (B-flat 3)`]);
  check('brassiness: trombone and trumpet over the flugelhorn', tb.s9 > 3 && tp.s9 > 3 && fl.s9 < Math.min(tb.s9, tp.s9),
    `the ninth harmonic's rise over the first's, BREATH 70 to 127: trombone ${tb.s9}, trumpet ${tp.s9}, flugelhorn ${fl.s9}`);
  const off = await slope('Trombone, model', 58, { damp: 0 }), hard = await slope('Trombone, model', 58, { damp: 100 });
  check('BRASS sets the steepening', off.s9 < tb.s9 && off.c[1] < tb.c[1] && tb.c[1] < hard.c[1] && hard.c[1] > off.c[1] * 1.3,
    `trombone at BREATH 127, the centroid: BRASS 0 ${off.c[1]}, 50 ${tb.c[1]}, 100 ${hard.c[1]} harmonics; the ninth's rise ${off.s9}, ${tb.s9}, ${hard.s9}`);
}

// 8. The mutes: each quieter than the open bell; the harmon's resonance; the horn's hand stopped
{
  const lvl = async snap => { const x = await note(67, { op: { snap } }); return { level: rmsDb(x, 0.5, 1.4), s: sustain(x, 67) }; };
  const open = await lvl(0), straight = await lvl(37), cup = await lvl(62), harmon = await lvl(90);
  const d = m => +(m.level - open.level).toFixed(1);
  check('the mutes are quieter', d(straight) < -4 && d(cup) < -4 && d(harmon) < -4, `straight ${d(straight)}, cup ${d(cup)}, harmon ${d(harmon)} dB on the open bell`);
  // (the harmon's formant: the harmonics from 1.3 to 2.1 kHz against those under 1 kHz. Not their share of the whole:
  // the open trumpet, fitted to its recordings, has most of its power there already at this note)
  const ring = s => { const sum = (lo, hi) => s.harmonicsDb.reduce((a, d, h) => { const f = (h + 1) * s.f0; return f > lo && f < hi ? a + 10 ** (d / 10) : a; }, 0);
    return 10 * Math.log10(sum(1300, 2100) / sum(0, 1000)); };
  check('the harmon rings between 1 and 3 kHz', ring(harmon.s) > ring(open.s) + 6, `1.3 to 2.1 kHz over what is under 1 kHz: open ${ring(open.s).toFixed(1)} dB, harmon ${ring(harmon.s).toFixed(1)} dB`);
  const horn = async snap => sustain(await note(60, { preset: 'French horn, model', op: { snap } }), 60);
  const out = await horn(0), stopped = await horn(100);
  check('the horn stopped is brighter and buzzier', stopped.centroid.hz > out.centroid.hz * 1.2, `centroid hand out ${out.centroid.hz} Hz, stopped ${stopped.centroid.hz} Hz`);
}

// 9. The half valve: a valve part way down, two horns at once, a choked tone
{
  const a = await note(67, { op: { posZ: 0 } }), b = await note(67, { op: { posZ: 127 } });
  const sa = sustain(a, 67), sb = sustain(b, 67);
  check('a half valve chokes the tone and hisses', rmsDb(b, 0.5, 1.4) < rmsDb(a, 0.5, 1.4) - 6 && sb.nhrDb > sa.nhrDb + 10,
    `level ${rmsDb(a, 0.5, 1.4).toFixed(1)} -> ${rmsDb(b, 0.5, 1.4).toFixed(1)} dBFS, NHR ${sa.nhrDb} -> ${sb.nhrDb} dB`);
}

// 10. FLUTTER: the rolled tongue puts a 25 Hz tremor on the tone
{
  const env25 = x => { // (the level's modulation at 20..30 Hz against its mean)
    const hop = 96, n = Math.floor((1.3 - 0.4) * sr / hop), e = new Float64Array(n);
    for (let i = 0; i < n; ++i) { let s = 0; const o = Math.round(0.4 * sr) + i * hop; for (let j = 0; j < hop; ++j) s += x[o + j] * x[o + j]; e[i] = Math.sqrt(s / hop); }
    const N = 1024, re = new Float64Array(N), im = new Float64Array(N), m = e.reduce((a, v) => a + v, 0) / n;
    for (let i = 0; i < Math.min(n, N); ++i) re[i] = e[i] - m;
    fft(re, im);
    let p = 0; const fr = sr / hop / N;
    for (let k = Math.round(20 / fr); k <= Math.round(30 / fr); ++k) p = Math.max(p, Math.hypot(re[k], im[k]));
    return 20 * Math.log10(p / (m * n) + 1e-12);
  };
  const plain = mean((await strokes(65, 8)).map(env25)), flutter = mean((await strokes(65, 8, { op: { breath: 100 } })).map(env25));
  check('FLUTTER rolls the tone', flutter > plain + 15, `the level's 20..30 Hz modulation ${plain.toFixed(1)} -> ${flutter.toFixed(1)} dB`);
}

// 11. TONGUE: a hard tongue starts the note sooner than the breath alone
{
  const rise = x => { const held = rmsDb(x, 0.8, 1.2); for (let t = 0; t < 1; t += 0.005) if (rmsDb(x, t, t + 0.005) > held - 6) return Math.round(t * 1000); return 1000; };
  const t = rise(await note(65, { op: { cons: 100 } })), b = rise(await note(65, { op: { cons: 0 } }));
  check('tongued attack faster than breathed', t < b * 0.8, `TONGUE 100: ${t} ms, TONGUE 0: ${b} ms to within 6 dB`);
}

// 11b. A chord struck on one horn (a POLY track) is a player a note; a note over one held is that player's slur
{
  const at = (x, key, a, b) => {
    const n = Math.round((b - a) * sr), from = Math.round(a * sr), w = 2 * Math.PI * hz(key) / sr;
    let c = 0, q = 0;
    for (let i = 0; i < n; ++i) { const h = 1 - Math.cos(2 * Math.PI * i / n), v = x[from + i] * h; c += v * Math.cos(w * i); q += v * Math.sin(w * i); }
    return 20 * Math.log10(2 * Math.hypot(c, q) / n + 1e-12);
  };
  const preset = 'Trombone, model', keys = [50, 57, 61];
  const x = await play({ preset, notes: keys.map(key => ({ t: 0, key, off: 1 })), secs: 1.2 });
  const chord = keys.map(key => at(x, key, .5, .8));
  check('a chord on one horn sounds every note', Math.min(...chord) > -48, chord.map(v => v.toFixed(0)).join(', ') + ' dB');
  const y = await play({ preset, notes: [{ t: 0, key: 50, off: 1 }, { t: .4, key: 57, off: 1 }], secs: 1.2 });
  const [low, high] = [at(y, 50, .7, .9), at(y, 57, .7, .9)];
  check('a note over a held one is a slur', high > low + 30, `the held note ${low.toFixed(0)}, the new one ${high.toFixed(0)} dB`);
}

// 12. The section: seven players on one line, two of them simulated (Players.h); the PLAYERS beside one horn make its
// partials swell and fade out of step, and make it no louder
{
  const x = await note(65, { preset: 'Brass section, model' });
  const s = sustain(x, 65), peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  check('the section plays in tune', x.every(Number.isFinite) && peak < 1 && Math.abs(cents(s.f0, 65)) < 15, `${Math.round(cents(s.f0, 65))} c, peak ${peak.toFixed(3)}`);
}

// 13. The same at 44.1 and 96 kHz: in tune, finite, under full scale, with the controls at their ends
for (const rate of [44100, 96000]) {
  sr = rate;
  const a = sustain(await note(65), 65), b = sustain(await note(53, { preset: 'Trombone, model' }), 53);
  let peak = 0, finite = true;
  for (const [preset, key] of [['Trumpet, model', 84], ['Tuba, model', 20], ['French horn, model', 70]]) {
    const x = await note(key, { preset, op: { pos: 127, posY: 127, posZ: 127, damp: 100, snap: 100, breath: 100, cons: 100 }, vel: 127 });
    finite = finite && x.every(Number.isFinite); peak = Math.max(peak, x.reduce((m, v) => Math.max(m, Math.abs(v)), 0));
  }
  check(`at ${rate} Hz`, Math.abs(cents(a.f0, 65)) < 10 && Math.abs(cents(b.f0, 53)) < 10 && finite && peak < 1,
    `trumpet 65: ${Math.round(cents(a.f0, 65))} c, trombone 53: ${Math.round(cents(b.f0, 53))} c, every control at its end: peak ${peak.toFixed(3)}`);
}
sr = 48000;

const MIDS = MODELS.map(([p, lo, hi]) => [p, Math.round((lo + hi) / 2)]);

// RELEASE. No click at the note off (docs/WIND.md 10.0): every model at pp, mf and ff (BREATH 45, 85, 125), a short note
// (0.3 s), a long one (1.2 s) and one let go in its attack (30 ms), in the middle of its range, measured by
// tools/wind_measure.mjs releaseClick: the sharpest corner of the wave after the note off and its share over 5 kHz,
// each against the note's own while it sounded. The recorded releases (winds-iowa dynamics/, notes that stop before the
// next) reach 0 to 2 dB on the corner and -0.1 to 3 dB on the highs at their 90th percentile (the tuba's 8 and 18,
// its breath outlasting a low tone); a click reads 10 dB and more (the soprano's tongued stop read 14 before the fix).
// The bound: 6 dB on each.
{
  const worst = [];
  for (const [preset, key] of MIDS) {
    const got = {};
    for (const [dyn, pos] of [['pp', 45], ['mf', 85], ['ff', 125]]) for (const [len, off] of [['long', 1.2], ['short', 0.3], ['inattack', 0.03]]) {
      const x = await play({ preset, op: { pos }, notes: [{ t: 0, key, vel: 100, off }], secs: off + 0.6 });
      const c = releaseClick(x, sr, { tOff: off, ref: got[dyn + 'long'] });
      got[dyn + len] = c;
      // (the high share counts only where the release is within 20 dB of the note: under that it is the breath's noise
      // outlasting a tone that never built, as the recordings' tuba's does; and only where the tone had built: one still
      // swelling at the note off, 3 dB and more to come, brightens as it grows. The corner counts everywhere)
      if (c) worst.push([`${preset.slice(6)} ${dyn} ${len}`, c.jumpDb, c.riseDb > -20 && c.riseDb < 3 ? c.hfDb : -99]);
      if (c && process.env.REL_DEBUG) console.log(preset, dyn, len, c.jumpDb, c.hfDb, c.riseDb, c.decayMs);
    }
  }
  const wj = worst.reduce((a, b) => (b[1] > a[1] ? b : a)), wh = worst.reduce((a, b) => (b[2] > a[2] ? b : a));
  check('no click at the release', wj[1] < 6 && wh[2] < 6, `${worst.length} releases, the sharpest corner ${wj[1]} dB (${wj[0]}), the most highs ${wh[2]} dB (${wh[0]})`);
}

// 14. The cost of a voice: seconds of one held note rendered a second of CPU (the wasm, this machine; reported)
{
  const t0 = process.hrtime.bigint();
  await play({ notes: [{ t: 0, key: 65, vel: 100, off: 9.5 }], secs: 10 });
  const secs = Number(process.hrtime.bigint() - t0) / 1e9;
  results.push(['cost', `10 s of one voice in ${secs.toFixed(2)} s (${(10 / secs).toFixed(0)}x real time, the engine included)`]);
  assert(secs < 10, 'one voice runs faster than real time');
}

for (const [what, detail] of results) console.log(`ok  ${what}: ${detail}`);
