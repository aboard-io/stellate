// WHAT IS HEARD of the room: the song as it is now, in an engine of its own, with no page. An engine is ready in 50 ms and a second of sound
// takes about 20, so each case has a fresh one: nothing rings on from the last.
//   sounds(m, { secs, still, jump })   what is wrong, as holds() says it, and what was measured: { wrong, peak, rms, first, things, ms }
import { banks } from '../banks.mjs';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), SR = 48000, base = resolve(process.env.S88_ENGINE_DIR || fileURLToPath(new URL('../../ui/', import.meta.url)), 's88engine');
let compiled = null;
/** @param {number} [N] @param {unknown} [libraries] */
export async function engine(N = 128, libraries) {
  compiled ||= WebAssembly.compile(readFileSync(base + '.wasm')); const mod = await compiled;
  const e = await require(base + '.js')({ instantiateWasm: (i, ok) => { WebAssembly.instantiate(mod, i).then(x => ok(x, mod)); return {}; }, print() {}, printErr() {} }); e._s88_init(SR, 512);
  if (libraries) banks(e, require(base + '.js'), libraries);
  const text = s => { const n = e.lengthBytesUTF8(s) + 1, p = e._malloc(n); e.stringToUTF8(s, p, n); return p; };
  const call = (cmd, ...args) => { const a = text(cmd), b = text(JSON.stringify(args)), r = e.UTF8ToString(e._s88_call(a, b)); e._free(a); e._free(b); return JSON.parse(r); };
  /** so many seconds: { peak, rms, first: when it is first heard, ms, L, R } */
  const render = (secs, keep = false) => {
    const n = Math.round(secs * SR / N), L = keep ? new Float32Array(n * N) : null, R = keep ? new Float32Array(n * N) : null; let peak = 0, sum = 0, first = -1, bad = false; const t = process.hrtime.bigint();
    for (let k = 0; k < n; ++k) {
      if (k % 40 === 39) e._s88_status(0); // (as the page does, ten times a second. The engine's housekeeping is done when it is asked: a tape that nobody asks after is never heard)
      e._s88_process(N); const l = e._s88_out_left() >> 2, r = e._s88_out_right() >> 2, h = e.HEAPF32;
      for (let i = 0; i < N; ++i) { const a = h[l + i], b = h[r + i], v = Math.max(Math.abs(a), Math.abs(b)); if (!(v < 1e9)) bad = true; if (v > peak) peak = v; if (first < 0 && v > 1e-3) first = (k * N + i) / SR; sum += a * a + b * b; }
      if (keep) { L.set(h.subarray(l, l + N), k * N); R.set(h.subarray(r, r + N), k * N); }
    }
    return { peak: bad ? Infinity : peak, rms: Math.sqrt(sum / (2 * n * N)), first, ms: Number(process.hrtime.bigint() - t) / 1e6, L, R };
  };
  return { call, render, wasm:e, status: () => JSON.parse(e.UTF8ToString(e._s88_status(0))) };
}
export const db = x => 20 * Math.log10(Math.max(1e-9, x));

/** an engine that has the song, from a bar of it
 * @param {{ M: { song: unknown }, w: { S88Hosts: { expand: (s: unknown, b: boolean) => unknown } } }} m
 * @param {{ from?: number, song?: unknown, libraries?: unknown }} [opts]
 */
export async function playing(m, { from = 0, song = m.M.song, libraries } = {}) {
  const e = await engine(128, libraries); if (e.call('setSong', JSON.stringify(m.w.S88Hosts.expand(song, false))) !== true) throw new Error('the engine did not take the song');
  e.call('transport', { mode: 'SONG' }); if (from) e.call('locate', { bar: from }); e.call('play'); return e;
}
const LIMIT = 16; // (24 dB over full: the room's own limit, before the song's mix. tests/table/room.test.mjs holds it to that with every ear open)
const flat = e => (e.status().tabletop?.things || []).map(t => t.slice(3)); // (what each tells the page)
/** how far two of the numbers a thing tells may be from each other. An angle goes round, so nearly 1 is nearly 0 */
const alike = (a, b) => { const d = Math.abs(a - b); return d < Math.max(0.03, Math.abs(a) * 0.03) || Math.abs(d - 1) < 0.03; };

export async function sounds(m, { secs = 1, still = 0, jump = false, heard = false } = {}) {
  const wrong = [], no = (rule, says) => wrong.push({ rule, says }), t0 = Date.now(), e = await playing(m), a = e.render(secs);
  if (a.peak === Infinity) no('finite', 'there is a number in it that is none'); else if (a.peak > LIMIT) no('limit', `its peak is ${a.peak.toFixed(1)}`);
  if (heard && a.first < 0) no('heard', `nothing in ${secs} s`);
  const things = (e.status().tabletop?.things || []).map(t => t[0]);
  if (still) { // (stopped: what is left does not grow, or is far under what was played. A pump's motor runs on)
    e.call('stop'); e.render(still * 0.2); const b = e.render(still * 0.4), c = e.render(still * 0.4); if (c.rms > 1e-3 && c.rms > b.rms * 1.5 && c.rms > a.rms * 0.1) no('dies', `stopped, it is at ${db(b.rms).toFixed(0)} dB and then at ${db(c.rms).toFixed(0)}`);
  }
  if (jump) {
    const bar = 240 / m.M.song.bpm, p = await playing(m); p.render(8 * bar + 0.25); const j = await playing(m, { from: 8 }); j.render(0.25);
    const x = flat(p), y = flat(j), s = m.table(); // (where what goes by the song's clock stands: the first number that it tells. The rest are blows counted for the picture, and what still rings)
    x.forEach((l, i) => { const g = s?.things[i] && m.T.kind(s.things[i].kind).gear; if (g && !alike(l[0], y[i]?.[0] ?? 0)) no('jump', `${s.things[i].kind} stands at ${l[0]}, and after a jump at ${y[i]?.[0]}`); });
  }
  return { wrong, peak: a.peak, rms: a.rms, first: a.first, core: a.ms / secs / 10, things, ms: Date.now() - t0 };
}
