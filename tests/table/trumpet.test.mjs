import test from 'node:test';
import assert from 'node:assert/strict';
import {
  T, change, instrument, start, standard, note, peak, rms, same, table, SR
} from './harness.mjs';
import { display, drawn, Stand } from './drawn.mjs';
import { readParts, assemble } from '../../tools/instrument.mjs';

const horn = instrument('trumpet');
const spec = assemble(readParts('trumpet'));
const tell = e => e.status().tabletop.things[0].slice(3);
for (const [id, note] of [['flugelhorn', 58], ['cornett', 69], ['horn', 53], ['tuba', 34]])
  standard(id, { note, air: true, silent: {} });
standard('trumpet', { note: 58, air: true, silent: {} });
standard('bagpipe-trumpet', { note: 60, air: true, silent: { BREATH: 0 } });

test('small instruments keep the grips and fit their triangle budgets', () => {
  for (const [px, budget] of [[2, 1344], [5, 2488]]) {
    const pieces = drawn('trumpet', { px });
    const faces = pieces.reduce((n, p) => n + p.faces.length / 3, 0);
    assert(faces <= budget);
    assert.equal(pieces.filter(p => p.colour === 'blue').length, 6);
  }
});

test('the hammer rings the brass and leaves a dent where it struck', async () => {
  const e = await start(horn(), { note: null });
  e.render(.25);
  assert(e.call('tabletopHand', 0, 0, 0, 'HIT', 0, .57, .9));
  assert(rms(e.render(.4)) > .001);
  const state = tell(e);
  assert(Math.abs(state[6] - .57) < .001 && state[7] > 0);
  const before = drawn('trumpet');
  const after = drawn('trumpet', { told: state });
  assert(after.some((p, i) => p.points.length > before[i].points.length));
});

test('Room trumpet repeats to the bit, including slurs and a dent', async () => {
  for (const lies of [[], [['dent', 48, 72]]]) {
    const run = async block => {
      const notes = [[0, 58, 4], [3, 52, 3], [6, 62, 3]];
      const e = await start(horn({}, lies), { block, notes });
      return e.render(1.2);
    };
    const a = await run(128);
    same(a, await run(16));
    same(a, await run(1));
  }
});

test('a longer path lowers pitch within five cents of the inverse ratio', async () => {
  const pitch = async set => note((await start(horn(set), { note: 58 })).render(1.2), .84);
  const open = await pitch({});
  assert(Math.abs(open - 58) < .1);
  const check = async (set, ratio) => {
    const error = 100 * (await pitch(set) - open) + 1200 * Math.log2(ratio);
    console.log(set, error.toFixed(2), 'cents');
    assert(Math.abs(error) < 5);
  };
  await check({ LENGTH: 105 }, 1.05);
  for (const [i, name] of ['FIRST', 'SECOND', 'THIRD'].entries())
    await check({ [name]: 1 }, 1 + spec.adds[i] / spec.ratios.open);
});

test('the player and the three grips move the same buttons', async () => {
  const look = Stand.LOOKS.trumpet;
  const buttons = told => drawn('trumpet', { told })
    .filter(p => p.colour === 'blue').slice(2, 5)
    .map(p => Math.max(...p.points.map(v => v[1])));
  const up = buttons([]);
  for (const [n, mask] of [[58, 0], [57, 2], [56, 1], [54, 6], [52, 7]]) {
    const e = await start(horn(), { note: n });
    e.render(.25);
    const told = tell(e), heights = buttons(told);
    const grips = look.grips({ told, eased: i => told[i], v: () => 0, lies: [] });
    for (let i = 0; i < 3; i++) {
      const down = (mask >> i) & 1;
      assert.equal(told[i], down);
      assert(Math.abs(up[i] - heights[i] - spec.travel * down) < .001);
      assert(grips[i].by[1] < 0);
    }
  }
});

test('dent depth and position change the sounding note', async () => {
  const sound = async lies => (await start(horn({}, lies), { note: 58 })).render(1.2);
  const a = await sound([]), b = await sound([['dent', 55, 30]]);
  const c = await sound([['dent', 55, 75]]);
  assert(Math.abs(note(a, .84) - note(b, .84)) > .05);
  assert(Math.abs(rms(a) - rms(b)) > .005);
  assert(Math.abs(note(b, .84) - note(c, .84)) > .1);
});

test('a falling trumpet dents, a falling grand releases the pieces', async () => {
  for (const grand of [false, true]) {
    const things = grand ? [['trumpet'], ['piano', 400]] : [['trumpet', 400]];
    const drop = grand ? [101, 114, 67.4] : [100, 0, 0];
    const s = table(things, [], { bars: 8, flings: [[0, ...drop, 190, 0, 0, 0]] });
    const e = await start(s);
    const y = e.render(1.5);
    const now = e.status().tabletop;
    const [grade, joules, ...limits] = now.damage[0];
    console.log(grand ? 'grand' : 'floor', grade, joules, limits);
    assert.equal(grade, limits.filter(v => joules >= v).length);
    assert(grade >= 2 && tell(e)[7] > 0);
    assert(peak(y) > .01 && peak(y) < 4);
    const raw = e.call('tabletopWorn', 0, 0, 0), scars = [];
    for (let i = 0; i < raw.length; i += 3)
      scars.push([T.WORN[raw[i]], raw[i + 1], raw[i + 2]]);
    assert(scars.some(q => q[0] === 'dent'));
    const saved = T.acts.scars(table([['trumpet']]), {
      slot: 0, list: scars, broken: T.shards(e.call('tabletopBroken', 0, 0, 0))
    });
    const again = await start(T.state(JSON.parse(JSON.stringify(saved))));
    again.render(.1);
    assert(tell(again)[7] > 0);
    if (grand) assert.equal(tell(again)[5], 4);
    change(again, T.acts.mend(saved, { slot: 0 }));
    again.render(.1);
    assert.equal(tell(again)[5], 0);
    assert.equal(tell(again)[7], 0);
    if (!grand) continue;
    assert.equal(grade, 4);
    assert.equal(tell(e)[5], grade);
    assert(now.bodies.some(b => b[1] === 0 && b[14] > 0));
    const list = display()(s, now);
    assert(list.every(([, matrix]) => matrix.every(Number.isFinite)));
    assert(list.some(([, , , , , , owner]) => owner?.kind === 'trumpet'));
  }
});

// Find a drone independently of the chanter, in a narrow frequency band.
function drone(samples, centre) {
  let peak = 0, found;
  for (let hz = centre - 6; hz <= centre + 6; hz += .125) {
    let x = 0, y = 0;
    for (let i = 0; i < SR; i += 3) {
      const a = 2 * Math.PI * i / SR;
      const v = samples[19200+i] * (1 - Math.cos(a));
      x += v * Math.cos(a*hz);
      y += v * Math.sin(a*hz);
    }
    const level = Math.hypot(x, y) / 8000;
    if (level > peak) { peak = level; found = hz; }
  }
  assert(peak > .002);
  return found;
}

test('both reed drones sag when the high note draws on their bag', async () => {
  async function play(n) {
    const e = await start(instrument('bagpipe-trumpet')(), { note: n });
    const { L } = e.render(1.4);
    return [tell(e)[4], drone(L, 116), drone(L, 233)];
  }
  const bag = Stand.LOOKS['bagpipe-trumpet'];
  const grip = air => bag.grips({ v: () => 0, eased: () => 0, lies: [],
    told: [0, 0, 0, 0, air] }).find(g => g.dial === 'BREATH');
  assert(grip(.6).at[2] > grip(.3).at[2]);
  const low = await play(60), high = await play(74);
  console.log('pressure, bass and tenor', low, high);
  assert(low.every((x, i) => x > high[i]));
});

test('a breath before the first key fills the bag, a cut empties it', async () => {
  const bag = instrument('bagpipe-trumpet');
  const e = await start(bag({ BREATH: 65 }), { note: null });
  assert(rms(e.render(.8), 18000) > .001);
  assert(tell(e)[4] > .5);
  change(e, bag({ BREATH: 0 }));
  assert(rms(e.render(.25)) > .001);
  assert(tell(e)[4] > .25);
  for (const grade of [3, 4]) {
    const cut = T.acts.scars(table([['bagpipe-trumpet']]), {
      slot: 0, list: [['joint', 0, grade]], broken: []
    });
    const silent = await start(cut, { note: null });
    assert.equal(peak(silent.render(.6)), 0);
    assert.equal(tell(silent)[4], 0);
  }
});

test('the hand takes over smoothly and combinations run sharp', async () => {
  const pitch = async (n, v) => note((await start(horn(v), { note: n })).render(1.1), .8);
  const all = v => ({ FIRST: v, SECOND: v, THIRD: v });
  assert(Math.abs(await pitch(52, all(-1)) - 58) < .1);
  const low = await pitch(58, all(1));
  assert(low > 52.35 && low < 52.7);
  for (const v of [-.021, .021]) {
    const e = await start(horn({ SECOND: v }), { note: 57 });
    e.render(.2);
    assert(tell(e)[1] > .9);
  }
});

test('every detached member has a mesh, including the crook and flare', () => {
  for (const id of ['trumpet', 'bagpipe-trumpet', 'flugelhorn', 'cornett', 'horn', 'tuba']) {
    const spec = assemble(readParts(id));
    assert(drawn(id).every(p => p.points.flat().every(Number.isFinite)));
    const pieces = new Set(spec.draw.map(p => p.piece));
    const count = spec.spl.match(/piece wreckhorn/g).length;
    for (let i = 0; i < count; i++) assert(pieces.has(i), id + ' ' + i);
    assert(count <= 24);
  }
});

test('the new rooms sound and remember their dents', async () => {
  for (const [id, n] of [['flugelhorn', 58], ['cornett', 69], ['horn', 53], ['tuba', 34]]) {
    const preset = T.START.find(p => p.id === id);
    assert.equal(preset.things[0].kind, id);
    const e = await start(T.state(preset), { note: n });
    const y = e.render(.8);
    assert(peak(y) > .001 && peak(y) < 4, id);
    const saved = T.acts.scars(table([[id]]), { slot: 0, list: [['dent', 48, 72]], broken: [] });
    const worn = await start(T.state(saved), { note: n });
    worn.render(.1);
    assert.equal(tell(worn)[7], 72);
  }
});

test('holding the thumb on the B flat side leaves the compensation alone', async () => {
  const make = instrument('horn');
  for (const note of [54, 55, 57, 60]) {
    const play = async set => (await start(make(set), { note })).render(.6);
    same(await play({}), await play({ FOURTH: 1 }));
  }
});

test('a severed or crushed bore gives less sound', async () => {
  for (const [id, note] of [['trumpet', 60], ['flugelhorn', 60], ['cornett', 69], ['horn', 53], ['tuba', 34]]) {
    const whole = instrument(id)();
    const level = async s => rms((await start(s, { note })).render(.8), 9600);
    const ref = await level(whole);
    for (const how of [3, 4]) {
      const cut = T.acts.scars(whole, { slot: 0, list: [['joint', 0, how]], broken: [] });
      assert(await level(cut) < ref, id + ' ' + how);
    }
  }
});

test('the opening rooms are within three decibels of trumpet', async () => {
  const level = async id => {
    const room = T.START.find(q => q.id === id);
    const notes = room.riff.notes.map(([s, n, l, v]) => [s, n, l, v]);
    const e = await start(T.state(room), { notes, bpm: room.brings.bpm, bars: room.bars });
    return 20 * Math.log10(rms(e.render(3), 4800));
  };
  const ref = await level('trumpet');
  for (const name of ['horn', 'tuba', 'flugelhorn', 'cornett'])
    assert(Math.abs(await level(name) - ref) <= 3, name);
});

test('the rotary arms pivot with the thumb and cornett covers stay on the wood', () => {
  // Compare the mechanism without the spring-steel stand.
  const detached = form => form === 1;
  const up = drawn('horn', { detached }), down = drawn('horn', { detached, told: [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1] });
  const top = q => Math.max(...q.points.map(p => p[1]));
  const arms = up.flatMap((q, i) => q.material === 'springSteel' ? [i] : []);
  assert.equal(arms.length, 4);
  for (const i of arms) {
    assert(top(down[i]) < top(up[i]) - 1);
    assert(top(down[i]) < top(down[i+1]));
  }
  const { draw } = assemble(readParts('cornett'));
  const body = draw.find(q => q.inlet);
  assert(body.inlet < body.radius);
  const covers = draw.filter(q => q.motion?.threshold);
  assert.equal(covers.length, 12);
  assert(covers.every(q => q.piece === body.piece));
});

test('low and high notes drain stored pressure even with the inlet closed', async () => {
  const bag = instrument('bagpipe-trumpet');
  async function drain(note) {
    const e = await start(bag({ BREATH:65 }), { note });
    e.render(1.4);
    const full = tell(e)[4];
    change(e,bag({ BREATH:0 }));
    e.render(.25);
    return [full,tell(e)[4]/full];
  }
  const idle = await drain(null);
  for (const note of [24,51,52,53,60,74,110]) {
    const [full, fraction] = await drain(note);
    assert(full > 0 && full < idle[0]-.01);
    assert(fraction > 0 && fraction < idle[1]-.04);
  }
});
