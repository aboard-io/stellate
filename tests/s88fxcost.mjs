// The DSP-88's effects' CPU in WebAssembly (ui/s88engine.wasm, as the browser runs it), to set beside their prices
// (docs/STELLATE88.md 22.8; Model.cpp FX_COST, INS_COST): one track holding a chord, each send effect alone in slot A (the
// track sending to it), each insert alone on the track, and the big chains of ui/presets/chains.json; 6 s each, block
// 128, best of 3, as % of one core over the same song with nothing on. Prints "M cpu.wasm.fx.<name> <pct>".
//   node tests/s88fxcost.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
/** @param {string} f */
const ui = f => join(root, 'ui', f);
const require = createRequire(import.meta.url);
const S88Engine = require(ui('s88engine.js'));
const wasmBinary = readFileSync(ui('s88engine.wasm'));
const libJson = readFileSync(ui('samples.json'), 'utf8'), libBytes = readFileSync(ui('samples.wav'));
const tw = readFileSync(ui('tables.wav')), tjs = readFileSync(ui('tables.json'), 'utf8');
const sr = 48000, block = 128, secs = 6;
/** @param {string} f */
const J = f => JSON.parse(readFileSync(ui('presets/' + f), 'utf8'));
const patches = J('patches.json'), kits = J('kits.json'), inserts = J('inserts.json'), fxs = J('fx.json'), chains = J('chains.json');
const byName = (l, n) => l.find(x => x.name.toUpperCase() === n.toUpperCase()) || l.find(x => x.name.toUpperCase().includes(n.toUpperCase())) || l[0];

const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
m._s88_init(sr, block);
{ const pj = str(libJson), pb = m._malloc(libBytes.length); m.HEAPU8.set(libBytes, pb); m._s88_load_library(pj, pb, libBytes.length); m._free(pj); m._free(pb); }
{ const pj = str(tjs), pb = m._malloc(tw.length); m.HEAPU8.set(tw, pb); m._s88_load_tables(pj, pb, tw.length); m._free(pj); m._free(pb); }
const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); const r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return JSON.parse(r); };
const OFF = { type: 'OFF', p: [50, 50, 50, 50], ret: 0 };
const { buildReturns } = require(ui('os/doc/sends-to-buses.js'));
const song = (o) => JSON.stringify(buildReturns(Object.assign({ v: 5, name: 'COST', bpm: 100, key: 0, scale: 'MINOR', master: 85, seed: 1,
  tracks: [Object.assign({ name: 'T', mode: 0, level: 80, follow: 'OFF', patch: byName(patches, 'SAW LEAD').patch, sends: [0, 0, 0], inserts: [],
    patterns: [{ name: 'A', len: 16, notes: [48, 55, 60, 64].map(n => ({ s: 0, n, l: 16, v: 100 })) }] }, o.track || {})],
  scenes: [{ id: 's1', name: 'A', pats: [0] }], sections: [{ scene: 's1', bars: 8 }], fx: [OFF, OFF, OFF] }, o.song || {})));
const time = js => {
  let best = 1e9;
  for (let rep = 0; rep < 3; ++rep) {
    call('setSong', js); call('allOff'); call('play');
    for (let n = 0; n < sr / 2; n += block) m._s88_process(block); // (the sounds started, the effects warm)
    const t0 = process.hrtime.bigint();
    for (let n = 0; n < secs * sr; n += block) m._s88_process(block);
    best = Math.min(best, Number(process.hrtime.bigint() - t0) / 1e9 / secs);
    call('stop');
    for (let n = 0; n < 200; ++n) m._s88_process(block);
  }
  return best * 100;
};
const base = time(song({}));
const say = (name, pct, price) => {
  console.log(`   ${name.padEnd(18)} ${(pct - base).toFixed(2).padStart(6)}%${price != null ? '   ' + String(price).padStart(4) + ' cycles' : ''}`);
  console.log(`M cpu.wasm.fx.${name.replace(/[^A-Z0-9]+/gi, '_').toLowerCase()} ${(pct - base).toFixed(3)}`);
};
console.log(`WASM CPU of each DSP-88 effect over a held chord (${base.toFixed(2)}% with none), % of one core, best of 3, block ${block}`);
const window = {};
globalThis.window = window;
require(ui('model.js'));
const M = window.S88;
for (const t of M.FX_TYPES.slice(1))
  say(t, time(song({ track: { sends: [60, 0, 0] }, song: { fx: [{ type: t, p: [60, 50, 50, 70], ret: 60, sync: 0, div: 2 }, OFF, OFF] } })), M.FX_COST[t]);
for (const t of M.INSERT_TYPES.map(x => x.name).slice(1))
  say(t, time(song({ track: { inserts: [{ type: t, p: [60, 50, 50, 70], steps: 0xFFFF, mix: 100, on: 1 }] } })), M.INS_COST[t]);
// the big chains, whole (their own sound and notes)
for (const c of chains) {
  const kit = !!c.sound.kit, snd = kit ? byName(kits, c.sound.kit) : byName(patches, c.sound.patch);
  const tr = { name: c.name, mode: kit ? 3 : 0, patch: kit ? null : snd.patch, kit: kit ? snd.kit : null, width: c.width, sends: c.sends,
    inserts: c.inserts.map(n => Object.assign({ on: 1 }, byName(inserts, n).insert)), patterns: [{ name: 'A', len: c.len, notes: c.notes.map(([s, n, l, v]) => ({ s, n, l, v })) }] };
  const fx = c.fx.map((n, k) => Object.assign({}, n ? byName(fxs, n).fx : OFF, { feed: c.feeds[k] }));
  say('CHAIN ' + c.name, time(song({ track: tr, song: { bpm: c.bpm, fx, fxOrder: c.fxOrder, sections: [{ scene: 's1', bars: 8 }] } })));
}
