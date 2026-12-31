// THE STUDIOS (docs/ROADMAP.md 1b; ui/os/app/studios.js, ui/spl/libraries/studios.spl, ui/spl/studios/*.spl): each tool does
// what it claims, and each card's piece, run as SPL from an empty machine, is heard. The tools that are all microcode
// are run by the core's interpreter (S88Micro.machine, held to the engine's by tests/voice.test.mjs and s88micro) on a
// sound made here; the ones that call a native block, the varispeed keyboard, the splice and the pieces are played by
// the browser's engine (ui/s88engine.wasm), the screen booted headless as tools/spl.js boots it.
//   node tests/studios.test.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { banks } from './banks.mjs';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), ui = f => join(root, 'ui', f);
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const H = require('./headless.js').boot(); await H.ready;
const A = window.S88App, C = window.S88C, M = H.M, U = H.U, MC = window.S88Micro, Spl = window.S88Spl;
const sr = 48000;

// ---------------------------------------------------------------- measuring
const sine = (hz, secs, amp = 0.5) => Float32Array.from({ length: Math.round(secs * sr) }, (_, i) => amp * Math.sin(2 * Math.PI * hz * i / sr));
const rms = (x, from = 0, to = x.length) => { let e = 0; for (let i = from; i < to; ++i) e += x[i] * x[i]; return Math.sqrt(e / Math.max(1, to - from)); };
/** how much of x is at hz (a Goertzel filter's amplitude) */
const at = (x, hz, from = 0, to = x.length) => { const w = 2 * Math.PI * hz / sr, c = 2 * Math.cos(w); let s1 = 0, s2 = 0; for (let i = from; i < to; ++i) { const s = x[i] + c * s1 - s2; s2 = s1; s1 = s; } return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - c * s1 * s2)) * 2 / (to - from); };
/** the lowest and highest pitch x passes through: from the time between its upward zero crossings */
const pitches = (x, from, to) => { let last = -1, lo = 1e9, hi = 0; for (let i = from + 1; i < to; ++i) if (x[i - 1] < 0 && x[i] >= 0) { const t = i - 1 + x[i - 1] / (x[i - 1] - x[i]); if (last >= 0) { const f = sr / (t - last); lo = Math.min(lo, f); hi = Math.max(hi, f); } last = t; } return [lo, hi]; };
/** the loudest pitch in x[from, from + n) (n a power of two), by a Fourier transform */
const loudest = (x, from, n) => {
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < n; ++i) re[i] = (x[from + i] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));
  for (let i = 1, j = 0; i < n; ++i) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) { const w = -2 * Math.PI / len; for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; ++k) { const cr = Math.cos(w * k), ci = Math.sin(w * k), a = i + k, b = a + len / 2, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; } }
  let best = 1, bm = 0; for (let k = 2; k < n / 2 - 1; ++k) { const m = re[k] * re[k] + im[k] * im[k]; if (m > bm) { bm = m; best = k; } }
  const mag = k => Math.sqrt(re[k] * re[k] + im[k] * im[k]), a = mag(best - 1), b = mag(best), c = mag(best + 1);
  return (best + 0.5 * (a - c) / (a - 2 * b + c)) * sr / n;
};
/** how bright x is: its changes sample to sample against its size */
const bright = (x, from = 0) => { let d = 0, e = 0; for (let i = from + 1; i < x.length; ++i) { d += (x[i] - x[i - 1]) ** 2; e += x[i] * x[i]; } return Math.sqrt(d / Math.max(1e-12, e)); };

// ---------------------------------------------------------------- the tools, by the core's interpreter
const toolNamed = name => { for (const c of A.STUDIOS) for (const f of c.tools) if (f.name === name) return f; throw new Error('no tool ' + name); };
const play = (name, knobs, inL, inR = inL) => { const c = MC.compile(A.studioGraph(toolNamed(name)), name); if (!c.ok) throw new Error(name + ': ' + c.error); return MC.machine(c.prog, sr).run(inL, inR, knobs, 120, 0, 0); };
// (over the chip's budget is refused by the compile. The bound of 400 here went with the prices: TAPE's was timed again in
// e344ac72f, so GENERATION LOSS, three of them, is 544)
for (const c of A.STUDIOS) for (const f of c.tools) { const r = MC.compile(A.studioGraph(f), f.name); check(r.ok && r.cost > 0 && f.tip.length <= 80, c.name + ': ' + f.name + ' compiles, ' + r.cost + ' cycles a sample' + (r.ok ? '' : ' (' + r.error + ')')); }
{ // TAPE LOOP: a click comes back from each of the four heads, a quarter of the loop apart, then again as the last is recorded
  const click = new Float32Array(sr * 2); click[0] = 1;
  const len = 0.08 * Math.pow(1.5 / 0.08, 0.5), q = Math.round(len / 4 * sr);
  const once = play('TAPE LOOP', [50, 0, 100, 100], click), near = (x, i) => { let m = 0; for (let k = i - 3; k <= i + 3; ++k) m = Math.max(m, Math.abs(x[k])); return m; };
  check(near(once.L, q) > 0.3 && near(once.R, 2 * q) > 0.3 && near(once.L, 3 * q) > 0.3 && near(once.R, 4 * q) > 0.3 && rms(once.L, 4 * q + 200) < 1e-4,
    'TAPE LOOP: a click heard at each of four heads, ' + (len / 4 * 1000).toFixed(0) + ' ms apart, left right left right; AGAIN at 0, once round only');
  const again = play('TAPE LOOP', [50, 70, 100, 100], click);
  const round = k => rms(again.L, k * q - 100, k * q + 400);
  check(round(5) > 0.005 && round(9) > 0.002 && round(13) > 0.001 && round(9) < round(5) && round(13) < round(9), 'TAPE LOOP: AGAIN up, the last head is recorded again: round a second and a third time, each quieter');
}
{ // WOW AND FLUTTER: a steady tone is steady with both at 0, and wanders with WOW up
  const tone = sine(1000, 3), still = pitches(play('WOW AND FLUTTER', [0, 0, 50, 50], tone).L, sr, 3 * sr), wow = pitches(play('WOW AND FLUTTER', [100, 0, 50, 50], tone).L, sr, 3 * sr), fl = pitches(play('WOW AND FLUTTER', [0, 100, 50, 50], tone).L, sr, 3 * sr);
  check(still[1] - still[0] < 0.5 && wow[1] - wow[0] > 20 && wow[0] < 990 && wow[1] > 1010, 'WOW AND FLUTTER: 1 kHz stays 1 kHz at rest (' + still.map(v => v.toFixed(1)).join(' to ') + '), and wanders with WOW up (' + wow.map(v => v.toFixed(0)).join(' to ') + ' Hz)');
  check(fl[1] - fl[0] > 4 && fl[1] - fl[0] < wow[1] - wow[0], 'WOW AND FLUTTER: FLUTTER alone shakes it less and faster (' + fl.map(v => v.toFixed(0)).join(' to ') + ' Hz)');
}
{ // GRAIN CLOUD: the grains' pitch is how fast the heads cross the tape
  const tone = sine(440, 3), g = k => play('GRAIN CLOUD', [40, k, 0, 0], tone).L;
  const down = g(0), same = g(50), up = g(100);
  // (a grain is a burst: its pitch is a cluster of lines a grain's rate apart, so the loudest of them is asked for)
  const fd = loudest(down, sr, 32768), fs = loudest(same, sr, 32768), fu = loudest(up, sr, 32768);
  check(fd > 200 && fd < 240 && rms(down, sr) > 0.15, 'GRAIN CLOUD: PITCH at the bottom, 440 Hz comes back as grains an octave down (loudest at ' + fd.toFixed(0) + ' Hz)');
  check(Math.abs(fs - 440) < 2 && at(same, 440, sr) > 0.3, 'GRAIN CLOUD: PITCH in the middle, as it went in (' + fs.toFixed(0) + ' Hz)');
  check(fu > 850 && fu < 910 && rms(up, sr) > 0.15, 'GRAIN CLOUD: PITCH at the top, an octave up (loudest at ' + fu.toFixed(0) + ' Hz)');
  const click = new Float32Array(sr * 3); click[0] = 1;
  const near = play('GRAIN CLOUD', [0, 50, 0, 0], click).L, far = play('GRAIN CLOUD', [0, 50, 100, 0], click).L, first = x => x.findIndex(v => Math.abs(v) > 0.05);
  check(first(near) >= 0 && first(near) < 0.05 * sr && first(far) > 1.4 * sr, 'GRAIN CLOUD: POSITION is how far back the grains are taken (a click after ' + (first(near) / sr * 1000).toFixed(0) + ' ms, or ' + (first(far) / sr).toFixed(2) + ' s)');
  const burst = new Float32Array(sr * 2); for (let i = 0; i < 0.03 * sr; ++i) burst[i] = 0.6 * Math.sin(i * 0.9);
  const both = r => r.L.map((v, i) => v + r.R[i]), scat = both(play('GRAIN CLOUD', [0, 50, 0, 100], burst)), tight = both(play('GRAIN CLOUD', [0, 50, 0, 0], burst));
  const times = x => { let n = 0, lastAt = -1e9; x.forEach((v, i) => { if (Math.abs(v) > 0.03) { if (i - lastAt > 0.06 * sr) ++n; lastAt = i; } }); return n; };
  check(times(tight) === 1 && times(scat) === 4, 'GRAIN CLOUD: SPRAY scatters the four heads in time (a 30 ms burst heard ' + times(tight) + ' time without it, ' + times(scat) + ' with)');
}

// ---------------------------------------------------------------- through the engine
const S88Engine = require(ui('s88engine.js')), block = 128;
/** the song the screen holds now, with the takes its clips play */
const held = async () => ({ song: JSON.parse(JSON.stringify(M.song)), media: M.audioOut ? await M.audioOut(window.S88L.mediaOf(M.song)) : [] });
/** played from the top for secs: the left channel */
async function render({ song, media }, secs, mode = 'SONG', right = new Float32Array(0)) {
  const m = await S88Engine({ wasmBinary: readFileSync(ui('s88engine.wasm')), print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(sr, block); banks(m, S88Engine);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); try { return JSON.parse(m.UTF8ToString(m._s88_call(a, b))); } finally { m._free(a); m._free(b); } };
  const s = JSON.parse(JSON.stringify(song)), map = {};
  for (const t of media || []) { let id = 0; for (const [m, pcm] of M.mediaPuts(t)) id = call('audioPut', id, m, pcm); if (id > 0) map[t.id] = id; }
  window.S88L.remapMedia(s, map);
  call('setSong', JSON.stringify(s)); call('transport', { mode }); call('play');
  const n = Math.floor(secs * sr / block) * block, out = new Float32Array(n);
  for (let d = 0; d < n; d += block) {
    m._s88_process(block);
    const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2;
    out.set(m.HEAPF32.subarray(l, l + block), d);
    if (right.length) right.set(m.HEAPF32.subarray(r, r + block), d);
  }
  return out;
}
/** a script run from an empty machine, as RUN runs it */
const run = async src => { await C.exec('song.init', {}, { confirmed: true }); H.frames(1); const r = await Spl.run(src, A.splHost); if (!r.ok) throw new Error('line ' + r.line + ': ' + r.error); H.frames(1); return r; };

// ---- the varispeed keyboard: an octave down is half the speed (half the pitch, twice as long); backwards is backwards
{
  const one = key => 'use "studios"\nsong.bpm value=120\nstage(1, 2)\nrecording(0, "BELL", "HAND BELL", 100, 300)\nscore("ONE", 32, [[0, ' + key + ', 30, 110]])\n';
  await run(one(60)); const asIs = await render(await held(), 3);
  await run(one(48)); const half = await render(await held(), 3);
  const f1 = loudest(asIs, 2400, 8192), f2 = loudest(half, 4800, 16384);
  check(rms(asIs) > 0.01 && Math.abs(f1 / f2 - 2) < 0.02, 'the varispeed keyboard: the bell an octave down is the tape at half speed (' + f1.toFixed(1) + ' Hz, then ' + f2.toFixed(1) + ')');
  const dies = (x, a, b) => rms(x, a, b);
  check(dies(half, sr, 1.5 * sr) / dies(half, 0.1 * sr, 0.6 * sr) > 1.5 * dies(asIs, sr, 1.5 * sr) / dies(asIs, 0.1 * sr, 0.6 * sr), 'the varispeed keyboard: and it rings longer at half speed');
  await run(one(60) + 'backwards(0, 1)\n'); const back = await render(await held(), 3);
  const centre = x => { let e = 0, t = 0; for (let i = 0; i < 2 * sr; ++i) { e += x[i] * x[i]; t += i * x[i] * x[i]; } return t / Math.max(1e-12, e) / sr; };
  check(rms(back) > 0.003 && centre(back) > centre(asIs) + 0.3, 'reverse: the bell backwards swells to its strike (its weight ' + centre(asIs).toFixed(2) + ' s in forwards, ' + centre(back).toFixed(2) + ' s backwards)');
}
// ---- the cards' keyboards (studio.keys, spec 56.3): VARISPEED as the script's recording() was; GRAINS at the keys' pitch
{
  const one = (name, group, key) => 'use "studios"\nsong.bpm value=120\nstage(1, 2)\nkeyboard(0, "' + name + '", "' + group + '")\nscore("ONE", 32, [[0, ' + key + ', 30, 110]])\n';
  await run(one('VARISPEED', 'HAND BELL', 60)); const v1 = await render(await held(), 3);
  await run(one('VARISPEED', 'HAND BELL', 48)); const v2 = await render(await held(), 3);
  const f1 = loudest(v1, 2400, 8192), f2 = loudest(v2, 4800, 16384);
  check(rms(v1) > 0.01 && Math.abs(f1 / f2 - 2) < 0.02, 'VARISPEED, one pick: the bell an octave down is the tape at half speed (' + f1.toFixed(1) + ' Hz, then ' + f2.toFixed(1) + ')');
  await run(one('GRAINS', 'CHOIR AAH', 60)); const g1 = await render(await held(), 3);
  await run(one('GRAINS', 'CHOIR AAH', 72)); const g2 = await render(await held(), 3);
  // (a choir's loudest partial is a formant's, so not the key's: what is at the key's fundamental is looked at instead.
  // C4's grains have it; C5's, an octave up, have nothing there and have it at 523 Hz)
  const band = (x, hz) => Math.max(...[-8, -4, 0, 4, 8].map(c => at(x, hz * Math.pow(2, c / 1200), sr / 2, 2 * sr)));
  const c4 = band(g1, 261.63), c4up = band(g2, 261.63), c5 = band(g2, 523.25);
  check(rms(g1, sr / 2, 2 * sr) > 0.01 && c4 > 0.0008 && c4up < c4 * 0.15 && c5 > c4up * 4, 'GRAINS, one pick: the choir as grains at the key\'s pitch: at C4, ' + c4.toFixed(4) + ' at 261.6 Hz; at C5, ' + c4up.toFixed(4) + ' there and ' + c5.toFixed(4) + ' at 523.3');
  // SPRAY by the note's dice: the same song plays the same grains twice
  const g3 = await render(await held(), 3); let same = true; for (let i = 0; i < g2.length; ++i) if (g2[i] !== g3[i]) { same = false; break; }
  check(same, 'GRAINS: the same song, the same grains, sample for sample');
}
// ---- the machine's own blocks inside the tools: a copy of a copy of a copy is duller; the chamber rings after the sound
{
  const base = 'use "studios"\nsong.bpm value=120\nstage(1, 2)\nrecording(0, "NOISE", "APPLAUSE", 100, 50)\nscore("ONE", 32, [[0, 60, 8, 110]])\n';
  await run(base); const plain = await render(await held(), 2);
  await run(readFileSync(ui('spl/studios/tape-study.spl'), 'utf8'));
  const original = (await held()).song.micro[1];
  check(original.name === 'GENERATION LOSS', 'Tape Study keeps the original copy circuit');
  await run(base + 'tool(0, "GENERATION LOSS", [40, 20, 0, 0])\n');
  const reference = await held(), right = new Float32Array(2 * sr);
  const lost = await render(reference, 2, 'SONG', right);
  reference.song.micro[0] = original;
  const oldRight = new Float32Array(right.length);
  const old = await render(reference, 2, 'SONG', oldRight);
  check(old.every((x, i) => x === lost[i] && oldRight[i] === right[i]),
    'zero HISS matches both channels of the original circuit exactly');
  check(rms(lost, 0, sr / 2) > 0.003 && bright(lost.subarray(0, sr / 2)) < bright(plain.subarray(0, sr / 2)) * 0.7, 'GENERATION LOSS: three copies down, the applause is duller (' + bright(lost.subarray(0, sr / 2)).toFixed(2) + ' against ' + bright(plain.subarray(0, sr / 2)).toFixed(2) + ')');
  await run(base + 'tool(0, "GENERATION LOSS", [40, 20, 100, 0])\n'); const other = new Float32Array(2 * sr);
  const hissy = await render(await held(), 2, 'SONG', other);
  const side = hissy.map((x, i) => x - (other[i] ?? NaN));
  check(rms(side, 1.5 * sr) > 1e-5, 'HISS differs between the channels');
  check(rms(hissy, 1.5 * sr) > rms(lost, 1.5 * sr) * 2 + 1e-5, 'GENERATION LOSS: HISS up, the tape is heard when the sound has stopped');
  for (const room of ['ECHO CHAMBER', 'PLATE']) { await run(base + 'tool(0, "' + room + '", [70, 30, 70, 60])\n'); const wet = await render(await held(), 2);
    check(rms(wet, 1.2 * sr, 1.6 * sr) > rms(plain, 1.2 * sr, 1.6 * sr) * 4 + 1e-4, room + ': it rings on after the sound has stopped'); }
}
// ---- the razor blade: a cut is not heard; a splice butts the next clip on, overlapped by its angle
{
  const top = 'use "studios"\nsong.bpm value=120\nstage(1, 2)\ntrack.select track=0\ntrack.mode mode=3\ntrack.level track=0 value=100\naudio.sample group="GONG"\n';
  await run(top); const whole = await render(await held(), 2.5);
  await run(top + 'audio.select from=8000 to=10000\naudio.split\n'); const cut = await render(await held(), 2.5), cl = M.song.tracks[0].clips;
  let d = 0; for (let i = 0; i < whole.length; ++i) d = Math.max(d, Math.abs(whole[i] - cut[i]));
  check(rms(whole) > 0.01 && cl.length === 2 && cl[0].len === 8000 && cl[1].from === 8000 && d < 1e-4, 'the cut: the gong on tape cut in two plays as it did uncut (apart by ' + d.toExponential(1) + ' at most)');
  await C.exec('audio.clip', { k: 0 }); await C.exec('audio.angle', { value: 50 }); await C.exec('audio.join', {}); H.frames(1);
  const j = M.song.tracks[0].clips, rate = M.takes.find(t => t.id === j[0].media).rate, n = Math.round(0.05 * rate), stepsOf = fr => fr / rate / (60 / 120 / 4);
  check(j[0].fadeOut === n && j[1].fadeIn === n && Math.abs(j[1].at - stepsOf(8000 - n)) < 1e-6, 'the splice: the next clip butted on ' + n + ' frames early, the one fading out as the other fades in');
  const joined = await render(await held(), 2.5); let click = 0; const k0 = Math.round((8000 - n) / rate * sr); for (let i = k0 - 200; i < k0 + n + 400; ++i) click = Math.max(click, Math.abs(joined[i] - joined[i - 1]));
  let usual = 0; for (let i = 2000; i < 20000; ++i) usual = Math.max(usual, Math.abs(whole[i] - whole[i - 1]));
  check(rms(joined) > 0.01 && click < usual * 1.5, 'the splice: no click across the join');
}
// ---- the pieces: each card's script, from an empty machine, heard
for (const card of A.STUDIOS) for (const p of card.pieces) {
  const r = await run(readFileSync(ui('spl/studios/' + p.file + '.spl'), 'utf8')), x = await render(await held(), 8);
  let peak = 0, ok = true; for (const v of x) { if (!Number.isFinite(v)) ok = false; peak = Math.max(peak, Math.abs(v)); }
  const errs = M.song.micro ? M.song.micro.filter(q => q.error).map(q => q.name + ': ' + q.error) : [];
  check(ok && rms(x) > 0.004 && peak < 1.2 && !errs.length && window.S88Schema.validate(M.song).length === 0 && p.about.length <= 80,
    card.name + ': ' + p.name + ' (' + p.file + '.spl, ' + r.cmds + ' commands) is heard: ' + (20 * Math.log10(rms(x) + 1e-12)).toFixed(1) + ' dB, peak ' + peak.toFixed(2) + (errs.length ? ' ' + errs.join('; ') : ''));
}
check(H.errors.length === 0, 'no errors on the screen' + (H.errors.length ? ': ' + H.errors.slice(0, 3).join(' | ') : ''));
process.exit(failures ? 1 : 0);
