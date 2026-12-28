// The face of a built-in effect (ui/kit/fx-face.js, fx-shapes.js): what an effect says of itself in SPL, the one list
// that is made of it, and the drawing of a dip held to what the engine does.
//   node tests/fx-face.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { engine, X } from '../tools/make_fx_pictures.mjs';
const ok = t => console.log('ok   ' + t), at = f => new URL('../ui/' + f, import.meta.url);
for (const f of ['os/core/micro.js', 'os/core/micro-frame.js', 'os/core/spl.js', 'os/core/spl-bands.js', 'os/core/spl-effect.js', 'os/core/micro-ported.js', 'kit/fx-shapes.js', 'kit/fx-furnace.js', 'kit/fx-mortar.js', 'kit/fx-sawmill.js', 'kit/fx-camshaft.js', 'kit/fx-face.js']) (0, eval)(readFileSync(at(f), 'utf8'));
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

// ---- values, said and typed
const pump = E.sheet(OWN.PUMP), comp = E.sheet(PORTED.COMPRESSOR), nice = x => x, by = (q, id) => q.params.find(p => p.id === id);
assert.equal(F.valueOf(by(comp, 'THRESHOLD'), 60, nice), '−24 dB'); assert.equal(F.valueOf(by(comp, 'RATIO'), 46, nice), '4:1'); assert.equal(F.valueOf(by(pump, 'EVERY'), 40, nice), '1/4');
for (const [q, text, want] of [[by(comp, 'THRESHOLD'), '-24', 60], [by(comp, 'THRESHOLD'), '−24 dB', 60], [by(comp, 'RATIO'), '4:1', 46], [by(pump, 'KEYTOP'), '20k', 100], [by(pump, 'KEYTOP'), '1 kHz', 48], [by(comp, 'ATTACK'), '900', 100]]) assert.equal(Math.round(F.typed(q, text)), want, text);
assert.equal(F.typed(by(comp, 'RATIO'), 'loud'), null);
ok('a value is said with its unit, and read back as it is typed');

// ---- the drawing of the dip, and the dip
const e = await engine(), P = more => pump.params.map(q => (more[q.id] == null ? q.def : typeof more[q.id] === 'string' ? +Object.keys(q.marks).find(k => q.marks[k] === more[q.id]) : S.knobAt(q, more[q.id])));
let worst = 0;
// (with only the lows, a little of the 40 Hz test tone is left by the slope of the split)
for (const [bpm, more] of [[120, {}], [87, { EVERY: '1/2', LENGTH: 100, BEND: -60 }], [174, { EVERY: '1/8', HOLD: 40, BEND: 80, DEPTH: 100 }], [140, { EVERY: '1/4', LOWS: 100, LENGTH: 40, AHEAD: 20 }], [120, { EVERY: '1/4', PATTERN: 'Off beat' }], [120, { EVERY: '1/8', PATTERN: 'Gallop' }]]) {
  const p = P(more).map(Math.round), d = S.dip(pump, p, bpm, 100), got = X.measure(e, { type: 'USER', micro: OWN.PUMP, p, mix: 100, bpm, view: 'dip', turn: d.beats, hears: d.hits, odd: d.pattern > 1, depth: 0 });
  assert.equal(got.kind, 'dip');
  got.gain.forEach((g, i) => { const x = got.from + got.wide * i / (got.gain.length - 1); if (x < -d.fall - 0.01 || (x > -0.01 - d.fall && x < 0.01) || x > 1 - d.fall - 0.02) return; const off = Math.abs(g - S.dipGain(d, x)); worst = Math.max(worst, off); assert.ok(off < (d.lows ? 0.06 : 0.035), `${JSON.stringify(more)} at ${bpm}, ${x.toFixed(3)} of a note: ${g} and not ${S.dipGain(d, x).toFixed(3)}`); });
}
ok('the drawing of a dip is the dip the engine makes, within ' + (worst * 100).toFixed(1) + ' %');
{ const d = S.dip(pump, P({ ON: 'Hits' }), 120), got = X.measure(e, { type: 'USER', micro: OWN.PUMP, p: P({ ON: 'Hits' }).map(Math.round), mix: 100, bpm: 120, view: 'dip', turn: 1, hears: true, depth: 0 });
  const low = got.gain.indexOf(Math.min(...got.gain)), ms = (got.from + got.wide * low / (got.gain.length - 1)) * d.note * 1000; assert.ok(ms > -3 && ms < 8 && Math.min(...got.gain) < 0.35, 'lowest ' + ms.toFixed(1) + ' ms after the hit'); ok('a hit of another track sets the test off: lowest ' + ms.toFixed(1) + ' ms after it'); }

// ---- the compressor's test: nothing below the threshold is turned down, and what is, by its ratio
const loud = X.measure(e, { type: 'COMPRESSOR', p: [60, 46, 50, 50], mix: 100, bpm: 120, view: 'loudness' });
assert.equal(loud.kind, 'loudness'); assert.equal(loud.before.length, loud.gr.length); assert.ok(Math.min(...loud.gr) < -6 && Math.max(...loud.gr) > -0.2);
const none = X.measure(e, { type: 'COMPRESSOR', p: [100, 46, 50, 50], mix: 100, bpm: 120, view: 'loudness' }); assert.ok(Math.min(...none.gr) > -2.5, 'at 0 dB it leaves the hits alone: ' + Math.min(...none.gr));
ok('the test of loudness: turned down ' + (-Math.min(...loud.gr)).toFixed(1) + ' dB, and hardly at all with the threshold at the top');

// ---- Drive: the curve it draws, and what it says it adds, are the program's own. Held here to the engine
const drive = PORTED.DRIVE, HANDS = [[40, 60, 20, 60], [0, 60, 0, 60], [100, 30, 100, 60], [20, 10, 50, 100], [75, 100, 0, 40]]; let bent = 0, added = 0;
for (const p of HANDS) {
  const c = E.probe(drive, p, 'transfer'), hz = 3, turn = 44100 / hz, sung = i => 0.98 * Math.sin(2 * Math.PI * hz * i / 44100), y = e.bench.play({ type: 'DRIVE', p, mix: 100 }, 120, {}, 'slow', sung, 1);
  // (a filter lags, so a place on the curve is the mean of the way up through it and the way down)
  for (let q = 0.25; q < 0.75; q += 0.002) {
    const i = Math.round((1 + q) * turn), j = Math.round((1.5 - q + (q < 0.5 ? 0 : 1)) * turn), v = sung(i), f = (v + 1) * 32, k = Math.min(63, Math.floor(f)), drawn = c.y[k] + (f - k) * (c.y[k + 1] - c.y[k]);
    if (Math.abs(drawn) > 0.03 && Math.abs(v) > 0.05) bent = Math.max(bent, Math.abs(20 * Math.log10(Math.abs((y.L[i] + y.L[j]) / 2 / drawn))));
  }
  const h = E.probe(drive, p, 'harmonics'), g = X.measure(e, { type: 'DRIVE', p, mix: 100, bpm: 120, view: 'harmonics' });
  h.db.forEach((v, i) => { if (v > -60) added = Math.max(added, Math.abs(v - g.db[i])); });
}
assert.ok(bent < 0.5, 'the curve: ' + bent.toFixed(2) + ' dB off'); assert.ok(added < 0.5, 'the harmonics: ' + added.toFixed(2) + ' dB off');
ok('Drive bends as it is drawn, within ' + bent.toFixed(2) + ' dB, and adds what it says, within ' + added.toFixed(2) + ' dB');

// ---- Pitch fix: the line it draws is the line that comes out
const may = k => !!(0xab5 >> (k % 12) & 1), phrase = S.sungPhrase(may);
for (const [speed, amount, ease] of [[20, 85, 30], [0, 100, 0], [60, 60, 80]]) for (const live of [0, 1]) {
  const drawn = S.tuned(phrase, may, { speed: speed * 4, amount: amount / 100, ease: ease / 100 }), got = X.measure(e, { type: 'PITCH FIX', p: [0, 0, 0, speed, amount, ease, 50, live], mix: 100, bpm: 120, key: 0, scale: 'MAJOR', view: 'notes', phrase }), off = [];
  got.given.forEach((v, i) => { if (v && drawn[i * 2]) off.push(Math.abs(v - drawn[i * 2]) * 100); }); off.sort((a, b) => a - b);
  assert.ok(off.length > 250 && off[off.length >> 1] < 2 && off[Math.floor(off.length * 0.9)] < 8, `${speed} ${amount} ${ease}: ${off[off.length >> 1]} cents, ${off[Math.floor(off.length * 0.9)]} for nine in ten`);
  assert.ok(Math.abs(got.late - (live ? 6 : 55)) < 5, 'late by ' + got.late + ' ms');
}
ok('Pitch fix gives the notes it draws, within 2 cents, 8 where it slides');

// ---- a sound that is the engine's: its file has words and settings, and no sound
const { NATIVE_FACES } = globalThis.S88Micro, face = `effect T\n  about "A test."\n  knob A = 10\n  faceplate "T"\n  native t\n  family pitch\n  control A "First" linear 0 100 "%" "One."\n`;
assert.equal(E.sheet({ spl: face + 'end' }).native, 't'); assert.throws(() => E.from(face + '  left = left * 2\nend'), /in the engine/);
assert.deepEqual(Object.keys(NATIVE_FACES).sort(), ['CAMSHAFT', 'DELAYLAB', 'FILTERLAB', 'FREQLAB', 'FURNACE', 'FUZZLAB', 'LIMITLAB', 'MODLAB', 'MORTAR', 'PITCH FIX', 'SAWMILL', 'SURGICAL EQ', 'VERBLAB', 'walnut']);
for (const [n, q] of Object.entries(NATIVE_FACES)) { const s = E.sheet(q); assert.ok(s.family && s.picture && s.presets.length >= 4 && s.out.length <= 6, n); }
ok('a native effect has a file of words, and code in it is refused');

// All go through the same choices about meters, movement and versions.
const pitch = E.sheet(NATIVE_FACES['PITCH FIX']);
const eq = E.sheet(NATIVE_FACES['SURGICAL EQ']);
assert.equal(eq.params.length, 100);
assert.equal(eq.presets[3].values[74], 50);
assert.equal(eq.input.label, 'Hears');
const precise = F.typed(eq.params[70], '7.325k');
assert(Math.abs(S.real(eq.params[70], precise) - 7325) < .01);
assert.equal(F.valueOf(eq.params[70], precise, nice), '7325 Hz');
for (const q of [pump, comp, E.sheet(drive), pitch, eq, E.sheet(NATIVE_FACES.walnut)]) {
  assert.ok(q.family && q.picture && S.SHAPES[q.picture.kind], q.name);
  assert.ok(q.presets.length >= 4 && q.out.length <= 6);
  assert.ok(q.params.every(p => typeof p.movable === 'boolean' && p.label !== 'Live'));
}
assert.equal(by(pitch, 'SINGING').label, 'Singing now');
assert.equal(by(pump, 'DEPTH').movable, true);
for (const id of ['EVERY', 'LOWS', 'SOLO']) assert.equal(by(pump, id).movable, false);
assert.equal(pump.input.label, 'Hears'); assert.equal(comp.input.label, 'Ducked by');
assert.deepEqual(comp.beside.handles.map(h => h.knob), ['THRESHOLD', 'RATIO']);
const cp = comp.params.map(q => q.def);
for (const db of [-60, -27, -24, -21, -12.6, 0]) {
  const wet = S.compOut(comp, cp, db);
  assert.equal(S.compOut(comp, cp, db, 0), db);
  const half = 20 * Math.log10((10 ** (wet / 20) + 10 ** (db / 20)) / 2);
  assert.ok(Math.abs(S.compOut(comp, cp, db, 50) - half) < 1e-6);
}
assert.equal(S.compOut(comp, cp, -40, 100, true), -40);
for (const db of [-14.65, -12.6, -10.55]) assert.ok(Math.abs(S.compOut(comp, cp, db) - db) < 1);
ok('six declarations, movement eligibility, and a transfer curve including makeup, ducking and Mix');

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

globalThis.S88D = { insertParams: () => [], effectSheet: () => pump };
const source = { type: 'USER', on: 1, p: P({}), mix: 80, key: -1, keyPad: -1, keyHp: 42 };
const before = structuredClone(source);
const ctx = F.context({ get: () => source, song: () => ({}), run: () => assert.fail('song edit while comparing') });
let changes = 0;
ctx.drafts = { a: F.snapshot(source), b: F.snapshot(source), on: 'b', audio: { changed() { changes++; } } };
ctx.put(0, 43); ctx.put('mix', 25); ctx.change('insert.key', { value: 0 }); ctx.change('insert.bypass', {});
assert.equal(changes, 4);
assert.deepEqual(ctx.x(), { ...source, p: [43, ...before.p.slice(1)], mix: 25, key: 3, keyPad: 5, on: 0 });
ctx.drafts.on = 'a'; assert.deepEqual(ctx.x(), before); assert.deepEqual(source, before);
ok('both versions own their controls, Mix, bypass and trigger without touching the song');

const callbacks = new Map(), view = { place: { t: 0, slot: 0 }, sheet: comp };
globalThis.S88.watch = (_, kind, fn) => { callbacks.set(kind, fn); return () => callbacks.delete(kind); };
const watched = S.taps(view, ['level', 'gain'], () => {});
assert.equal(watched.word(), '');
callbacks.get('level')({ live: true, in: [-6], out: [1] }); assert.equal(watched.word(), '');
callbacks.get('gain')({ live: true, gr: [-1] }); assert.equal(watched.word(), 'live');
assert.ok(watched.alerts(false).some(s => /clipping/i.test(s)));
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
  vm.runInNewContext(readFileSync(at('kit/fx-face.js'), 'utf8'), env);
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

// Surgical EQ live curve: unmodulated edits must not snap back to a stale meter row,
// while modulated parameters still follow the engine meter.
{
  const p = eq.params.map(q => q.def);
  const staleRow = [0, 0, 100, ...p, ...Array(8).fill(0), ...Array(8).fill(-30)];
  p[1] = 75; // user just dragged Band 1 gain to +9 dB
  globalThis.S88.status = { mix: { insertNow: [staleRow] } };
  globalThis.S88Plain = { h: () => ({ append() {} }) };
  let isMod = false, cleared = 0;
  // Drive the fall and the gaps between tap callbacks without wall-clock waits.
  let time = 1000, other = -1, beside;
  const env = { clearTimeout, performance: { now: () => time }, S88Plain: globalThis.S88Plain,
    S88: { status: globalThis.S88.status, watch(place, kind, receive) {
      beside = receive;
      return () => { beside = null; };
    } } };
  vm.runInNewContext(readFileSync(at('kit/fx-shapes.js'), 'utf8'), env);
  const shape = env.S88FxShapes.SHAPES.surgical({
    id: 'eq', sheet: eq, small: false, place: { t: 0, slot: 0 },
    p: () => p, mix: () => 100, selected: () => 0, other: () => other,
    cleared: () => cleared, ghost: () => null, modulated: k => isMod && k === 1,
    solo() {}, put() {}, done() {}, value: () => '0'
  });
  const unmod = shape.look(400, 200, 'live');
  assert.ok(!unmod.html.includes('fs-limit'), 'stale meter row must not paint phantom modulation');
  isMod = true;
  const mod = shape.look(400, 200, 'live');
  assert.ok(mod.html.includes('fs-limit'), 'modulated band must show baseline against engine meter');
  p[6] = 25;
  const moving = shape.look(400, 200, 'live');
  assert.match(moving.html, /class="eq-level" d="M[^ ]+ 164L[^ ]+ 69.3"/);
  assert.match(moving.html, /class="eq-threshold"/);
  p[5] = 25;
  assert.notEqual(shape.look(400, 200, 'live').html, moving.html);
  assert.doesNotMatch(shape.look(400, 200, '').html, /eq-level/);
  p[80] = 100;
  assert.doesNotMatch(shape.look(400, 200, 'live').html, /eq-threshold/);
  p[90] = 100;
  const bins = new Float32Array([-20, -40]);
  const show = () => shape.look(400, 200, '').html;
  const frame = (ms = 100) => {
    shape.hear('spectrum', { in: bins, out: bins });
    time += ms;
    return show();
  };
  const peak = html => html.match(/class="eq-peak" d="([^"]+)"/)?.[1];
  const output = html => html.match(/class="fs-does strong" d="([^"]+)"/)?.[1];
  other = 1;
  show();
  beside({ live: true, out: bins });
  const start = frame(1);
  assert.match(peak(start), / 164L/, 'no jump from a stale clock');
  const first = frame();
  assert(output(first).startsWith(peak(first)), 'peak follows the drawn output before level arrives');
  bins.fill(-70);
  assert.equal(peak(frame()), peak(first));
  time += 210;
  const falling = show();
  assert.match(falling, /eq-overlap/);
  assert.notEqual(output(falling), output(first));
  p[89] = 100;
  const frozen = show();
  assert.equal(output(frozen), output(falling));
  assert.match(frozen, /eq-overlap/);
  bins.fill(-10);
  assert.equal(frame(), frozen);
  ++cleared;
  assert(!peak(frame()));
  p[89] = 0;
  assert.notEqual(peak(frame()), peak(first));
  shape.reset();
  assert(!peak(show()));
  other = -1;
  p[89] = 100;
  bins.fill(-96);
  assert(!output(frame()));
  bins.fill(-10);
  assert.match(output(frame(0)), / 37.8L/, 'freeze armed in silence captures the first sound');
  p[89] = 0;
  bins.fill(-96);
  for (let i = 0; i < 60; ++i) frame(33);
  assert(!output(show()));
  assert.equal(shape.moving(), false, 'silent taps settle');
  p[80] = p[89] = p[90] = 0;
  p[6] = 50;
  p[1] = 55;
  const paths = new Set();
  for (const [v, scale] of [[0, 3], [33, 6], [67, 12], [100, 24]]) {
    p[91] = v;
    const html = shape.look(400, 200, '').html;
    assert(html.includes('>' + scale + '</text>') && html.includes('>-' + scale + '</text>'));
    paths.add(html.match(/class="fs-out" d="([^"]+)"/)[1]);
  }
  assert.equal(paths.size, 4);
  ok('Surgical EQ freezes copied samples, holds output peaks and clears them while frozen');
  ok('Surgical EQ live curve follows local edits immediately and engine meter only when modulated');
}
