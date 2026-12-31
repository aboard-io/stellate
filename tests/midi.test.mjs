// MIDI out and clock in in a browser (docs/STELLATE88.md 60): the WebAssembly engine run block by block as
// ui/worklet.js runs it, its MIDI out handed to ui/midi-io.js as the worklet posts it, and a pretend Web MIDI (an
// access with two outputs and an input). A track's notes reach its port's device on its channel, at their times; the
// clock's bytes reach the port the clock goes to, moved by its offset; LOCAL OFF: the notes go out, the machine is
// silent; MIDI clock in through the worklet's path (ui/clockin.js) leads the engine: its tempo, start and stop.
//   node tests/midi.test.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ui = f => join(root, 'ui', f);
const require = createRequire(import.meta.url);
const IO = require(ui('midi-io.js')), { ClockIn } = require(ui('clockin.js'));
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const S88Engine = require(ui('s88engine.js'));
const wasmBinary = readFileSync(ui('s88engine.wasm'));
const SR = 48000, BLOCK = 128;

async function engine() {
  const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(SR, BLOCK);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); const r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return JSON.parse(r); };
  return { m, call, status: () => JSON.parse(m.UTF8ToString(m._s88_status(0))) };
}
// a pretend Web MIDI: outputs that keep what they are sent, an input to play
function access() {
  const sent = [];
  const out = id => ({ id, name: id.toUpperCase(), send: (bytes, ts) => sent.push({ id, bytes: Array.from(bytes), ts }) });
  return { sent, inputs: new Map([['keys', { id: 'keys', name: 'KEYS', onmidimessage: null }]]), outputs: new Map([['synth', out('synth')], ['drums', out('drums')]]), onstatechange: null };
}
// the worklet's block: the clock in first (when it leads), the engine, then its MIDI out to the page
function rig(e, io, clock) {
  let frame = 0, energy = 0;
  const q = [];
  return {
    q, get frame() { return frame; }, get energy() { return energy; },
    blocks(n) {
      for (let b = 0; b < n; ++b) {
        if (clock) {
          q.sort((x, y) => x[3] - y[3]);
          while (q.length && q[0][3] < frame + BLOCK) { const x = q.shift(); clock.message(x[0], x[1], x[2], x[3] / SR); }
          const h = clock.advance(frame / SR);
          e.m._s88_host_clock(h.valid ? 1 : 0, h.playing ? 1 : 0, h.bpm, h.pos);
        }
        e.m._s88_process(BLOCK);
        const L = e.m.HEAPF32.subarray(e.m._s88_out_left() >> 2, (e.m._s88_out_left() >> 2) + BLOCK);
        for (const x of L) energy += x * x;
        const k = e.m._s88_midi_out();
        if (k > 0) { const p = e.m._s88_midi_out_data() >> 2; io.fromWorklet({ type: 'midiout', frame, ev: e.m.HEAP32.slice(p, p + 3 * k) }); }
        frame += BLOCK;
      }
    },
  };
}
const tone = { name: 'T', algo: 11, filter: 0, level: 90, ops: [{ type: 'OSC', wave: 0, level: 100, env: { a: 0, d: 10, s: 100, r: 30 } }] };
const song = lead => JSON.stringify({ v: 5, name: 'M', bpm: 120, swing: 50, key: 0, scale: 'MINOR', master: 80,
  tracks: [Object.assign({ name: 'LEAD', mode: 0, midiCh: 1, level: 100, pan: 0, follow: 'OFF', patch: tone,
    patterns: [{ name: 'A', len: 16, notes: [{ s: 0, n: 60, l: 2, v: 100, p: 100 }, { s: 4, n: 67, l: 1, v: 80, p: 100 }] }] }, lead)],
  scenes: [{ id: 's1', name: 'A', pats: [0] }], sections: [{ scene: 's1', bars: 4 }], buses: [] });
const STEP = SR * 60 / 120 / 4; // frames a sixteenth: 6000

// ---- the notes and the clock
{
  const e = await engine(), a = access();
  const io = IO.create({ post() {}, call: e.call, midi() {}, now: () => 0, frameOf: ms => Math.round(ms * SR / 1000), msOf: f => f * 1000 / SR });
  io.attach(a);
  io.setup({ out: ['synth', 'drums', '', ''], offset: [0, 10, 0, 0], clock: [0, 1, 0, 0] });
  check(e.call('setSong', song({ midiPort: 1, midiOutCh: 3 })) === true, 'the song: LEAD to port A, channel 3');
  const r = rig(e, io);
  r.blocks(2);
  e.call('play');
  r.blocks(Math.ceil(5 * STEP / BLOCK));
  const notes = a.sent.filter(x => x.id === 'synth' && (x.bytes[0] & 0xF0) === 0x90);
  check(notes.length === 2 && notes[0].bytes.join() === [0x92, 60, 100].join() && notes[1].bytes.join() === [0x92, 67, 80].join(), 'LEAD\'s notes reach SYNTH on channel 3: ' + JSON.stringify(notes.map(x => x.bytes)));
  check(notes.length === 2 && Math.abs(notes[1].ts - notes[0].ts - 500) < 1, 'a beat apart: 500 ms');
  const offs = a.sent.filter(x => x.id === 'synth' && (x.bytes[0] & 0xF0) === 0x80 && x.bytes[1] === 60);
  check(offs.length === 1 && Math.abs(offs[0].ts - notes[0].ts - 250) < 6, 'C4 let go two sixteenths on: 250 ms');
  const clk = a.sent.filter(x => x.id === 'drums');
  const ticks = clk.filter(x => x.bytes[0] === 0xF8);
  check(clk.length > 0 && clk[0].bytes[0] === 0xFA, 'the clock to DRUMS: a start first');
  check(ticks.length >= 24 && ticks.slice(1).every((x, i) => Math.abs(x.ts - ticks[i].ts - 1000 / 48) < 0.05), '24 ticks a beat at 120: 20.8 ms apart (' + ticks.length + ')');
  check(Math.abs(ticks[0].ts - notes[0].ts - 10) < 0.05, 'port B\'s offset: its clock 10 ms after the notes');
  check(!a.sent.some(x => x.id === 'synth' && x.bytes[0] >= 0xF0), 'no clock to SYNTH (port A\'s clock is off)');
  e.call('stop');
  r.blocks(2);
  check(a.sent.at(-1).id === 'drums' && a.sent.at(-1).bytes[0] === 0xFC || a.sent.some(x => x.bytes[0] === 0xFC), 'STOP: a stop');
  check(r.energy > 1, 'LOCAL on: the machine plays LEAD too');
}

// ---- LOCAL OFF: the notes go out, the machine is silent
{
  const e = await engine(), a = access();
  const io = IO.create({ post() {}, call: e.call, midi() {}, now: () => 0, frameOf: ms => ms * 48, msOf: f => f / 48 });
  io.attach(a);
  io.setup({ out: ['synth', '', '', ''] });
  e.call('setSong', song({ midiPort: 1, midiOutCh: 1, midiLocal: 0 }));
  const r = rig(e, io);
  r.blocks(2); e.call('play'); r.blocks(Math.ceil(5 * STEP / BLOCK));
  check(a.sent.filter(x => x.bytes[0] === 0x90).length === 2, 'LOCAL OFF: the notes still go out');
  check(r.energy < 1e-9, 'LOCAL OFF: the machine is silent (' + r.energy + ')');
}

// ---- MIDI in: a channel's message plays; the clock leads the engine through the worklet's path
{
  const e = await engine(), a = access(), posted = [], played = [];
  const io = IO.create({ post: m => posted.push(m), call: e.call, midi: (s, d1, d2) => played.push([s, d1, d2]), now: () => 0, frameOf: ms => Math.round(ms * SR / 1000), msOf: f => f * 1000 / SR });
  io.attach(a);
  const keys = a.inputs.get('keys');
  keys.onmidimessage({ data: [0x90, 60, 99], timeStamp: 5 });
  keys.onmidimessage({ data: [0xF8], timeStamp: 6 });
  check(played.length === 1 && played[0].join() === '144,60,99' && !posted.some(m => m.msgs), 'a note plays; the clock is ignored while INTERNAL');
  io.setup({ src: 1, clockIn: 'keys' });
  check(posted.some(m => m.type === 'clock' && m.on === true), 'source MIDI: the worklet is told');
  e.call('setSong', song({}));
  const clock = new ClockIn(), r = rig(e, io, clock);
  r.blocks(2);
  // 100 BPM from KEYS: a start, then ticks; each message as the page posts it, its frame from its time
  const send = (bytes, ms) => keys.onmidimessage({ data: bytes, timeStamp: ms });
  const tick = 60000 / (100 * 24);
  let ms = 20;
  send([0xFA], ms);
  for (let k = 0; k < 24 * 8; ++k) { send([0xF8], ms + k * tick + (k % 3 - 1) * 0.8); }
  for (const m of posted) if (m.msgs) r.q.push(...m.msgs);
  r.blocks(Math.floor((ms + (24 * 8 - 3) * tick) / 1000 * SR / BLOCK)); // (to just before the last ticks)
  const st = e.status();
  check(st.transport.playing && st.hostClock === 1, 'START and ticks from MIDI: the engine plays, led by them');
  check(Math.abs(st.transport.bpm - 100) < 1, 'at their tempo: ' + st.transport.bpm);
  const truth = (r.frame / SR * 1000 - ms) / tick / 6; // (where the ticks are by now, in sixteenths)
  check(Math.abs(st.transport.posSteps - truth) < 1.5, 'where the ticks say: step ' + st.transport.posSteps + ' of about ' + truth.toFixed(1));
  posted.length = 0;
  send([0xFC], ms + 24 * 8 * tick);
  for (const m of posted) if (m.msgs) r.q.push(...m.msgs);
  r.blocks(Math.ceil(0.08 * SR / BLOCK)); // (past the stop)
  check(!e.status().transport.playing, 'STOP from MIDI: the engine stops');
  io.setup({ src: 0 });
  check(posted.some(m => m.type === 'clock' && m.on === false), 'back to INTERNAL: the worklet is told');
}
// system-exclusive (spec 70): a voice in reaches the screen whole; one out goes to the port's device, or to every output
{
  const got = [], io = IO.create({ post() {}, call() {}, midi() {}, sysex: b => got.push(Array.from(b)), now: () => 0, frameOf: () => 0, msOf: () => 0 });
  const a = access(); io.attach(a);
  a.inputs.get('keys').onmidimessage({ data: new Uint8Array([0xF0, 0x43, 0, 0, 1, 0x1B, 5, 0xF7]), timeStamp: 1 });
  check(got.length === 1 && got[0].length === 8 && got[0][0] === 0xF0, 'a system-exclusive message in: handed on whole');
  io.setup({ out: ['synth', '', '', ''] });
  check(io.sysex([0xF0, 1, 0xF7], 1) === 1 && a.sent.length === 1 && a.sent[0].id === 'synth', 'one out to port 1: its device alone');
  check(io.sysex([0xF0, 1, 0xF7]) === 2, 'one out with no port: every output');
}
console.log(failures ? failures + ' FAILED' : 'all passed');
process.exit(failures ? 1 : 0);
