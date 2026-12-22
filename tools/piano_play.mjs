// MODEL GRAND played through the shipped engine (ui/s88engine.wasm) into a stereo WAV, for listening (docs/PIANO.md 9).
// Nothing is written into the repository: the path must lie outside it.
//
//   node tools/piano_play.mjs OUT.wav [--part notes,passage,staccato,repeat] [--rate 48000] [--preset "Grand piano, model"]
//                                     [--split] [--bits 16|24] [--model 0..3]
// --model plays the PIANO kind's MODEL row: 0 GRAND, 1 UNA CORDA, 2 GRAND 2, 3 GRAND 3 (the profiles, docs/PIANO.md 9.14)
//
// The parts, in order, two seconds of silence between them:
//   notes     A1, C3, C4, C5, C6 and C7, each at velocity 35, 80 and 120: held 5 s, then let go for 1.5 s
//   passage   eight bars at 66 to the crotchet, a melody over broken chords in the left hand, the pedal changed at each
//             bar (up on the bar's first note, down again 120 ms later, as a pianist does), let ring 6 s at the end
//   staccato  a chord (C3 E3 G3 C4, velocity 90) held 150 ms with the pedal down, the pedal held 3 s, then lifted
//   repeat    C4 struck 16 times, 0.8 s apart, from velocity 12 (pp) to 127 (ff), each held 0.6 s
//   unacorda  the passage's first four bars twice, softer (melody 60, chords 40): the soft pedal up, then down
//   sostenuto a low A1 and A2 held by the sostenuto (CC66) while staccato chords above it stay dry, then the
//             sostenuto lifted under a last chord
//   beats     (THE UNISONS, docs/PIANO.md 9.15) C2, C3, G3, C4, E4, G4, C5, G5 and C6 at velocity 80, each held 12 s:
//             the unisons' characters one after another
//   balance   the passage's two hands rendered apart and then together: prints the melody's level over the
//             accompaniment's (RMS over the passage, dB), and plays the passage
// --engine DIR plays another build of the engine (DIR/s88engine.js and .wasm: an earlier commit's, for a before)
// --split also writes each part on its own, OUT less .wav plus -notes.wav and so on. The engine is driven the way
// tools/wind_measure.mjs render() drives it: s88_midi with 0x90 (key down), 0x80 (key up) and 0xB0 64 (the sustain
// pedal), then s88_out_left and s88_out_right a block. It prints how long each part took to render.
import { readFileSync, writeFileSync, realpathSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve, relative, isAbsolute, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import presetLibrary from '../ui/library.js';
const { named } = presetLibrary; // (a preset by the name it has or one it had)

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), opt = {}, pos = [];
for (let i = 0; i < args.length; ++i) {
  if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : true;
  else pos.push(args[i]);
}
const OUT = pos[0];
if (!OUT) { console.error('usage: node tools/piano_play.mjs OUT.wav [--part notes,passage,staccato,repeat] [--rate 48000] [--split]'); process.exit(2); }
// (the path's folder as it really is: a link into the repository counts as the repository)
const outAbs = resolve(OUT), outDir = existsSync(dirname(outAbs)) ? realpathSync(dirname(outAbs)) : dirname(outAbs);
const inside = p => { const r = relative(realpathSync(root), p); return r === '' || (!r.startsWith('..') && !isAbsolute(r)); };
if (inside(outDir)) { console.error('piano_play: write the WAV outside the repository (' + root + ')'); process.exit(2); }
const RATE = +(opt.rate ?? 48000), PRESET = opt.preset ?? 'Grand piano, model', BITS = +(opt.bits ?? 24), BLOCK = 128;
const PARTS = String(opt.part ?? 'notes,passage,staccato,repeat').split(',');

// ---- the engine ------------------------------------------------------------------------------------------------------
const require = createRequire(import.meta.url);
const ENG = opt.engine ? resolve(opt.engine) : join(root, 'ui'); // (THE UNISONS: --engine)
const m = await require(join(ENG, 's88engine.js'))({ wasmBinary: readFileSync(join(ENG, 's88engine.wasm')), print() {}, printErr() {} });
const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
m._s88_init(RATE, BLOCK);
{
  const lj = str(readFileSync(join(root, 'ui/samples.json'), 'utf8')), lb = readFileSync(join(root, 'ui/samples.wav')), pb = m._malloc(lb.length);
  m.HEAPU8.set(lb, pb); m._s88_load_library(lj, pb, lb.length); m._free(lj); m._free(pb);
}
if (m._s88_load_tables && existsSync(join(root, 'ui/tables.wav'))) {
  const tj = str(readFileSync(join(root, 'ui/tables.json'), 'utf8')), tb = readFileSync(join(root, 'ui/tables.wav')), pb = m._malloc(tb.length);
  m.HEAPU8.set(tb, pb); m._s88_load_tables(tj, pb, tb.length); m._free(tj); m._free(pb);
}
const call = (cmd, ...a) => { const x = str(cmd), y = str(JSON.stringify(a)); m._s88_call(x, y); m._free(x); m._free(y); };
const found = named(JSON.parse(readFileSync(join(root, 'ui/presets/patches.json'), 'utf8')), PRESET);
if (!found) { console.error('piano_play: no preset named ' + PRESET); process.exit(2); }
const patch = opt.model == null ? found.patch : { ...found.patch, ops: found.patch.ops.map(o => (o.type === 'PIANO' ? { ...o, wave: +opt.model } : o)) };
call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0] }] }));
for (let i = 0; i < 50; ++i) m._s88_process(BLOCK);

// events: [seconds, status, data1, data2]; the part rendered to its last event and tail seconds more, stereo
function render(events, tail) {
  const ev = events.map(([t, s, a, b]) => ({ at: Math.round(t * RATE), s, a, b })).sort((x, y) => x.at - y.at);
  const end = (ev.length ? ev[ev.length - 1].at : 0) + Math.round(tail * RATE);
  const n = Math.ceil(end / BLOCK) * BLOCK, L = new Float32Array(n), R = new Float32Array(n);
  let next = 0;
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < n; i += BLOCK) {
    while (next < ev.length && ev[next].at < i + BLOCK) { const e = ev[next++]; m._s88_midi(0, e.s, e.a, e.b); } // (at the block's start: 2.7 ms at most early)
    m._s88_process(BLOCK);
    const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2;
    L.set(m.HEAPF32.subarray(l, l + BLOCK), i);
    R.set(m.HEAPF32.subarray(r, r + BLOCK), i);
  }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  // (let anything still sounding die before the next part, so the parts do not run into each other)
  m._s88_midi(0, 0xB0, 64, 0); m._s88_midi(0, 0xB0, 66, 0); m._s88_midi(0, 0xB0, 67, 0);
  for (let i = 0; i < 30 * RATE / BLOCK; ++i) m._s88_process(BLOCK);
  return { L, R, ms };
}
const on = (t, k, v) => [t, 0x90, k, v], off = (t, k) => [t, 0x80, k, 0], ped = (t, down) => [t, 0xB0, 64, down ? 127 : 0];
const cc = (t, n, v) => [t, 0xB0, n, v];
// the passage's events: bars of it, the left hand's and the melody's velocities, from t0
function passageEvents(t0, bars, lhVel, tuneVel) {
  const beat = 60 / 66, chords = [[45, 52, 60], [41, 48, 57], [36, 43, 52], [43, 50, 59], [45, 52, 60], [38, 45, 53], [40, 47, 56], [45, 52, 57]];
  const tune = [[76, 2], [74, 1], [72, 1], [72, 2], [69, 2], [67, 2], [72, 1], [76, 1], [74, 3], [71, 1], [72, 2], [76, 2],
    [77, 1.5], [76, 0.5], [74, 2], [71, 2], [68, 2], [69, 4]];
  const e = [];
  chords.slice(0, bars).forEach((c, bar) => {
    const at = t0 + bar * 4 * beat;
    if (bar) e.push(ped(at, false));
    e.push(ped(at + (bar ? 0.12 : 0), true));
    const lh = [c[0], c[1], c[2], c[1], c[0] + 12, c[1], c[2], c[1]];
    lh.forEach((k, i) => { const s = at + i * beat / 2; e.push(on(s, k, lhVel + (i % 4 ? 0 : 10)), off(s + beat / 2 * 0.95, k)); });
  });
  let t = t0;
  for (const [k, d] of tune) { if (t >= t0 + bars * 4 * beat - 1e-6) break; e.push(on(t, k, tuneVel + Math.round(8 * Math.sin(t))), off(t + d * beat * 0.97, k)); t += d * beat; }
  e.push(ped(t0 + bars * 4 * beat + 3, false));
  return { e, end: t0 + bars * 4 * beat + 3 };
}

// ---- the parts -------------------------------------------------------------------------------------------------------
const PART = {
  notes() {
    const e = [];
    let t = 0.2;
    for (const k of [33, 48, 60, 72, 84, 96]) for (const v of [35, 80, 120]) { e.push(on(t, k, v), off(t + 5, k)); t += 6.5; }
    return render(e, 0.5);
  },
  beats() {
    const e = [];
    let t = 0.2;
    for (const k of [36, 48, 55, 60, 64, 67, 72, 79, 84]) { e.push(on(t, k, 80), off(t + 12, k)); t += 13.5; }
    return render(e, 0.5);
  },
  balance() {
    const a = passageEvents(0.3, 8, 52, 78), melody = a.e.filter(([, s, k]) => s === 0xB0 || k >= 64), chords = a.e.filter(([, s, k]) => s === 0xB0 || k < 64);
    const rms = r => { let s = 0; for (let i = 0; i < r.L.length; ++i) s += r.L[i] * r.L[i] + r.R[i] * r.R[i]; return 10 * Math.log10(s / (2 * r.L.length) + 1e-30); };
    const mel = rms(render(melody, 3)), acc = rms(render(chords, 3));
    console.log(`balance: melody ${mel.toFixed(1)} dB, accompaniment ${acc.toFixed(1)} dB, melody over accompaniment ${(mel - acc).toFixed(1)} dB`);
    return render(a.e, 3);
  },
  passage() {
    // A minor: Am, F, C, G, Am, Dm, E, Am. Left hand: root, fifth, tenth, fifth in quavers; right hand: a slow melody
    const beat = 60 / 66, chords = [[45, 52, 60], [41, 48, 57], [36, 43, 52], [43, 50, 59], [45, 52, 60], [38, 45, 53], [40, 47, 56], [45, 52, 57]];
    const tune = [[76, 2], [74, 1], [72, 1], [72, 2], [69, 2], [67, 2], [72, 1], [76, 1], [74, 3], [71, 1], [72, 2], [76, 2],
      [77, 1.5], [76, 0.5], [74, 2], [71, 2], [68, 2], [69, 4]];
    const e = [], t0 = 0.3;
    chords.forEach((c, bar) => {
      const at = t0 + bar * 4 * beat;
      if (bar) e.push(ped(at, false));
      e.push(ped(at + (bar ? 0.12 : 0), true));
      const lh = [c[0], c[1], c[2], c[1], c[0] + 12, c[1], c[2], c[1]];
      lh.forEach((k, i) => { const s = at + i * beat / 2; e.push(on(s, k, 52 + (i % 4 ? 0 : 10)), off(s + beat / 2 * 0.95, k)); });
    });
    let t = t0;
    for (const [k, d] of tune) { e.push(on(t, k, 78 + Math.round(8 * Math.sin(t))), off(t + d * beat * 0.97, k)); t += d * beat; }
    e.push(ped(t0 + 32 * beat + 6, false));
    return render(e, 3);
  },
  staccato() {
    const e = [ped(0.2, true)];
    for (const k of [48, 52, 55, 60]) e.push(on(0.4, k, 90), off(0.55, k));
    e.push(ped(3.4, false));
    return render(e, 3);
  },
  unacorda() {
    const a = passageEvents(0.3, 4, 40, 60), b = passageEvents(a.end + 2, 4, 40, 60);
    return render([cc(0.1, 67, 0), ...a.e, cc(a.end + 1, 67, 127), ...b.e, cc(b.end + 2.5, 67, 0)], 3);
  },
  sostenuto() {
    const e = [on(0.3, 33, 90), on(0.3, 45, 80), cc(0.8, 66, 127), off(1.0, 33), off(1.0, 45)];
    const chords = [[60, 64, 67], [62, 65, 69], [64, 67, 71], [65, 69, 72], [64, 67, 72], [62, 65, 71]];
    chords.forEach((c, i) => { const t = 1.6 + 0.9 * i; for (const k of c) e.push(on(t, k, 70), off(t + 0.18, k)); });
    const t = 1.6 + 0.9 * chords.length + 0.5;
    for (const k of [57, 60, 64]) e.push(on(t, k, 70), off(t + 1.5, k));
    e.push(cc(t + 0.8, 66, 0));
    return render(e, 3);
  },
  repeat() {
    const e = [];
    for (let i = 0; i < 16; ++i) { const v = Math.round(12 + (127 - 12) * i / 15), t = 0.3 + 0.8 * i; e.push(on(t, 60, v), off(t + 0.6, 60)); }
    return render(e, 3);
  },
};

// ---- the WAV ---------------------------------------------------------------------------------------------------------
function wav(L, R) {
  const bytes = BITS / 8, n = L.length, buf = Buffer.alloc(44 + n * 2 * bytes);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2 * bytes, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(RATE, 24); buf.writeUInt32LE(RATE * 2 * bytes, 28); buf.writeUInt16LE(2 * bytes, 32); buf.writeUInt16LE(BITS, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2 * bytes, 40);
  const full = 2 ** (BITS - 1) - 1;
  let o = 44, clipped = 0;
  for (let i = 0; i < n; ++i) for (const x of [L[i], R[i]]) {
    const v = Math.round(Math.max(-1, Math.min(1, x)) * full);
    if (Math.abs(x) > 1) ++clipped;
    if (BITS === 16) buf.writeInt16LE(v, o); else buf.writeIntLE(v, o, 3);
    o += bytes;
  }
  return { buf, clipped };
}
const gap = Math.round(2 * RATE), pieces = [];
for (const name of PARTS) {
  if (!PART[name]) { console.error('piano_play: no part named ' + name + ' (notes, passage, staccato, repeat, unacorda, sostenuto, beats, balance)'); process.exit(2); }
  const r = PART[name]();
  let peak = 0;
  for (let i = 0; i < r.L.length; ++i) peak = Math.max(peak, Math.abs(r.L[i]), Math.abs(r.R[i]));
  const secs = r.L.length / RATE;
  console.log(`${name.padEnd(9)} ${secs.toFixed(1)} s, peak ${(20 * Math.log10(peak + 1e-12)).toFixed(1)} dBFS, rendered in ${(r.ms / 1000).toFixed(1)} s (${(r.ms / secs).toFixed(0)} ms a second of audio)`);
  pieces.push({ name, ...r });
  if (opt.split) writeFileSync(outAbs.replace(/\.wav$/i, '') + '-' + name + '.wav', wav(r.L, r.R).buf);
}
const total = pieces.reduce((s, p) => s + p.L.length + gap, 0), L = new Float32Array(total), R = new Float32Array(total);
let at = 0;
for (const p of pieces) { L.set(p.L, at); R.set(p.R, at); at += p.L.length + gap; }
const { buf, clipped } = wav(L, R);
writeFileSync(outAbs, buf);
console.log(`${basename(outAbs)}: ${(total / RATE).toFixed(1)} s, ${RATE} Hz, ${BITS} bit stereo${clipped ? `, ${clipped} samples clipped` : ''}`);
