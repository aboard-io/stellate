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
const at = (process.env.S88_ENGINE_DIR ? process.cwd()+'/'+process.env.S88_ENGINE_DIR : new URL('../ui',import.meta.url).pathname)+'/s88engine', factory = require(at+'.js');
const roms = { program:readFileSync(at+'.wasm') };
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
// Only registered effects load. A refused fixture leaves the previous song in place.
tr.inserts = [M.insert({ type:'FUZZLAB', mix:80 })];
tr.eq = { on:1, high:82, low:51 };
assert.ok(D.load(s),D.errors.join(' '));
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

// On the stage (docs/BANDSTAND.md) a frozen track sounds from where it stood, in the same room.
for (const lab of [true,false]) {
  const on = structuredClone(s);
  on.stage = { on:1,bus:0,size:70,walls:70,ear:30,mix:100 };
  on.tracks[2].depth = 85;
  on.tracks[2].inserts = lab ? [M.insert({ type:'FUZZLAB' })] : [];
  D.load(on);
  const there = new Float32Array(await render(M.song)), dry = await render(A.printSource(M.song,2),2);
  assert.ok(await C.exec('track.freeze',{ t:2 }));
  const take = [{ ...media[0], pcm:Buffer.from(dry).toString('base64') }];
  const after = new Float32Array(await render(M.song,undefined,take));
  assert.equal(after.length,there.length);
  let e = 0, p = 0;
  for (let i = 0; i < there.length; ++i) { e += (there[i]-after[i])**2; p += there[i]**2; }
  console.log({ lab, onStageDB:10*Math.log10(e/p) });
  assert.ok(p > .1 && e/p < 1e-6);
  if (lab) {
    assert.equal(e,0, 'the room follows the printed take sample for sample');
    // The stem has the place and early reflections, without the room bus.
    const direct = new Float32Array(await render(on,2));
    const replay = new Float32Array(await render(M.song,2,take));
    assert.equal(replay.length,direct.length);
    assert.ok(direct.every((v,i) => v === replay[i]), 'the frozen lab keeps its place');

    // At zero mix Fuzzlab still delays dry by its reported latency. Compare
    // raw stems before export trims those samples, with the room send off.
    on.stage.walls = 0;
    const stem = async inserts => {
      on.tracks[2].inserts = inserts;
      const eng = await X.openEngine(factory,roms,rate);
      X.load(eng,page.plan(on,{ rate, format:'32f', tail:0 }));
      eng.openStems();
      const delay = eng.status().mix.pdc.total;
      eng.call('transport',{ mode:'SONG' });
      eng.call('locate',{ bar:0 });
      eng.call('play');
      const out = [new Float32Array(16384),new Float32Array(16384)];
      for (let i = 0; i < out[0].length; i += 128) {
        eng.process(128);
        eng.stem(2,128).forEach((ch,k) => out[k].set(ch,i));
      }
      return { delay,out };
    };
    const delayed = await stem([{ ...on.tracks[2].inserts[0], mix:0 }]), bare = await stem([]);
    const lag = delayed.delay - bare.delay;
    assert.equal(lag,4);
    console.log({ stageLabDelay:lag });
    for (const [k,ch] of bare.out.entries()) {
      assert.ok(ch.some(v => Math.abs(v) > .001));
      assert.ok(delayed.out[k].every((v,i) => v === (i < lag ? 0 : ch[i-lag])), 'stage direct path matches reported delay');
    }
  }
}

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
lead.inserts = [M.insert({ type:'DELAYLAB',mix:90 })];
const job = page.plan(A.printSource(tailSong,2),{
  range:'bars',from:2,to:2,format:'32f',tail:4,rate
});
const withTail = await X.render(await X.openEngine(factory,roms,rate),{ ...job,printTrack:2 });
const samples = new Float32Array(await new Blob(withTail.files[0].parts.slice(1)).arrayBuffer());
assert.ok(samples.subarray(2 * rate * 2 + 12000).some(x => Math.abs(x) > .001));

// A studio forwards each MIDI event through keyIn for its parts.
// Only the original event belongs in the track's capture buffer.
require('../ui/kit/typed.js');
require('../ui/kit/plain.js');
require('../ui/mod-table.js');
require('../ui/midi-knobs.js');
D.load(A.INIT.song());
const t = 2, dest = M.song.tracks.length - 1;
assert.ok(dest > t);
// Only a multi-part host forwards the key. Expand as the live bridge does.
D.dispatch([...M.hosts.mountOps(M.song,t,'s85'),
  window.S88Ops.set(['tracks',t,'host','state','part'],'ALL')]);
M.hosts.expand(M.song);
assert.equal(M.hosts.keysOf(t,62,95).length,3);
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

// Freezing a track routed through a bus with a latent insert (LIMITLAB) must stay aligned.
const grpSong = A.INIT.song();
grpSong.sections[0].bars = 1;
grpSong.mix = { ...M.MIX_DEFAULTS(), monoBass:0 };
D.load(grpSong);
C.exec('bus.add');
D.dispatch([
  window.S88Ops.set(['buses',0,'inserts'],[M.insert({ type:'LIMITLAB',mix:100 })]),
  window.S88Ops.set(['tracks',2,'out'],1),
  window.S88Ops.set(['tracks',2,'patterns',0,'notes'],[{ s:0,n:60,l:2,v:100 }])
]);
const grpLive = new Float32Array(await render(M.song));
const grpPcm = await render(A.printSource(M.song,2),2);
const grpMedia = [{ id:1, rate, name:'Print', bpm:120, pcm:Buffer.from(grpPcm).toString('base64') }];
A.printTake = async () => 1;
assert.ok(await C.exec('track.freeze',{ t:2 }));
const grpFrozen = new Float32Array(await render(M.song,undefined,grpMedia));
let grpPeak = 0;
for (let i = 0; i < grpLive.length; ++i) grpPeak = Math.max(grpPeak,Math.abs(grpLive[i] - grpFrozen[i]));
assert.equal(grpPeak,0);

// A track with a clock of its own is part way through its pattern as a
// section begins. Frozen, its mixer lanes are too.
const free = A.INIT.song();
free.scenes.push({ ...structuredClone(free.scenes[0]), id:'again' });
free.sections = [{ scene:free.scenes[0].id, bars:1 },{ scene:'again', bars:1 }];
free.mix = { ...M.MIX_DEFAULTS(), monoBass:0 };
Object.assign(free.tracks[2],{ clock:'FREE' });
free.tracks[2].patterns[0] = { name:'A', len:12, notes:[{ s:0,n:60,l:12,v:100 }],
  lanes:[{ dst:'LEVEL', on:1, play:'LOOP', vals:Array.from({ length:12 },(_,k) => k < 6 ? 110 : 20) }] };
D.load(free);
const freeLive = new Float32Array(await render(M.song));
const freePcm = await render(A.printSource(M.song,2),2);
assert.ok(await C.exec('track.freeze',{ t:2 }));
const freeFrozen = new Float32Array(await render(M.song,undefined,
  [{ id:1, rate, name:'Print', bpm:120, pcm:Buffer.from(freePcm).toString('base64') }]));
let freePeak = 0;
for (let i = 0; i < freeLive.length; ++i) freePeak = Math.max(freePeak,Math.abs(freeLive[i] - freeFrozen[i]));
assert.ok(freeLive.some(x => Math.abs(x) > .01) && freePeak < 1e-4,'a FREE track frozen is as it was: ' + freePeak);

// Seeded 36-phrase tempo guesser benchmark at 15 ms and 30 ms human unevenness.
function seeded(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function phraseNotes(bpm, beats, jitter, seed, chord) {
  const r = seeded(seed), beatMs = 60000 / bpm, out = [];
  for (const item of beats) {
    const [b, v] = Array.isArray(item) ? item : [item, 90];
    const base = b * beatMs + (r() * 2 - 1) * jitter;
    if (chord) for (let k = 0; k < 3; ++k) out.push({ ms:Math.max(0,base + k * 8 + (r() * 2 - 1) * 4), v });
    else out.push({ ms:Math.max(0,base), v });
  }
  return out.sort((a,b) => a.ms - b.ms);
}
const phrases = [
  [120,[0,1,2,3,4,5,6,7]], [90,[0,1,2,3,4,5,6,7]], [72,[0,1,2,3,4,5,6,7]],
  [64,[0,1,2,3,4,5,6,7]], [140,[0,1,2,3,4,5,6,7]], [168,[0,1,2,3,4,5,6,7]],
  [120,[0,.5,1,1.5,2,2.5,3,3.5,4,4.5,5,5.5,6,6.5,7,7.5]],
  [96,[0,.5,1,1.5,2,2.5,3,3.5,4,4.5,5,5.5,6,6.5,7,7.5]],
  [136,[0,.5,1,1.5,2,2.5,3,3.5,4,4.5,5,5.5,6,6.5,7,7.5]],
  [110,Array.from({ length:16 },(_,i) => i * .25)],
  [128,Array.from({ length:16 },(_,i) => i * .25)],
  [160,Array.from({ length:16 },(_,i) => i * .25)],
  [118,[0,1,1.5,2,3,3.5,4,5,5.5,6,7]], [92,[0,.5,1,2,2.5,3,4,4.5,5,6,7]],
  [105,[0,.5,1,2,2.5,4,4.5,5,6,7.5,8]], [132,[0,.5,1,1.5,2,3,4,4.5,5,5.5,6,7]],
  [120,[0,.75,1,1.75,2,2.75,3,3.75,4,4.75,5,5.75,6]],
  [95,[0,.75,1,1.75,2,2.75,3,3.75,4,4.75,5]],
  [100,[0,.75,1.5,2,2.75,3.5,4,4.75,5.5,6,6.75,7.5]],
  [124,[0,.75,1.5,2,2.75,3.5,4,4.75,5.5,6,6.75,7.5]],
  [112,[0,.75,1.5,2.5,3,4,4.75,5.5,6.5,7]],
  [108,[0,1.5,2,3.5,4,5.5,6,7.5,8]],
  [115,[0,.5,.75,1.5,2,2.5,3.25,4,4.5,4.75,5.5,6,7]],
  [120,[0,2/3,1,5/3,2,8/3,3,11/3,4,14/3,5,17/3,6]],
  [100,[0,2/3,1,5/3,2,8/3,3,11/3,4,14/3,5,17/3,6]],
  [116,[0,.6,1,1.6,2,2.6,3,3.6,4,4.6,5,5.6,6]],
  [88,[0,.6,1,1.6,2,2.6,3,3.6,4,4.6,5,5.6,6]],
  [120,[0,1/3,2/3,1,4/3,5/3,2,7/3,8/3,3,4]],
  [110,[0,1,2,7/3,8/3,3,4,5,6,19/3,20/3,7]],
  [120,[[0,60],[.5,110],[1.5,95],[2.5,95],[3.5,95],[4.5,105],[5.5,95]]],
  [98,[[0,60],[.5,110],[1.5,95],[2.5,95],[3.5,95],[4.5,105],[5.5,95]]],
  [104,[0,1,2,3,4,5,6,7],true], [84,[0,2,4,6,8,10],true],
  [126,[0,1.5,2,3.5,4,5.5,6,7.5],true],
  [125,[[0,110],[.5,70],[1,105],[1.5,70],[2,110],[2.5,70],[3,105],[3.5,70],[4,110]]],
  [114,[[0,110],[1,75],[2,75],[3,110],[4,75],[5,75],[6,110],[7,75],[8,75]]]
];
for (const jitter of [15, 30]) {
  const c = { right:0, half:0, double:0, wrong:0 };
  phrases.forEach(([bpm, beats, chord], i) => {
    const got = A.capture.guess(phraseNotes(bpm, beats, jitter, 1000 + i * 31 + jitter, !!chord)).bpm;
    if (Math.abs(got - bpm) / bpm <= .04) c.right++;
    else if (Math.abs(got - bpm / 2) / (bpm / 2) <= .04) c.half++;
    else if (Math.abs(got - bpm * 2) / (bpm * 2) <= .04) c.double++;
    else c.wrong++;
  });
  console.log('guess ' + jitter + 'ms:', c);
  assert.ok(c.right >= 30,'tempo guess too weak at ' + jitter + 'ms: ' + JSON.stringify(c));
  assert.ok(c.wrong <= 3,'too many wrong guesses at ' + jitter + 'ms: ' + JSON.stringify(c));
}
