// The singing voice played through the shipped engine (ui/s88engine.wasm) into a stereo WAV, for listening
// (docs/VOICE-MEASURED.md). Nothing is written into the repository: the path must lie outside it.
//
//   node tools/voice_play.mjs OUT.wav [--part types,phrase,choir] [--rate 48000] [--split] [--bits 16|24]
//
// The same material every time, so two renders (before and after a change) can be compared by ear. The parts, in
// order, 1.5 s of silence between their pieces and 2 s between the parts:
//   types   BASS, TENOR, ALTO and SOPRANO on VOX LEAD as it is (the default engine), each in turn:
//             "ah" held 4 s with the preset's vibrato;
//             a five-note scale up and down on "ah", legato, 0.5 s a note;
//             a note sung soft, swelling to loud and back over 6 s (EFFORT by channel pressure, as tools/voice_survey.mjs
//             sings its swell)
//   phrase  "the rain will find the river soon", a line of our own on a tune of our own, by the TENOR and the SOPRANO
//   choir   the same line by CHOIR 3 (three singers in a triad), as the preset has it
// Each piece is rendered by a fresh engine (nothing carries from one to the next), MONO, as the songs' singers are.
// S88_STYLE=n sings every piece in STYLE n (0 CLASSICAL, 1 POP ...: Speech.h SingStyle).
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
if (!OUT) { console.error('usage: node tools/voice_play.mjs OUT.wav [--part types,phrase,choir] [--rate 48000] [--split]'); process.exit(2); }
// (the path's folder as it really is: a link into the repository counts as the repository)
const outAbs = resolve(OUT), outDir = existsSync(dirname(outAbs)) ? realpathSync(dirname(outAbs)) : dirname(outAbs);
const inside = p => { const r = relative(realpathSync(root), p); return r === '' || (!r.startsWith('..') && !isAbsolute(r)); };
if (inside(outDir)) { console.error('voice_play: write the WAV outside the repository (' + root + ')'); process.exit(2); }
if (!existsSync(outDir)) { console.error('voice_play: no folder ' + outDir); process.exit(2); }
const RATE = +(opt.rate ?? 48000), BITS = +(opt.bits ?? 24), BLOCK = 128;
const PARTS = String(opt.part ?? 'types,phrase,choir').split(',');

// ---- the engine ------------------------------------------------------------------------------------------------------
const require = createRequire(import.meta.url);
const files = {
  wasm: readFileSync(join(root, 'ui/s88engine.wasm')), lj: readFileSync(join(root, 'ui/samples.json'), 'utf8'), lb: readFileSync(join(root, 'ui/samples.wav')),
  tj: readFileSync(join(root, 'ui/tables.json'), 'utf8'), tb: readFileSync(join(root, 'ui/tables.wav')),
};
const PATCHES = JSON.parse(readFileSync(join(root, 'ui/presets/patches.json'), 'utf8'));
const SRCS = ['OFF', 'MOD ENV', 'LFO 1', 'LFO 2', 'GLOBAL LFO', 'VELOCITY', 'KEY', 'MOD WHEEL', 'RANDOM', 'AMP ENV', 'LANE', 'SINGER', 'LFO 3', 'LFO 4', 'RELEASE VEL', 'PRESSURE'];

/**
 * One piece: a preset (its VOICE operator's fields overridden by set), a lyric (a word a note, in turn), notes
 * [{ key, dur, vel }] one after another (a note straight after a note held 20 ms over it: legato), routes, and a
 * channel pressure curve [[t, 0..1], ...]. Stereo.
 */
async function piece({ preset = 'Lead singer, sung', set = {}, lyric = 'ah', notes, vel = 100, routes = [], pressure = null, tail = 1.2 }) {
  const m = await require(join(root, 'ui/s88engine.js'))({ wasmBinary: files.wasm, print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(RATE, BLOCK);
  const load = (fn, j, b) => { const pj = str(j), pb = m._malloc(b.length); m.HEAPU8.set(b, pb); fn(pj, pb, b.length); m._free(pj); m._free(pb); };
  load(m._s88_load_library, files.lj, files.lb);
  load(m._s88_load_tables, files.tj, files.tb);
  const call = (cmd, ...a) => { const x = str(cmd), y = str(JSON.stringify(a)); m._s88_call(x, y); m._free(x); m._free(y); };
  const found = named(PATCHES, preset);
  if (!found) throw new Error('no preset named ' + preset);
  const patch = JSON.parse(JSON.stringify(found.patch));
  Object.assign(patch.ops.find(o => o && o.type === 'VOICE'), set, process.env.S88_STYLE != null ? { style: +process.env.S88_STYLE } : {}); // (S88_STYLE: every singer in that STYLE)
  delete patch.lyric;
  for (const r of routes) (patch.mod ??= []).push({ src: SRCS.indexOf(r.src), dst: r.dst, amt: r.amt });
  call('setSong', JSON.stringify({ tracks: [{ patch, mode: 1, midiCh: 1, sends: [0, 0, 0], lyric }] }));
  const evs = [];
  let t = 0.1;
  notes.forEach((n, i) => {
    const legato = notes[i + 1] && notes[i + 1].key != null;
    if (n.key != null) evs.push({ t, s: 0x90, a: n.key, b: n.vel ?? vel }, { t: t + n.dur + (legato ? 0.02 : 0), s: 0x80, a: n.key, b: 0 });
    t += n.dur;
  });
  if (pressure) for (let u = 0; u <= t + tail; u += BLOCK / RATE) {
    let v = pressure[pressure.length - 1][1];
    for (let k = 1; k < pressure.length; ++k) if (u < pressure[k][0]) { const [t0, v0] = pressure[k - 1], [t1, v1] = pressure[k]; v = v0 + (v1 - v0) * (u - t0) / (t1 - t0); break; }
    evs.push({ t: u, s: 0xD0, a: Math.round(Math.max(0, Math.min(1, v)) * 127), b: 0 });
  }
  evs.sort((x, y) => x.t - y.t);
  const n = Math.ceil((t + tail) * RATE / BLOCK) * BLOCK, L = new Float32Array(n), R = new Float32Array(n);
  let e = 0, lastP = -1;
  for (let i = 0; i < n; i += BLOCK) {
    while (e < evs.length && evs[e].t * RATE < i + BLOCK) {
      const v = evs[e++];
      if (v.s === 0xD0) { if (v.a === lastP) continue; lastP = v.a; }
      m._s88_midi(0, v.s, v.a, v.b);
    }
    m._s88_process(BLOCK);
    const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2;
    L.set(m.HEAPF32.subarray(l, l + BLOCK), i);
    R.set(m.HEAPF32.subarray(r, r + BLOCK), i);
  }
  return { L, R };
}

// ---- the parts -------------------------------------------------------------------------------------------------------
const TYPES = [['BASS', 0, 50], ['TENOR', 1, 57], ['ALTO', 2, 62], ['SOPRANO', 3, 69]]; // (name, voiceType, the held note: D3, A3, D4, A4)
const SCALE5 = [0, 2, 4, 5, 7, 5, 4, 2, 0];
// "the rain will find the river soon": ours, words and tune
const LINE = { lyric: 'the rain will find the riv- er soon', steps: [-3, 0, 2, 4, 4, 2, 0, -1, 0], durs: [0.35, 0.7, 0.35, 0.7, 0.35, 0.45, 0.25, 0.5, 1.6] };
const line = base => LINE.steps.map((s, i) => ({ key: base + s, dur: LINE.durs[i] }));
const PART = {
  async types() {
    const out = [];
    for (const [name, vt, k] of TYPES) {
      out.push({ label: `${name}: ah held with vibrato`, ...await piece({ set: { voiceType: vt }, notes: [{ key: k, dur: 4 }] }) });
      out.push({ label: `${name}: a five-note scale on ah`, ...await piece({ set: { voiceType: vt }, notes: SCALE5.map(s => ({ key: k - 7 + s, dur: 0.5 })) }) });
      out.push({ label: `${name}: soft to loud and back`, ...await piece({ set: { voiceType: vt, effort: 0 }, notes: [{ key: k, dur: 6 }],
        routes: [{ src: 'PRESSURE', dst: 'EFFORT', amt: 100 }], pressure: [[0, 0], [0.2, 0], [3.2, 1], [6.2, 0]] }) });
    }
    return out;
  },
  async phrase() {
    return [{ label: 'TENOR: the line', ...await piece({ set: { voiceType: 1 }, lyric: LINE.lyric, notes: line(55) }) },
      { label: 'SOPRANO: the line', ...await piece({ set: { voiceType: 3 }, lyric: LINE.lyric, notes: line(67) }) }];
  },
  async choir() {
    return [{ label: 'CHOIR 3: the line', ...await piece({ preset: 'Alto trio, sung', lyric: LINE.lyric, notes: line(62), tail: 2 }) }];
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
const join2 = (pieces, gapS) => {
  const gap = Math.round(gapS * RATE), total = pieces.reduce((s, p) => s + p.L.length + gap, 0), L = new Float32Array(total), R = new Float32Array(total);
  let at = 0;
  for (const p of pieces) { L.set(p.L, at); R.set(p.R, at); at += p.L.length + gap; }
  return { L, R };
};
const parts = [];
let t = 0;
for (const name of PARTS) {
  if (!PART[name]) { console.error('voice_play: no part named ' + name + ' (types, phrase, choir)'); process.exit(2); }
  const pieces = await PART[name]();
  for (const p of pieces) {
    let peak = 0;
    for (let i = 0; i < p.L.length; ++i) peak = Math.max(peak, Math.abs(p.L[i]), Math.abs(p.R[i]));
    console.log(`${t.toFixed(1).padStart(6)} s  ${p.label} (peak ${(20 * Math.log10(peak + 1e-12)).toFixed(1)} dBFS)`);
    t += (p.L.length / RATE) + 1.5;
  }
  const whole = join2(pieces, 1.5);
  t += 0.5;
  parts.push(whole);
  if (opt.split) writeFileSync(outAbs.replace(/\.wav$/i, '') + '-' + name + '.wav', wav(whole.L, whole.R).buf);
}
const all = join2(parts, 0.5);
const { buf, clipped } = wav(all.L, all.R);
writeFileSync(outAbs, buf);
console.log(`${basename(outAbs)}: ${(all.L.length / RATE).toFixed(1)} s, ${RATE} Hz, ${BITS} bit stereo${clipped ? `, ${clipped} samples clipped` : ''}`);
