// The browser's engine against the plugin's (ENGINE-REVIEW changes 9 and 10): the same song through the same C API,
// natively (tests/s88rawrender.cpp) and in WebAssembly (ui/s88engine.wasm). They must be bit for bit. They were not
// (-52 to -61 dBFS apart, 2026-12-08): macOS's libm and emscripten's musl differ in the last bit of every
// transcendental function, and arm64 fused multiply-adds that wasm cannot. Now both builds use one maths library
// (musl's, third_party/musl-math, through src/stellate88/Maths.h) and neither fuses (-ffp-contract=off), and every
// demo song renders the same samples in both.
//   node tests/wasm_vs_native.mjs <path to s88rawrender>
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { banks } from './banks.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ui = (/** @type {string} */ f) => join(root, 'ui', f);
const eng = (/** @type {string} */ f) => join(process.env.S88_ENGINE_DIR ? resolve(process.env.S88_ENGINE_DIR) : join(root, 'ui'), f);
const require = createRequire(import.meta.url);
let failures = 0;
const check = (/** @type {boolean} */ ok, /** @type {string} */ what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const native = process.argv[2];
if (!native) throw Error('Pass the path to s88rawrender');
const secs = 8, sr = 48000, block = 128;

const songs = readdirSync(join(root, 'ui', 'songs')).filter(f => f.endsWith('.json') && f !== 'index.json').sort().map(/** @returns {[string, string]} */ f => [f, ui('songs/' + f)])
  .filter(([, p]) => !((JSON.parse(readFileSync(p, 'utf8')).machine || {}).gm)); // (THE GM CARD's song: s88golden and s88gm play it with the card in)
// the microcode (section 49): ACID JAM with the ECHO written in it (ui/micro/echo.json) as a USER insert on every track
{
  const s = JSON.parse(readFileSync(ui('songs/acid-jam.json'), 'utf8'));
  s.micro = [JSON.parse(readFileSync(ui('micro/echo.json'), 'utf8'))];
  s.tracks.forEach((t, i) => { t.inserts = [...(t.inserts || []), { on: 1, type: 'USER', prog: 0, p: [20 + 9 * i, 60, 40, 30], mix: 40 }].slice(-3); });
  const path = join(mkdtempSync(join(tmpdir(), 's88micro-')), 'acid-jam-micro.json');
  writeFileSync(path, JSON.stringify(s));
  songs.push(['acid-jam + USER ECHO (microcode)', path]);
}
// the modelled strings in their wood, and units joined two-way (NET, the eight and the cello): no demo song plays them
{
  const s = JSON.parse(readFileSync(ui('songs/acid-jam.json'), 'utf8')), presets = JSON.parse(readFileSync(ui('presets/patches.json'), 'utf8'));
  const bowed = ['Cello, model', 'String quartet, model', 'Violin, model', 'Double bass, model'].map(n => presets.find(p => p.name === n).patch);
  const net = [0, 1, 2, 3, 4, 5, 6, 8].map(w => ({ name: 'NET', algo: 11, level: 60, ops: [{ type: 'NET', wave: w, level: 100 }] }));
  /** @type {[string, object[]][]} */
  const cases = [['strings in wood', bowed], ['units one to four', net.slice(0, 4)], ['units five to eight, and the cello in wood', net.slice(4)]];
  for (const [label, set] of cases) {
    const q = structuredClone(s); let i = 0;
    for (const t of q.tracks) if (t.patch) t.patch = set[i++ % set.length];
    const path = join(mkdtempSync(join(tmpdir(), 's88strings-')), 'strings.json');
    writeFileSync(path, JSON.stringify(q));
    songs.push([label, path]);
  }
}
// These racks store silent placeholder tables. Compile the MODEL graphs as the
// host does and give both engines exactly the same playable document (1f0330b9a).
const { M } = await import('./hosts-kit.mjs');
for (const entry of songs) {
  if (!['glass-house.json', 'canon-at-the-well.json'].includes(entry[0])) continue;
  const compiled = M.songForEngine(JSON.parse(readFileSync(entry[1], 'utf8')));
  entry[1] = join(mkdtempSync(join(tmpdir(), 's88rack-')), entry[0]);
  writeFileSync(entry[1], compiled);
}
let acid = null;
for (const [song, path] of songs) {
  const nat = new Float32Array(execFileSync(native, [join(root, 'ui'), path, String(secs)], { maxBuffer: 1 << 28 }).buffer.slice(0));
  if (song === 'acid-jam.json') acid = nat;
  if (song.includes('microcode')) { let d = 0; for (let i = 0; i < nat.length; ++i) d = Math.max(d, Math.abs(nat[i] - acid[i])); check(d > 0.01, `${song}: the USER inserts are heard (at most ${d.toFixed(2)} from ACID JAM without them)`); }
  const S88Engine = require(eng('s88engine.js'));
  const m = await S88Engine({ wasmBinary: readFileSync(eng('s88engine.wasm')), print() {}, printErr() {} });
  const str = (/** @type {string} */ s) => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(sr, block);
  banks(m, S88Engine);
  const call = (/** @type {string} */ cmd, /** @type {unknown[]} */ ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); m._s88_call(a, b); m._free(a); m._free(b); };
  call('setSong', readFileSync(path, 'utf8'));
  call('transport', { mode: 'PATTERN' });
  call('play');
  let worst = 0, peak = 0, k = 0, first = -1;
  for (let done = 0; done < secs * sr; done += block) {
    m._s88_process(block);
    const L = m.HEAPF32.subarray(m._s88_out_left() >> 2, (m._s88_out_left() >> 2) + block), R = m.HEAPF32.subarray(m._s88_out_right() >> 2, (m._s88_out_right() >> 2) + block);
    for (let i = 0; i < block; ++i, k += 2) {
      if (first < 0 && (L[i] !== nat[k] || R[i] !== nat[k + 1])) first = k >> 1;
      worst = Math.max(worst, Math.abs(L[i] - nat[k]), Math.abs(R[i] - nat[k + 1]));
      peak = Math.max(peak, Math.abs(nat[k]));
    }
  }
  const db = worst > 0 ? 20 * Math.log10(worst) : -Infinity;
  check((peak > 0.01 || song === 'init.json') && k === nat.length, `${song}: native and wasm both rendered ${secs} s (peak ${peak.toFixed(2)})`);
  check(first < 0, `${song}: the browser's engine bit for bit with the plugin's` + (first < 0 ? '' : ` (first apart at sample ${first}, at worst ${db.toFixed(1)} dBFS)`));
}
process.exit(failures ? 1 : 0);
