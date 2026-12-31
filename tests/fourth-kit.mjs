// What the Fourth Hand's tests share (fourth-hand.test.mjs, fourth-hand-many.test.mjs): its files run as the page runs them, and the
// machine's own engine with a song in it.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..'), ui = f => join(root, 'ui', f), require = createRequire(import.meta.url);
export const ctx = vm.createContext({ console, setTimeout, clearTimeout, performance, S88L10n: require(ui('lib/l10n/index.js')) });
ctx.window = ctx;
export const run = f => vm.runInContext(readFileSync(ui(f), 'utf8'), ctx, { filename: f });
for (const f of ['model.js', 'os/doc/ops.js', 'os/doc/names.js', 'os/music/automata.js', 'os/doc/sub-life.js', 'os/doc/sub-types.js', 'os/doc/schema.js', 'os/doc/edits.js',
  'os/core/rack-tracks.js', 'os/core/hosts.js', 'os/core/lab-store.js', 'os/core/machine-plate.js', 'os/core/machine-builder.js', 'os/core/host-studios.js'])
  run(f);
export const F = ctx.S88MachineBuilder, H = ctx.S88Hosts, M = ctx.S88, O = ctx.S88Ops, E = ctx.S88Edits;
const dir = process.env.S88_ENGINE_DIR ? resolve(root, process.env.S88_ENGINE_DIR) : ui(''), S88Engine = require(join(dir, 's88engine.js')), wasmBinary = readFileSync(join(dir, 's88engine.wasm'));
export const SR = 48000, N = 128;

export async function engine(song, rate = SR, heapLimit = 0) {
  const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  if (heapLimit) m._s88_heap_top(heapLimit);
  m._s88_init(rate, N);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)), r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return JSON.parse(r); };
  const render = secs => {
    const n = Math.ceil(secs * SR / N), L = new Float32Array(n * N), R = new Float32Array(n * N), at = f => (f() >> 2);
    for (let k = 0; k < n; ++k) { m._s88_process(N); L.set(m.HEAPF32.subarray(at(m._s88_out_left), at(m._s88_out_left) + N), k * N); R.set(m.HEAPF32.subarray(at(m._s88_out_right), at(m._s88_out_right) + N), k * N); }
    return { L, R };
  };
  assert.equal(call('setSong', JSON.stringify(song)), true); call('transport', { mode: 'PATTERN' });
  return { call, render, used: () => m._s88_heap(1), status: () => JSON.parse(m.UTF8ToString(m._s88_status(0))) };
}
export const level = ({ L, R }) => { let s = 0; for (let i = 0; i < L.length; ++i) s += L[i] ** 2 + R[i] ** 2; return 10 * Math.log10(s / (2 * L.length) + 1e-12); };
