// MORTAR to be listened to: two of our own kits, dry and through every preset, eight bars each, as 24 kHz mono in build/listen/mortar.
// With each: how loud it is against the dry kit (LU), and how its lows, middle and top stand against that, once as loud (dB).
//   node tools/listen/mortar.mjs                     (S88_ENGINE_DIR=build/mine: an engine of your own)
//   node tools/listen/mortar.mjs --kits "Boom machine kit:trap" --dry-run      other kits, and nothing written
import { fork } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
const ME = fileURLToPath(import.meta.url), ROOT = fileURLToPath(new URL('../../', import.meta.url)), OUT = ROOT + 'build/listen/mortar/', RATE = 48000, BARS = 8, MOST = 1.5;
const args = process.argv.slice(2), silent = args.includes('--dry-run'), asked = args[args.indexOf('--kits') + 1];
const KITS = (args.includes('--kits') ? asked.split(';') : ['Room kit, model:rock', 'Club machine kit:techno']).map(q => q.split(':'));
const N = (s, n, v = 100) => ({ s, n, l: 1, v }), each = (list, f) => list.flatMap(f), sixteen = [...Array(16).keys()], bars = f => each([...Array(BARS).keys()], b => f(b).map(q => ({ ...q, s: q.s + b * 16 })));
// pads: 0 kick, 1 snare, 2 clap or stick, 3 closed hat, 4 open hat, 5 and 6 toms
const BEATS = {
  rock: [96, b => [N(0, 0, 112), N(6, 0, 84), N(8, 0, 106), N(11, 0, 72), N(4, 1, 112), N(12, 1, 114), N(7, 1, 36), N(15, 1, 42), ...each([...Array(8).keys()], s => N(2 * s, 3, s % 2 ? 66 : 94)), N(14, 4, 78), ...(b % 4 === 3 ? [N(13, 5, 96), N(14, 5, 88), N(15, 6, 100)] : [])]],
  techno: [130, b => [...[0, 4, 8, 12].map(s => N(s, 0, 112)), N(4, 2, 92), N(12, 2, 92), ...sixteen.map(s => N(s, 3, s % 4 === 0 ? 40 : s % 2 ? 54 : 70)), ...[2, 6, 10, 14].map(s => N(s, 4, 88)), ...(b % 2 ? [N(15, 1, 70)] : [])]],
  trap: [70, () => [N(0, 0, 115), N(7, 0, 95), N(10, 0, 105), N(8, 1, 110), N(8, 2, 95), ...sixteen.map(s => N(s, 3, [95, 60, 80, 60][s % 4])), N(14, 4, 80)]],
};
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
for (const f of ['model.js', 'os/core/micro.js', 'os/core/micro-frame.js', 'os/core/spl.js', 'os/core/spl-bands.js', 'os/core/spl-effect.js', 'os/core/micro-ported.js']) (0, eval)(readFileSync(ROOT + 'ui/' + f, 'utf8'));
const sheet = globalThis.S88Effect.sheet(globalThis.S88Micro.NATIVE_FACES?.MORTAR || globalThis.S88Micro.OWN.MORTAR), wants = [['dry', null], ['as it starts', {}], ...sheet.presets.map(p => [p.name, p.values])];
const kits = JSON.parse(readFileSync(ROOT + 'ui/presets/kits.json', 'utf8'));
const sampled = o => o && typeof o === 'object' && (o.type === 'SAMPLE' || Object.values(o).some(sampled));

if (!process.send) {
  for (const [name] of KITS) if (sampled(kits.find(k => k.name === name).kit)) throw new Error(name + ' has sampled pads');
  if (!silent) mkdirSync(OUT, { recursive: true });
  const jobs = KITS.flatMap((_, k) => wants.map((_, w) => [k, w])), got = [], n = Math.min(cpus().length, jobs.length);
  const codes = await Promise.all(Array.from({ length: n }, () => new Promise(done => { const c = fork(ME, args), next = () => { const j = jobs.shift(); if (j) c.send(j); else c.disconnect(); }; c.on('message', m => { if (m.lufs !== undefined) got.push(m); next(); }); c.on('exit', done); })));
  if (codes.some(Boolean)) process.exit(1);
  let far = 0;
  for (const [k, [name]] of KITS.entries()) {
    const mine = got.filter(q => q.k === k).sort((a, b) => a.w - b.w), dry = mine[0], rows = mine.map(q => ({ ...q, by: q.lufs - dry.lufs, bands: q.bands.map((b, i) => b - dry.bands[i] - (q.lufs - dry.lufs)), crest: q.peak - q.lufs - dry.peak + dry.lufs }));
    console.log(`\n${name}: dry ${dry.lufs.toFixed(1)} LUFS, peak ${dry.peak.toFixed(1)} dB\n${''.padEnd(22)}   LU    lows middle    top  peaks   most like`);
    const apart = (a, b) => Math.hypot(...a.bands.map((v, i) => v - b.bands[i]), a.crest - b.crest, (a.tail - b.tail) / 2);
    for (const q of rows) { const near = rows.filter(z => z !== q).sort((a, b) => apart(q, a) - apart(q, b))[0], off = Math.abs(q.by) > MOST; far += off;
      console.log(`${wants[q.w][0].padEnd(22)} ${q.by.toFixed(1).padStart(5)}${off ? '!' : ' '} ${q.bands.map(v => v.toFixed(1).padStart(6)).join(' ')} ${q.crest.toFixed(1).padStart(6)}   ${wants[near.w][0]} ${apart(q, near).toFixed(1)}`); }
  }
  console.log(far ? `\n${far} are more than ${MOST} LU from the dry kit` : `\nevery one within ${MOST} LU of the dry kit`); process.exit(0);
}

// ---- one sound
const offline = require('../spl-engine.js');
const flat = { limiter: 0, comp: 0, monoBass: 0, dither: 0, glue: 0, tape: 0, consoleOn: 0 };
const biquad = (x, [b0, b1, b2, a1, a2]) => { const y = new Float64Array(x.length); let p = 0, q = 0, r = 0, s = 0; for (let i = 0; i < x.length; ++i) { const v = b0 * x[i] + b1 * p + b2 * q - a1 * r - a2 * s; q = p; p = x[i]; s = r; r = v; y[i] = v; } return y; };
const cook = (kind, hz) => { const w = 2 * Math.PI * hz / RATE, c = Math.cos(w), a = Math.sin(w) / Math.SQRT2, n = 1 + a, k = kind === 'low' ? (1 - c) / 2 : (1 + c) / 2, m = kind === 'low' ? 2 * k : -2 * k; return [k / n, m / n, k / n, -2 * c / n, (1 - a) / n]; };
const mean = x => 10 * Math.log10(x.reduce((a, v) => a + v * v, 0) / x.length + 1e-12);
/** loudness with its gates (ITU-R BS.1770), of one side heard as two */
function lufs(x) {
  const y = biquad(biquad(x, [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585]), [1, -2, 1, -1.99004745483398, 0.99007225036621]), p = [];
  for (let i = 0; i + 19200 <= y.length; i += 4800) { let s = 0; for (let j = 0; j < 19200; ++j) s += y[i + j] ** 2; p.push(2 * s / 19200); }
  const of = q => -0.691 + 10 * Math.log10(q.reduce((a, b) => a + b, 0) / q.length), first = p.filter(v => of([v]) > -70), gate = of(first) - 10; return of(first.filter(v => of([v]) > gate));
}
const TAPS = Array.from({ length: 63 }, (_, i) => { const x = i - 31, w = 0.42 + 0.5 * Math.cos(Math.PI * x / 32) + 0.08 * Math.cos(2 * Math.PI * x / 32); return w * (x ? Math.sin(2 * Math.PI * x * 11000 / RATE) / (Math.PI * x) : 2 * 11000 / RATE); });
function wav(file, x) {
  const n = x.length >> 1, out = Buffer.alloc(44 + n * 2);
  out.write('RIFF', 0); out.writeUInt32LE(36 + n * 2, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(RATE / 2, 24); out.writeUInt32LE(RATE, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; ++i) { let v = 0; for (let k = 0; k < 63; ++k) v += TAPS[k] * (x[i * 2 + k - 31] || 0); out.writeInt16LE(Math.round(32767 * Math.max(-1, Math.min(1, v))), 44 + 2 * i); }
  writeFileSync(file, out);
}
const file = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
process.on('message', async ([k, w]) => {
  const [name, beat] = KITS[k], [bpm, f] = BEATS[beat], [preset, values] = wants[w], n = Math.ceil(BARS * 240 / bpm * RATE / 128) * 128, x = new Float32Array(n);
  const p = values && sheet.params.map((q, i) => values[i] ?? q.def), track = { name: 'Kit', mode: 3, level: 100, pan: 0, sends: [], inserts: values ? [{ type: 'MORTAR', on: 1, mix: 100, p }] : [], kit: structuredClone(kits.find(q => q.name === name).kit), patterns: [{ name: 'A', len: BARS * 16, notes: bars(f) }] };
  const e = await offline(RATE); e.call('setSong', JSON.stringify({ v: 5, name: 'L', bpm, seed: 7, key: 9, scale: 'MINOR', master: 100, mix: flat, tracks: [track], scenes: [{ id: 's', name: 'S', pats: [0] }], sections: [{ scene: 's', bars: BARS }] }));
  e.call('transport', { mode: 'SONG' }); e.call('locate', 0); e.call('play');
  for (let t = 0; t < n; t += 128) { const [L, R] = e.process(128); for (let i = 0; i < 128; ++i) x[t + i] = (L[i] + R[i]) / 2; }
  const low = biquad(x, cook('low', 120)), top = biquad(x, cook('high', 5000)), mid = biquad(biquad(x, cook('high', 120)), cook('low', 5000));
  let quiet = []; for (let i = 0; i + 960 <= n; i += 960) quiet.push(mean(x.subarray(i, i + 960))); quiet.sort((a, b) => a - b);
  let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
  if (!silent) wav(`${OUT}${file(name)}-${String(w).padStart(2, '0')}-${file(preset)}.wav`, x);
  process.send({ k, w, lufs: lufs(x), peak: 20 * Math.log10(peak), bands: [low, mid, top].map(mean), tail: quiet[quiet.length >> 2] });
});
process.send({ ready: 1 });
