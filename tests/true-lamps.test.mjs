// What the lamps and needles of the instruments are worked out from (ui/kit/true-lamps.js): a needle as a VU meter's, however many
// pictures a second; the West Distributor's dials as its rack turns them; the voices' lamps from the engine's word.
//   node tests/true-lamps.test.mjs
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url), H = require('./headless.js').boot(); await H.ready;
const root = new URL('../', import.meta.url), text = f => readFileSync(new URL(f, root), 'utf8');
for (const f of ['ui/kit/true-lamps.js', 'ui/kit/rack-signals.js']) require(new URL(f, root).pathname);
const T = window.S88True, near = (a, b, d, what) => assert(Math.abs(a - b) <= d, what + ': ' + a + ', ' + b);

// ---- the needle: 99 in a hundred within 0.3 s, 1 to 1.5 in a hundred past it, and the same at any picture rate
{ const at = (hz, secs) => { const n = T.needle(); for (let i = 0; i < Math.round(secs * hz); ++i) n.to(1, 1 / hz); return n.v; };
  near(at(1000, 0.3), 0.99, 0.01, 'a VU needle at 0.3 s'); for (const hz of [10, 30, 60]) near(at(hz, 0.3), at(1000, 0.3), 1e-6, hz + ' pictures a second');
  let top = 0; for (let ms = 0; ms < 1000; ++ms) top = Math.max(top, at(1000, ms / 1000)); assert(top > 1.01 && top < 1.015, 'past it by ' + top);
  const n = T.needle(); n.to(1, 0.3); n.to(0, 0.3); near(n.v, 0, 0.02, 'as quick to fall'); n.to(0, 5); assert.equal(n.v, 0, 'and it comes to rest'); assert.equal(n.at(0.4), 0.4); }
near(T.loud(0.25), 1, 1e-9, 'the end of the scale is -12 dBFS'); near(T.rms(Float32Array.from({ length: 4800 }, (_, i) => Math.sin(i / 48 * 2 * Math.PI))), Math.SQRT1_2, 1e-4, 'the level of a full sine');

// ---- which voices sound: the engine's word, and none where it says nothing
{ const M = window.S88, was = M.activity;
  Object.assign(window, { S88Plain: { meters: { source: M } } });
  M.activity = [[0, 0], [0.4, 0.13, 0.15, 0, 0], [0, 0]];
  assert.deepEqual([0, 1, 2, 3, 4].map(i => T.sounds(1, i)), [true, false, true, false, false]); assert.equal(T.sounds(0), false); assert.equal(T.sounds(1), true); assert.equal(T.alone(1), true);
  M.activity[2][1] = 0.05; assert.equal(T.alone(1), false, 'another still falls'); M.activity = undefined; assert.equal(T.sounds(1), null, 'nobody says'); assert.equal(T.alone(1), false); M.activity = was; }

// ---- the West Distributor: every voltage and gate as the rack's own control side makes it
{ const { S88Racks: R, S88RackSignals: X, S88WestLab: Lab, S88WestDistributorDsp: D, S88LabStore: Store } = window, data = JSON.parse(text('ui/spl/racks.json')), lib = async n => (data.libs[n] ? text('ui/spl/libraries/' + data.libs[n]) : null);
  let far = 0, compared = 0;
  for (const id of Object.keys(D.PRESETS)) for (const running of [1, 0]) {
    const s = Store.state('west', { labs: {} }) || {}; const st = JSON.parse(JSON.stringify(D.applyPreset({ ...JSON.parse(JSON.stringify(s)) }, id) || s)); st.running = running; st.rates = st.rates.map(r => Math.min(r, 0.09)); // (slow enough to be seen, on the lowest note)
    const b = await R.run(text('ui/spl/racks/west-distributor.spl'), { lib }); assert(b.ok, b.error); const g = JSON.parse(JSON.stringify(b.built[0].graph)); Lab.dial(g, st, null); const its = Lab.unit(g).node.inner;
    const probes = [0, 1, 2, 3].flatMap(c => [...'ABCDE'].map(o => ({ node: 'dial' + (c + 1) + '.v' + o, port: 0 }))).filter(q => its.nodes.some(n => n.id === q.node)); assert(probes.length >= 16, 'the rack has its voltages: ' + probes.length);
    const read = X.reader(its, probes, { note: 24 }), rt = D.rest(st, D.createRuntime()); let was = 0;
    for (let i = 1; i <= 40; ++i) { const now = i * 0.11, seen = read.to(now, 1); D.rackTick(st, rt, now - was, 1); was = now;
      probes.forEach((q, k) => { const mine = rt.volts[q.node[4] - 1]['ABCDE'.indexOf(q.node.at(-1))]; if (!Number.isFinite(seen[k])) return; ++compared; far = Math.max(far, Math.abs(mine - seen[k])); }); } }
  console.log('  the dials:', compared, 'voltages, the farthest', far.toFixed(4)); assert(compared > 3000); assert(far < 0.03, 'the page and the rack agree: ' + far);
  // (too fast to be seen: what it comes to on the whole)
  { const st = JSON.parse(JSON.stringify(Store.state('west'))), slow = D.createRuntime(), quick = D.createRuntime(), sum = Array(20).fill(0), gate = [0, 0, 0, 0]; st.running = 1; st.rates = [1, 1, 1, 1]; for (let i = 0; i < 1000; ++i) { D.rackTick(st, slow, 0.001); slow.volts.flat().forEach((v, k) => { sum[k] += v / 1000; }); slow.lpg.forEach((v, k) => { gate[k] += v / 1000; }); }
    D.rackTick(st, quick, 1, 100); assert(quick.fast.every(Boolean) && !slow.fast.some(Boolean)); quick.volts.flat().forEach((v, k) => near(v, sum[k], 0.003, 'voltage ' + k)); quick.lpg.forEach((v, k) => near(v, gate[k], 0.003, 'gate ' + k)); }
  const st = Store.state('west'), rt = D.createRuntime(); D.rackTick(st, rt, 0.3); D.rest(st, rt); assert([...rt.lpg, ...rt.pulseFlash, ...rt.leadVolt, ...rt.outLevel, ...rt.volts.flat()].every(v => v === 0), 'all out when nothing sounds');
  D.rackTick(st, rt, 0.3); const loud = Math.max(...rt.outLevel); st.master *= 0.3; D.rackTick(st, rt, 0); assert(Math.max(...rt.outLevel) < loud * 0.5, 'the master turned down'); }



function panel() {
  let ms = 2000, serial = 0, live = 0, flat = 0;
  const timers = new Map(), advance = n => {
    ms += n;
    for (const [id, job] of timers) if (job.at <= ms) {
      timers.delete(id);
      job.fn();
    }
  };
  const w = {
    innerHeight: 600, innerWidth: 800,
    document: { createElement: () => ({}) }, performance: { now: () => ms },
    setTimeout(fn, delay) { timers.set(++serial, { fn, at: ms + delay }); return serial; },
    clearTimeout(id) { timers.delete(id); },
    ResizeObserver: class { observe() {} disconnect() {} },
    S88: { song: {} }, S88NetUnits: { get: () => ({ in: [] }) },
    S88Wholes: { headOf() {} }, S88Hosts: { at() {}, params: () => [] },
    S88ClassicLay: { define(id, spec) { w.face = spec; } }
  };
  const load = name => runInNewContext(text('ui/kit/' + name + '.js'), { window: w, performance: w.performance });
  for (const name of ['true-lamps', 'display', 'classics/pictured']) load(name);
  const canvas = () => ({
    dataset: {}, isConnected: true, visible: true, cloneNode: canvas,
    closest() { return null; },
    replaceWith(n) { this.isConnected = false; w.cv = n; },
    getClientRects() {
      return [{ left: 0, right: 100, top: this.visible ? 0 : 700, bottom: 800 }];
    },
    addEventListener(k, f) { this[k] = f; }, removeEventListener(k) { delete this[k]; },
    getContext: () => ({ isContextLost: () => !!w.lost,
      getExtension: () => ({ loseContext() { --live; } }) })
  });
  w.cv = canvas();
  const size = { w: 100, h: 100 }, D = w.S88Display;
  D.add('test', cv => {
    ++live;
    return D.bench.glass(cv, size, () => { w.lost = w.failBuild; return {}; },
      (gl, it, pass, draw) => { draw(); return false; });
  }, () => ({ frames: 0, off() {}, show(draw) { ++flat; draw(); } }));
  return { w, load, advance, counts: () => [live, flat], view: () => D.view(w.cv, 'test', size) };
}

test('a pictured panel draws again with the same settings after a long pause', () => {
  const { w, advance } = panel();
  let draws = 0;
  w.S88Pictured.define('probe', {
    glass: { kind: 'test', wide: [0, 0, 100, 100] }, groups: {}, eyes: [],
    grips: () => [], live: () => false, draw: () => ++draws
  });
  const pic = { dataset: {}, append() {}, querySelector: k => k === 'canvas' ? w.cv : {} };
  const tick = w.face.tick({ querySelector: () => pic }, 0, { module: { knobs: [] } },
    null, { box: [0, 0, 100, 100] });
  assert.equal(draws, 1);
  tick.pause();
  advance(1600);
  tick();
  assert.equal(draws, 2);
  tick.pause();
  advance(1600);
  tick();
  assert.equal(draws, 3);
});

for (const hide of ['pause', 'scroll']) test(hide + ' releases an idle display once', () => {
  const { w, view, advance, counts } = panel(), d = view();
  const tick = () => d.tick(1, false, () => {});
  tick();
  for (let i = 0; i < 200; i++) {
    w.cv.visible = false;
    if (hide === 'pause') d.pause();
    else tick();
    advance(16);
  }
  assert.deepEqual(counts(), [0, 0]);
  w.cv.visible = true;
  tick();
  assert.equal(d.frames, 1);
});

test('an unseen replacement waits for the observer before it takes a context', () => {
  const { w, advance, counts, view } = panel();
  let report;
  w.IntersectionObserver = class {
    constructor(f) { report = on => f([{ target: w.cv, isIntersecting: on }]); }
    observe() {}
    unobserve() {}
  };
  const d = view(), tick = () => d.tick(1, false, () => {});
  tick();
  assert.deepEqual(counts(), [0, 0]);
  report(true);
  tick();
  report(false);
  tick();
  advance(1600);
  tick();
  assert.deepEqual(counts(), [0, 0]);
  report(true);
  tick();
  assert.deepEqual(counts(), [1, 0]);
});

test('loss during construction never paints with an incomplete program', () => {
  const { w, view } = panel(), d = view();
  w.failBuild = true;
  d.tick(1, false, () => assert.fail('painted with a lost context'));
});

test('an idle display restores or falls back when evicted', () => {
  const { w, view, advance, counts } = panel(), d = view();
  const tick = () => d.tick(1, false, () => {});
  tick();
  w.cv.webglcontextlost({ preventDefault() {} });
  advance(100);
  w.cv.webglcontextrestored();
  tick();
  assert.equal(d.frames, 2);
  w.cv.webglcontextlost({ preventDefault() {} });
  advance(2000);
  tick();
  assert.deepEqual(counts(), [0, 1]);
});

test('Sextant pauses its page and forgets a removed panel', () => {
  const { w, load } = panel();
  let made = 0, paused = 0, stopped = 0;
  w.S88Classics = w.S88ClassicLay;
  w.S88RackLabFace = { hold: () => ({ stop() {} }) };
  w.S88SextantFace = { make() {
    ++made;
    return { mount() {}, pause() { ++paused; }, stop() { ++stopped; } };
  } };
  load('classics/sextant');
  const box = { isConnected: true, querySelector: () => null };
  const mount = () => w.face.tick(box, 0, { name: 'six' }, {});
  const tick = mount();
  tick.pause();
  box.isConnected = false;
  tick.pause();
  mount();
  assert.deepEqual([paused, stopped, made], [1, 1, 2]);
});

test('Sideboard reads no rhythms on the next step and stops without a tap', () => {
  const { w, load, advance } = panel();
  let playing = true, reads = 0, moving;
  const state = { voice: 0 }, beats = Array.from({ length: 20 }, (_, i) =>
    ({ name: 'R' + i, at: [20 * (i % 5), 25 * (i >> 2)] }));
  const pat = { len: 16, notes: [{ n: 0, s: 1, p: 90 }] }, lamps = new Float32Array(20);
  w.S88.playSteps = [0];
  w.S88Parts = { show() {} };
  w.S88L10n = { t: k => k };
  w.S88Classics = w.S88ClassicLay;
  w.S88DrumMachines = { defs: { sideboard: { voices: [['K', '', '', 'TUNE']] } } };
  w.S88DrumBeats = { of: () => beats, read() {
    ++reads;
    return { len: 16, hits: [[0, 1, {}]] };
  } };
  w.S88ClassicDrums = { pattern: () => ({ pat, tr: {} }), stateOf: () => state,
    playing: () => playing, params: () => [] };
  w.S88Display = { hand() {}, view: () => ({
    tick(k, active, put) { moving = active; put(lamps); }
  }) };
  load('drum-bench');
  load('classics/sideboard');
  const g = new Proxy({}, { get: () => () => {} });
  const box = { classList: { toggle() {} }, addEventListener() {}, getContext: () => g,
    getBoundingClientRect: () => ({ width: 636 }), querySelectorAll: () => [],
    querySelector: k => k.includes('=') ? null : box };
  const tick = w.face.tick(box, 0, { spec: w.face, place: { track: 0 } });
  tick();
  reads = 0;
  w.S88.playSteps[0] = 1;
  advance(120);
  tick();
  playing = false;
  advance(50);
  tick();
  assert.deepEqual([reads, moving], [0, false]);
  const stopped = lamps[0];
  advance(50);
  state.struck = { k: 0, at: w.performance.now() };
  tick();
  assert(moving && lamps[0] > stopped);
});

test('Spindrift measures a 440 Hz sine on the master scope and the engine tap', () => {
  const { w, load } = panel();
  let draw;
  w.S88Pictured.define = (id, spec) => { draw = spec.draw; };
  load('classics/spindrift');
  for (const rate of [44100, 48000]) for (const tap of [false, true]) {
    const hz = tap ? rate / 4 : rate;
    const sine = Float32Array.from({ length: 2048 }, (_, i) => Math.sin(i * 880 * Math.PI / hz));
    w.S88Plain = { meters: { source: w.S88 }, _audio: { masterScope: () => sine, context: () => ({ sampleRate: rate }) } };
    w.S88.activity = [[1]];
    w.S88.sampleRate = () => rate;
    w.S88.watch = (at, kind, fn) => { fn({ live: tap, wave: sine }); return () => {}; };
    const wave = w.S88True.wave(() => ({ t: 0 })), heights = [];
    draw({ part() {}, beam(x, y, u, v, h) { heights.push(h); } }, {
      v: { stiff: 0, second: 0, odd: 0, top: 1, mix: .5, answer: 0, meet: 0 },
      seen: { note1: Math.log2(440), loud1: 1 }, keep: {}, still: true, on: true,
      wave: wave.samples(), rate: wave.rate
    });
    assert(heights[0] > .9 && heights[1] < .1, hz + ' Hz, first beam ' + heights[0]);
  }
});

test('flat displays reuse the canvas and fill panes in batches', () => {
  const { w, load } = panel();
  w.Path2D = class { rect() {} };
  load('display-boards');
  for (const kind of ['panes', 'vector']) {
    let writes = 0, fills = 0;
    const g = { scale() {}, setTransform() {}, fillRect() { ++fills; }, fill() { ++fills; } };
    const cv = new Proxy({ getContext: k => k === '2d' ? g : null }, {
      set(o, k, v) { ++writes; o[k] = v; return true; }
    });
    const at = Array.from({ length: 20 }, (_, i) => [30 * i, 180]);
    const d = w.S88Display.make(kind, cv, { w: 636, h: 360, at, inks: [[200, 80, 80]] });
    d.show(() => {});
    writes = fills = 0;
    d.show(() => {});
    assert(writes === 0 && fills <= 21 && fills > 0, kind + ': ' + writes + ' writes, ' + fills + ' fills');
  }
});
