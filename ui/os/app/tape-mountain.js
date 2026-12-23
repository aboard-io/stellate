// STELLATE 88 core: THE TAPE MOUNTAIN's commands (docs/TAPE-MOUNTAIN.md). The same loop of tape as the Tape Table's, with the
// same heads and commands (ui/os/app/tape-table.js), carried over a mountain: song.tapeTable.hill. And loudspeakers that play
// what its heads hear, and microphones that put it back on the tape: song.tapeTable.air (src/stellate88/TapeAir.h). How high
// each stands, what the ground adds to its way and where the echoes come from are found here from the ground. No drawing.
(function () {
'use strict';
const M = window.S88, A = /** @type {any} */ (window.S88App), C = window.S88C, O = window.S88Ops;
const Path = /** @type {any} */ (window).S88TapePath, Ground = /** @type {any} */ (window).S88TapeGround, Kit = A.tapeKit;
const SPEAKERS = 4, MICS = 2, FAR = 40000, HIGH = { speaker: 52, mic: 46 }; // (a rabbit's height)
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), r1 = (/** @type {number} */ v) => Math.round(v * 10) / 10, round = (/** @type {number} */ v) => ((v % 360) + 360) % 360;
const table = Kit.table, open = (/** @type {CommandCtx} */ c) => !!table(c.s), aired = (/** @type {CommandCtx} */ c) => !!table(c.s)?.air;

/** what stands in the air, with what the ground makes of it @param {any} hill @param {any} air */
const stand = (hill, air) => {
  const mics = air.mics.map((/** @type {any} */ m) => ({ ...m, z: r1(Ground.ground(hill, m.x, m.y) + HIGH.mic) }));
  const speakers = air.speakers.map((/** @type {any} */ s) => { const z = r1(Ground.ground(hill, s.x, s.y) + HIGH.speaker); return { ...s, z, over: mics.map((/** @type {any} */ m) => Ground.over(hill, [s.x, s.y, z], [m.x, m.y, m.z])) }; });
  return { ...air, speakers, mics, faces: Ground.faces(hill) };
};
A.tapeStand = stand;
const again = (/** @type {any} */ was, /** @type {any} */ t, moved = '') => A.tapeWalkAgain(was, t, moved);
/** what is in the air, and the walks round it found again @param {any} t @param {any} air @param {string} [moved] who was put somewhere by hand */
const setAir = (t, air, moved) => [O.set(['tapeTable', 'air'], stand(t.hill, air)), ...again(t, { ...t, air }, moved)];
/** the mountain made such that the tape over it is so long @param {any} t @param {number} cm */
A.tapeGrow = (t, cm) => { const g = Ground.grow(t.hill, t.things, cm); return reshape(t, g.hill, g.things, g.by); };
/** another mountain under the same tape @param {any} t @param {any} hill @param {any[]} things @param {number} by */
const reshape = (t, hill, things, by) => {
  const on = (/** @type {any} */ q) => (Ground.high(t.hill, q) ? { ...q, x: r1(clamp(q.x * by, -FAR, FAR)), y: r1(clamp(q.y * by, -FAR, FAR)) } : q);
  const air = t.air && { ...t.air, speakers: t.air.speakers.map(on), mics: t.air.mics.map(on) }, walk = t.walk && { ...t.walk, rabbits: t.walk.rabbits.map(on), orders: t.walk.orders.map((/** @type {any} */ o) => ({ ...o, places: o.places.map((/** @type {number} */ v, /** @type {number} */ i, /** @type {number[]} */ l) => { const q = on({ x: l[i - i % 2], y: l[i - i % 2 + 1] }); return i % 2 ? q.y : q.x; }) })) };
  return [O.set(['tapeTable', 'hill'], hill), ...Kit.put(t, things, hill, true), ...(air ? [O.set(['tapeTable', 'air'], stand(hill, air))] : []), ...(walk ? [O.set(['tapeTable', 'walk'], walk), ...again({ ...t, walk }, { ...t, hill, things, air, walk })] : [])];
};

// ======================================================================= the mountains to start from
const post = (/** @type {number} */ x, /** @type {number} */ y, more = {}) => ({ kind: 'POST', x, y, r: 7, ...more });
/** the start: a long straight in front, then in at one gate of the path up and out at the other @param {any} hill @param {any[]} [more] */
const camp = (hill, more = []) => [post(-190, 60), ...more, post(180, 70), post(120, -110), post(hill.x, hill.y, { r: 11 }), post(-90, -130)];
const HILLS = [
  { id: 'MOUNTAIN', name: 'Over the mountain', about: 'The tape goes up one side and comes back minutes later. Two loudspeakers play it to two microphones, and it goes on again.', sound: 'WALK',
    hill: { x: -200, y: -4300, h: 2200, w: 3600, seed: 1 }, set: { speed: 76.2, cut: 2, sends: [30, 0, 0], hiss: 15, keep: 82, feed: 0 },
    heads: [{ kind: 'RECORD', cm: 60, level: 70, pan: 0 }, { kind: 'PLAY', cm: 130, level: 62, pan: 0 }, { kind: 'PLAY', cm: 300, level: 50, pan: 50 }, { kind: 'PLAY', cm: -230, level: 50, pan: -50 }],
    rabbits: [[-250, 190, 60], [-40, 250, 80], [190, 200, 110], [260, 120, 130]],
    air: { amp: 25, hear: 45, echo: 50, speakers: [{ x: -330, y: 10, turn: 30, level: 50, cart: 1 }, { x: 330, y: 0, turn: 150, level: 50 }], mics: [{ x: -12, y: 185, level: 50 }, { x: 40, y: 185, level: 50 }] } },
  { id: 'ECHO', name: 'Call and answer', about: 'The loudspeaker faces the mountain. What comes back from it goes on the tape.', sound: 'PAD',
    hill: { x: 700, y: -6000, h: 2900, w: 4400, seed: 4 }, set: { speed: 76.2, cut: 1.5, sends: [20, 0, 0], hiss: 12, keep: 70, feed: 0 },
    heads: [{ kind: 'PLAY', cm: 40, level: 40, pan: 0 }, { kind: 'RECORD', cm: 250, level: 80, pan: 0 }, { kind: 'PLAY', cm: 340, level: 55, pan: 40 }, { kind: 'PLAY', cm: -90, level: 50, pan: -40 }],
    rabbits: [[-40, -200, 90], [150, 150, 100], [-160, 160, 70]],
    air: { amp: 0, hear: 70, echo: 100, speakers: [{ x: 60, y: -260, turn: 275, level: 85 }], mics: [{ x: -260, y: -190, level: 85 }, { x: 330, y: -230, level: 85 }] } },
  { id: 'HOWL', name: 'Too near', about: 'A small hill, and a loudspeaker close to a microphone. Move one and the howl finds another note.', sound: 'REEDS',
    hill: { x: 100, y: -2300, h: 950, w: 1700, seed: 7 }, set: { speed: 76.2, cut: 1, sends: [35, 0, 0], hiss: 20, keep: 75, feed: 0 },
    heads: [{ kind: 'RECORD', cm: 60, level: 55, pan: 0 }, { kind: 'PLAY', cm: 125, level: 60, pan: -30 }, { kind: 'PLAY', cm: 290, level: 50, pan: 40 }, { kind: 'OFF', cm: 420, level: 50, pan: 0 }],
    rabbits: [[-220, 200, 20], [130, 235, 120], [250, 150, 110]],
    air: { amp: 85, hear: 60, echo: 40, speakers: [{ x: -110, y: 170, turn: 0, level: 60, cart: 1 }], mics: [{ x: 20, y: 185, level: 58 }] } },
  { id: 'SUMMIT', name: 'Half an hour', about: 'Seventy metres up, and half an hour there and back, past a log of pine.', sound: 'WALK', secs: 1800,
    hill: { x: -900, y: -9000, h: 4400, w: 8000, seed: 3 }, set: { speed: 19.05, cut: 2, sends: [42, 0, 0], hiss: 15, keep: 85, feed: 0 }, more: [{ kind: 'PINE', x: 40, y: 92, side: -1, r: 9, press: 45, rough: 60, spin: 1.3 }],
    heads: [{ kind: 'RECORD', cm: 50, level: 65, pan: 0 }, { kind: 'PLAY', cm: 120, level: 60, pan: 0 }, { kind: 'PLAY', cm: 310, level: 50, pan: 55 }, { kind: 'LOSS', cm: -60, level: 60, pan: -30 }],
    rabbits: [[-250, 190, 60], [120, 230, 100], [240, 170, 120]],
    air: { amp: 15, hear: 45, echo: 60, speakers: [{ x: -340, y: 20, turn: 25, level: 50 }, { x: 340, y: 10, turn: 155, level: 50 }], mics: [{ x: -12, y: 185, level: 50 }, { x: 40, y: 185, level: 50 }] } },
];
/** @param {any} t one of HILLS @param {any} [was] the table there is: its tape stays, and the mountain is as high as that needs */
const build = (t, was) => {
  const keeps = was && was.tape, { secs } = t; let hill = t.hill, things = camp(hill, t.more).map((x, i, l) => ({ press: 50, rough: 50, turn: 0, spin: 0, ...x, at: i / l.length }));
  /** @type {any} */ const out = { on: 1, run: 1, always: 1, hold: 0, lock: 'FREE', bars: 4, secs: 60, level: 85, from: -1, arm: -1, seed: 88, ...t.set, sends: Kit.toHall(t.set.sends), ...(was ? { from: was.from, arm: was.arm } : {}), ...(keeps ? { tape: was.tape, lock: was.lock, bars: was.bars, speed: was.speed } : {}), name: t.id };
  const want = keeps ? Kit.lengthOf(was) : secs ? secs * out.speed : 0; if (want) { const g = Ground.grow(hill, Ground.on(hill).settle(things), want); hill = g.hill; things = g.things; }
  const W = Ground.on(hill); things = W.settle(W.settle(things)); const cm = W.solve(things).length;
  return { ...out, ...Kit.lasting(out, cm), hill, things, walk: { rabbits: (t.rabbits || []).map((/** @type {number[]} */ q) => ({ x: q[0], y: q[1], turn: q[2] || 90 })), orders: [] }, heads: t.heads.map((/** @type {any} */ h) => ({ kind: h.kind, at: Math.round(((h.cm / cm) % 1 + 1) % 1 * 1e8) / 1e8, level: h.level, pan: h.pan })), air: stand(hill, t.air) };
};
A.tapeHills = HILLS; A.tapeHillBuild = build;

// ======================================================================= the commands
const NOHILL = 'Put a mountain in the song first', NOAIR = 'Put a loudspeaker or a microphone there first', onHill = (/** @type {CommandCtx} */ c) => !!table(c.s)?.hill, pct = C.fmt.pct;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const NOTHING = { amp: 0, hear: 50, echo: 50, speakers: [], mics: [] };
/** @param {'speakers' | 'mics'} list */
const has = list => (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!table(c.s)?.air?.[list]?.[a.k];
/** a command for a speaker or a microphone: it changes the one, and what follows from it is found again */
const change = (/** @type {'speakers' | 'mics'} */ list, /** @type {(x: any, a: CommandArgs) => any} */ to, moves = false) => (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const t = table(c.s); return setAir(t, { ...t.air, [list]: t.air[list].map((/** @type {any} */ x, /** @type {number} */ k) => (k === a.k ? { ...x, ...to(x, a) } : x)) }, moves ? list[0] + a.k : ''); };
const kinds = /** @type {const} */ ([['speaker', 'speakers', 'LOUDSPEAKER', 'a loudspeaker', SPEAKERS, 'There is room for four loudspeakers'], ['mic', 'mics', 'MICROPHONE', 'a microphone', MICS, 'There is room for two microphones']]);
const place = (/** @type {any} */ t, /** @type {any} */ a, /** @type {string} */ id, /** @type {any[]} */ l) => ({ x: r1(clamp(a.x ?? (id === 'mic' ? 60 : -200 + 130 * l.length), -FAR, FAR)), y: r1(clamp(a.y ?? (id === 'mic' ? 210 - 40 * l.length : 150), -FAR, FAR)) });
const airValue = (/** @type {string} */ key, /** @type {string} */ label, /** @type {string} */ tip) => ({ id: 'tapeAir.' + key, args: { value: 'num' }, label, noIcon: 'a value', tip, writes: ['tapeTable'], when: aired, whyNot: NOAIR, gen: (/** @type {CommandCtx} */ _c, /** @type {() => number} */ r) => ({ value: rnd(r, 100) }), value: { path: () => ['tapeTable', 'air', key], fmt: pct } });

C.defs('tapeHill', [
  { id: 'tapeHill.use', args: { value: 'str?' }, label: 'MOUNTAIN', noIcon: 'a list', tip: 'Carry the tape over one of the starting mountains. The tape itself stays', writes: ['tapeTable'], opts: () => HILLS.map(t => ({ label: t.name.toUpperCase(), value: t.id })), get: c => (onHill(c) && table(c.s).name) || '',
    when: (_c, a) => a.value === undefined || HILLS.some(t => t.id === a.value), whyNot: 'No mountain of that name', gen: (_c, r) => ({ value: HILLS[rnd(r, HILLS.length)].id }), run: (c, a) => [O.set(['tapeTable'], build(HILLS.find(t => t.id === a.value) || HILLS[0], table(c.s)))] },
  { id: 'tapeHill.height', args: { value: 'num' }, label: 'HEIGHT', noIcon: 'a value', tip: 'How high the mountain is, in metres. A higher one takes more tape, and the lap is longer', writes: ['tapeTable'], when: onHill, whyNot: NOHILL, range: { min: 2, max: 250, step: 0.1, def: 30 }, get: c => (table(c.s)?.hill?.h ?? 3000) / 100, gen: (_c, r) => ({ value: 3 + rnd(r, 100) }),
    run: (c, a) => { const t = table(c.s), all = Kit.most(t), at = (/** @type {number} */ f) => { const hill = Ground.sized(t.hill, f); return { hill, things: t.things.map((/** @type {any} */ x) => (Path.wraps(x) && Ground.high(t.hill, x) ? { ...x, x: r1(x.x * f), y: r1(x.y * f) } : x)) }; };
      let f = clamp(a.value * 100, Ground.LOWEST, Ground.HIGHEST) / t.hill.h; f = Math.min(f, (FAR - 100) / Math.hypot(t.hill.x, t.hill.y)); const g = at(f); if (Ground.on(g.hill).solve(g.things).length > all) return A.tapeGrow(t, all); return reshape(t, g.hill, g.things, f); } },
  { id: 'tapeHill.shape', args: { value: 'int' }, label: 'SHAPE', noIcon: 'a value', tip: 'Which mountain it is: where its ridges run', writes: ['tapeTable'], when: onHill, whyNot: NOHILL, range: { min: 0, max: 999, step: 1, def: 1 }, get: c => table(c.s)?.hill?.seed ?? 1, gen: (_c, r) => ({ value: rnd(r, 999) }),
    run: (c, a) => { const t = table(c.s); return reshape(t, { ...t.hill, seed: clamp(Math.round(a.value), 0, 999) }, t.things, 1); } },
]);
C.defs('tapeAir', [
  ...kinds.flatMap(([id, list, NAME, one, most, full]) => [
    { id: 'tapeAir.' + id, args: { x: 'num?', y: 'num?', turn: 'num?' }, label: 'ADD ' + NAME, icon: 'plus', tip: id === 'speaker' ? 'A loudspeaker that plays what the heads hear into the air' : 'A microphone: what it hears goes back on the tape at a record head', writes: ['tapeTable'], when: (/** @type {CommandCtx} */ c) => open(c) && (table(c.s).air?.[list] || []).length < most, whyNot: full, gen: (/** @type {CommandCtx} */ _c, /** @type {() => number} */ r) => ({ x: rnd(r, 600) - 300, y: rnd(r, 300) }),
      run: (/** @type {CommandCtx} */ c, /** @type {any} */ a) => { const t = table(c.s), air = { ...NOTHING, ...t.air }, l = air[list]; return setAir(t, { ...air, [list]: [...l, { ...place(t, a, id, l), level: 50, ...(id === 'speaker' ? { turn: round(a.turn ?? 0) } : {}) }] }); } },
    { id: `tapeAir.${id}Move`, args: { k: 'int', x: 'num', y: 'num' }, label: 'MOVE ' + NAME, noIcon: 'a drag', tip: `Carry ${one} somewhere else. Nearer is louder and sooner, and near enough it howls`, writes: ['tapeTable'], when: has(list), whyNot: 'Choose ' + one, gen: (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => (has(list)(c, { k: 0 }) ? { k: 0, x: rnd(r, 600) - 300, y: rnd(r, 300) } : null),
      run: change(list, (_x, a) => ({ x: r1(clamp(a.x, -FAR, FAR)), y: r1(clamp(a.y, -FAR, FAR)) }), true) },
    { id: `tapeAir.${id}Level`, args: { k: 'int', value: 'num' }, label: 'LEVEL', noIcon: 'a value', tip: id === 'speaker' ? 'How loud the loudspeaker is' : 'How much the microphone is turned up', writes: ['tapeTable'], when: has(list), whyNot: 'Choose ' + one, gen: (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => (has(list)(c, { k: 0 }) ? { k: 0, value: rnd(r, 100) } : null), value: { path: (/** @type {CommandCtx} */ _c, /** @type {CommandArgs} */ a) => ['tapeTable', 'air', list, a.k, 'level'], fmt: pct } },
    { id: `tapeAir.${id}Take`, args: { k: 'int' }, label: 'TAKE AWAY', icon: 'trash', tip: `Take ${one} away`, writes: ['tapeTable'], when: has(list), whyNot: 'Choose ' + one, gen: (/** @type {CommandCtx} */ c) => (has(list)(c, { k: 0 }) ? { k: 0 } : null), run: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const was = table(c.s), t = A.tapeWalkWithout(was, list[0] + a.k), air = { ...t.air, [list]: t.air[list].filter((/** @type {any} */ _x, /** @type {number} */ k) => k !== a.k) }; return [...(t !== was ? [O.set(['tapeTable', 'walk'], t.walk)] : []), ...setAir(t, air)]; } },
  ]),
  { id: 'tapeAir.speakerTurn', args: { k: 'int', value: 'num' }, label: 'FACES', noIcon: 'a value', tip: 'Which way the loudspeaker faces. It is loudest straight ahead', writes: ['tapeTable'], when: has('speakers'), whyNot: 'Choose a loudspeaker', gen: (c, r) => (has('speakers')(c, { k: 0 }) ? { k: 0, value: rnd(r, 360) } : null), value: { path: (_c, a) => ['tapeTable', 'air', 'speakers', a.k, 'turn'], fmt: (/** @type {number} */ v) => Math.round(v) + '\u00b0' } },
  airValue('amp', 'AMPLIFIER', 'How much of what the microphones hear the loudspeakers play at once. Enough of it howls, at a note their distance sets'),
  airValue('hear', 'MICROPHONES', 'How loud the microphones are to you'),
  airValue('echo', 'ECHO', 'How much the mountain gives back'),
].map((/** @type {any} */ c) => c));
})();
