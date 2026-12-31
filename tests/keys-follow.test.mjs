// A MIDI KEYBOARD PLAYS WHAT IS CHOSEN. Every track has a MIDI channel and every keyboard sends on the first,
// so track 1 took each key whatever was chosen. Now the page says who plays (M.keysPlay in ui/bridge.js).
//   S88_ENGINE_DIR=build/all node tests/keys-follow.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), ui = fileURLToPath(new URL('../ui/', import.meta.url));
const at = resolve(process.env.S88_ENGINE_DIR || ui, 's88engine');
const m = await require(at + '.js')({ wasmBinary: readFileSync(at + '.wasm'), print() {}, printErr() {} });
const text = s => {
  const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n);
  m.stringToUTF8(s, p, n);
  return p;
};
const call = (cmd, ...args) => {
  const a = text(cmd), b = text(JSON.stringify(args)), r = m.UTF8ToString(m._s88_call(a, b));
  m._free(a); m._free(b);
  return JSON.parse(r);
};
m._s88_init(48000, 128);
const tracks = [1, 2, 3].map(midiCh => (
  { mode: 0, level: 80, midiCh, sends: [0, 0, 0], patch: { algo: 11, level: 90, ops: [{ type: 'OSC', level: 90 }] } }));
call('setSong', JSON.stringify({ v: 5, bpm: 120, master: 80, tracks }));

/** the tracks in which a key on channel CH is held */
function held(ch) {
  m._s88_midi(0, 0x90 | ch - 1, 60, 100);
  for (let i = 0; i < 40; ++i) m._s88_process(128);
  const { heldNotes } = JSON.parse(m.UTF8ToString(m._s88_status(0)));
  m._s88_midi(0, 0x80 | ch - 1, 60, 0);
  for (let i = 0; i < 40; ++i) m._s88_process(128);
  return heldNotes.flatMap((l, t) => (l.length ? [t] : []));
}
assert.deepEqual(held(1), [0]);
assert.deepEqual(held(2), [1]);
console.log('ok   by channel: each plays the track of its number, as a sequencer wants');

for (const selected of [2, 1, 0]) {
  call('settings', { selected, byChannel: 0 });
  assert.deepEqual(held(1), [selected]);
  assert.deepEqual(held(9), [selected]);
}
console.log('ok   one keyboard: the chosen track plays, whatever the channel');

// ---- the page's side: a pedal and a wheel go over to the next track; the keys that are down stay where they are
{
  const { handOver } = require('../ui/midi-io.js'), out = [];
  const h = handOver((...m) => out.push(m), (t, byChannel) => out.push(['plays', t, byChannel]));
  const says = () => JSON.stringify(out.splice(0));
  h.to(0);
  assert.equal(says(), '[["plays",0,false]]');
  h.to(0);
  assert.equal(says(), '[]', 'told once');
  h.heard(0xb0, 64, 127); h.heard(0xe0, 0, 80); h.heard(0x90, 60, 90);
  h.to(1);
  assert.equal(says(), '[[176,64,0],[224,0,64],["plays",1,false],[176,64,127],[224,0,80]]');
  h.forget(); h.to(1);
  assert.equal(says(), '[["plays",1,false],[176,64,127],[224,0,80]]', 'a new engine is told all of it');
  h.moved(3);
  assert.equal(says(), '[[176,64,0],[224,0,64],["plays",3,false],[176,64,127],[224,0,80]]', 'chosen on the page: the old one is let go');
  h.to(3, true); says();
  h.to(4, true);
  assert.equal(says(), '[["plays",4,true]]', 'by channel nothing is handed over');
  h.to(4, false); says();
  h.off();
  assert.equal(says(), '[[128,60,64],[176,64,0],[224,0,64]]');
  h.off();
  assert.equal(says(), '[]');
  console.log('ok   pedal and wheel are handed over, and nothing hangs when it is switched off');
}
// ---- a key held while another track is chosen comes up where it went down
{
  const down = () => JSON.parse(m.UTF8ToString(m._s88_status(0))).heldNotes.map(l => l.length);
  const run = () => { for (let i = 0; i < 40; ++i) m._s88_process(128); };
  call('settings', { selected: 0, byChannel: 0 });
  m._s88_midi(0, 0x90, 64, 100); run();
  call('settings', { selected: 2, byChannel: 0 }); run();
  assert.deepEqual(down(), [1, 0, 0]);
  m._s88_midi(0, 0x80, 64, 0); run();
  assert.deepEqual(down(), [0, 0, 0]);
  console.log('ok   a held key is let go where it was struck');
}
