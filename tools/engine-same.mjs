// Is a changed engine the same engine to a song that uses nothing of the change? Six of the library's songs, each played by both
// builds: every sample compared bit for bit, at two block sizes, then the voices that sounded, the memory and the time.
//
//   node tools/engine-same.mjs <folder of the engine before> <folder of the engine after> [seconds]
//
// It says so and stops with 1 when a sample, a voice or a page of memory differs. The time is told, not judged. Each song is
// played PASSES times by both, in turn, and a block costs what its fastest pass did, so what else the machine is doing is left out.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
const require = createRequire(import.meta.url), root = new URL('../', import.meta.url), H = require(new URL('tests/headless.js', root).pathname).boot(); await H.ready;
const [before, after, secs = 12] = process.argv.slice(2); if (!after) { console.error('node tools/engine-same.mjs <before> <after> [seconds]'); process.exit(2); }
const SONGS = ['first-light', 'night-shift', 'acid-jam', 'matrix-room', 'band-afrobeat', 'six-in-a-room'], SR = 48000, PASSES = 4;
const tw = readFileSync(new URL('ui/tables.wav', root)), tj = readFileSync(new URL('ui/tables.json', root), 'utf8');
const builds = await Promise.all([before, after].map(async d => { const base = resolve(d, 's88engine'); return { make: require(base + '.js'), wasm: readFileSync(base + '.wasm') }; }));
const open = async (b, song) => {
  const m = await b.make({ wasmBinary: b.wasm, print() {}, printErr() {} }); m._s88_init(SR, 512);
  const str = x => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
  { const j = str(tj), p = m._malloc(tw.length); m.HEAPU8.set(tw, p); m._s88_load_tables(j, p, tw.length); }
  const call = (c, ...a) => m.UTF8ToString(m._s88_call(str(c), str(JSON.stringify(a)))); if (call('setSong', song, 1) !== 'true') throw new Error('refused'); return { m, call };
};
let wrong = 0; const spent = [0, 0];
for (const id of SONGS) {
  const s = JSON.parse(readFileSync(new URL('ui/songs/' + id + '.json', root), 'utf8')), song = JSON.stringify(window.S88Hosts.expand(s)), said = [];
  for (const block of [128, 512]) {
    const n = Math.floor(secs * SR / block), best = [0, 1].map(() => new Float64Array(n).fill(Infinity)); let off = 0, first = -1, sound = 0, odd = 0, mem = [0, 0];
    for (let pass = 0; pass < PASSES; ++pass) {
      const e = pass % 2 ? [await open(builds[1], song), await open(builds[0], song)].reverse() : [await open(builds[0], song), await open(builds[1], song)]; for (const x of e) x.call('play');
      for (let k = 0; k < n; ++k) {
        for (const i of [(k + pass) % 2, 1 - (k + pass) % 2]) { const t = performance.now(); e[i].m._s88_process(block); best[i][k] = Math.min(best[i][k], performance.now() - t); }
        if (pass) continue;
        const out = e.map(({ m }) => [m._s88_out_left(), m._s88_out_right()].map(p => new Uint32Array(m.HEAPU8.buffer, p, block)));
        for (let c = 0; c < 2; ++c) for (let i = 0; i < block; ++i) if (out[0][c][i] !== out[1][c][i]) { ++off; if (first < 0) first = k * block + i; } else if (out[0][c][i] << 1) ++sound;
        if (k % 32 === 0) { const v = e.map(({ m }) => { const st = JSON.parse(m.UTF8ToString(m._s88_status(0))); if (st.voices === undefined) throw new Error('the engine does not say its voices'); return JSON.stringify(st.voices); }); if (v[0] !== v[1]) ++odd; }
      }
      mem = e.map(({ m }) => m.HEAPU8.length);
    }
    const ms = best.map(l => l.reduce((x, y) => x + y, 0)); ms.forEach((v, i) => { spent[i] += v; }); if (off || odd || mem[0] !== mem[1] || !sound) ++wrong;
    said.push(`${block}: ${off ? off + ' samples differ, from ' + first : sound ? 'the same' : 'SILENT'}${odd ? ', voices differ' : ''}, ${(mem[0] / 1048576).toFixed(0)}${mem[1] === mem[0] ? '' : ' then ' + (mem[1] / 1048576).toFixed(0)} MB, ${ms.map(v => v.toFixed(0)).join(' then ')} ms`);
  }
  console.log(id.padEnd(16) + said.join('   '));
}
console.log(`all of it: ${spent.map(v => v.toFixed(0)).join(' then ')} ms (${((spent[1] / spent[0] - 1) * 100).toFixed(1)}%)`); process.exit(wrong ? 1 : 0);
