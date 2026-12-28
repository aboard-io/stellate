import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { T, table, start, same, peak, rms } from './harness.mjs';
import { worn } from './machines.mjs';
import { display } from './drawn.mjs';

const pile = JSON.parse(readFileSync(new URL('../../ui/table/bands/pile.json', import.meta.url)));
const moving = e => e.status().tabletop.bodies.filter(b => b[2] === -2);
const speed = b => Math.hypot(...b.slice(10, 13));
const damage = {
  snare: (_, more) => more.slice(1, 9).some(n => n < 128),
  saxophone: t => t[13] || t[14] >= 1,
  trombone: t => t[12] >= 1000 || t[13] >= 32,
  guitar: t => t[15] || t.slice(3, 9).some(n => n >= 512),
  cello: t => t[15] || t[13],
  kick: t => t[14],
  marimba: t => t[12],
  piano: t => t[4] || t[5] || t[11],
};

test('a slot may leave its stand once, with no second copy', async () => {
  const s = table([['cello', 84, 32], ['out', -260]]);
  const fling = T.acts.throw(s, { what: 'slot:0', when: 2 });
  assert.equal(typeof T.acts.throw(fling, { what: 'slot:0' }), 'string');
  assert.equal(typeof T.acts.throw(s, { what: 'slot:1' }), 'string');
  assert.equal(typeof T.acts.throw(s, { what: 'slot:3' }), 'string');
  const e = await start(fling);
  e.render(.2);
  assert.equal(moving(e).length, 0);
  e.render(.1);
  assert.equal(moving(e).length, 1);
  const b = moving(e)[0];
  assert(Math.abs(b[3] - 84) < .01 && Math.abs(b[4] - 32) < .01 && b[5] > 3);
});

test('the last slot can fly without hiding the thirty-second', async () => {
  const s = T.state({ things: [
    { slot: 31, kind: 'snare', x: -100, y: 0 },
    { slot: 63, kind: 'cello', x: 100, y: 0 },
  ], flings: [[1, 163, 100, 0, 100, 0, 0, 40], [4, 131, -100, 0, 100, 0, 0, 40]] });
  const e = await start(s);
  e.render(.2);
  assert.deepEqual(moving(e).map(b => b[1]), [63]);
  e.render(.4);
  assert.deepEqual(moving(e).map(b => b[1]).sort(), [31, 63]);
});

for (const kind of Object.keys(damage)) for (const v of kind === 'piano' ? [755, 830] : [640, 900]) {
  test(kind + ' at ' + v + ' cm/s into a cello', async () => {
    const from = kind === 'piano' ? [114, 223, 25] : [0, 158, 56];
    // Tie both to the line out, turn one down to zero. No Room or floor in the reading.
    const solo = i => table([['cello'], [kind, 330, 0, { WEAR: 100, CORDS: 100 }], ['out', 660]],
      [[0, 0, 2, 0, i ? 0 : 100], [1, 0, 2, 0, i ? 100 : 0]],
      { bars: 8, chosen: 1, knocks: 0, flings: [[1, 101, ...from, 0, -v, 80]] });
    const s = solo(1), e = await start(s);
    const a = e.render(1);
    for (const b of [a, (await start(solo(0))).render(1)])
      assert(peak(b) > .001 && peak(b) < 4);
    const replay = await start(s);
    same(a, replay.render(1, [37, 128, 64, 511, 16]), 2e-6);
    assert.deepEqual(moving(e), moving(replay));
    const check = await start(s);
    check.render(.16);
    const startEnergy = moving(check)[0][14];
    let last = startEnergy;
    for (let k = 0; k < 50; ++k) {
      check.render(.04);
      const energy = moving(check)[0][14]; // translation, rotation and height, in J
      assert(energy <= startEnergy && energy <= last + startEnergy * .002, energy + ' J after ' + last);
      last = energy;
    }
    e.render(7.1);
    const t = e.status().tabletop;
    assert(t.things[0][15], 'the standing cello has lost boards');
    assert(damage[kind](t.things[1], t.more), 'the visitor is damaged');
    assert(speed(moving(e)[0]) < .01, 'at rest');
    const jump = await start(s, { from: 4 });
    jump.render(.1);
    assert.deepEqual(moving(e), moving(jump));
    assert.equal(jump.status().tabletop.things[0][15], t.things[0][15]);
  });
}

test('the weight on the strings changes the next chord', async () => {
  const hear = async loaded => {
    // Jump past the crash, disable wear, mute the cello and listen by wire.
    const s = table([['piano', 0, 0, { LID: 100, WEAR: 0, PEDAL: 100 }],
      ['cello', -240, -125, { LOUD: 0 }], ['out', 400]],
    [[0, 0, 2, 0, 100], [1, 0, 2, 0, 0]],
    { bars: 8, knocks: 0, flings: loaded ? [pile.flings[0]] : [] });
    const e = await start(s, { bpm: 60, from: 2,
      notes: Array.from({ length: 22 }, (_, i) => [34, 25 + 3 * i, 12, 80]) });
    const b = e.render(2.5);
    if (loaded) assert.equal(moving(e)[0][13], 1);
    return b;
  };
  const a = await hear(false), b = await hear(true);
  const diff = a.L.map((x, i) => x - b.L[i]);
  assert(rms({ L: diff, R: diff }, 48000) > .0001);
});

test('a falling cello plays a chord or breaks the wires under it', async () => {
  for (const strings of [false, true]) {
    const piano = ['piano', 0, 0, { WEAR: strings ? 100 : 0, LID: 100 }];
    const s = table([piano, ['cello', 250, 50], ['out', -300, 0]],
      [[0, 0, 2, 0, 100], [1, 0, 2, 0, 0]], {
        bars: 8, chosen: 0, knocks: 0,
        flings: [[0, 101, strings ? -60 : -130, 0, 122, 0, 0, strings ? -500 : 0]],
      });
    const e = await start(s, { note: null });
    let chord = 0, sound = 0;
    for (let i = 0; i < 24; ++i) {
      sound = Math.max(sound, rms(e.render(.025)));
      const more = T.more(e.status().tabletop, 0);
      chord = Math.max(chord, more.slice(0, 88).filter(v => v & 64).length);
    }
    assert(sound > .001);
    if (strings) assert(worn(e).some(q => q[0].startsWith('string')));
    else assert(chord > 3 && chord < 44);
  }
});

test('the pile rings, holds, slips and settles in a minute', async () => {
  const state = T.state(pile);
  const e = await start(state, { bpm: 60, bars: 16 });
  const listen = seconds => {
    const b = e.render(seconds);
    assert(Number.isFinite(peak(b)));
    return rms(b);
  };
  const draw = display();
  const cellos = () => {
    const list = draw(state, e.status().tabletop);
    assert(list.every(([, matrix]) => matrix.every(Number.isFinite)));
    return new Set(list.filter(q => q[6]?.kind === 'cello').map(q => q[6].one)).size;
  };
  assert.equal(listen(3), 0);
  assert.equal(cellos(), 0);
  const crash = listen(2), tail = listen(3);
  assert(crash > tail && tail > .0001);
  assert.equal(cellos(), 1);
  assert(worn(e).some(q => q[0] === 'string'), 'the first cello parts a string');
  listen(36); // The last throw is at 44 s.
  const held = moving(e);
  assert.equal(held.length, 5);
  assert(held.every(b => speed(b) < .01));
  assert(held.some(b => b[13] > 0));
  assert.equal(cellos(), 3);

  // The rack can slide off either side. Count separate attacks
  // through the landing and slip, wherever the contacts fall.
  listen(.25);
  const rack = () => moving(e).find(b => b[1] === 6);
  const falling = rack();
  assert(falling[12] < 0);
  const last = e.render(15.75);
  assert(Number.isFinite(peak(last)));
  let knocks = 0, previous = -Infinity;
  for (let at = 35 * 48; at < last.L.length - 15 * 48; at += 5 * 48) {
    const before = rms(last, at - 35 * 48, at - 5 * 48);
    const hit = rms(last, at - 5 * 48, at + 15 * 48);
    if (hit > .001 && hit > 3 * before && at - previous > 100 * 48) {
      ++knocks;
      previous = at;
    }
  }
  assert(knocks >= 3, knocks + ' knocks');
  const after = moving(e);
  assert.equal(after.length, 6);
  assert(after.every(b => speed(b) < .01));
  assert.equal(rack()[13], 0);
  assert(Math.hypot(falling[3] - rack()[3], falling[4] - rack()[4]) > 100);
  const jump = await start(state, { bpm: 60, bars: 16, from: 15 });
  jump.render(.01);
  assert.deepEqual(moving(jump), after);
});

test('the Air after a jump, from the first crack to the last board', async () => {
  const s = table([['cello'], ['piano', 330, 0, { WEAR: 100, LID: 0 }]], [], {
    bars: 8, chosen: 0, mics: [[-25, 0, 80], [30, 0, 90]],
    flings: [[17, 0, 10, 60, 30, 0, -400, 0], [20, 101, 114, 68.4, 275.6, 0, 0, 0]],
  });
  const straight = await start(s, { bpm: 60 });
  straight.render(4);
  const jump = await start(s, { bpm: 60, from: 1 });
  function advance(seconds) {
    straight.render(seconds);
    const audio = jump.render(seconds, [128, 17, 257, 64]);
    assert(Number.isFinite(peak(audio)) && rms(audio) > 0);
    const t = jump.status().tabletop, expected = straight.status().tabletop;
    assert.deepEqual(t.bodies, expected.bodies);
    assert.deepEqual(t.damage, expected.damage);
    return t;
  }
  const first = advance(.5);
  assert.equal(first.damage[0][0], 2);
  assert.equal(first.things[0][15], (1 << 9) - 1, 'the front came away');
  assert.equal(moving(jump).length, 0);
  const last = advance(2.5);
  assert.equal(last.damage[0][0], 4);
  assert.equal(last.things[0][15], (1 << 20) - 1, 'all twenty boards');
  assert.equal(moving(jump).length, 1);
  assert(last.things[1][4], 'the grand cracked its case');
});

test('the held note crosses between the two microphones', async () => {
  const s = table([['trombone', 0, 320]], [], {
    knocks: 0, mics: [[-170, 0, 170], [170, 0, 170]],
    flings: [[4, 100, -200, 0, 50, 510, 0, 360]],
  });
  const e = await start(s, { note: 52 });
  assert(rms(e.render(.5)) > .001);
  const balance = ({ L, R }) => rms({ L, R: L }) / rms({ L: R, R });
  assert(balance(e.render(.2)) > 4);
  e.render(.4);
  assert(balance(e.render(.2)) < .25);
  assert(e.status().tabletop.things[0][7] > .5, 'still blowing');
});

test('bad launches stay on the stand, even in a raw score', async () => {
  const room = { w: 600, d: 500, h: 400 };
  const s = table([['piano']], [], { room });
  const rows = [
    [0, 100, 0, null, null], [0, 100, 0, 0, -1800],
    [0, 100, 301, 0, 40], [0, 100, 0, -260, 40],
    [0, 100, 0, 0, 401], [0, 100, 0, 0, 60, 0, 3000, 0],
    [0, 100, 0, 0, 60, 0, 0, 0, 0, 30, 0],
    [0, 100, 0, 0, 60, 0, false, 0],
  ];
  for (const row of rows) {
    assert(!T.state({ ...s, flings: [row] }).flings);
    const from = row.slice(2, 5), way = row.slice(5, 8), spin = row.slice(8);
    assert.equal(typeof T.acts.throw(s, { what: 'slot:0', from,
      ...(way.length ? { way } : {}), ...(spin.length ? { spin } : {}) }), 'string');
  }
  for (const id of ['fan', 'airbed', 'the-drop'])
    assert.equal(typeof T.acts.throw(table([[id]]), { what: 'slot:0' }), 'string');
  const e = await start(s, { playing: false });
  const spec = JSON.parse(T.spec(s, e.song));
  const text = JSON.stringify({ ...spec, flings: rows }, null, 1);
  assert(e.call('setValues', [[['tracks', 0, 'inserts', 0, 'tabletop'], text]]));
  e.call('play');
  e.render(.2);
  assert.deepEqual(moving(e), []);
});

test('a bare horn gains 14.715 joules per metre', async () => {
  const energy = async z => {
    const e = await start(table([['trombone']], [], { flings: [[0, 100, 0, 0, z]] }));
    e.render(.05);
    return moving(e)[0][14];
  };
  assert(Math.abs(await energy(200) - await energy(100) - 14.715) < .03);
});

test('a launch from the stand still meets the wall on the next lap', async () => {
  const s = table([['snare'], ['marbles', -200, -130]], [], {
    bars: 1, room: { w: 600, d: 500, h: 400 },
    flings: [[1, 100, null, null, null, 815, 0, 330]],
  });
  const e = await start(s);
  for (const duration of [.64, 2, 2, 2]) {
    e.render(duration);
    const b = moving(e)[0];
    assert(b[3] < 300 && b[10] < 0, 'the snare bounced off the right wall');
  }
});

test('the rim rolls on after the rack stops, then lies flat', async () => {
  // Listen only to the floor. Keep the rack below its break energy
  // so that loose bars and resonators cannot start new rings.
  const s = table([['marimba', 0, 0, { LOUD: 0, CORDS: 0 }]], [], {
    bars: 8, flings: [[0, 100, 0, 0, 50]], mics: [[0, -30, 30], [0, 30, 30]],
  });
  const e = await start(s);
  e.render(1.6);
  assert.equal(e.status().tabletop.damage[0][0], 2);
  assert.equal(e.status().tabletop.bodies.length, 1);
  assert(speed(moving(e)[0]) < .01);
  const tail = e.render(3);
  assert(rms(tail, 0, 48000) > .001);
  assert.equal(peak({ L: tail.L.slice(-12000), R: tail.R.slice(-12000) }), 0);
  const again = await start(s);
  again.render(1.6, [97, 64, 511]);
  same(tail, again.render(3, [35, 128, 97]), 2e-6);
});
