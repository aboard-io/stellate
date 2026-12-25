// STELLATE 88 core: A VERY LONG GOODNIGHT's commands (docs/GOODNIGHT.md). Two rabbits (Nell and Bert) at either end of a
// 90 cm x 3 m grassy hump with one loop of tape over the top and back along the washing line. The director lives in the
// engine (src/stellate88/TapeNight.h) and reads song.tapeTable.night. No drawing.
(function () {
'use strict';
const M = window.S88, A = /** @type {any} */ (window.S88App), C = window.S88C, O = window.S88Ops;
const Ground = /** @type {any} */ (window).S88TapeGround, HeadsAre = /** @type {any} */ (window).S88TapeHeads, Kit = A.tapeKit;
const TRICKS = /** @type {const} */ (['NEARER', 'AWAY', 'STEPS', 'AFTERYOU', 'WINDING', 'POLISH', 'MOTH', 'BASKET']);
const TRICK_TIPS = /** @type {Record<string, string>} */ ({
  NEARER: 'Bert brings the microphone closer when the reply fades',
  AWAY: 'Nell turns the pram away when three replies grow louder',
  STEPS: 'Bert takes sideways steps to tune a steady howl',
  AFTERYOU: 'Bert slides his peg a sixteenth when two heads sound together',
  WINDING: 'Nell winds the line round her elbow on a long sound',
  POLISH: 'Bert polishes oxide off the playback head',
  MOTH: 'Nell pinches a loud accent that came round four times',
  BASKET: 'Bert listens to the wastebasket when the tape has worn away',
});
const table = Kit.table;
const onNight = (/** @type {CommandCtx} */ c) => !!table(c.s)?.night?.on;
const NONIGHT = 'Start A very long goodnight first';
const validTrick = (/** @type {any} */ id) => TRICKS.includes(id);
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const act = (/** @type {string} */ what, x = 0) => {
  M.flush();
  return Promise.resolve(M.start ? M.start() : null).then(() => M.call('tableAct', what, x)).then(() => null);
};

// The hill (90 cm high, 3 m across), loop, two wheels, heads, loudspeaker on a pram, microphone on a stick, and Nell & Bert.
// Gain-staged so echoes roll warmly over the hump right away and never run away.
const HILL = { x: 0, y: 0, h: 90, w: 150, seed: 1 };
/** @param {number} [seed] @param {any} [was] */
function build(seed = 7, was = null) {
  const hill = { ...HILL };
  const rawThings = [
    { kind: 'POST', x: -155, y: 0, r: 6, side: 1, press: 50, rough: 50, turn: 0, spin: 0, at: 0 },
    { kind: 'POST', x: 155, y: 0, r: 6, side: 1, press: 50, rough: 50, turn: 0, spin: 0, at: 0.5 },
  ];
  const W = Ground.on(hill);
  const things = W.settle(W.settle(rawThings));
  const cm = Math.round(W.solve(things).length * 100) / 100;
  const good = { ...HeadsAre.GOOD };
  // Four slots: record near Bert's door, two playback pegs on the washing line 2 beats apart, and the loss wastebasket by record.
  const heads = [
    { kind: 'RECORD', at: 0.0625, level: 76, pan: 0, set: { ...good } },
    { kind: 'PLAY', at: 0.1875, after: 'h0', gap: 8, level: 74, pan: -22, set: { ...good, cakes: 0.65 } },
    { kind: 'PLAY', at: 0.3125, after: 'h1', gap: 8, level: 56, pan: 22, set: { ...good } },
    { kind: 'LOSS', at: 0.09375, after: 'h0', gap: 2, level: 0, pan: 0, set: { ...good } },
  ];
  const air = A.tapeStand(hill, {
    amp: 32, hear: 48, echo: 72,
    speakers: [{ x: -125, y: 40, turn: 0, level: 68, cart: 1 }],
    mics: [{ x: 125, y: 40, level: 68, cart: 1 }],
  });
  const walk = {
    rabbits: [
      { x: -175, y: 55, turn: 0 },
      { x: 175, y: 55, turn: 180 },
    ],
    orders: [],
  };
  const tricks = Object.fromEntries(TRICKS.map(id => [id, 1]));
  const night = { on: 1, stay: 0, seed: clamp(Math.round(seed), 0, 65535), tricks };
  const kept = was && was.tape ? { tape: was.tape } : {};
  return {
    name: 'GOODNIGHT', on: 1, run: 1, always: 1, hold: 0, back: 0,
    lock: 'BARS', bars: 4, secs: Math.round(cm / 76.2 * 1000) / 1000, cm, speed: 76.2, cut: 0.05,
    level: 85, keep: 74, feed: 0, hiss: 15, from: -1, arm: -1, seed: 88, grid: 4,
    sends: Kit.toHall([25, 0, 0]),
    hill, things, heads, air, walk, night,
    ...kept,
  };
}
A.goodnightBuild = build;
A.goodnightTricks = TRICKS;

const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const trickOpts = () => TRICKS.map(id => ({ label: id, value: id }));

C.defs('night', [
  { id: 'night.use', args: { seed: 'int?' }, label: 'GOODNIGHT', icon: 'loop',
    tip: 'Set out the hill, the loop, Nell, Bert, the pram and the stick, and start it',
    writes: ['tapeTable'], gen: () => ({}),
    run: (c, a) => {
      const seed = a.seed != null ? a.seed : 7;
      act('NIGHT_RESET');
      return [O.set(['tapeTable'], build(seed, table(c.s)))];
    } },
  { id: 'night.stay', args: { on: 'bool?' }, label: 'STAY', icon: 'lock',
    tip: 'Plant both rabbits: nothing moves on its own while Stay is on',
    writes: ['tapeTable'], when: onNight, whyNot: NONIGHT,
    on: c => !!table(c.s)?.night?.stay, gen: () => ({}),
    run: (c, a) => {
      const cur = !!table(c.s).night.stay;
      const next = a.on === undefined ? (cur ? 0 : 1) : (a.on ? 1 : 0);
      return [O.set(['tapeTable', 'night', 'stay'], next)];
    } },
  { id: 'night.trick', args: { id: 'str', on: 'bool?' },
    label: (_c, a) => (validTrick(a.id) ? String(a.id) : 'TRICK'), icon: 'dice',
    tip: (_c, a) => TRICK_TIPS[String(a.id)] || 'Allow or stop one of Nell and Bert\u2019s tricks',
    writes: ['tapeTable'], opts: trickOpts,
    when: (c, a) => onNight(c) && validTrick(a.id),
    whyNot: (c, a) => (!onNight(c) ? NONIGHT : 'No trick called ' + a.id),
    on: (c, a) => validTrick(a.id) && table(c.s)?.night?.tricks?.[a.id] !== 0,
    gen: (_c, r) => ({ id: TRICKS[rnd(r, TRICKS.length)] }),
    run: (c, a) => {
      const cur = table(c.s).night.tricks?.[a.id] !== 0;
      const next = a.on === undefined ? (cur ? 0 : 1) : (a.on ? 1 : 0);
      return [O.set(['tapeTable', 'night', 'tricks', a.id], next)];
    } },
  { id: 'night.do', args: { id: 'str' },
    label: (_c, a) => (validTrick(a.id) ? 'DO ' + a.id : 'DO TRICK'), icon: 'play',
    tip: 'Have Nell or Bert do one trick right now, by hand',
    opts: trickOpts,
    when: (c, a) => onNight(c) && validTrick(a.id) && !table(c.s).night.stay,
    whyNot: (c, a) => (!onNight(c) ? NONIGHT : !validTrick(a.id) ? 'No trick called ' + a.id
      : 'They were told to stay. Press Stay again to let them go'),
    gen: (_c, r) => ({ id: TRICKS[rnd(r, TRICKS.length)] }),
    run: (_c, a) => act('NIGHT_DO', TRICKS.indexOf(a.id)) },
  { id: 'night.knock', args: {}, label: 'KNOCK', icon: 'noteHit',
    tip: 'Tap Bert\u2019s brass knocker: one short wooden hit onto the tape',
    when: onNight, whyNot: NONIGHT, gen: () => ({}),
    run: () => act('KNOCK') },
]);
})();
