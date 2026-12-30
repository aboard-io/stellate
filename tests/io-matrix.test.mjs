// Unit tests for I/O Patchbay matrix commands, Low Latency Mode, hardware insert ping metadata,
// hosted plugin cards/macros/freeze/recovery commands, schema validation, and package registration.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const UI = path.join(ROOT, 'ui');
/** @param {string} rel */
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// Boot pure UI OS core in a minimal VM context (same load order as ui/os/packages.json).
const pkg = JSON.parse(read('ui/os/packages.json'));
const ctx = {
  console,
  setTimeout,
  clearTimeout,
  Math,
  Date,
  JSON,
  Array,
  Object,
  String,
  Number,
  Boolean,
  RegExp,
  Map,
  Set,
  Error,
  Promise,
  Uint8Array,
  Uint8ClampedArray,
  Int16Array,
  Uint16Array,
  Int32Array,
  Uint32Array,
  Float32Array,
  Float64Array,
  ArrayBuffer,
  DataView,
  TextEncoder,
  TextDecoder,
  URLSearchParams,
  performance: { now: () => Date.now() },
};
ctx.window = ctx;
ctx.globalThis = ctx;
ctx.self = ctx;
vm.createContext(ctx);

/** @param {string} full */
const runFile = full => vm.runInContext(fs.readFileSync(full, 'utf8'), ctx, { filename: full });
// the commands' own words come first, as in ui/script.html
for (const f of ['fluent.js', 'catalog.js', 'catalog-en.js', 'index.js']) runFile(path.join(UI, 'lib/l10n', f));
runFile(path.join(UI, 'model.js'));
runFile(path.join(UI, 'song-automation.js'));
for (const p of pkg.packages) {
  if (p.bootstrap) continue;
  for (const f of p.files) {
    const full = path.join(UI, 'os', p.dir, f);
    if (fs.existsSync(full)) runFile(full);
  }
}

const M = ctx.S88;
const C = ctx.S88C;
const Doc = ctx.S88Doc;
const Schema = ctx.S88Schema;

// 1. EXT HW insert registered consistently in model.js & micro.js
assert.ok(M.INSERT_TYPES.some(t => t.name === 'EXT HW'), 'model.js defines EXT HW insert type');
assert.equal(M.INS_COST['EXT HW'], 0, 'EXT HW insert cost is 0');
assert.ok(ctx.S88Micro.NATIVES.some(([nm, cost]) => nm === 'EXT HW' && cost === 0), 'micro.js NATIVES includes EXT HW');

// 2. Load a blank song into Doc and exercise every I/O & Plugin command (with undo/redo)
const song = Schema.migrate(M.initSong(4));
song.name = 'IO TEST';
Doc.load(song);

/** @param {string} id @param {object} [args] */
const exec = (id, args) => {
  const ok = C.exec(id, args);
  assert.notEqual(ok, false, `command ${id} failed`);
};

// Buses (mono + stereo up to 32 ch)
exec('io.bus.add', { dir: 'in', name: 'Vocals 3', width: 1, firstCh: 2 });
exec('io.bus.add', { dir: 'out', name: 'Ext HW 7-8', width: 2, firstCh: 6 });
assert.equal(M.song.io.inputBuses.length, 2, 'added named input bus');
assert.equal(M.song.io.inputBuses[1].name, 'Vocals 3');
assert.equal(M.song.io.inputBuses[1].width, 1);
assert.equal(M.song.io.outputBuses.length, 4, 'added named output bus');
exec('io.bus.rename', { dir: 'in', index: 1, name: 'Lead Vox' });
assert.equal(M.song.io.inputBuses[1].name, 'Lead Vox');

// Undo/redo sanity
assert.ok(Doc.canUndo(), 'bus rename is undoable');
C.exec('edit.undo');
assert.equal(M.song.io.inputBuses[1].name, 'Vocals 3');
C.exec('edit.redo');
assert.equal(M.song.io.inputBuses[1].name, 'Lead Vox');

// Track routing, multi-track arming, direct monitor & Cue A/B sends
exec('io.track.arm', { t: 0, value: 1 });
exec('io.track.arm', { t: 1, value: 1 });
exec('io.track.monitor', { t: 0, value: 'IN' });
exec('io.track.inputBus', { t: 0, value: 1 });
exec('io.track.outputBus', { t: 0, value: 3 });
exec('io.track.cueSend', { t: 0, cue: 0, value: 0.72 });
exec('io.track.cueSend', { t: 0, cue: 1, value: 0.25 });
assert.equal(M.song.tracks[0].arm, 1);
assert.equal(M.song.tracks[1].arm, 1);
assert.equal(M.song.tracks[0].monitor, 'IN');
assert.equal(M.song.tracks[0].inputBus, 1);
assert.equal(M.song.tracks[0].outputBus, 3);
assert.equal(M.song.tracks[0].cueSend[0], 0.72);
assert.equal(M.song.tracks[0].cueSend[1], 0.25);

// Low Latency Mode & Hardware Insert Ping
exec('io.lowLatency', { limitMs: 4.5, active: 1 });
assert.equal(M.song.io.lowLatencyLimitMs, 4.5);
assert.equal(M.song.io.lowLatencyActive, 1);

exec('io.hwInsert.set', { sendBus: 3, returnBus: 1, latencySamples: 373, calibrated: 1 });
assert.equal(M.song.io.hwInsert.latencySamples, 373);
assert.equal(M.song.io.hwInsert.calibrated, 1);

// MIDI In/Out/Clock/MPE routing
exec('io.midi.set', { portId: 'in:kb1', name: 'Master Keys', isInput: 1, enabled: 1, clock: 1, sync: 1, mpe: 1, offsetMs: -3 });
assert.equal(M.song.io.midiPorts.length, 1);
assert.equal(M.song.io.midiPorts[0].mpe, 1);
assert.equal(M.song.io.midiPorts[0].offsetMs, -3);

// Hosted plugin lifecycle: load -> macro -> crash -> reload -> freeze for Web -> bypass -> remove
exec('plugin.load', {
  t: 0,
  slot: 0,
  plugin: {
    pluginId: 'com.example.tape',
    name: 'Studio Tape',
    vendor: 'Example Audio',
    format: 'CLAP',
    latencySamples: 128,
    state: 'Live',
  },
});
assert.equal(M.song.tracks[0].inserts[0].ext.pluginId, "com.example.tape");
exec('plugin.macro', { t: 0, slot: 0, index: 3, value: 0.84 });
assert.equal(M.song.tracks[0].inserts[0].ext.macros[3], 0.84);
exec('plugin.state', { t: 0, slot: 0, state: 'Crashed' });
assert.equal(M.song.tracks[0].inserts[0].ext.state, 'Crashed');
exec('plugin.state', { t: 0, slot: 0, state: 'Live' });
assert.equal(M.song.tracks[0].inserts[0].ext.state, 'Live');
exec('plugin.freeze', { t: 0, slot: 0, frozen: 1, frozenMediaId: 99 });
assert.equal(M.song.tracks[0].inserts[0].ext.preferFreeze, 1);
assert.equal(M.song.tracks[0].inserts[0].ext.frozenMediaId, 99);
assert.equal(M.song.tracks[0].inserts[0].ext.state, 'Frozen');
exec('plugin.bypass', { t: 0, slot: 0 });
assert.equal(M.song.tracks[0].inserts[0].on, 0);

// Schema validates full song with zero errors
const issues = Schema.validate(M.song);
assert.equal(issues.length, 0, 'schema issues: ' + JSON.stringify(issues));

// Clean remove bus & plugin
exec('io.bus.remove', { dir: 'in', index: 1 });
assert.equal(M.song.io.inputBuses.length, 1);
// (a track sent out of a later bus stays on that bus when one before it goes, and one whose bus goes comes out of the main one)
exec('io.track.outputBus', { t: 0, value: 3 }); exec('io.track.outputBus', { t: 1, value: 1 });
exec('io.bus.remove', { dir: 'out', index: 1 });
assert.deepEqual([M.song.tracks[0].outputBus, M.song.tracks[1].outputBus], [2, 0]);
assert.equal(M.song.io.outputBuses[2].name, 'Ext HW 7-8');
assert.deepEqual(M.song.io.cues.map(q => q.outBus), [0, 1], 'and the headphone cues follow');
exec('plugin.remove', { t: 0, slot: 0 });
assert.equal(M.song.tracks[0].inserts.filter(x=>x.ext).length, 0);

// 3. Registration checks
const roomsJs = read('ui/rooms.js');
assert.match(roomsJs, /\bio:\s*\{\s*get name\(\) \{ return msg\('rooms-io'\); \},\s*files:\s*\['room-io\.js'\]\s*\}/, 'room-io.js registered in ui/rooms.js');
assert.ok(JSON.parse(read('ui/page.json')).files.includes('daw-plugins.js'), 'daw-plugins.js registered in ui/page.json');
assert.ok(fs.existsSync(path.join(UI, 'room-io.js')) && fs.existsSync(path.join(UI, 'room-io.css')) && fs.existsSync(path.join(UI, 'daw-plugins.js')));

console.log('io-matrix & hosted plugins UI commands: ALL PASSED');
