// Shared effect faces, pitch, level matching and the A/B monitor.
//   node tests/fx-face.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { engine, X } from '../tools/make_fx_pictures.mjs';
const ok = (/** @type {string} */ t) => console.log('ok   ' + t), at = (/** @type {string} */ f) => new URL('../ui/' + f, import.meta.url);
for (const f of ['os/core/micro.js', 'os/core/micro-frame.js', 'os/core/spl.js', 'os/core/spl-bands.js', 'os/core/spl-effect.js', 'os/core/micro-ported.js', 'kit/fx-shapes.js', 'kit/fx-face.js', 'kit/fx-compare.js']) (0, eval)(readFileSync(at(f), 'utf8'));
const E = globalThis.S88Effect, S = globalThis.S88FxShapes, F = globalThis.S88FxFace, { OWN, PORTED } = globalThis.S88Micro;

// ---- the words of the language
const effect = more => `effect T\n  about "A test."\n  knob A = 10\n  knob B = 20\n  knob C = 0\n  faceplate "T"\n  control A "First" linear 0 100 "%" "One."\n  control B "Second" exp 10 1000 "ms" "Two."\n  switch C "Third" "Three."\n${more}\n  left = left * scaled(A) * 0.01 + scaled(B) * 0 + scaled(C) * 0\nend\n`;
const sheet = more => E.sheet({ spl: effect(more) }), wrong = more => { try { E.from(effect(more)); } catch (e) { return e.message; } return ''; };
const s = sheet('  family dynamics\n  main B\n  group "Rest" C\n  live gain level\n  preset "One" { A: 40, B: "100ms", C: 100 }');
assert.equal(s.family, 'dynamics'); assert.equal(s.main, 1); assert.deepEqual([...s.out], [1, 0]); assert.deepEqual([...s.live], ['gain', 'level']);
assert.equal(s.groups[0].label, 'Rest'); assert.deepEqual([...s.groups[0].knobs], [2]);
assert.deepEqual({ ...s.presets[0].values }, { 0: 40, 1: 50, 2: 100 }); // (100 ms is half way along 10 to 1000)
ok('family, main, group, live and preset make one list');
const plain = sheet('');
assert.equal(plain.family, ''); assert.equal(plain.main, 0); assert.deepEqual([...plain.out], [0, 1, 2]); assert.equal(plain.presets.length, 0);
ok('an effect without the new words has a list too');
for (const [line, what] of [['  family bananas', /famil/i], ['  main NOBODY', /NOBODY/], ['  live smell', /live|gain/i], ['  preset "X" { NOBODY: 3 }', /NOBODY/], ['  preset "X" { B: "5000ms" }', /B|1000/]]) assert.match(wrong(line), what, line + ' -> ' + wrong(line));
ok('a word that is wrong is said, with what would be right');
for (const [n, p] of [...Object.entries(PORTED), ...Object.entries(OWN)]) { const q = E.sheet(p); assert.ok(q && q.out.length >= 1 && q.out.length <= 6 && q.out[0] === q.main, n); assert.equal(new Set([...q.out, ...q.groups.flatMap(g => [...g.knobs]), ...(q.listen == null ? [] : [q.listen])]).size, q.params.length, n + ': every setting has a place'); }
ok(Object.keys(PORTED).length + Object.keys(OWN).length + ' effects: at most six out, the main one first, and none of the rest lost');

const by = (q, id) => q.params.find(p => p.id === id);
const e = await engine();
// The notes probe measures the samples leaving the engine.
const phrase = S.sungPhrase(k => !!(0xab5 >> (k % 12) & 1));
const got = X.measure(e, {type:'PITCHLAB', view:'notes', phrase, p:[50,55,65.412,50],mix:100});
assert.ok(got.given.some(n=>n>50));
assert.ok(Math.abs(got.late-55)<5);
// ---- a sound that is the engine's: its file has words and settings, and no sound
const { NATIVE_FACES } = globalThis.S88Micro, face = `effect T\n  about "A test."\n  knob A = 10\n  faceplate "T"\n  native t\n  family pitch\n  control A "First" linear 0 100 "%" "One."\n`;
assert.equal(E.sheet({ spl: face + 'end' }).native, 't'); assert.throws(() => E.from(face + '  left = left * 2\nend'), /in the engine/);
assert.deepEqual(Object.keys(NATIVE_FACES).sort(), ['BEATLAB', 'DELAYLAB', 'FILTERLAB', 'FREQLAB', 'FUZZLAB', 'LIMITLAB', 'MODLAB', 'PITCHLAB', 'VERBLAB', 'walnut']);
for (const [n, q] of Object.entries(NATIVE_FACES)) { const s = E.sheet(q); assert.ok(s.family && s.picture && s.presets.length >= 4 && s.out.length <= 6, n); }
ok('a native effect has a file of words, and code in it is refused');

// All go through the same choices about meters, movement and versions.
const pitch = E.sheet(NATIVE_FACES['PITCHLAB']);
for (const q of [pitch, E.sheet(NATIVE_FACES.walnut)]) {
  assert.ok(q.family && q.picture && (q.native==='PITCHLAB' || S.SHAPES[q.picture.kind]), q.name);
  assert.ok(q.presets.length >= 4 && q.out.length <= 6);
  assert.ok(q.params.every(p => typeof p.movable === 'boolean' && p.label !== 'Live'));
}

globalThis.S88App = { keyChoices: () => [{ key: 3, keyPad: 5 }] };
(0, eval)(readFileSync(at('os/app/reference-math.js'), 'utf8'));
const math = S88App.referenceMath || globalThis.referenceMath;
const ac = { sampleRate: 48000, createBuffer(n, frames, sampleRate) {
  const data = Array.from({ length: n }, () => new Float32Array(frames));
  return { sampleRate, getChannelData: i => data[i] };
} };
async function render(delay, scale) {
  let pos = 0, freed = false;
  const web = { offline: async () => ({
    call(cmd, opts) { if (cmd === 'locate') assert.equal(opts.bar, 4); if (cmd === 'play') pos = -delay; return true; },
    process(n) {
      const v = Float32Array.from({ length: n }, () => scale * Math.sin(2 * Math.PI * 440 * pos++ / ac.sampleRate));
      return [v, v];
    },
    status: () => ({ mix: { latency: delay } }), free() { freed = true; }
  }) };
  const b = await F.passage(web, ac, {}, [], 4, 48001, () => true);
  assert.ok(freed); return b;
}
const a = await render(17, .5), b = await render(3021, .25);
assert.deepEqual(a.getChannelData(0), b.getChannelData(1).map(v => v * 2));
const trim = F.matchPair(math, [a, b]);
assert.equal(trim[1], 0); assert.ok(Math.abs(trim[0] + 6.0206) < .001);
assert.deepEqual(F.matchPair(math, [b, a]), [...trim].reverse());
assert.equal(F.matchPair(math, [a, await render(0, 0)]), null);
ok('the same passage after unequal delays, integrated match by attenuation only and no match to silence');

globalThis.S88D = { insertParams: () => [], effectSheet: () => s };
const source = { type: 'USER', on: 1, p: s.params.map(q=>q.def), mix: 80, key: -1, keyPad: -1, keyHp: 42 };
const before = structuredClone(source);
const ctx = F.context({ get: () => source, song: () => ({}), run: () => assert.fail('song edit while comparing') });
let changes = 0;
ctx.drafts = { a: F.snapshot(source), b: F.snapshot(source), on: 'b', audio: { changed() { changes++; } } };
ctx.put(0, 43); ctx.put('mix', 25); ctx.change('insert.key', { value: 0 }); ctx.change('insert.bypass', {});
assert.equal(changes, 4);
assert.deepEqual(ctx.x(), { ...source, p: [43, ...before.p.slice(1)], mix: 25, key: 3, keyPad: 5, on: 0 });
ctx.drafts.on = 'a'; assert.deepEqual(ctx.x(), before); assert.deepEqual(source, before);
ok('both versions own their controls, Mix, bypass and trigger without touching the song');

const callbacks = new Map(), view = { place: { t: 0, slot: 0 }, sheet: {...pitch,lab:{kind:"pitch"}}, p:()=>Array(pitch.params.length).fill(50) };
globalThis.S88.watch = (_, kind, fn) => { callbacks.set(kind, fn); return () => callbacks.delete(kind); };
for (const [mix,input,output,expected] of [
  [0,[3],[3],false], [10,[4],[3],false], [50,[3],[1],true],
  [100,[9],[1],true], [50,[9,-1],[2,1],true]
]) {
  const tap=S.taps({...view,mix:()=>mix},['level'],()=>{});
  callbacks.get('level')({live:true,in:input,out:output});
  assert.equal(tap.alerts(false).some(s=>/clipping/i.test(s)),expected,'wet trim at '+mix+'%');
  tap.stop();
}
{
  let mix=100;
  const tap=S.taps({...view,mix:()=>mix},['level'],()=>{});
  callbacks.get('level')({live:true,in:[4],out:[1]});
  assert.equal(tap.alerts(false).length,1);
  mix=10;
  assert.equal(tap.alerts(false).length,0);
  callbacks.get('level')({live:true,in:[4],out:[3]});
  assert.equal(tap.alerts(false).length,0);
  tap.stop();
}
const watched = S.taps(view, ['level', 'gain'], () => {});
assert.equal(watched.word(), '');
callbacks.get('level')({ live: true, in: [-6], out: [1] }); assert.equal(watched.word(), '');
callbacks.get('gain')({ live: true, gr: [-1] }); assert.equal(watched.word(), 'live');
assert.ok(watched.alerts(false).some(s => /clipping/i.test(s)));
assert.equal(S.reduction({params:[]},[],1),undefined);
globalThis.S88.watch.fake = true; assert.equal(watched.word(), 'test');
callbacks.get('level')({ live: false }); assert.equal(watched.word(), '');
watched.stop(); assert.equal(callbacks.size, 0);
globalThis.S88.watch = (_, kind, fn) => { if (kind === 'gain') throw Error('full'); callbacks.set(kind, fn); return () => callbacks.delete(kind); };
const full = S.taps(view, ['level', 'gain'], () => {});
assert.ok(full.refused); assert.equal(callbacks.size, 0); assert.equal(full.word(), '');
ok('no partial Live, no simulated Live, clipping reported and no leaked subscriptions on refusal');

// Exercise the shared monitor with a controllable audio clock. The audio sources must run
// together even while one is silent. Neither a switch nor a close can write a gain to the song.
{
  const gains = [], starts = [], stops = [], labels = [], scheduled = new Map();
  const gain = () => ({
    gain: { value: 1, cancelAndHoldAtTime() {}, linearRampToValueAtTime(v, t) { this.value = v; this.end = t; } },
    connect() {}, disconnect() {}
  });
  const audio = {
    ...ac, currentTime: 5,
    createGain() { const node = gain(); gains.push(node.gain); return node; },
    createBufferSource() { return {
      connect(node) { return node; },
      start(t) { starts.push(t); }, stop(t) { stops.push(t); }
    }; }
  };
  let released = 0, playing = true, poll;
  const bus = { mine: gain(), reference: gain(), release() { released++; } };
  const web = { context: () => audio, compare: () => bus, offline: async () => {
    let signal, i = 0;
    return {
      call(name, json) {
        if (name === 'setSong') signal = JSON.parse(json).inserts[0].mix / 100;
        if (name === 'play') i = 0;
        return true;
      },
      process(n) {
        const chunk = Float32Array.from({ length: n }, () => signal * Math.sin(i++ * .1));
        return [chunk, chunk];
      },
      status: () => ({ mix: { latency: 12 } }), free() {}
    };
  } };
  const env = { document: {}, performance: { now: () => 0 },
    setTimeout(fn, ms) { scheduled.set(ms, fn); return ms; }, clearTimeout(ms) { scheduled.delete(ms); },
    setInterval(fn) { poll = fn; }, clearInterval() { poll = null; },
    S88: { songForEngine: JSON.stringify }, S88L10n: { t: id => id }, S88Web: web,
    S88Ops: { applyAll: (s, inserts) => ({ ...s, inserts }) },
    S88App: { playing: () => playing, referenceMath: math, insOps: (s, at, fn) => fn(s.inserts.slice()) },
    S88L: { songWithMedia: async json => ({ song: JSON.parse(json), media: [] }), mediaOf: () => [] }
  };
  for(const file of ['kit/fx-face.js','kit/fx-compare.js']) vm.runInNewContext(readFileSync(at(file), 'utf8'), env);
  const host = { song: () => ({ inserts: [source], bpm: 240 }), at: { t: 0, slot: 0 } };
  const drafts = { a: F.snapshot(source), b: { ...F.snapshot(source), mix: 40 }, on: 'a' };
  const preview = env.S88FxFace.monitor(host, drafts, s => labels.push(s));
  await scheduled.get(220)();
  assert.equal(labels.at(-1), 'fxface-matched');
  assert.deepEqual(starts, [5.005, 5.005]); assert.equal(bus.mine.gain.value, 0);
  assert.ok(Math.abs(gains[0].value - .5) < .001); assert.equal(gains[1].value, 0);
  drafts.on = 'b'; preview.flip();
  assert.equal(gains[0].value, 0); assert.equal(gains[1].value, 1);
  assert.equal(gains[0].end, gains[1].end); assert.ok(gains[0].end > audio.currentTime);
  assert.equal(starts.length, 2);
  playing = false; poll(); assert.equal(bus.mine.gain.value, 1); assert.equal(stops.length, 2);
  scheduled.get(40)(); assert.equal(released, 1);
  preview.changed(); preview.close();
  assert.equal(poll, null); assert.ok(!scheduled.has(220)); assert.deepEqual(source, before);
  ok('A and B start on one clock, crossfade without restarting, and release on stop or close');
}
