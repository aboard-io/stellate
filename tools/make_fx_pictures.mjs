// The pictures of every effect at the settings it starts with, measured in the engine (ui/kit/fx-measure.js), for the
// menus and for a page that has no engine to spare: node tools/make_fx_pictures.mjs writes ui/kit/fx-start.json.
// Run it when an insert, its starting settings or the measuring changes. --times prints how long each took.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url)), require = createRequire(import.meta.url);
globalThis.window = globalThis;
require(root + 'ui/model.js');
const M = globalThis.S88, X = require(root + 'ui/kit/fx-measure.js');

/** an engine in node, as the Worker has one */
export async function engine() {
  const base = resolve(process.env.S88_ENGINE_DIR || root + 'ui', 's88engine');
  const m = await require(base + '.js')({ wasmBinary: readFileSync(base + '.wasm'), print() {}, printErr() {} });
  m._s88_init(44100, 128);
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  return { call(cmd, ...args) { const a = str(cmd), b = str(JSON.stringify(args)); try { return JSON.parse(m.UTF8ToString(m._s88_call(a, b))); } finally { m._free(a); m._free(b); } },
    process(n) { m._s88_process(n); const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2; return [m.HEAPF32.subarray(l, l + n), m.HEAPF32.subarray(r, r + n)]; } };
}
export { M, X };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const e = await engine(), out = {}, wide = v => (Array.isArray(v) ? v.map(wide) : typeof v === 'number' ? Math.round(v * 100) / 100 : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, wide(x)])) : v);
  for (const t of M.INSERT_TYPES) {
    if (t.name === 'OFF' || t.name === 'USER' || t.name === 'AUTO-TALENT') continue;
    const x = M.insert({ type: t.name }), at = performance.now();
    out[t.name] = wide(X.measure(e, { type: t.name, p: x.p, mode: x.mode, mix: 100, steps: x.steps, bpm: 120 }));
    if (process.argv.includes('--times')) console.log(t.name.padEnd(14), out[t.name].kind.padEnd(9), Math.round(performance.now() - at) + ' ms');
  }
  writeFileSync(root + 'ui/kit/fx-start.json', JSON.stringify(out) + '\n');
  console.log(Object.keys(out).length + ' effects measured, ' + Math.round(JSON.stringify(out).length / 1024) + ' KB');
}
