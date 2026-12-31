// S88_ENGINE_DIR=build/organ-engine node tests/organ-console.test.mjs
import { createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import assert from 'node:assert/strict';
import { engine, peak, rms, SR } from './hosts-kit.mjs';
import bank from '../ui/presets/patches.json' with { type: 'json' };

/** @param {object} patch */
const song = (patch, extra = {}) => ({
  v: 5, seed: 17, bpm: 120, loop: [0, 2],
  sections: [{ scene: 's1', bars: 2 }], scenes: [{ id: 's1', pats: [0] }],
  mix: { limiter: 0, consoleOn: 0, monoBass: 0, comp: 0, tape: 0, dither: 0 },
  machine: { dac: 'CLEAN' },
  tracks: [{ mode: 0, level: 80, midiCh: 1, sends: [0, 0, 0], patch, ...extra }]
});
/** @param {string} id */
function preset(id, controls = {}) {
  const p = bank.find(q => q.patch.instrument?.id === id)?.patch;
  assert(p?.instrument);
  return { ...p, instrument: { ...p.instrument, controls: { ...p.instrument.controls, ...controls } } };
}
/** @param {number} index */
const layer = index => ({
  algo: 11, filter: 0, slop: 0,
  ops: Array.from({ length: 4 }, (_, i) => i !== index ? { type: 'OFF' } : {
    type: 'PHYS', wave: 33, pos: 32, posY: 0, posZ: 40, cons: 85, snap: 20,
    breath: 30, level: 100, env: { a: 0, d: 100, s: 100, r: 25 }
  })
});
/** @param {Float32Array} a @param {Float32Array} b */
const difference = (a, b) => rms(a.map((x, i) => x - (b[i] ?? NaN)));

for (const index of [0, 1, 2, 3]) {
  test('per-key mono speaker on carrier ' + 'ABCD'[index], async () => {
    const e = await engine(song(layer(index)));
    for (const n of [60, 67]) e.midi(144, n, 100);
    const both = e.stereo(.45);
    assert(peak(both.l) > .01);
    assert.deepEqual(both.l, both.r);
  });
}

test('church reflections continue beyond the 110 ms operator release', async () => {
  const e = await engine(song(preset('pipe-organ')));
  for (const n of [48, 55, 64]) e.midi(144, n, 100);
  const held = rms(e.play(.8));
  for (const n of [48, 55, 64]) e.midi(128, n, 0);
  e.play(.16);
  assert(rms(e.play(.12)) > .01 * held);
  e.play(2);
  assert(peak(e.play(.1)) < 1e-6);
});

for (const id of ['drawbar-organ', 'percussion-organ', 'rock-organ', 'pipe-organ', 'harmonium']) {
  test(id + ' staggered keys, independent engines, live and offline', async () => {
    const s = song(preset(id));
    const a = await engine(s, false, 4096, true);
    const b = await engine(s, false, 4096);
    // The original speaker's envelopes and rack are block dependent.
    // Compare identical callbacks there. Keep the cross-size wind test.
    const wind = id === 'pipe-organ' || id === 'harmonium';
    for (const [status, key, size] of /** @type {const} */ ([[144, 60, 1], [144, 64, 7], [176, 1, 128], [128, 60, 64], [128, 64, 4096]])) {
      a.midi(status, key, 93);
      b.midi(status, key, 93);
      const x = a.stereo(7 * 4096 / SR, size), y = b.stereo(7 * 4096 / SR, wind ? 4096 : size);
      assert(peak(x.l) > .001);
      assert(x.l.every((v, i) => v === y.l[i]) && x.r.every((v, i) => v === y.r[i]),
        'live/offline mismatch at ' + size + ', RMS error ' + difference(x.l, y.l));
    }
    a.midi(176, 120, 0);
    a.play(.5);
    assert(peak(a.play(.1)) < 1e-6);
  });
}

// A disabled chain still lifts its operator out of the parent patch.
const chain = [{ type: 'ECHO', on: 0 }];
for (const lifted of [false, true]) {
  const placement = lifted ? 'lifted' : 'direct';
  test(placement + ' pipe hears the wind dip as other pallets open', async () => {
    /** @param {boolean} load */
    async function take(load) {
      const patch = { filter: 0, ops: [{ type: 'PHYS', wave: 34, pos: 40,
        posY: 64, mangles: lifted ? chain : [], vel: 100, env: { a: 0, d: 100, s: 100, r: 110 } }] };
      const e = await engine(song(patch));
      e.midi(144, 64, 110);
      e.play(.5);
      // These keys open pallets but their post-model gains are near zero.
      if (load) for (let k = 72; k < 78; k++) e.midi(144, k, 1);
      e.play(.25);
      return e.play(.3);
    }
    const a = await take(false), b = await take(true);
    assert(difference(a, b) > .06 * rms(a), 'pressure independent of other keys');
  });
}

for (const id of ['drawbar-organ', 'rock-organ', 'pipe-organ']) {
  test(id + ' repeated keys differ and the loop repeats exactly', async () => {
    const s = song(preset(id), { patterns: [{ name: 'A', len: 32,
      notes: [2, 8].map(step => ({ s: step, n: 60, v: 98, l: 3 })) }] });
    const e = await engine(s);
    e.call('transport', { mode: 'SONG', metro: false });
    e.call('play');
    const a = e.play(4), b = e.play(4);
    assert(peak(a) > .01);
    assert(difference(a.slice(12000, 24000), a.slice(48000, 60000)) > .001);
    assert(a.every((v, i) => v === b[i]), 'loop error ' + difference(a, b));
    e.call('stop');
    e.play(2);
    assert(peak(e.play(.1)) < 1e-6);
  });
}

/** @param {boolean} lifted */
function automated(lifted, curve = 4, id = 'drawbar-organ') {
  const path = ['tracks', 0, 'patch', ...(lifted
    ? ['ops', 3, 'posZ'] : ['instrument', 'controls', 'rotor'])];
  const raw = layer(3);
  const patch = lifted ? {
    ...raw, ops: raw.ops.map(o => ({ ...o, mangles: chain }))
  } : preset(id);
  return { ...song(patch, {
    patterns: [{ name: 'A', len: 32, notes: [{ s: 16, n: 60, v: 94, l: 6 }] }]
  }), autos: [{ id: 'spin', at: path.join('.'), to: [{ p: path }], lo: 0, hi: 127,
    pts: [0, .32, curve, .5, 1, 4] }] };
}

test('short blocks keep the same rotor speed through a drawn ramp', async () => {
  /** @param {number} size */
  async function take(size) {
    const e = await engine(automated(false, 0), false, 4096);
    e.call('transport', { mode: 'SONG', metro: false });
    e.call('play');
    // A whole number of callbacks at each size.
    return e.stereo(5 * 7 * 4096 / SR, size).l;
  }
  const ref = await take(4096);
  assert(peak(ref) > .01);
  for (const size of [1, 7]) {
    const x = await take(size);
    assert(ref.every((v, i) => v === x[i]), 'ramp error ' + size + ' ' + difference(ref, x));
  }
});

/** @param {object} s */
async function locate(s, bar = 1, live = false, wait = .064) {
  const e = await engine(s, false, 128, live);
  if (wait) e.play(wait);
  e.call('transport', { mode: 'SONG', metro: false });
  e.call('locate', { bar });
  e.call('play');
  return e;
}

/** @param {Float32Array} a @param {Float32Array} b */
function same(a, b) {
  assert(peak(a) > .001 && a.every((x, i) => x === b[i]), 'RMS error ' + difference(a, b));
}

for (const placement of ['lifted', 'drawbar-organ', 'percussion-organ', 'rock-organ']) {
  test(placement + ' locates with the rotor settled at the dial', async () => {
    // Rock's CC1 moves TABLE X. Use the actual rotary rack input via the panel.
    const s = automated(placement === 'lifted', 4, placement);
    const spin = s.autos[0];
    assert(spin);
    spin.hi = 100;
    const early = (await locate(s)).play(.5);
    spin.pts[3] = .95;
    const late = (await locate(s, 1, true)).play(.5);
    // A locate skips the motor's roughly 5 s spin-up. Playing through
    // a change with a key down can sound different in that interval.
    same(early, late);
    spin.pts = [0, 1, 4];
    same(early, (await locate(s)).play(.5));
    spin.pts = [0, 0, 4];
    assert(difference(early, (await locate(s)).play(.5)) > .01 * rms(early));
  });
}

test('locate uses the additive lane rest, limits and destination map', async () => {
  const s = automated(false);
  const lane = s.autos[0];
  assert(lane && lane.to[0]);
  // Rest 40, plus 30 clamped to 60, then the last stop of the map.
  Object.assign(lane, { add: 1, hi: 60, pts: [0, .5, 0, .9, 1, 4] });
  Object.assign(lane.to[0], { m: [0, 43, 92] });
  const x = (await locate(s)).play(.5);
  Object.assign(lane, { add: 0, hi: 92, pts: [0, 1, 4] });
  Object.assign(lane.to[0], { m: [] });
  same(x, (await locate(s)).play(.5));
});

test('a long rotor ramp takes no song-length walk on locate or edit', async () => {
  const s = automated(false, 0);
  s.loop[1] = 192;
  s.sections = Array.from({ length: 12 }, () => ({ scene: 's1', bars: 16 }));
  const spin = s.autos[0];
  assert(spin);
  spin.pts[3] = 191;
  const e = await locate(s, 180);
  function strike() {
    e.midi(144, 60, 100);
    const start = performance.now();
    e.play(128 / SR);
    return performance.now() - start;
  }
  const first = strike();
  assert(peak(e.play(.1)) > .001);
  assert(e.call('setSong', JSON.stringify({ ...s, swing: 55 })));
  const edit = strike();
  console.log('bar 180, ms for locate and edit', first, edit);
  assert(Math.max(first, edit) < 50); // generous headroom for CI, formerly >100 ms
});

test('running locate to bar one restarts the contact sequence', async () => {
  const s = song(preset('drawbar-organ'), { patterns: [{ name: 'A', len: 32,
    notes: [0, 16].map(step => ({ s: step, n: 60, v: 98, l: 2 })) }] });
  const e = await locate(s, 0);
  e.play(.4);
  e.call('locate', { bar: 1 });
  e.play(1.6);
  same((await locate(s)).play(.25), e.play(.25));
});

test('pre-play silence cannot turn the wheels before a live locate', async () => {
  const s = automated(false, 0);
  same((await locate(s)).play(.5), (await locate(s, 1, true, .32)).play(.5));
});

test('live keys catch moving wheels and a moving speaker between strikes', async () => {
  // With transport stopped, the manual still runs. Brake one copy and
  // disable both scanners to separate wheel phase from speaker movement.
  const manual = (/** @type {number} */ rotor) =>
    engine(song(preset('drawbar-organ', { rotor, scanner: 0 })), false, 128, true);
  const dry = await manual(0), spin = await manual(40);
  const strikes = [];
  for (const gap of [.75, .971, 1.123, .813, 1.337, .899, 1.271, 1.511, 1.053, 1.19]) {
    const [wheel, speaker] = [dry, spin].map(e => {
      e.play(gap);
      e.midi(144, 60, 100);
      const x = e.play(.4).slice(SR / 10); // ignore key contacts
      e.midi(128, 60, 0);
      return x;
    });
    assert(wheel && speaker && rms(wheel) > .001 && rms(speaker) > .001);
    // The level change through the cabinet in six successive 50 ms windows.
    const gain = Float32Array.from({ length: 6 }, (_, i) => {
      const a = i * SR / 20, b = a + SR / 20;
      return rms(speaker.subarray(a, b)) / rms(wheel.subarray(a, b));
    });
    for (const prev of strikes) {
      assert(difference(wheel, prev.wheel) > .01 * rms(wheel), 'wheel repeated');
      assert(difference(gain, prev.gain) > .01, 'speaker repeated');
      assert(difference(speaker, prev.speaker) > .01 * rms(speaker), 'note repeated');
    }
    strikes.push({ wheel, speaker, gain });
  }
});

test('steady drawbar during a live tempo glide matches d0fd8ad0f', async () => {
  const s = song(preset('drawbar-organ'));
  const e = await locate(s, 0, true, 0);
  e.play(.25);
  assert(e.call('setSong', JSON.stringify({ ...s, bpm: 165 })));
  e.play(.25);
  e.midi(144, 60, 100);
  const x = e.stereo(.5);
  const hash = createHash('sha256');
  hash.update(new Uint8Array(x.l.buffer)).update(new Uint8Array(x.r.buffer));
  assert.equal(hash.digest('hex'),
    '273126b8cb249a466134f2a32eb3cad13dab5e782b1a655bfdcc488ed1838d54');
});

test('a pipe entering half a tremulant cycle later catches the same pulse', async () => {
  /** @param {number} delay */
  async function pulse(delay) {
    const e = await engine(song(preset('pipe-organ', { stops: 0, shake: 112 })));
    e.play(delay);
    e.midi(144, 60, 100);
    e.play(.5);
    const audio = e.play(2);
    let x = 0, y = 0;
    // Ten full cycles. Measure the wind in the energy of the tone.
    for (let i = 0; i < 10 * SR / 5.2; i++) {
      const power = (audio[i] ?? 0) ** 2;
      const phase = 2 * Math.PI * 5.2 * i / SR;
      x += power * Math.cos(phase);
      y += power * Math.sin(phase);
    }
    return Math.atan2(y, x);
  }
  assert(Math.cos(await pulse(0) - await pulse(.5 / 5.2)) < -.93);
});

for (const id of ['percussion-organ', 'pipe-organ', 'harmonium', 'violin']) {
  test(id + ' releases held keys when another song replaces the take', async () => {
    const s = song(preset(id));
    const e = await engine(s);
    e.midi(144, 60, 100);
    assert(peak(e.play(.25)) > .001);
    assert(e.call('setSong', JSON.stringify({ ...song(preset('drawbar-organ')), seed: 180 }), 1));
    e.play(.4);
    assert(peak(e.play(.1)) < 1e-6);
  });
}

for (const [from, to] of /** @type {const} */ ([
  ['harmonium', 'drawbar-organ'], ['drawbar-organ', 'drawbar-organ'],
  ['violin', 'drawbar-organ'], ['drawbar-organ', 'violin'], ['violin', 'harmonium']
])) {
  test(from + ' to ' + to + ' drops live controllers with the old song', async () => {
    async function take(dirty = false) {
      const e = await engine(song(preset(from)));
      if (dirty) {
        for (const cc of [1, 5, 64, 65, 66, 67, 74]) e.midi(176, cc, 127);
        e.midi(176, 11, 0);
        e.midi(224, 127, 127);
        e.midi(208, 127, 0);
        e.midi(160, 64, 127);
      }
      e.play(.04);
      assert(e.call('setSong', JSON.stringify({ ...song(preset(to)), seed: 22 }), 1));
      e.play(.1);
      e.midi(144, 64, 100);
      e.play(.15);
      e.midi(128, 64, 0);
      e.midi(144, 72, 100);
      return e.play(.25);
    }
    same(await take(), await take(true));
  });
}

const rank = { type: 'PHYS', wave: 34, pos: 40, posY: 64, vel: 100,
  level: 100, env: { a: 0, d: 100, s: 100, r: 110 } };
const pipe = { algo: 11, slop: 0, filter: 0, ops: [rank] };
const raised = { ...pipe, ops: [{ ...rank, mangles: chain }] };

for (const lifted of [false, true]) {
  test((lifted ? 'lifted' : 'direct') + ' held pipes keep drawing wind across a section PC', async () => {
    async function take(change = false) {
      const s = song(lifted ? raised : pipe, { sounds: [{ patch: pipe }],
        patterns: [{ name: 'quiet', len: 16, notes: [] },
          { name: 'change', len: 16, notes: [{ s: 0, n: 72, v: 1, l: 4 }] }] });
      const scenes = [0, 1].map(i => ({ id: 's' + i, pats: [i] }));
      const sections = scenes.map(({ id }, i) => ({ scene: id, bars: 1, pc: [change ? i : 0] }));
      const e = await locate({ ...s, scenes, sections }, 0);
      e.play(1.5);
      for (let k = 60; k < 66; ++k) e.midi(144, k, 100);
      e.play(.6);
      return e.play(.25);
    }
    // The quiet seventh key moves between pools, changing summation order.
    const a = await take(), b = await take(true);
    assert(peak(a) > .01 && difference(a, b) < 1e-6, 'wind error ' + difference(a, b));
  });
}

test('a lifted unison rank opens no extra pallets', async () => {
  async function take(double = false) {
    const silent = { ...rank, level: 0, mangles: chain };
    const e = await locate(song(double ? { ...pipe, ops: [rank, silent] } : pipe), 0);
    for (const key of [60, 64, 67]) e.midi(144, key, 100);
    return e.play(.35);
  }
  same(await take(), await take(true));
});

test('a lifted pipe attacks at the same reduced pressure as a direct pipe', async () => {
  /** @param {object} patch */
  async function take(patch) {
    const e = await locate(song(patch), 0);
    for (let k = 48; k < 54; k++) e.midi(144, k, 1);
    e.play(.5);
    e.midi(144, 72, 100);
    return e.play(.08);
  }
  same(await take(pipe), await take(raised));
});

test('a muted pipe track leaves the rock master fade bit exact', async () => {
  async function take(extra = false) {
    const s = song(preset('rock-organ'));
    const muted = { ...s.tracks[0], patch: pipe, midiCh: 2, mute: 1 };
    if (extra) Object.assign(s, { tracks: [...s.tracks, muted] });
    const e = await engine(s, false);
    e.midi(144, 60, 110);
    return e.stereo(.1);
  }
  const a = await take(), b = await take(true);
  same(a.l, b.l);
  same(a.r, b.r);
});

test('a split pipe pad sends no reflections past its own fader', async () => {
  async function hit(level = 0) {
    const kit = [{ ...pipe, note: 60, strip: { level } }];
    const patterns = [{ name: 'A', len: 16, notes: [{ s: 0, n: 0, v: 100, l: 2 }] }];
    return (await locate(song({}, { mode: 3, kit, patterns }), 0)).play(.4);
  }
  assert(peak(await hit(90)) > .01);
  assert(peak(await hit(0)) < 1e-7);
});

test('a hand keeps the rotor when the running transport locates', async () => {
  async function take(height = 0) {
    const s = automated(false);
    const spin = s.autos[0];
    assert(spin && spin.to[0]);
    spin.pts = [0, height, 4];
    const e = await locate(s, 0);
    e.play(.2);
    assert(e.call('setValues', [[spin.to[0].p, 85]]));
    e.call('locate', { bar: 1 });
    e.play(1.8);
    return e.play(.4);
  }
  same(await take(0), await take(1));
});

test('recorded CC1 settles before a direct rotary attack', async () => {
  async function take(change = true, val = 110) {
    const patch = { ...layer(0), mod: [{ src: 7, dst: 'TABLE Z', amt: 100 }] };
    const s = song(patch, { free: 1, timeBase: 'BEATS', freeClips: [{
      dur: 8, cc: [{ t: change ? 3.9 : 0, cc: 1, val }],
      notes: [{ t: 4, dur: 2, pitch: 60, vel: 97 }]
    }] });
    return (await locate(s)).play(.4);
  }
  const late = await take();
  same(late, await take(false));
  assert(difference(late, await take(false, 0)) > .01 * rms(late));
});
