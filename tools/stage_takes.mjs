// Songs of ui/spl/lines on the stage of the mixer (docs/BANDSTAND.md), as takes to be listened to: plain, then by each preset, all
// equally loud. What it prints is how loud each was before that, against the plain one.
//   node tools/stage_takes.mjs OUT [samba waltz ...] [--presets=plain,church] [--seconds=18]
//   S88_ENGINE_DIR=DIR  another engine than ui/
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const ROOT = new URL('../', import.meta.url).pathname, RATE = 48000, N = 128;
const require = createRequire(import.meta.url), H = require('../tests/headless').boot(); await H.ready;
const { S88: M, S88App: A, S88C: C, S88Doc: D } = globalThis.window; require('../ui/export-core.js'); const X = globalThis.window.S88Export; await A.oneLine.ready();
const at = (process.env.S88_ENGINE_DIR ? process.cwd() + '/' + process.env.S88_ENGINE_DIR : ROOT + 'ui') + '/s88engine', factory = require(at + '.js'), roms = { program: readFileSync(at + '.wasm') };
export const presets = Object.keys(A.stage.PRESETS);

/** a song's first seconds as each preset has it (plain: with no stage): [L, R] and how loud it is, in LUFS */
export async function* takes(id, list = ['plain', ...presets], seconds = 18) {
  const r = await A.splRun(readFileSync(ROOT + `ui/spl/lines/${id}.spl`, 'utf8')); if (!r.ok) throw new Error(id + ': ' + r.error);
  const song = JSON.stringify(M.song);
  for (const preset of list) {
    D.load(JSON.parse(song)); if (preset !== 'plain') C.exec('stage.preset', { id: preset });
    const eng = await X.openEngine(factory, roms, RATE), n = Math.floor(seconds * RATE / N) * N, L = new Float32Array(n), R = new Float32Array(n);
    eng.call('setSong', JSON.stringify(M.song), 1); eng.call('setMode', 'SONG'); eng.call('play');
    for (let i = 0; i < n; i += N) { const [l, r] = eng.process(N); L.set(l, i); R.set(r, i); }
    yield { preset, L, R, lufs: loudness(L, R) };
  }
}
/** ITU-R BS.1770: K-weighted, 400 ms at a time, what is quiet left out */
export function loudness(...ears) {
  const block = 0.4 * RATE, hop = block / 4, z = [];
  for (const x of ears) {
    const y = new Float64Array(x.length); let a = 0, b = 0, c = 0, d = 0;
    for (let i = 0; i < x.length; ++i) { // (the two filters at 48 kHz, as the recommendation has them)
      const u = 1.53512485958697 * x[i] + a; a = -2.69169618940638 * x[i] + 1.69065929318241 * u + b; b = 1.19839281085285 * x[i] - 0.73248077421585 * u;
      const v = u + c; c = -2 * u + 1.99004745483398 * v + d; d = u - 0.99007225036621 * v; y[i] = v * v;
    }
    for (let k = 0, i = 0; i + block <= y.length; i += hop, ++k) { let e = 0; for (let j = i; j < i + block; ++j) e += y[j]; z[k] = (z[k] || 0) + e / block; }
  }
  const over = floor => { const q = z.filter(e => -0.691 + 10 * Math.log10(e + 1e-30) > floor); return q.length ? -0.691 + 10 * Math.log10(q.reduce((s, e) => s + e, 0) / q.length) : -100; };
  return over(over(-70) - 10);
}
function wav(L, R, gain) {
  const out = Buffer.alloc(44 + L.length * 4); out.write('RIFF', 0); out.writeUInt32LE(36 + L.length * 4, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22);
  out.writeUInt32LE(RATE, 24); out.writeUInt32LE(RATE * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(L.length * 4, 40);
  for (let i = 0; i < L.length; ++i) { const fade = Math.min(1, (L.length - i) / 4800) * gain * 32767; out.writeInt16LE(Math.round(L[i] * fade), 44 + i * 4); out.writeInt16LE(Math.round(R[i] * fade), 46 + i * 4); }
  return out;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), opt = k => args.find(a => a.startsWith(`--${k}=`))?.split('=')[1], [out, ...ids] = args.filter(a => !a.startsWith('--')); if (!out) throw new Error('where to?');
  mkdirSync(out, { recursive: true });
  for (const id of ids.length ? ids : ['samba', 'waltz', 'gamelan']) {
    const all = []; for await (const t of takes(id, opt('presets')?.split(',') || ['plain', ...presets], +(opt('seconds') || 18))) all.push(t);
    // (one loudness for all of a song's takes: -20 LUFS, or as near as the highest peak lets them come)
    const peak = t => t.L.reduce((m, x, i) => Math.max(m, Math.abs(x), Math.abs(t.R[i])), 0), to = Math.min(-20, ...all.map(t => t.lufs + 20 * Math.log10(0.98 / peak(t))));
    for (const t of all) { writeFileSync(`${out}/${id}-${t.preset}.wav`, wav(t.L, t.R, 10 ** ((to - t.lufs) / 20))); console.log(`${id}-${t.preset}`.padEnd(20), t.lufs.toFixed(1), 'LUFS', (t.lufs - all[0].lufs).toFixed(1).padStart(5)); }
  }
  process.exit(0);
}
