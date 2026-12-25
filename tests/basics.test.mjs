// Compare a live engine with another playing its print, through the same
// mixer and master. No file conversion or sample-rate change.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const H = require('./headless.js').boot();
await H.ready;
const { S88:M, S88App:A, S88Doc:D, S88C:C } = window;
require('../ui/export-core.js');
require('../ui/song-automation.js');
require('../ui/export-page.js');
const X = window.S88Export, page = window.S88ExportPage;
const factory = require('../ui/s88engine.js');
const roms = { wasm:readFileSync(new URL('../ui/s88engine.wasm',import.meta.url)) };
const rate = 48000;
async function render(s,printTrack,media = []) {
  const job = page.plan(s,{ rate, format:'32f', tail:0 });
  const engine = await X.openEngine(factory,roms,rate);
  const r = await X.render(engine,{ ...job,printTrack,media });
  return new Blob(r.files[0].parts.slice(1)).arrayBuffer();
}

assert.equal(A.capture.guess([0,10,500,994,1500,2001].map(ms => ({ ms,v:90 }))).bpm,120);
assert.deepEqual(A.capture.guess([0,250,750,1250].map(ms => ({ ms,v:ms ? 100 : 50 }))),
  { bpm:120,first:250 });
const s = A.INIT.song();
s.sections[0].bars = 2;
const tr = s.tracks[2];
tr.patterns[0].notes = [{ s:0,n:60,l:2,v:97 },{ s:8,n:65,l:3,v:80 }];
tr.level = 71;
tr.pan = -28;
tr.inserts = [{ type:'DRIVE', mix:80, p:[48,64,55,64] }];
tr.eq = { on:1, high:82, low:51 };
D.load(s);
const live = new Float32Array(await render(M.song));
const pcm = await render(A.printSource(M.song,2),2);
const media = [{ id:1, rate, name:'Print', bpm:120, pcm:Buffer.from(pcm).toString('base64') }];
A.printTake = async () => 1;
assert.ok(await C.exec('track.freeze',{ t:2 }));
const frozen = new Float32Array(await render(M.song,undefined,media));
assert.equal(live.length,frozen.length);
let peak = 0, error = 0, power = 0;
for (let i = 0; i < live.length; ++i) {
  const d = live[i]-frozen[i];
  peak = Math.max(peak,Math.abs(d));
  error += d*d;
  power += live[i]*live[i];
}
console.log({ frames:live.length/2, peak, rms:Math.sqrt(error/live.length),
  relativeDB:10*Math.log10(error/power), power });
assert.ok(power > 1);
assert.ok(error/power < 1e-8);
const direct = new Float32Array(await render(s,2));
const replay = new Float32Array(await render(M.song,2,media));
let peakStem = 0;
for (let i = 0; i < direct.length; ++i) {
  peakStem = Math.max(peakStem,Math.abs(direct[i]-replay[i]));
}
assert.equal(peakStem,0);
console.log({ peakStem, lastDifference:live.findLastIndex((x,i) => frozen[i] !== x) >> 1 });

// Play a real locked take through the bridge's live tempo edit path.
const audio = JSON.parse(M.songForEngine());
const clip = audio.tracks[2].clips[0];
clip.lock = 1;
clip.bpm = 120;
const engine = await X.openEngine(factory,roms,rate);
X.load(engine,{ song:audio,media });
engine.call('transport',{ mode:'SONG', rec:false, metro:false });
engine.call('play');
engine.process(128);
D.load(audio);
H.statusPatch = { transport:{ playing:true, mode:'SONG', posSteps:0, bpm:120 } };
H.frames(1);
const before = JSON.parse(M.songForEngine());
C.exec('song.tapTempo');
H.wait(625);
C.exec('song.tapTempo');
const edits = M.placesBetween(before,JSON.parse(M.songForEngine()));
assert.equal(M.song.tempo?.length || 0,0);
assert.ok(engine.call('editSong',edits));
engine.process(128);
assert.equal(engine.status().transport.bpm,96);
let audible = 0;
for (let i = 0; i < 150; ++i) {
  const [l] = engine.process(128);
  for (const x of l) audible += x*x;
}
const { transport } = engine.status();
assert.ok(transport.playing && audible > .01);
assert.equal(transport.bpm,96);

// A bounced part must let the effect ring past its right edge.
const tailSong = structuredClone(s);
const lead = tailSong.tracks[2];
lead.patterns[0].notes = [{ s:15,n:60,l:.5,v:110 }];
lead.inserts = [{ type:'ECHO',mix:90,p:[45,60,60,40] }];
const job = page.plan(A.printSource(tailSong,2),{
  range:'bars',from:2,to:2,format:'32f',tail:4,rate
});
const withTail = await X.render(await X.openEngine(factory,roms,rate),{ ...job,printTrack:2 });
const samples = new Float32Array(await new Blob(withTail.files[0].parts.slice(1)).arrayBuffer());
assert.ok(samples.subarray(2 * rate * 2 + 12000).some(x => Math.abs(x) > .001));

// A studio forwards each MIDI event through keyIn for its parts.
// Only the original event belongs in the track's capture buffer.
require('../ui/kit/plain.js');
require('../ui/midi-knobs.js');
D.load(A.INIT.song());
const studio = M.hosts.defs().find(d => d.build && d.fresh && d.id !== 'rack');
const t = 2, dest = M.song.tracks.length - 1;
assert.ok(dest > t);
D.dispatch(M.hosts.mountOps(M.song,t,studio.id));
window.S88MidiKnobs.dress({ U:{ t }, paint() {} });
assert.ok(M.onMidiIn(144,62,95));
H.wait(300);
assert.ok(M.onMidiIn(128,62,42));
assert.equal(A.capture.recent(t).notes.length,1);
D.dispatch(window.S88Edits.moveTrack(M.song,t,dest));
assert.equal(A.capture.recent(t),null);
assert.equal(A.capture.recent(dest).notes[0].rv,42);
D.dispatch(window.S88Edits.removeTrack(M.song,0));
assert.equal(A.capture.recent(dest-1).notes[0].v,95);
