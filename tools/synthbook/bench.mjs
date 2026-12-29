// The Synth Book's bench: the app in node, and a record's sound played in the engine that ships (ui/s88engine.wasm).
//   await ready()                     the library, the book's player and its ear: { M, Play, Ear, Lib }
//   await hear(song, notes, how)      each note alone, one after another in one engine: [{ l, r, key, weight }]
//   await render(song, seconds)       the song from its start: { l, r }
//   await state(record, set, how)     a state of a record as the audit hears it: { cells: [{ key, weight, notes }] }
// A note is held for HELD seconds and listened to until it has gone, at most TAIL more.
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../../', import.meta.url), ui = new URL('ui/', root);
const require = createRequire(import.meta.url), read = f => readFileSync(new URL(f, ui));
const bytes = b => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
export const RATE = 48000, BLOCK = 128, HELD = 1.25, TAIL = 0.9;

// (S88_ENGINE_DIR: an engine built apart, as tests/headless.js takes it)
const built = resolve(process.env.S88_ENGINE_DIR || fileURLToPath(ui), 's88engine');
let kit = null, roms = null, factory = null;
export async function ready() {
  if (kit) return kit;
  const { app } = await import('../make_alike.mjs');
  const { M } = await app();
  for (const f of ['export-core.js', 'synthbook/record.js', 'synthbook/ear.js', 'synthbook/play.js']) await import(new URL(f, ui));
  const card = name => ({
    name, buf: bytes(read('cards/' + name + '.bin')),
    json: existsSync(new URL('cards/' + name + '.json', ui)) ? read('cards/' + name + '.json').toString() : '{}'
  });
  roms = {
    wasm: readFileSync(built + '.wasm'),
    lib: { json: read('samples.json').toString(), buf: bytes(read('samples.wav')) },
    tables: { json: read('tables.json').toString(), buf: bytes(read('tables.wav')) },
    cards: ['vox-ml', 'singer-soprano', 'singer-mezzo-soprano', 'singer-contralto', 'singer-tenor', 'singer-baritone', 'singer-bass', 'player-brass', 'player-wind', 'player-bow', 'neural9-morph'].map(card)
  };
  factory = require(built + '.js');
  kit = { M, Play: window.S88SynthbookPlay, Ear: window.S88SynthbookEar, Lib: window.S88Library, Form: window.S88SynthbookForm };
  return kit;
}
async function open(song) {
  const engine = await window.S88Export.openEngine(factory, roms, RATE);
  window.S88Export.load(engine, { song: JSON.parse(kit.M.songForEngine(song)) });
  return engine;
}
function take(engine, blocks, into, from = 0) {
  for (let b = 0; b < blocks; ++b) {
    const [l, r] = engine.process(BLOCK);
    into.l.set(l, (from + b) * BLOCK);
    into.r.set(r, (from + b) * BLOCK);
  }
}
const room = blocks => ({ l: new Float32Array(blocks * BLOCK), r: new Float32Array(blocks * BLOCK) });

export async function hear(song, notes) {
  const engine = await open(song), held = Math.round(HELD * RATE / BLOCK), tail = Math.round(TAIL * RATE / BLOCK);
  return notes.map(({ key, weight }) => {
    const got = room(held + tail);
    engine.call('noteOn', 0, key, weight);
    take(engine, held, got);
    engine.call('noteOff', 0, key, 64);
    take(engine, tail, got, held);
    // (the next note begins in silence: what rings on is let go first, for four seconds at most)
    const top = got.l.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
    for (let b = 0; b < 4 * RATE / BLOCK; ++b) {
      const [l] = engine.process(BLOCK);
      if (b > 20 && l.every(v => Math.abs(v) < top * 1e-3 + 1e-7)) break;
    }
    return { ...got, key, weight };
  });
}
export async function render(song, seconds) {
  const engine = await open(song), blocks = Math.ceil(seconds * RATE / BLOCK), got = room(blocks);
  engine.call('transport', { mode: 'SONG', rec: false, metro: false });
  engine.call('locate', { bar: 0 });
  engine.call('play');
  take(engine, blocks, got);
  return got;
}
/** a state of a record at its keys and weights, each played TAKES times: every note taken apart by the ear */
export async function state(record, set = {}, { keys, weights, takes = 3 } = {}) {
  const { Play, Ear, Form } = kit, at = keys || record.play.keys.map(Play.keyOf), heavy = weights || Form.WEIGHTS;
  const list = at.flatMap(key => heavy.flatMap(weight => Array.from({ length: takes }, () => ({ key, weight }))));
  const s = await Play.song(record, { set });
  // (a tuned drum or a bass may sound elsewhere than its key: the record says by how much)
  const off = record.play.sounds || 0, got = await hear(s, list);
  const heard = got.map(({ l, r, key }) => Ear.listen(l, r, { rate: RATE, hz: 440 * 2 ** ((key + off - 69) / 12), held: HELD }));
  return at.flatMap((key, i) => heavy.map((weight, j) => {
    const from = (i * heavy.length + j) * takes;
    return { key, weight, notes: heard.slice(from, from + takes) };
  }));
}
