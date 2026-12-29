// A recording of a known instrument, for the tests of Model a recording: one of the library's models with some of its settings
// changed, playing single notes with quiet between them. Nothing recorded is in the repository.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url), ui = new URL('../ui/', import.meta.url).pathname;
const fitter = resolve(process.env.S88_FIT_DIR || ui, 's88fit');
const J = require('../ui/fit-job.js'), Fit = require(fitter + '.js'), answers = require('../ui/fit-worker.js'), wasm = readFileSync(fitter + '.wasm');
/** a worker without a thread */
export const port = () => { const ready = Fit({ wasmBinary: wasm }).then(answers); return { ask: async (what, m = {}) => (await ready)[what](m), close() {} }; };
export const catalog = J.catalog(JSON.parse(readFileSync(ui + 'presets/patches.json', 'utf8')));
export function named(name) {
  const entry = catalog.find(m => m.name === name);
  if (!entry) throw new Error('Missing recording model: ' + name);
  return entry;
}

/** { x, at }: the samples at 48 kHz, and where each note was put, in seconds */
export async function record(model, keys, set, gap = 0.5) {
  const R = J.RATE, p = port(), as = { ...model, op: { ...model.op, ...set } }, notes = keys.map(key => ({ key, level: -20, sustained: false, start: 0, end: 2.2 }));
  await p.ask('open', { job: { ...J.job(as, notes, []), dims: [] }, recordings: keys.map(() => new Float32Array(R)) });
  const parts = [];
  for (let i = 0; i < keys.length; ++i) parts.push((await p.ask('hear', { values: [], note: i })).audio);
  const pad = Math.round(gap * R), at = [], x = new Float32Array(parts.reduce((n, a) => n + a.length + pad, pad));
  let n = pad;
  for (const a of parts) { at.push(n / R); x.set(a, n); n += a.length + pad; }
  return { x, at };
}
