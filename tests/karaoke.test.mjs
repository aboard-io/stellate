// Karaoke's pitch tracker and score (ui/video-art.js; roadmap 4.1), over tones made here: no microphone.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = vm.createContext({ window: { S88: { song: {} } }, Float32Array, Math });
vm.runInContext(readFileSync(new URL('../ui/os/music/tuning-line.js', import.meta.url), 'utf8'), ctx);
vm.runInContext(readFileSync(new URL('../ui/video-art.js', import.meta.url), 'utf8'), ctx);
const KA = ctx.window.S88PictureArt.singer();
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const hzOf = m => 440 * Math.pow(2, (m - 69) / 12);
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 - 0.5; };
// a tone: harmonics by their levels (a voice has many, the fundamental not the loudest), vibrato, noise, at a level
const tone = (hz, { rate = 48000, n = 2048, harm = [1], amp = 0.3, noise = 0, vib = 0, phase = 0.3 } = {}) => {
  const b = new Float32Array(n);
  for (let i = 0; i < n; ++i) { const t = i / rate, f = hz * (1 + vib * Math.sin(2 * Math.PI * 5.5 * t)); let v = 0; harm.forEach((h, k) => { v += h * Math.sin(2 * Math.PI * f * (k + 1) * t + phase * (k + 1)); }); b[i] = amp * v + noise * rnd(); }
  return b;
};
const cents = (hz, want) => 1200 * Math.log2(hz / want);

// ---- the tracker
let worst = 0;
for (let m = 38; m <= 83; ++m) { const r = KA.detect(tone(hzOf(m)), 48000); if (!r) { worst = 999; break; } worst = Math.max(worst, Math.abs(cents(r.hz, hzOf(m)))); }
check(worst < 5, 'a sine, every note from D2 to B5: within 5 cents (worst ' + worst.toFixed(2) + ')');
worst = 0;
for (const rate of [44100, 48000, 22050]) for (const m of [40, 52, 57, 64, 69, 76]) { const r = KA.detect(tone(hzOf(m), { rate }), rate); worst = Math.max(worst, r ? Math.abs(cents(r.hz, hzOf(m))) : 999); }
check(worst < 5, 'at 44.1, 48 and 22.05 kHz: within 5 cents (worst ' + worst.toFixed(2) + ')');
worst = 0;
for (const m of [38, 45, 50, 57, 62, 69, 74]) for (const harm of [[1, 0.8, 0.6, 0.4, 0.3], [0.3, 1, 0.7, 0.5], [0.15, 0.4, 1, 0.6, 0.3, 0.2], [1, 0, 0.5, 0, 0.3]]) {
  const r = KA.detect(tone(hzOf(m), { harm, amp: 0.15 }), 48000); worst = Math.max(worst, r ? Math.abs(cents(r.hz, hzOf(m))) : 999); }
check(worst < 8, 'a voice\'s harmonics, the fundamental weak: the note, not its octave or its fifth (worst ' + worst.toFixed(2) + ' cents)');
{ const r = KA.detect(tone(hzOf(57), { harm: [1, 0.6, 0.4], noise: 0.05 }), 48000); check(r && Math.abs(cents(r.hz, hzOf(57))) < 15 && r.clarity > 0.8, 'through some noise: ' + (r ? cents(r.hz, hzOf(57)).toFixed(1) + ' cents, clarity ' + r.clarity.toFixed(2) : 'nothing')); }
{ const r = KA.detect(tone(hzOf(60), { harm: [1, 0.5, 0.3], vib: 0.01 }), 48000); check(r && Math.abs(cents(r.hz, hzOf(60))) < 30, 'with vibrato: near the note (' + (r ? cents(r.hz, hzOf(60)).toFixed(1) : '-') + ' cents)'); }
{ const r = KA.detect(tone(hzOf(60) * Math.pow(2, 30 / 1200), { harm: [1, 0.5] }), 48000); check(r && Math.abs(cents(r.hz, hzOf(60)) - 30) < 4, '30 cents sharp reads 30 cents sharp (' + (r ? cents(r.hz, hzOf(60)).toFixed(1) : '-') + ')'); }
check(KA.detect(new Float32Array(2048), 48000) === null, 'silence: nothing');
check(KA.detect(tone(220, { amp: 0.002 }), 48000) === null, 'too quiet: nothing');
{ const b = new Float32Array(2048); for (let i = 0; i < b.length; ++i) b[i] = rnd(); check(KA.detect(b, 48000) === null, 'noise: nothing'); }
{ const b = tone(220, { amp: 0.3 }); for (let i = 0; i < b.length; ++i) b[i] += 0.4; const r = KA.detect(b, 48000); check(r && Math.abs(cents(r.hz, 220)) < 5, 'a DC offset does not move it'); }
check(KA.detect(new Float32Array(64), 48000) === null && KA.detect(tone(220), 0) === null, 'too short a window, or no rate: nothing');
{ const b = tone(220), t0 = Date.now(); for (let k = 0; k < 30; ++k) KA.detect(b, 48000); const ms = (Date.now() - t0) / 30; check(ms < 12, 'quick enough for every frame: ' + ms.toFixed(2) + ' ms a window'); }

// ---- notes, octaves
check(Math.abs(KA.midi(440) - 69) < 1e-9 && Math.abs(KA.midi(261.6256) - 60) < 1e-3, 'A4 is 69, middle C 60');
check(Math.abs(KA.fold(48.2, 60) - 60.2) < 1e-9 && Math.abs(KA.fold(71.9, 60) - 59.9) < 1e-9 && Math.abs(KA.off(45.5, 69) - 0.5) < 1e-9, 'an octave down or up is the same note; how far off');
check(KA.target([{ start: -40, len: 32, note: 60 }, { start: -8, len: 16, note: 64 }, { start: 8, len: 16, note: 67 }]) === 64 && KA.target([{ start: 4, len: 8, note: 60 }]) === null && KA.target([]) === null, 'the note under now; a rest');

// ---- the score: a singer on the notes an octave down, then a semitone flat, then silent, then in a rest
KA.begin();
const notes = [60, 62, 64, 65];
for (let k = 0; k < 40; ++k) KA.take(k * 33, notes[k % 4], KA.midi(KA.detect(tone(hzOf(notes[k % 4] - 12), { harm: [1, 0.6, 0.3] }), 48000).hz));
check(KA.pct() === 100 && KA.st.total === 40, 'on every note, an octave down: 100');
for (let k = 0; k < 40; ++k) KA.take(1320 + k * 33, 60, KA.midi(KA.detect(tone(hzOf(59)), 48000).hz));
check(KA.pct() === 50 && KA.st.last.hit === false, 'then a semitone flat for as long: 50');
for (let k = 0; k < 20; ++k) KA.take(2640 + k * 33, 60, null);
check(KA.pct() === 40, 'then silent while a note goes by: 40');
for (let k = 0; k < 50; ++k) KA.take(3300 + k * 33, null, 61.3);
check(KA.pct() === 40 && KA.st.total === 100, 'singing in a rest neither gains nor loses');
KA.begin(); check(KA.pct() === 0 && KA.st.trail.length === 0, 'begun again: nothing');
{ KA.take(0, 60, 60.5); KA.take(1, 60, 60.9); check(KA.st.hit === 1, 'within three quarters of a semitone counts; past it does not'); }
{ KA.begin(); for (let k = 0; k < 1000; ++k) KA.take(k * 33, 60, 60); check(KA.st.trail.length <= 400 && KA.st.trail[0].ms >= 999 * 33 - 8000, 'the trail kept short: ' + KA.st.trail.length); }

// ---- the live line: on the chip's pitch bars (now a quarter in from the left, eight seconds a window at 120 BPM)
{ const bars = [{ start: -64, len: 64, note: 60 }, { start: 0, len: 64, note: 67 }], W = 320, H = 200, bpm = 120;
  const trail = [{ ms: 0, m: 60, hit: true }, { ms: 500, m: 48, hit: true }, { ms: 750, m: null, hit: false }, { ms: 1000, m: 67.4, hit: true }, { ms: 1000 - 9000, m: 60, hit: false }];
  const pts = KA.line(bars, trail, 1000, bpm, W, H);
  // (the chip: x0 8, 304 wide, 512 sixteenths across, now 128 in; 120 BPM is 128 sixteenths in 1000 ms)
  check(pts.length === 4 && Math.abs(pts[0].x - (84 - 76)) < 0.01 && Math.abs(pts[3].x - 84) < 0.01, 'a second ago at the band\'s left edge, now on the now line; older, off it: ' + JSON.stringify(pts.map(p => Math.round(p.x))));
  // the bars' rows: lo 60 (y 129), hi 72 (octave at least: 57..69 here, the middle 63 +- 6)
  const yOf = n => 134 - 5 - (n - 57) * 26 / 12;
  check(Math.abs(pts[0].y - yOf(60)) < 0.01 && Math.abs(pts[1].y - yOf(60)) < 0.01, 'a note on its bar\'s row, and the octave below on the same row');
  check(pts[2].gap && !pts[0].gap, 'nothing heard: a gap in the line');
  check(pts[3].y < pts[0].y && pts.every(p => p.gap || (p.y > 98 && p.y < 134)), 'higher is higher, all within the band');
  check(KA.line([], trail, 1000, bpm, W, H).length === 0, 'no bars: no line');
  const wide = KA.line(bars, trail, 1000, bpm, 384, 216); check(wide[0].y === pts[0].y + 16 && Math.abs(wide[3].x - (8 + Math.floor(128 * 368 / 512))) < 0.01, 'WIDE: the band 16 lines down, the wider window'); }
console.log(failures ? failures + ' FAILED' : 'all passed');
process.exit(failures ? 1 : 0);
