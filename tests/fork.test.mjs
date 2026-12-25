// THE FORK (docs/FORK.md) and sounds of the program, played by the engine and listened to by ui/os/app/fork-ear.js: a fork rings
// where its tines say, its scale from the sound is the one worked out from the tines, the measure holds for a real beat,
// and the tap and the ring of one sound can differ.
//   node tests/fork.test.mjs      (the engine: ui/s88engine.wasm as built)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url), ok = text => console.log('ok   ' + text);
const H = require('./headless').boot();
await H.ready;
await import('../ui/export-core.js');
globalThis.S88Export ??= window.S88Export;
const { S88C: C, S88App: A, S88: M, S88ForkEar: Ear, S88Library: Lib } = window, { fork } = A;
const Bench = require('../ui/alike-worker.js');
const base = resolve(process.env.S88_ENGINE_DIR || 'ui', 's88engine'), wasm = readFileSync(base + '.wasm');
const bytes = wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength);

async function play(track, cents = [0], secs = 3) {
  const s = M.initSong(1);
  s.bpm = 120;
  s.mix = { ...s.mix, monoBass: 0, comp: 0, tape: 0, limiter: 0, dither: 0 };
  s.machine = { ...s.machine, dac: 'CLEAN' };
  s.tracks[0] = { ...s.tracks[0], ...JSON.parse(JSON.stringify(track)), sends: [0, 0, 0], tuning: null };
  const p = s.tracks[0].patterns[0];
  p.len = 64;
  p.notes = cents.map(c => M.note({ s: 0, n: 60 + Math.round(c / 100), l: 24, v: 100, x: { b: [0, c / 100 - Math.round(c / 100)] } }));
  const { left, right } = await Bench.sound(require(base + '.js'), { wasm: bytes.slice(0) }, { song: s, lasts: secs });
  return left.map((v, i) => (v + right[i]) / 2);
}
const strong = q => q.notes.filter(n => n.strong).map(n => n.cents);

for (const preset of Object.keys(fork.PRESETS)) {
  C.exec('fork.use', { preset, fresh: true });
  const tr = M.song.tracks.at(-1), set = fork.settings(tr.patch), heard = Ear.hear(await play(tr), 48000);
  const want = fork.partials(set, .05).map(p => p.f), got = heard.tap.partials;
  for (const f of want) assert(got.some(p => Math.abs(1200 * Math.log2(p.f / f)) < 6), `${preset}: no tine at ${f}: ${got.map(p => p.f.toFixed(1))}`);
  const far = part => strong({ notes: fork.found(set, part) }).filter(c => c < 1180)
    .map(c => {
      const [n] = heard[part].notes.slice().sort((a, b) => Math.abs(a.cents - c) - Math.abs(b.cents - c)), by = Math.abs(n.cents - c);
      assert(by <= Math.max(5, n.near), `${preset}, the ${part}: ${c} was worked out, and ${n.cents} heard, which is said to be sure to ${n.near}`);
      return by;
    });
  const off = [...far('tap'), ...far('ring')];
  ok(`${preset}: tines at ${want.map(f => Math.round(f)).join(', ')} Hz, ring rests at ${strong(heard.ring).join(', ')}, at most ${Math.max(...off)} cents from the drawing`);
  C.exec('edit.undo');
}

// the measure against the sound: two notes at a clear place flutter less than two a little beside it
C.exec('fork.use', { fresh: true });
{
  const tr = M.song.tracks.at(-1), notes = fork.found(fork.settings(tr.patch)).filter(n => n.strong && n.cents < 1180);
  const flutter = async c => {
    const x = await play(tr, [0, c]);
    // (how much the loudness of 10 ms moves between 3 and 80 times a second, against itself)
    const e = [];
    for (let i = 24000; i < 96000; i += 240) { let v = 0; for (let k = 0; k < 480; k++) v += x[i + k] ** 2; e.push(Math.sqrt(v / 480)); }
    let sum = 0, all = 0;
    for (let i = 8; i < e.length - 8; i++) {
      let mean = 0;
      for (let k = -8; k <= 8; k++) mean += e[i + k] / 17;
      sum += (e[i] - mean) ** 2;
      all += mean ** 2;
    }
    return Math.sqrt(sum / all);
  };
  const pairs = await Promise.all(notes.map(async n => [n.cents, await flutter(n.cents), await flutter(n.cents + 45)]));
  for (const [c, still, beside] of pairs) assert(beside > still * 1.3, `${c}: ${still} against ${beside}`);
  ok('clear places flutter less than 45 cents beside them: ' + pairs.map(([c, a, b]) => `${c}: ${a.toFixed(3)} against ${b.toFixed(3)}`).join(', '));
}

// sounds of the program
for (const [name, op] of Object.entries({ VIBES: { type: 'STRUCK', wave: 7 }, SAW: { type: 'OSC', wave: 2 }, NOISE: { type: 'OSC', wave: 6 } })) {
  const patch = M.patch({ algo: 11, cut: 127, res: 0, ops: [M.op({ ...op, unison: 1, detune: 0, env: { a: 1, d: 4000, s: 90, r: 300 } })] });
  const h = Ear.hear(await play({ mode: 0, patch }), 48000);
  const says = part => `${part} clear ${h[part].clear.toFixed(2)}, rests at ${strong(h[part]).join(', ') || 'nothing'}`;
  if (name === 'SAW') for (const c of [498, 702, 1200]) assert(h.ring.notes.some(n => Math.abs(n.cents - c) <= 3), 'SAW: ' + c);
  if (name === 'NOISE') assert.equal(strong(h.ring).length + strong(h.tap).length, 0, 'noise is given no scale: ' + says('ring'));
  ok(`${name}: ${says('tap')}; ${says('ring')}`);
}
process.exit(0);
