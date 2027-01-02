// STELLATE 88 core: THE AIR round the Tape Table (docs/TAPE-TABLE.md). Loudspeakers that play what its heads hear, and
// microphones that put it back on the tape at a record head: song.tapeTable.air (src/stellate88/TapeAir.h). No drawing.
(function () {
'use strict';
const A = /** @type {any} */ (window.S88App), C = window.S88C, O = window.S88Ops, table = A.tapeKit.table;
const SPEAKERS = 4, MICS = 2, FAR = 40000, HIGH = { speaker: 52, mic: 46 }; // (how high each stands on its stand)
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), r1 = (/** @type {number} */ v) => Math.round(v * 10) / 10, round = (/** @type {number} */ v) => ((v % 360) + 360) % 360;
const open = (/** @type {CommandCtx} */ c) => !!table(c.s), aired = (/** @type {CommandCtx} */ c) => !!table(c.s)?.air;
const NONE = 'Put a table in the song first', NOAIR = 'Put a loudspeaker or a microphone there first', pct = C.fmt.pct, rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const NOTHING = { amp: 0, hear: 50, speakers: [], mics: [] };
/** @param {'speakers' | 'mics'} list */
const has = list => (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!table(c.s)?.air?.[list]?.[a.k];
const kinds = /** @type {const} */ ([['speaker', 'speakers', 'LOUDSPEAKER', 'a loudspeaker', SPEAKERS, 'There is room for four loudspeakers'], ['mic', 'mics', 'MICROPHONE', 'a microphone', MICS, 'There is room for two microphones']]);
const place = (/** @type {any} */ a, /** @type {string} */ id, /** @type {any[]} */ l) => ({ x: r1(clamp(a.x ?? (id === 'mic' ? 60 : -200 + 130 * l.length), -FAR, FAR)), y: r1(clamp(a.y ?? (id === 'mic' ? 210 - 40 * l.length : 150), -FAR, FAR)) });
const airValue = (/** @type {string} */ key, /** @type {string} */ label, /** @type {string} */ tip) => ({ id: 'room.air.' + key, args: { value: 'num' }, label, noIcon: 'a value', tip, when: aired, whyNot: NOAIR, gen: (/** @type {CommandCtx} */ _c, /** @type {() => number} */ r) => ({ value: rnd(r, 100) }), value: { path: () => ['tapeTable', 'air', key], fmt: pct } });

C.defs('tapeAir', [
  ...kinds.flatMap(([id, list, NAME, one, most, full]) => [
    { id: 'room.air.' + id, args: { x: 'num?', y: 'num?', ...(id === 'speaker' ? { turn: 'num?' } : {}) }, label: 'ADD ' + NAME, icon: 'plus', tip: id === 'speaker' ? 'A loudspeaker that plays what the heads hear into the air' : 'A microphone: what it hears goes back on the tape at a record head', writes: ['tapeTable'], when: (/** @type {CommandCtx} */ c) => open(c) && (table(c.s).air?.[list] || []).length < most, whyNot: full, gen: (/** @type {CommandCtx} */ _c, /** @type {() => number} */ r) => ({ x: rnd(r, 600) - 300, y: rnd(r, 300) }),
      run: (/** @type {CommandCtx} */ c, /** @type {any} */ a) => { const air = { ...NOTHING, ...table(c.s).air }, l = air[list]; return [O.set(['tapeTable', 'air'], { ...air, [list]: [...l, { ...place(a, id, l), z: HIGH[id], level: 50, ...(id === 'speaker' ? { turn: round(a.turn ?? 0) } : {}) }] })]; } },
    { id: `room.air.${id}Move`, args: { k: 'int', x: 'num', y: 'num' }, label: 'MOVE ' + NAME, noIcon: 'a drag', tip: `Carry ${one} somewhere else. Nearer is louder and sooner, and near enough it howls`, writes: ['tapeTable'], when: has(list), whyNot: 'Choose ' + one, gen: (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => (has(list)(c, { k: 0 }) ? { k: 0, x: rnd(r, 600) - 300, y: rnd(r, 300) } : null),
      run: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => [O.set(['tapeTable', 'air', list, a.k], { ...table(c.s).air[list][a.k], x: r1(clamp(a.x, -FAR, FAR)), y: r1(clamp(a.y, -FAR, FAR)) })] },
    { id: `room.air.${id}Level`, args: { k: 'int', value: 'num' }, label: 'LEVEL', noIcon: 'a value', tip: id === 'speaker' ? 'How loud the loudspeaker is' : 'How much the microphone is turned up', when: has(list), whyNot: 'Choose ' + one, gen: (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => (has(list)(c, { k: 0 }) ? { k: 0, value: rnd(r, 100) } : null), value: { path: (/** @type {CommandCtx} */ _c, /** @type {CommandArgs} */ a) => ['tapeTable', 'air', list, a.k, 'level'], fmt: pct } },
    { id: `room.air.${id}Take`, args: { k: 'int' }, label: 'TAKE AWAY', icon: 'trash', tip: `Take ${one} away`, writes: ['tapeTable'], when: has(list), whyNot: 'Choose ' + one, gen: (/** @type {CommandCtx} */ c) => (has(list)(c, { k: 0 }) ? { k: 0 } : null),
      run: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => [O.set(['tapeTable', 'air', list], table(c.s).air[list].filter((/** @type {any} */ _x, /** @type {number} */ k) => k !== a.k))] },
  ]),
  { id: 'room.air.speakerTurn', args: { k: 'int', value: 'num' }, label: 'FACES', noIcon: 'a value', tip: 'Which way the loudspeaker faces. It is loudest straight ahead', when: has('speakers'), whyNot: 'Choose a loudspeaker', gen: (c, r) => (has('speakers')(c, { k: 0 }) ? { k: 0, value: rnd(r, 360) } : null), value: { path: (_c, a) => ['tapeTable', 'air', 'speakers', a.k, 'turn'], fmt: (/** @type {number} */ v) => Math.round(v) + '\u00b0' } },
  airValue('amp', 'AMPLIFIER', 'How much of what the microphones hear the loudspeakers play at once. Enough of it howls, at a note their distance sets'),
  airValue('hear', 'MICROPHONES', 'How loud the microphones are to you'),
].map((/** @type {any} */ c) => {
  // (what each asks for first: the table, and then what it moves, turns or takes away)
  const list = /^room\.air\.speaker./.test(c.id) ? 'speakers' : /^room\.air\.mic./.test(c.id) ? 'mics' : '', any = /\.(amp|hear)$/.test(c.id);
  const needs = (/** @type {CommandCtx} */ x) => (!open(x) ? ['room.tape.use', {}] : any && !aired(x) || list === 'speakers' && !table(x.s).air?.speakers?.length ? ['room.air.speaker', {}] : list === 'mics' && !table(x.s).air?.mics?.length ? ['room.air.mic', {}] : null);
  return { ...c, needs, whyNot: (/** @type {CommandCtx} */ x) => (open(x) ? c.whyNot : NONE) };
}));
})();
