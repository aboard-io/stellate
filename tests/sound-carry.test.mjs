// All an engine holds, carried to another (ui/sound-carry.js), with two of the engine as shipped behind ui/worklet.js: the song, the
// recordings, the mode, the place, the metronome, the clock. And what is no time for it.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { worklet } from './worklet-scope.mjs';
const require = createRequire(import.meta.url), C = require('../ui/sound-carry.js'), ui = f => new URL('../ui/' + f, import.meta.url);
const base = resolve(process.env.S88_ENGINE_DIR || fileURLToPath(ui('')), 's88engine');
const wasmBinary = readFileSync(base + '.wasm'), S88Engine = require(base + '.js');
const made = async () => worklet({ engine: await S88Engine({ wasmBinary, print() {}, printErr() {} }) });
const status = w => { w.turn(400); return JSON.parse(w.said.findLast(d => d.type === 'status').json); };

const old = await made(), next = await made(), j = C.journal(), song = JSON.parse(readFileSync(ui('songs/river.json'), 'utf8'));
let told = 0; const say = (cmd, ...args) => { const m = { type: 'call', cmd, args }; told += C.changes(m); j.note(m); return old.ask(m); };
await say('setSong', JSON.stringify(song));
const hum = new Float32Array(2 * 70000).map((_, i) => Math.sin(i / 30) / 4), part = hum.slice(0, 131072), rest = hum.slice(131072);
assert.equal(await old.ask({ type: 'takePut', take: 7, meta: { name: 'HUM', rate: 44100, open: 1 }, data: part }), 7);
assert.equal(await old.ask({ type: 'takePut', take: 7, meta: { name: 'HUM', rate: 44100, more: 1 }, data: rest }), 7);
assert.equal(await old.ask({ type: 'takePut', take: 8, meta: { name: 'ONE SIDE', rate: 44100, mono: 1 }, data: hum.slice(0, 4000).map((x, i, all) => all[i & ~1]) }), 8);
await say('audioNext', 5000); await say('transport', { quant: 4 }); await say('transport', { metro: 1 }); await say('locate', { bar: 5 }); await say('settings', { follow: 0 });
const clock = { type: 'clock', on: true }; j.note(clock); await old.ask(clock);
assert.equal(C.atWork(status(old)), '');

const was = told; await C.fill(next.ask.bind(next), { roms: {}, cards: [], from: m => { told += C.changes(m); return old.ask(m); } });
for (const m of j.again(status(old))) await next.ask(m);
assert.equal(told, was, 'what it is asked to be carried changes nothing in it');
status(next); const seen = async w => ({ song: JSON.parse(await w.ask({ type: 'call', cmd: 'getSong' })), takes: await w.ask({ type: 'call', cmd: 'audioList' }), settings: await w.ask({ type: 'call', cmd: 'settings' }), next: await w.ask({ type: 'call', cmd: 'audioNext' }) });
const a = await seen(old), b = await seen(next); assert.deepEqual(b, a); assert.equal(b.settings.metro, true); assert.equal(b.settings.quant, 4); assert.equal(b.settings.follow, false); assert.equal(b.next, 5000); assert.ok(next.p.clockOn);
const sound = await next.ask({ type: 'takePart', take: 7, k: 1 }); assert.equal(sound.length, rest.length); assert.ok(sound.every((x, i) => Math.abs(x - rest[i]) < 1e-6));
await next.ask({ type: 'clock', on: false }); await next.ask({ type: 'call', cmd: 'play' }); const st = status(next); assert.equal(st.transport.mode, 'SONG'); assert.equal(st.transport.bar, 5, 'PLAY starts where it was put');

// no time for it: it plays, a note is held, its tail is heard, someone records
assert.equal(C.atWork(st), 'PLAYING'); assert.equal(C.atWork(null), 'NOT SAID');
await old.ask({ type: 'call', cmd: 'liveNoteOn', args: [2, 60, 100] }); assert.equal(C.atWork(status(old)), 'NOTES');
const idle = status(await made()); assert.equal(C.atWork(idle), ''); assert.equal(C.atWork({ ...idle, masterLR: [0.01, 0] }), 'SOUND'); assert.equal(C.atWork({ ...idle, audioRec: { state: 0, armed: true } }), 'RECORDING');
assert.equal(C.atWork({ ...idle, looper: { loops: [{ state: 'EMPTY' }, { state: 'STOP' }] } }), 'LOOPS');

// refused, or stopped half-way: it says so, and whoever asked keeps the old one
await assert.rejects(C.fill(async m => m.cmd !== 'setSong', { roms: {}, cards: [], from: m => old.ask(m) }), /setSong was refused/);
await assert.rejects(C.fill(async () => ({ error: 'no memory for 40 MB' }), { roms: { lib: { json: '[]', buf: new ArrayBuffer(8) } }, cards: [] }), /no memory/);
let left = 2; await assert.rejects(C.fill(async () => true, { roms: {}, cards: [], from: m => old.ask(m), still: () => { if (!--left) throw new Error('wanted now'); } }), /wanted now/);
await assert.rejects(C.fill(async () => true, { roms: {}, cards: [], from: async m => m.cmd === 'budget' ? { items: [{ kind: 'userSamples' }] } : null }), /samples of its own/);
console.log('ok   one engine\'s song, recordings and settings are in another, and it plays from the same place');
process.exit(0);
