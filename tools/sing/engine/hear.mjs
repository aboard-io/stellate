// Hear the singer through the engine as the browser runs it (WebAssembly), and measure what she takes.
//   node tools/sing/engine/hear.mjs phrase NAME OUT.wav       a phrase of tools/sing/phrases, as a song of one track
//   node tools/sing/engine/hear.mjs song SONG.json OUT.wav [TRACKS]  a song, its singing track (or TRACKS, from 1: 1,2) hers
//   node tools/sing/engine/hear.mjs cost [singer]             part of a core and card size
// ENGINE=folder uses a test build of the engine (S88_ENGINE_DIR of wasm/build.sh) in place of ui/.
import { createRequire } from 'node:module';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { banks } from '../../../tests/banks.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const engine = resolve(process.env.ENGINE ?? join(root, 'ui'));
const factory = createRequire(import.meta.url)(join(engine, 's88engine.js'));
const wasmBinary = readFileSync(join(engine, 's88engine.wasm'));
export const SINGER = 6;

/** An engine at a rate, with her card (and any others named) in it: { call, midi, process(samples) -> [left, right] } */
export async function start({ rate = 48000, block = 128, cards = ['singer-soprano'], automatic = true } = {}) {
  const m = await factory({ wasmBinary, print() {}, printErr() {} });
  const text = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(rate, block);
  // Without a piece provider, only the cards loaded below are present.
  if (automatic) banks(m, factory);
  for (const name of cards) {
    const bytes = readFileSync(join(root, 'ui/cards', name + '.bin')), p = m._malloc(bytes.length), n = text(name);
    if (!p) throw new Error(name + ': no memory for it');
    m.HEAPU8.set(bytes, p);
    const json = join(root, 'ui/cards', name + '.json'), j = existsSync(json) ? text(readFileSync(json, 'utf8')) : 0;
    if (!m._s88_load_card(n, j, p, bytes.length)) throw new Error(name + ': the engine will not have this card');
    m._free(p); m._free(n);
  }
  const call = (cmd, ...args) => {
    const a = text(cmd), b = text(JSON.stringify(args)), r = m.UTF8ToString(m._s88_call(a, b));
    m._free(a); m._free(b);
    return JSON.parse(r);
  };
  const process = samples => {
    const out = [new Float32Array(samples), new Float32Array(samples)];
    for (let i = 0; i < samples; i += block) {
      const n = Math.min(block, samples - i);
      m._s88_process(n);
      for (const [c, at] of [m._s88_out_left(), m._s88_out_right()].entries()) out[c].set(m.HEAPF32.subarray(at >> 2, (at >> 2) + n), i);
    }
    return out;
  };
  return { m, call, process, midi: (...bytes) => m._s88_midi(0, ...bytes), rate };
}

export const patchOf = (more = {}, speech = {}) => ({
  name: 'SINGER', algo: 11, filter: 0, level: 80, speech: { rate: 100, size: 100, vib: 0, glide: 0, ...speech },
  ops: [{ type: 'VOICE', engine: SINGER, voiceType: 2, choir: 1, level: 100, vel: 50, breath: 50, effort: 50, cons: 50, singRing: 0,
    env: { a: 1, d: 0, s: 100, r: 50 }, ...more }, { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }],
});

const step = name => {
  const [, n, sharp, octave] = /^([A-G])([#b]*)(-?\d+)$/.exec(name);
  return 12 * (+octave + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[n] + [...sharp].reduce((a, c) => a + (c === '#' ? 1 : -1), 0);
};
/** A phrase of tools/sing/phrases as a song of one track, after a bar of nothing. */
export function songOf(name, { op = {}, bars = 1 } = {}) {
  const phrase = JSON.parse(readFileSync(join(root, `tools/sing/phrases/${name}.json`), 'utf8'));
  const vib = phrase.vibrato, notes = [];
  let at = bars * 16;
  for (const [pitch, beats, w] of phrase.notes) {
    if (pitch !== 'r') notes.push({ s: Math.round(at), o: (at - Math.round(at)) * 100, n: step(pitch), l: beats * 4, v: 100, w });
    at += beats * 4;
  }
  const patch = patchOf(vib ? { vibRate: vib.rate, vibDelay: vib.delay * 1000, ...op } : op, vib ? { vib: vib.depth * 2 } : {});
  return { song: { v: 5, name, bpm: phrase.tempo, mix: { gain: 1, glue: 0, tape: 0 }, tracks: [{ name: 'LEAD', mode: 1, level: 80, sends: [0, 0, 0], patch,
    patterns: [{ name: 'A', len: Math.ceil(at / 16) * 16, notes }] }] }, secs: at / 4 * 60 / phrase.tempo + 0.6 };
}

export function wav(path, [left, right], rate) {
  const n = left.length, b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; ++i) for (const [c, x] of [left, right].entries()) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 4 + c * 2);
  writeFileSync(path, b);
}

/** Gives a song's singing track to her. The track's number. */
export function give(song, track = song.tracks.findIndex(t => t.patch?.ops?.some(o => o.type === 'VOICE') && t.patterns?.some(p => p.notes?.some(n => n.w)))) {
  const t = song.tracks[track], had = t.patch.ops.find(o => o.type === 'VOICE');
  t.patch = { ...t.patch, speech: { ...t.patch.speech, vib: 0 }, drv: undefined, ops: patchOf({ level: had?.level ?? 100 }).ops, level: t.patch.level, filter: 0 };
  return track;
}

async function main([what, name, out, track]) {
  if (what === 'phrase') {
    const e = await start(), { song, secs } = songOf(name);
    e.call('setSong', JSON.stringify(song), 1); e.process(4800); e.call('play'); // (the song's tempo first: played at once, it glides there)
    wav(out, e.process(Math.ceil(secs * e.rate)), e.rate);
  } else if (what === 'song') {
    const e = await start({ cards: ['singer-soprano', 'vox-ml'] }), song = JSON.parse(readFileSync(name, 'utf8'));
    for (const n of track?.split(',') ?? ['']) console.log(`${song.name}: ${song.tracks[give(song, n ? n - 1 : undefined)].name} is hers`);
    e.call('setSong', JSON.stringify(song), 1); e.call('setMode', 1); e.process(4800); e.call('play');
    const bars = (song.sections ?? []).reduce((n, x) => n + (x.bars ?? 0), 0) || 8;
    const secs = Number(process.env.SECS ?? bars * 240 / song.bpm + 1);
    wav(out, e.process(Math.ceil(secs * e.rate)), e.rate);
  } else if (what === 'cost') {
    const voice = name || 'soprano', card = 'singer-' + voice;
    const bytes = readFileSync(join(root, 'ui/cards', card + '.bin')).length, { song, secs } = songOf('clementine', { bars: 0.5 });
    const patch = JSON.parse(readFileSync(join(root, 'ui/presets/patches.json'))).find(p => p.name.toLowerCase() === voice + ', sung').patch;
    song.tracks[0].patch = patch;
    const quiet = structuredClone(song);
    quiet.tracks[0].patch.ops[0].type = 'OFF';
    const e = await start({ cards: [card] }), took = {};
    for (const [k, s] of [['with', song], ['without', quiet]]) {
      let best = Infinity;
      for (let round = 0; round < 3; ++round) {
        e.call('setSong', JSON.stringify(s), 1); e.call('allOff'); e.call('play');
        if (k === 'with' && !e.call('singer').cards.includes(patch.ops[0].singer)) throw new Error('missing singer');
        // (the processor's time and not the clock's: other work on the machine is not hers)
        const n = Math.floor(secs * e.rate / 128), from = process.cpuUsage();
        for (let i = 0; i < n; ++i) e.m._s88_process(128);
        const { user, system } = process.cpuUsage(from);
        best = Math.min(best, (user + system) / 1e4 / secs);
        e.call('stop'); e.process(48000);
      }
      took[k] = best;
    }
    console.log(`card ${(bytes / 1e6).toFixed(2)} MB`);
    console.log(`${voice} in WebAssembly: ${(took.with - took.without).toFixed(2)}% of a core`);
  } else console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\nimport')[0]);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
