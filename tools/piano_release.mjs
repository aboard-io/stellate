// The release and the pedals, measured (docs/PIANO.md 9.12): what the dampers do when a key comes up, the sound of the
// key's return and the felt landing, the sustain pedal's own noise, and the strings' resonance, read the same way from
// the second and third recorded grands and from MODEL GRAND through the shipped engine.
//
//   node tools/piano_release.mjs --third DIR      THIRD GRAND: DIR/Releases/*_rel_<note>_v<d>_*.wav (the key's release,
//                                                 the string still sounding) and DIR/Sustains/*_sus_<note>_v<d>_*.wav.
//                                                 The names are an octave low (C4 is key 72). Dynamics v2 to v4
//   node tools/piano_release.mjs --second DIR     SECOND GRAND: DIR/Samples/rel<1..88>.flac (the key-release noise alone,
//                                                 normalised), pedalD1/2 and pedalU1/2 (the pedal's noise), harmL*, the
//                                                 strings' resonance at key up; the notes <note>v<layer>.flac. Levels
//                                                 against the notes come from the set's own player file (Data/*.txt)
//   node tools/piano_release.mjs --model [--keys 24,36,...] [--vel 40,70,100]   MODEL GRAND, the same measures
//   [--json OUT]
// The recordings are read through ffmpeg, which must be on the path. Nothing of them is written anywhere.
//
// The measures:
// - damper: the key's partials (found in the held note's first second, up to 20 below 5 kHz) tracked through the
//   release (a Hann frame of two periods, at least 30 ms, every 5 ms), their power summed: the time from key up to
//   fall 20 and 40 dB under the first frame. A time is given only where the release's own floor (its last 0.2 s) is
//   10 dB under the mark. And each partial's own time to -20 dB: which survive longest
// - key up: octave bands (63 Hz to 16 kHz) of the 100 ms after key up against the 100 ms before it, dB. In THIRD
//   GRAND "before" is the held take where its partials have fallen to the release's first frame (the hold it was let
//   go after, found by level). The rise in the bands over 2 kHz is the key's return and the felt landing: the
//   strings' own high partials fall at key up
// - noises: the key-release noise and the pedal's, their RMS over their first 0.1 and 0.3 s and their peak, in dB
//   against a note's first-second RMS at the layer named, as the set's player mixes them; and their octave bands
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fft, findPartials, noteStart, track, NOTE } from './piano_measure.mjs';
import presetLibrary from '../ui/library.js';
const { named } = presetLibrary; // (a preset by the name it has or one it had)

const TWO_PI = 2 * Math.PI;
const dbp = p => 10 * Math.log10(Math.max(p, 1e-30));
const BANDS = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const nameOf = k => NAMES[k % 12] + (Math.floor(k / 12) - 1);

// ---- reading ------------------------------------------------------------------------------------------------------
export function decode(path) {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-'], { maxBuffer: 1 << 30 });
  const rate = +execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=sample_rate', '-of', 'csv=p=0', path]).toString().trim();
  const f = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength >> 2), n = f.length >> 1, x = new Float64Array(n);
  for (let i = 0; i < n; ++i) x[i] = 0.5 * (f[2 * i] + f[2 * i + 1]);
  return { x, rate };
}

// ---- measures -----------------------------------------------------------------------------------------------------
// octave bands of x[from, from + len): mean power a band, dB. The window is flat but for 5% tapers at each end (so an
// event at its start counts in full: each event window starts 10 ms before it), over its sum of squares; before the
// start of x counts as silence
export function bands(x, rate, from, len) {
  from = Math.round(from); len = Math.min(Math.round(len), x.length - from);
  const m = 2 ** Math.ceil(Math.log2(Math.max(len, 1024))), re = new Float64Array(m), im = new Float64Array(m), tp = Math.max(1, Math.round(0.05 * len));
  let w2 = 0;
  for (let i = 0; i < len; ++i) { const e = Math.min(i, len - 1 - i), w = e >= tp ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * (e + 0.5) / tp); re[i] = (x[from + i] ?? 0) * w; w2 += w * w; }
  fft(re, im);
  const e = BANDS.map(() => 0), df = rate / m;
  for (let k = 1; k < m >> 1; ++k) {
    const f = k * df, p = 2 * (re[k] * re[k] + im[k] * im[k]) / (w2 * m);
    BANDS.forEach((c, i) => { if (f >= c / Math.SQRT2 && f < c * Math.SQRT2) e[i] += p; });
  }
  return e.map(dbp);
}
const rms = (x, from, len) => { from = Math.max(0, Math.round(from)); const n = Math.min(Math.round(len), x.length - from); let s = 0; for (let i = from; i < from + n; ++i) s += x[i] * x[i]; return dbp(s / Math.max(n, 1)); };
const peak = (x, from = 0, len = Infinity) => { let p = 0; for (let i = Math.max(0, from); i < Math.min(x.length, from + len); ++i) p = Math.max(p, Math.abs(x[i])); return 20 * Math.log10(Math.max(p, 1e-12)); };

// the partials of a held note: frequencies, from its first second
export function partialsOf(x, rate, key) {
  const f0 = 440 * 2 ** ((key - 69) / 12), on = noteStart(x, rate).start;
  const r = findPartials(x, rate, on, f0, { seconds: 1, maxPartials: 20, maxHz: 5000 });
  const fs = r.parts.map(p => p.f);
  return fs.length >= 1 ? { fs, ns: r.parts.map(p => p.n), on } : { fs: [1, 2, 3, 4].map(n => n * f0).filter(f => f < 5000), ns: [1, 2, 3, 4], on };
}
// the partials' summed power through x from `from` (s): { t (s after from), H (dB), each[i] (dB tracks) }
export function harmonic(x, rate, from, fs, f0, seconds) {
  const frame = Math.max(Math.round(0.03 * rate), Math.round(2 * rate / f0)), hop = Math.round(0.005 * rate);
  const at = Math.round(from * rate) + (frame >> 1); // (the first frame starts at `from`)
  const each = fs.map(f => track(x, rate, at, f, frame, hop, 0, seconds));
  const t = each[0].t, H = t.map((_, i) => dbp(each.reduce((s, e) => s + 10 ** (e.level[i] / 10), 0)));
  return { t, H, each, frame };
}
// the first time a track falls `down` dB under its first value (interpolated), or null; floor: its own end
export function fallTime(t, H, down, floor = -Infinity) {
  const ref = H[0], mark = ref - down;
  if (floor > mark - 10) return null;
  for (let i = 1; i < H.length; ++i) if (H[i] < mark) { const u = (H[i - 1] - mark) / (H[i - 1] - H[i]); return t[i - 1] + u * (t[i] - t[i - 1]); }
  return null;
}
// a release: the damper's times, each partial's, the floor
export function release(x, rate, from, fs, ns, f0) {
  const seconds = (x.length / rate) - from - 0.06;
  const h = harmonic(x, rate, from, fs, f0, seconds);
  const tail = h.H.slice(-Math.max(1, Math.round(0.2 / 0.005)));
  const floor = Math.min(...tail);
  const t20 = fallTime(h.t, h.H, 20, floor), t40 = fallTime(h.t, h.H, 40, floor);
  const per = h.each.map((e, i) => ({ n: ns[i], t20: fallTime(e.t, e.level, 20, Math.min(...e.level.slice(-40))), start: e.level[0] - h.H[0] }));
  return { t20, t40, startDb: h.H[0], floorDb: floor, per: per.filter(p => p.start > -30) };
}
const keyUpRise = (before, after) => before.map((b, i) => after[i] - b);
// the 100 ms after key up by band, against the whole held note's power in the 100 ms before (a floor-free view)
const keyUpRe = (before, after) => { const tot = dbp(before.reduce((s, b) => s + 10 ** (b / 10), 0)); return after.map(a => a - tot); };

// ---- THIRD GRAND ----------------------------------------------------------------------------------------------------
function third(dir) {
  const rel = readdirSync(join(dir, 'Releases')).filter(f => /_rel_.*\.wav$/i.test(f));
  const out = [];
  for (const f of rel) {
    const m = /_rel_([A-G]#?-?\d)_v(\d)_/.exec(f);
    if (!m) continue;
    const key = NOTE(m[1]) + 12, dyn = +m[2];
    const susName = readdirSync(join(dir, 'Sustains')).find(s => s.includes(`_sus_${m[1]}_v${dyn}_`));
    if (!susName) continue;
    const r = decode(join(dir, 'Releases', f)), s = decode(join(dir, 'Sustains', susName));
    const f0 = 440 * 2 ** ((key - 69) / 12), { fs, ns, on } = partialsOf(s.x, s.rate, key);
    const rr = release(r.x, r.rate, 0, fs, ns, f0);
    // the hold: where the held take's partials reach the release's first frame
    const hs = harmonic(s.x, s.rate, on / s.rate, fs, f0, s.x.length / s.rate - on / s.rate - 0.1);
    let hold = null;
    for (let i = 0; i < hs.H.length; ++i) if (hs.t[i] > 0.15 && hs.H[i] <= rr.startDb) { hold = hs.t[i]; break; }
    let rise = null, upRe = null;
    if (hold != null) {
      const b = bands(s.x, s.rate, on + (hold - 0.11) * s.rate, 0.1 * s.rate), a = bands(r.x, r.rate, -0.01 * r.rate, 0.11 * r.rate);
      rise = keyUpRise(b, a); upRe = keyUpRe(b, a);
    }
    out.push({ set: 'THIRD', key, dyn, hold, ...rr, rise, upRe, noteRmsDb: rms(s.x, on, s.rate) });
  }
  return out.sort((a, b) => a.key - b.key || a.dyn - b.dyn);
}

// ---- SECOND GRAND ---------------------------------------------------------------------------------------------------
function second(dir) {
  const S = join(dir, 'Samples'), D = join(dir, 'Data');
  const vol = (file, label) => { const t = readFileSync(join(D, file), 'utf8'); const m = new RegExp(`group_label=${label}[\\s\\S]*?volume=(-?[\\d.]+)`).exec(t); return m ? +m[1] : 0; };
  const relVol = vol('hammer.txt', 'rel'), downVol = vol('pedal.txt', 'pedalD'), upVol = vol('pedal.txt', 'pedalU');
  const note = (key, layer) => { // the nearest sampled note (minor thirds from A0)
    const k = 21 + 3 * Math.round((key - 21) / 3), name = nameOf(k);
    const p = join(S, `${name}v${layer}.flac`);
    return existsSync(p) ? { k, ...decode(p) } : null;
  };
  const res = { set: 'SECOND', relVolDb: relVol, pedalDownVolDb: downVol, pedalUpVolDb: upVol, rel: [], pedal: [], harm: [] };
  // the key-release noise: at full velocity, against the note (layer 16) as the player mixes them, 1 s into it
  for (let key = 21; key <= 108; key += 3) {
    const p = join(S, `rel${key - 20}.flac`);
    if (!existsSync(p)) continue;
    const r = decode(p), n = note(key, 16);
    const on = noteStart(n.x, n.rate).start, held = rms(n.x, on + 0.9 * n.rate, 0.1 * n.rate);
    const lvl = rms(r.x, 0, 0.1 * r.rate) + relVol;
    res.rel.push({ key, rms100: lvl, peak: peak(r.x) + relVol, reHeld1s: lvl - held, reNote: lvl - rms(n.x, on, n.rate), bands: bands(r.x, r.rate, -0.01 * r.rate, 0.31 * r.rate).map(b => b + relVol) });
  }
  // the pedal's noise against a mf C4 (layer 8): its first second's RMS and peak
  const c4 = note(60, 8), c4on = noteStart(c4.x, c4.rate).start, c4rms = rms(c4.x, c4on, c4.rate), c4peak = peak(c4.x);
  for (const [name, v] of [['pedalD1', downVol], ['pedalD2', downVol], ['pedalU1', upVol], ['pedalU2', upVol]]) {
    const p = join(S, name + '.flac');
    if (!existsSync(p)) continue;
    const r = decode(p);
    res.pedal.push({ name, seconds: r.x.length / r.rate, rms300: rms(r.x, 0, 0.3 * r.rate) + v, rms300to2000: rms(r.x, 0.3 * r.rate, 1.7 * r.rate) + v, peak: peak(r.x) + v, reC4mfRms: rms(r.x, 0, 0.3 * r.rate) + v - c4rms, reC4mfPeak: peak(r.x) + v - c4peak, bands: bands(r.x, r.rate, -0.01 * r.rate, 0.31 * r.rate).map(b => b + v - c4rms), bandsLate: bands(r.x, r.rate, 0.3 * r.rate, 1.7 * r.rate).map(b => b + v - c4rms) });
  }
  // the strings' resonance at key up (the loud set, -4 dB as played): its level against the note's own at 1 s, its decay
  const harmVol = -4;
  for (const key of [24, 36, 48, 60, 72, 84]) {
    const p = join(S, `harmL${nameOf(key)}.flac`);
    if (!existsSync(p)) continue;
    const r = decode(p), n = note(key, 12), on = noteStart(n.x, n.rate).start;
    const f0 = 440 * 2 ** ((key - 69) / 12), { fs, ns } = partialsOf(n.x, n.rate, key);
    const rr = release(r.x, r.rate, 0, fs, ns, f0);
    res.harm.push({ key, rms300: rms(r.x, 0, 0.3 * r.rate) + harmVol, reHeld1s: rms(r.x, 0, 0.3 * r.rate) + harmVol - rms(n.x, on + 0.9 * n.rate, 0.1 * n.rate), ownPartialsDb: rr.startDb - rms(r.x, 0, 0.05 * r.rate), t20: rr.t20 });
  }
  return res;
}

// ---- MODEL GRAND ------------------------------------------------------------------------------------------------------
let eng = null;
export async function modelEngine(rate = 48000) {
  if (eng) return eng;
  const UI = new URL('../ui/', import.meta.url), read = f => readFileSync(new URL(f, UI));
  const m = await createRequire(import.meta.url)('../ui/s88engine.js')({ wasmBinary: read('s88engine.wasm') });
  m._s88_init(rate, 128);
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); m._s88_call(a, b); m._free(a); m._free(b); };
  const GRAND = named(JSON.parse(read('presets/patches.json')), 'Grand piano, model').patch;
  // a script of events at times (s): [t, 'on', key, vel] | [t, 'off', key] | [t, 'cc', num, value]; seconds long, mono
  const play = (events, seconds, patch = GRAND) => {
    call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0] }] }));
    for (let i = 0; i < 4; ++i) m._s88_process(128);
    const n = Math.ceil(seconds * rate / 128) * 128, x = new Float64Array(n), ev = events.slice().sort((a, b) => a[0] - b[0]);
    let e = 0;
    for (let i = 0; i < n; i += 128) {
      while (e < ev.length && Math.round(ev[e][0] * rate / 128) * 128 <= i) {
        const [, what, a, b] = ev[e++];
        if (what === 'on') m._s88_midi(0, 0x90, a, b); else if (what === 'off') m._s88_midi(0, 0x80, a, 0); else m._s88_midi(0, 0xB0, a, b);
      }
      m._s88_process(128);
      const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2;
      for (let j = 0; j < 128; ++j) x[i + j] = 0.5 * (m.HEAPF32[l + j] + m.HEAPF32[r + j]);
    }
    for (let k = 0; k < 128; ++k) m._s88_midi(0, 0x80, k, 0);
    for (const c of [64, 66, 67]) m._s88_midi(0, 0xB0, c, 0);
    for (let i = 0, z = 0; z < 40 && i < 60 * rate / 128; ++i) { m._s88_process(128); const l = m._s88_out_left() >> 2; let p = 0; for (let j = 0; j < 128; ++j) p = Math.max(p, Math.abs(m.HEAPF32[l + j])); z = p === 0 ? z + 1 : 0; }
    return x;
  };
  eng = { m, call, play, rate, GRAND };
  return eng;
}
export async function modelRelease(key, vel, hold = 1, patch) {
  const { play, rate } = await modelEngine();
  const x = play([[0.05, 'on', key, vel], [0.05 + hold, 'off', key]], hold + 2.2, patch);
  const f0 = 440 * 2 ** ((key - 69) / 12), { fs, ns } = partialsOf(x.subarray(0, Math.round((0.05 + hold) * rate)), rate, key);
  const up = Math.round((0.05 + hold) * rate / 128) * 128 / rate;
  const rr = release(x, rate, up, fs, ns, f0);
  const b = bands(x, rate, (up - 0.11) * rate, 0.1 * rate), a = bands(x, rate, (up - 0.01) * rate, 0.11 * rate);
  return { set: 'MODEL', key, vel, hold, ...rr, rise: keyUpRise(b, a), upRe: keyUpRe(b, a) };
}
export async function modelPedal() {
  const { play, rate } = await modelEngine();
  const d = play([[0.1, 'cc', 64, 127]], 2.5), u = play([[0.05, 'cc', 64, 127], [1.5, 'cc', 64, 0]], 3);
  const c4 = play([[0.05, 'on', 60, 64], [1.2, 'off', 60]], 1.3), c4rms = rms(c4, 0.05 * rate, rate), c4peak = peak(c4);
  const at = s => Math.round(s * rate / 128) * 128;
  const down = { rms300: rms(d, at(0.1), 0.3 * rate), peak: peak(d, at(0.1), 0.3 * rate), bands: bands(d, rate, at(0.1) - 0.01 * rate, 0.31 * rate).map(b => b - c4rms), bandsLate: bands(d, rate, at(0.4), 1.7 * rate).map(b => b - c4rms) };
  const upN = { rms300: rms(u, at(1.5), 0.3 * rate), peak: peak(u, at(1.5), 0.3 * rate), bands: bands(u, rate, at(1.5) - 0.01 * rate, 0.31 * rate).map(b => b - c4rms) };
  return { c4rms, c4peak, down: { ...down, reC4mfRms: down.rms300 - c4rms, reC4mfPeak: down.peak - c4peak }, up: { ...upN, reC4mfRms: upN.rms300 - c4rms, reC4mfPeak: upN.peak - c4peak } };
}

// ---- the command line -------------------------------------------------------------------------------------------------
const f1 = v => v == null ? '  -  ' : v.toFixed(2);
const d1 = v => v == null ? '  -  ' : (v >= 0 ? '+' : '') + v.toFixed(1);
function printRel(rows) {
  console.log('key  name dyn  hold   -20dB  -40dB  start floor  longest(n:t20)          key up by band 63..16k, dB re the held note');
  for (const r of rows) {
    const longest = r.per.filter(p => p.t20 != null).sort((a, b) => b.t20 - a.t20).slice(0, 3).map(p => `${p.n}:${p.t20.toFixed(2)}`).join(' ');
    console.log(`${String(r.key).padStart(3)} ${nameOf(r.key).padEnd(4)} ${String(r.dyn ?? r.vel).padStart(3)} ${f1(r.hold)} ${f1(r.t20)}  ${f1(r.t40)}  ${r.startDb.toFixed(0)} ${r.floorDb.toFixed(0)}  ${longest.padEnd(22)}  ${r.upRe ? r.upRe.map(v => v.toFixed(0).padStart(4)).join('') : ''}`);
  }
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
  const json = {};
  if (opt('--third')) { const r = third(opt('--third')); json.third = r; console.log('THIRD GRAND, releases'); printRel(r); }
  if (opt('--second')) {
    const r = second(opt('--second')); json.second = r;
    console.log(`SECOND GRAND: key-release noise (player level ${r.relVolDb} dB), at full velocity`);
    for (const q of r.rel) console.log(`  ${nameOf(q.key).padEnd(4)} rms 0.1 s ${q.rms100.toFixed(1)} dBFS, ${d1(q.reHeld1s)} dB re the note 1 s in, ${d1(q.reNote)} re its first second; bands ${q.bands.map(b => b.toFixed(0)).join(' ')}`);
    console.log('SECOND GRAND: the pedal (re a mf C4\'s first-second RMS)');
    for (const q of r.pedal) console.log(`  ${q.name} ${q.seconds.toFixed(1)} s: rms 0.3 s ${d1(q.reC4mfRms)} dB, peak re C4 peak ${d1(q.reC4mfPeak)}, 0.3-2 s ${(q.rms300to2000 - q.rms300).toFixed(1)} re its first 0.3 s; bands ${q.bands.map(b => b.toFixed(0)).join(' ')}`);
    console.log('SECOND GRAND: the strings\' resonance at key up');
    for (const q of r.harm) console.log(`  ${nameOf(q.key).padEnd(4)} ${d1(q.reHeld1s)} dB re the note 1 s in; its own partials ${d1(q.ownPartialsDb)} dB of it; -20 dB in ${f1(q.t20)} s`);
  }
  if (args.includes('--model')) {
    const keys = (opt('--keys') ?? '22,24,34,36,46,48,58,60,70,72,82,84,87').split(',').map(Number), vels = (opt('--vel') ?? '45,75,105').split(',').map(Number);
    const rows = [];
    for (const k of keys) for (const v of vels) rows.push(await modelRelease(k, v, +(opt('--hold') ?? 1)));
    json.model = rows;
    console.log('MODEL GRAND, releases (hold 1 s)'); printRel(rows);
    const p = await modelPedal(); json.modelPedal = p;
    console.log(`MODEL GRAND, the pedal: down rms 0.3 s ${d1(p.down.reC4mfRms)} dB re a mf C4, peak ${d1(p.down.reC4mfPeak)}; up ${d1(p.up.reC4mfRms)}, ${d1(p.up.reC4mfPeak)}`);
    console.log(`  down bands ${p.down.bands.map(b => b.toFixed(0)).join(' ')}`);
    console.log(`  down 0.3-2 s ${p.down.bandsLate.map(b => b.toFixed(0)).join(' ')}`);
    console.log(`  up bands   ${p.up.bands.map(b => b.toFixed(0)).join(' ')}`);
  }
  if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify(json, null, 1));
}
