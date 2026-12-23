// STELLATE 88 core: THE TAPE WARREN's commands (docs/TAPE-WARREN.md). A loop of tape strung round posts and logs, four heads
// on it, and what wears it. The song keeps it as song.tapeWarren; the engine turns and wears the tape (src/stellate88/
// TapeWarren.h) and says how it is in M.tapeWarren. The path is ui/os/core/tape-path.js: every command that moves a post or a
// log finds the tape's way round them again. No drawing: the page is ui/tape-warren.js.
(function () {
'use strict';
const M = window.S88, A = /** @type {any} */ (window.S88App), C = window.S88C, O = window.S88Ops, Host = window.S88Host;
const Path = /** @type {any} */ (window).S88TapePath, Schema = window.S88Schema;
const HEADS = 4, THINGS = 16, KINDS = ['OFF', 'PLAY', 'RECORD', 'ERASE', 'LOSS'], STANDS = ['POST', 'PINE', 'BIRCH', 'OAK', 'MAGNET'], BARKS = ['PINE', 'BIRCH', 'OAK'];
/** choices a script gives by name @param {string[]} l */
const named = l => l.map(x => ({ label: x, value: x }));
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const clone = O.clone, r1 = (/** @type {number} */ v) => Math.round(v * 10) / 10;

// ======================================================================= the pages to start from
// The page is 180 across and 96 down, its middle at 0, 0. The tower stands at -15, 45 (ui/tape-page.js): the tape goes round
// it or in at its windows. A head is put where the tape passes nearest to its x and y.
const post = (/** @type {number} */ x, /** @type {number} */ y, more = {}) => ({ kind: 'POST', x, y, ...more });
const TABLES = [
  { id: 'BARK', name: 'Bark', about: 'A chord over a slow pine log. The top goes first, then pieces of it.',
    set: { bars: 4, cut: 1.5, sends: [38, 0, 0], hiss: 20 },
    heads: [{ kind: 'PLAY', x: 20, y: -32, level: 75, pan: 0 }, { kind: 'PLAY', x: 50, y: -30, level: 48, pan: -70 }, { kind: 'PLAY', x: 50, y: 26, level: 48, pan: 70 }, { kind: 'OFF', x: -60, y: -30, level: 60, pan: 0 }],
    things: [post(-79, -26), { kind: 'PINE', x: -20, y: -26, side: 1, press: 60, rough: 70, spin: 1.3 }, post(79, -26), post(79, 22), post(27, 22), post(13, 5, { side: -1 }), post(-32, 5, { side: -1 }), post(-44, 22), post(-79, 22)] },
  { id: 'PENDULUM', name: 'Pendulum', about: 'A magnet swings over the tape and wears waves into the chord.',
    set: { bars: 4, cut: 1.5, sends: [45, 0, 0], hiss: 15 },
    heads: [{ kind: 'PLAY', x: 2, y: 2, level: 65, pan: -45 }, { kind: 'PLAY', x: 58, y: 26, level: 60, pan: 45 }, { kind: 'OFF', x: -52, y: -30, level: 60, pan: 0 }, { kind: 'OFF', x: 34, y: 26, level: 60, pan: 0 }],
    things: [post(-79, -26), post(-30, -26), post(-17, -6, { side: -1 }), { kind: 'MAGNET', x: 27, y: -2, strength: 90, dist: 1, period: 10.75, swing: 7 }, post(46, -6, { side: -1 }), post(59, -26), post(79, -26), post(79, 22), post(-79, 22)] },
  { id: 'LOST', name: 'What is lost', about: 'The loss head plays only what the birch took. Under it, faint, is what is left.',
    set: { bars: 4, cut: 1.5, sends: [55, 0, 0], hiss: 10 },
    heads: [{ kind: 'PLAY', x: 54, y: -35, level: 22, pan: 0 }, { kind: 'LOSS', x: 48, y: 26, level: 100, pan: 0 }, { kind: 'OFF', x: -52, y: -30, level: 60, pan: 0 }, { kind: 'OFF', x: 12, y: -30, level: 60, pan: 0 }],
    things: [post(-79, -31), post(79, -31), post(79, -14), { kind: 'BIRCH', x: 21, y: 2, r: 11.5, side: -1, press: 55, rough: 70, spin: 2.2 }, post(77, 20, { r: 6.5 }), post(-79, 22)] },
  { id: 'AGAIN', name: 'Never the same', about: 'What two heads hear is recorded again, past two logs. The loop thickens and wears.',
    set: { bars: 3, cut: 1, sends: [30, 0, 0], hiss: 15, feed: 37, keep: 88 },
    heads: [{ kind: 'PLAY', x: 53, y: -33, level: 60, pan: -30 }, { kind: 'PLAY', x: 60, y: 26, level: 50, pan: 60 }, { kind: 'RECORD', x: -36, y: -32, level: 70, pan: 0 }, { kind: 'OFF', x: -61, y: -30, level: 60, pan: 0 }],
    things: [post(-79, -26), { kind: 'OAK', x: 17, y: -25, side: 1, press: 16, rough: 45, spin: -0.7 }, post(79, -24), post(79, 22), post(45, 22), { kind: 'PINE', x: 26, y: 8, side: -1, press: 18, rough: 55, spin: 1.7 }, post(-32, 2.5, { side: -1 }), post(-44, 22), post(-79, 22)] },
];

const table = (/** @type {any} */ s) => s && s.tapeWarren;
/** a table's things with the tape pulled round them, and off the ones it does not touch */
const settle = (/** @type {any[]} */ things) => Path.settle(things);
/** what a table sends to a hall goes to the song's own, whichever of the three effects that is @param {number[]} sends */
const toHall = sends => {
  const fx = M.song?.fx || [], hall = fx.findIndex((/** @type {any} */ f) => /HALL|PLATE|ROOM|SHIMMER|SPRING|SPACE|REVERB/.test(f?.type || '')), out = [0, 0, 0];
  out[hall < 0 ? 0 : hall] = hall < 0 ? Math.round(sends[0] / 2) : sends[0]; return out;
};
/** @param {any} t one of TABLES @param {any} [was] the table there is: its tape and what it records stay */
const build = (t, was) => {
  // (some 16 seconds of tape or more, whatever the tempo: the bars are for a slow song, and doubled for a faster one)
  const slow = Math.pow(2, clamp(Math.round(Math.log2((M.song?.bpm || 60) / 60)), 0, 3));
  // (they are listed in the order the tape visits them: their places are found from that)
  let things = settle(settle(t.things.map((/** @type {any} */ x, /** @type {number} */ i) => ({ press: 50, rough: 50, turn: 0, spin: 0, ...x, at: i / t.things.length }))));
  const path = Path.solve(things), at = (/** @type {any} */ x) => Math.round(Path.nearest(path, x.x, x.y).s * 1e5) / 1e5;
  things = things.map((/** @type {any} */ x) => { if (x.kind !== 'MAGNET') return x; const { x: _x, y: _y, ...m } = x; return { ...m, at: at(x) }; });
  return { on: 1, run: 1, always: 1, hold: 0, lock: 'BARS', secs: 16, speed: 19.05, cut: 0.03, level: 85, keep: 100, feed: 0, hiss: 20, from: -1, arm: -1, seed: 88, ...t.set, bars: (t.set.bars || 4) * slow, sends: toHall(t.set.sends || [0, 0, 0]),
    ...(was ? { from: was.from, arm: was.arm, ...(was.tape ? { tape: was.tape, lock: was.lock, bars: was.bars, secs: was.secs, speed: was.speed } : {}) } : {}), name: t.id, heads: t.heads.map((/** @type {any} */ h) => ({ kind: h.kind, at: at(h), level: h.level, pan: h.pan })), things };
};
A.tapeWarrens = TABLES; A.tapeBuild = build;
A.tapeKinds = { heads: KINDS, things: STANDS, barks: BARKS };
/** the table as the engine says it is now @returns {any} */
A.tapeNow = () => /** @type {any} */ (M).tapeWarren;
/** how long the loop will be: its seconds, and whether the tape there is allows it */
A.tapeSecs = (s = M.song) => { const t = table(s); if (!t) return 0; let secs = t.lock === 'FREE' ? t.secs : (t.bars || 4) * 240 / (s.bpm || 120); if (t.lock !== 'FREE') while (secs > 240 && secs > 240 / (s.bpm || 120)) secs /= 2; return clamp(secs, 0.1, 240); };

// ======================================================================= the engine's tape in the song
// A take kept (or its layers) has a media id: song.tapeWarren.tape says which, as the engine does, outside undo's steps
let off = false; // (the tape was taken off here, and the engine has yet to say so)
/** @type {any} */ (M).onTapeWarren = () => {
  const t = table(M.song), now = A.tapeNow(); if (now && now.state !== 'PLAY') off = false; if (off) return; if (!t || !M.onEngineOps || !now) return;
  const has = t.tape || null, is = now.state === 'PLAY' && now.tape && now.tape.media > 0 && !(t.arm >= 0) ? now.tape : null;
  if (!is || (has && has.media === is.media)) return;
  M.onEngineOps([{ op: 'set', path: ['tapeWarren', 'tape'], value: clone(is) }]);
};

// ======================================================================= the commands
const open = (/** @type {CommandCtx} */ c) => !!table(c.s), NONE = 'Put a Tape Warren in the song first';
const act = (/** @type {string} */ what) => { M.flush(); return Promise.resolve(M.start ? M.start() : null).then(() => M.call('warrenAct', what)).then(() => null); };
const taped = () => { const n = A.tapeNow(); return !!n && n.state === 'PLAY'; };
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const at = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => table(c.s)?.things[a.k];
/** the things put, their places found again @param {CommandCtx} c @param {any[]} things */
const put = (c, things) => [O.set(['tapeWarren', 'things'], settle(things))];
/** where heads and magnets stand in the room, found again on a path that begins elsewhere @param {any} t @param {any[]} things */
const keepPlaces = (t, things) => {
  const was = Path.solve(t.things), set = settle(things), is = Path.solve(set), move = (/** @type {number} */ s) => { const p = Path.point(was, s); return Math.round(Path.nearest(is, p.x, p.y).s * 1e5) / 1e5; };
  return [O.set(['tapeWarren', 'things'], set.map((/** @type {any} */ x) => (x.kind === 'MAGNET' ? { ...x, at: move(x.at) } : x))), O.set(['tapeWarren', 'heads'], t.heads.map((/** @type {any} */ h) => ({ ...h, at: move(h.at) })))];
};

const pct = C.fmt.pct;
/** [name, key, label, tip, more] */
const value = (/** @type {string} */ key, /** @type {string} */ label, /** @type {string} */ tip, /** @type {any} */ v = {}, /** @type {any} */ o = {}) => ({
  id: 'tapeWarren.' + key, args: { value: 'num' }, label, noIcon: 'a value', tip, writes: ['tapeWarren'], when: open, whyNot: NONE,
  gen: (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const n = /** @type {any} */ (Schema.at(['tapeWarren', key])); return { value: r1(n.min + r() * (Math.min(n.max, 60) - n.min)) }; },
  value: { path: () => ['tapeWarren', key], ...v }, ...o });
const headValue = (/** @type {string} */ id, /** @type {string} */ key, /** @type {string} */ label, /** @type {string} */ tip, /** @type {any} */ v = {}) => ({
  id: 'tapeWarren.' + id, args: { k: 'int', value: 'num' }, label, noIcon: 'a value', tip, writes: ['tapeWarren'], when: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!table(c.s)?.heads[a.k], whyNot: 'There are four heads: 0 to 3',
  gen: (/** @type {CommandCtx} */ _c, /** @type {() => number} */ r) => ({ k: rnd(r, HEADS), value: key === 'at' ? r() : rnd(r, 100) }),
  value: { path: (/** @type {CommandCtx} */ _c, /** @type {CommandArgs} */ a) => ['tapeWarren', 'heads', a.k, key], ...v } });
const thingValue = (/** @type {string} */ key, /** @type {string} */ label, /** @type {string} */ tip, /** @type {string[]} */ kinds, /** @type {any} */ v = {}) => ({
  id: 'tapeWarren.' + key, args: { k: 'int', value: 'num' }, label, noIcon: 'a value', tip, writes: ['tapeWarren'],
  when: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => kinds.includes(at(c, a)?.kind), whyNot: 'Choose ' + (kinds[0] === 'MAGNET' ? 'a magnet' : 'a log'),
  gen: (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const l = (table(c.s)?.things || []).map((/** @type {any} */ t, /** @type {number} */ k) => (kinds.includes(t.kind) ? k : -1)).filter((/** @type {number} */ k) => k >= 0); return l.length ? { k: l[rnd(r, l.length)], value: rnd(r, 50) } : null; },
  value: { path: (/** @type {CommandCtx} */ _c, /** @type {CommandArgs} */ a) => ['tapeWarren', 'things', a.k, key], ...v } });

C.defs('tapeWarren', [
  { id: 'tapeWarren.use', args: { value: 'str?' }, label: 'PAGE', noIcon: 'a list', tip: 'Set out one of the starting pages. The tape on it stays', writes: ['tapeWarren'],
    opts: () => TABLES.map(t => ({ label: t.name.toUpperCase(), value: t.id })), get: c => table(c.s)?.name || '',
    when: (_c, a) => a.value === undefined || TABLES.some(t => t.id === a.value), whyNot: 'No page of that name', gen: (_c, r) => ({ value: TABLES[rnd(r, TABLES.length)].id }),
    run: (c, a) => [O.set(['tapeWarren'], build(TABLES.find(t => t.id === a.value) || TABLES[0], table(c.s)))] },
  { id: 'tapeWarren.remove', args: {}, label: 'PUT AWAY', icon: 'trash', tip: 'Take the warren and its tape out of the song', writes: ['tapeWarren'], when: open, whyNot: NONE, gen: () => ({}), run: () => [O.set(['tapeWarren'], undefined)] },

  // ---- the tape
  { id: 'tapeWarren.record', args: {}, label: 'RECORD', icon: 'rec', tip: 'Record a new loop from the next bar, or now when nothing plays', when: open, whyNot: NONE, on: () => ['ARMED', 'REC'].includes(A.tapeNow()?.state), run: () => act('RECORD') },
  { id: 'tapeWarren.dub', args: {}, label: 'OVERDUB', icon: 'plus', tip: 'Record on top of what is there, until pressed again', when: () => taped(), whyNot: 'Record a loop first', on: () => !!A.tapeNow()?.dub, run: () => act('DUB') },
  { id: 'tapeWarren.again', args: {}, label: 'START AGAIN', icon: 'undo', tip: 'Put back the tape as it was recorded, unworn', when: () => taped(), whyNot: 'Record a loop first', run: () => act('RESTART') },
  { id: 'tapeWarren.erase', args: {}, label: 'ERASE', icon: 'clear', tip: 'Erase the tape and leave it as worn as it is. Start Again brings the recording back', when: () => taped(), whyNot: 'Record a loop first', run: () => act('ERASE') },
  { id: 'tapeWarren.clear', args: {}, label: 'TAKE THE TAPE OFF', icon: 'trash', tip: 'The page without its tape, ready for a new loop', writes: ['tapeWarren'], when: c => open(c) && (!!table(c.s).tape || taped()), whyNot: 'There is no tape on it', gen: () => ({}),
    run: c => { off = taped(); act('CLEAR'); return table(c.s).tape ? [O.set(['tapeWarren', 'tape'], undefined)] : null; } },
  ...[['on', 'ON', 'studioTape', 'The warren sounds, or is silent and at rest'], ['run', 'TURN', 'play', 'The tape turns, or stops as a tape does'], ['hold', 'HOLD', 'lock', 'The tape plays on, and nothing wears it: everyone has a rest'], ['always', 'ALWAYS TURN', 'loop', 'Turn when the song is stopped too, or only with the song']].map(([key, label, icon, tip]) => ({
    id: 'tapeWarren.' + key, args: { value: 'int?' }, label, icon, tip, writes: ['tapeWarren'], when: open, whyNot: NONE, on: (/** @type {CommandCtx} */ c) => !!table(c.s)?.[key], gen: () => ({}),
    run: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => [O.set(['tapeWarren', key], a.value == null ? (table(c.s)[key] ? 0 : 1) : a.value ? 1 : 0)] })),
  { id: 'tapeWarren.lock', args: { value: 'str' }, label: 'LENGTH BY', noIcon: 'a choice', tip: 'BARS keeps the loop to the song and follows its tempo. FREE is a length of tape, by its speed', writes: ['tapeWarren'], when: open, whyNot: NONE,
    opts: () => named(['BARS', 'FREE']), get: c => table(c.s)?.lock || 'BARS', gen: (_c, r) => ({ value: ['BARS', 'FREE'][rnd(r, 2)] }), run: (_c, a) => [O.set(['tapeWarren', 'lock'], a.value === 'FREE' ? 'FREE' : 'BARS')] },
  value('bars', 'BARS', 'How many bars the next loop is', { step: 1 }),
  value('secs', 'SECONDS', 'How long the next loop is', { step: 0.1, fmt: (/** @type {number} */ v) => v + ' s' }),
  value('speed', 'SPEED', 'How fast the tape runs. A slower tape loses more of its top, and a loop by length turns slower and lower', { step: 0.01, fmt: (/** @type {number} */ v) => r1(v) + ' cm/s' }),
  value('cut', 'SPLICE', 'How long a cut joins the ends. A long one carries a held chord over, a short one keeps a beat sharp', { step: 0.005, fmt: (/** @type {number} */ v) => C.fmt.ms(v * 1000) }),
  value('level', 'LEVEL', 'How loud the tape is in the song', { fmt: pct }),
  value('hiss', 'HISS', 'The noise of the tape itself', { fmt: pct }),
  value('feed', 'FEED', 'How much of what the heads play goes back to a record head', { fmt: pct }),
  value('keep', 'KEEP', 'How much of what is there a record head leaves under what it writes', { fmt: pct }),
  value('seed', 'COATING', 'Which tape this is: where it is weak', { step: 1 }),
  { id: 'tapeWarren.arm', args: { value: 'num' }, label: 'TAKES BAR', noIcon: 'a value', tip: 'The song records the loop itself, each time it passes this bar. OFF: by hand', writes: ['tapeWarren'], when: open, whyNot: NONE, get: c => table(c.s)?.arm ?? -1, range: { min: -1, max: 9999, step: 1, def: -1 },
    gen: (_c, r) => ({ value: rnd(r, 9) - 1 }), run: (_c, a) => [O.set(['tapeWarren', 'arm'], clamp(Math.round(a.value), -1, 9999)), ...(a.value >= 0 && table(M.song)?.tape ? [O.set(['tapeWarren', 'tape'], undefined)] : [])] },
  { id: 'tapeWarren.from', args: { value: 'int' }, label: 'RECORDS', noIcon: 'a list', tip: 'What the tape records: the whole song, one track, or nothing', writes: ['tapeWarren'], when: open, whyNot: NONE,
    opts: c => [{ label: 'THE SONG', value: -1 }, ...c.s.tracks.map((/** @type {any} */ t, /** @type {number} */ i) => ({ label: t.name || 'TRACK ' + (i + 1), value: i })), { label: 'NOTHING', value: -2 }], get: c => table(c.s)?.from ?? -1,
    gen: (c, r) => ({ value: rnd(r, c.s.tracks.length + 2) - 2 }), run: (c, a) => [O.set(['tapeWarren', 'from'], clamp(a.value | 0, -2, c.s.tracks.length - 1))] },
  { id: 'tapeWarren.send', args: { slot: 'int', value: 'num' }, label: (c, a) => 'TO ' + (c.s.fx[a.slot]?.type || 'EFFECT'), noIcon: 'a value', tip: 'How much of the tape goes to one of the song\u2019s three effects', writes: ['tapeWarren'], when: (c, a) => open(c) && a.slot >= 0 && a.slot < 3, whyNot: NONE,
    gen: (_c, r) => ({ slot: rnd(r, 3), value: rnd(r, 100) }), value: { path: (_c, a) => ['tapeWarren', 'sends', a.slot], fmt: pct } },

  // ---- the heads
  { id: 'tapeWarren.headKind', args: { k: 'int', value: 'str' }, label: 'HEAD', noIcon: 'a choice', tip: 'PLAY hears the tape. RECORD writes on it, ERASE wipes it. LOSS plays only what was lost since the play head before it', writes: ['tapeWarren'], when: (c, a) => !!table(c.s)?.heads[a.k], whyNot: 'There are four heads: 0 to 3',
    opts: () => named(KINDS), get: (c, a) => table(c.s)?.heads[a.k]?.kind || 'OFF', gen: (_c, r) => ({ k: rnd(r, HEADS), value: KINDS[rnd(r, 5)] }), run: (_c, a) => (KINDS.includes(a.value) ? [O.set(['tapeWarren', 'heads', a.k, 'kind'], a.value)] : null) },
  headValue('headAt', 'at', 'PLACE', 'How far round the loop the head stands: its delay. Moving it bends the pitch', { step: 0.001, map: (/** @type {number} */ v) => Math.round((v - Math.floor(v)) * 1e5) / 1e5 }),
  headValue('headLevel', 'level', 'HEAD LEVEL', 'How loud this head is, or how hard it writes or wipes', { fmt: pct }),
  headValue('headPan', 'pan', 'PAN', 'Where the head is heard, left to right', { fmt: C.fmt.pan }),

  // ---- what stands on the page
  { id: 'tapeWarren.add', args: { kind: 'str', x: 'num?', y: 'num?', at: 'num?' }, label: (_c, a) => 'ADD ' + (a.kind || 'POST'), icon: 'plus', tip: 'Put something on the page: a post, a log of pine, birch or oak, or a magnet on a string', writes: ['tapeWarren'],
    when: (c, a) => open(c) && STANDS.includes(a.kind) && table(c.s).things.length < THINGS, whyNot: 'A page has room for sixteen things', gen: (_c, r) => ({ kind: STANDS[rnd(r, 5)], x: r() * 150 - 75, y: r() * 70 - 35 }),
    run: (c, a) => {
      const t = table(c.s), path = Path.solve(t.things), given = a.x != null && a.y != null;
      const s = a.at != null ? a.at : given ? Path.nearest(path, a.x, a.y).s : 0.5, p = Path.point(path, s);
      if (a.kind === 'MAGNET') return [O.set(['tapeWarren', 'things'], [...t.things, { kind: 'MAGNET', at: Math.round(s * 1e5) / 1e5, strength: 70, dist: 1.2, period: 5, swing: 5 }])];
      const side = a.kind === 'POST' ? 1 : -1, r = Path.SIZE[a.kind]; // (a log leans in on the tape from outside, a post holds it out)
      const x = given ? a.x : p.x + p.uy * r * 0.4, y = given ? a.y : p.y - p.ux * r * 0.4;
      return keepPlaces(t, [...t.things, { kind: a.kind, x: r1(clamp(x, -84, 84)), y: r1(clamp(y, -40, 40)), side, at: s || 1e-5, ...(a.kind === 'POST' ? {} : { press: 50, rough: 55, turn: 0, spin: 1.5 }) }]);
    } },
  { id: 'tapeWarren.take', args: { k: 'int' }, label: 'TAKE AWAY', icon: 'trash', tip: 'Take this off the page', writes: ['tapeWarren'],
    when: (c, a) => { const t = at(c, a); return !!t && (!Path.wraps(t) || table(c.s).things.filter(Path.wraps).length > 2); }, whyNot: 'Two things at least hold the tape', gen: (c, r) => (open(c) && table(c.s).things.length > 3 ? { k: rnd(r, table(c.s).things.length) } : null),
    run: (c, a) => { const t = table(c.s), things = t.things.filter((/** @type {any} */ _x, /** @type {number} */ i) => i !== a.k); return Path.wraps(t.things[a.k]) ? keepPlaces(t, things) : [O.set(['tapeWarren', 'things'], things)]; } },
  { id: 'tapeWarren.move', args: { k: 'int', x: 'num', y: 'num' }, label: 'MOVE', noIcon: 'a drag', tip: 'Move a post or a log. The tape finds its way round it', writes: ['tapeWarren'], when: (c, a) => Path.wraps(at(c, a)), whyNot: 'Choose a post or a log',
    gen: (c, r) => { const k = (table(c.s)?.things || []).findIndex(Path.wraps); return k >= 0 ? { k, x: r() * 150 - 75, y: r() * 70 - 35 } : null; },
    run: (c, a) => {
      const things = clone(table(c.s).things), t = things[a.k]; let x = clamp(a.x, -84, 84), y = clamp(a.y, -40, 40);
      for (const o of things) if (o !== t && Path.wraps(o)) { const d = Math.hypot(x - o.x, y - o.y), least = Path.radius(o) + Path.radius(t) + 4.5; if (d < least) { const f = least / (d || 1); x = o.x + (d ? (x - o.x) * f : least); y = o.y + (y - o.y) * f; } } // (nothing stands in another)
      t.x = r1(x); t.y = r1(y); return put(c, things);
    } },
  { id: 'tapeWarren.size', args: { k: 'int', value: 'num' }, label: 'SIZE', noIcon: 'a value', tip: 'How thick it is. The tape goes round it, so what is further along comes later', writes: ['tapeWarren'], when: (c, a) => Path.wraps(at(c, a)), whyNot: 'Choose a post or a log', range: { min: 2.5, max: 13, step: 0.1, def: 6 },
    get: (c, a) => Path.radius(at(c, a) || {}), gen: (c, r) => { const k = (table(c.s)?.things || []).findIndex(Path.wraps); return k >= 0 ? { k, value: 3 + rnd(r, 8) } : null; },
    run: (c, a) => { const things = clone(table(c.s).things); things[a.k].r = r1(clamp(a.value, 2.5, 13)); return put(c, things); } },
  { id: 'tapeWarren.wood', args: { k: 'int', value: 'str' }, label: 'WOOD', noIcon: 'a choice', tip: 'Pine is broad plates and deep cracks. Birch is smooth with a few sharp lines. Oak is close ridges', writes: ['tapeWarren'], when: (c, a) => BARKS.includes(at(c, a)?.kind), whyNot: 'Choose a log', opts: () => named(BARKS),
    get: (c, a) => at(c, a)?.kind || '', gen: (c, r) => { const k = (table(c.s)?.things || []).findIndex((/** @type {any} */ t) => BARKS.includes(t.kind)); return k >= 0 ? { k, value: BARKS[rnd(r, 3)] } : null; },
    run: (c, a) => { if (!BARKS.includes(a.value)) return null; const things = clone(table(c.s).things); things[a.k].kind = a.value; return put(c, things); } },
  thingValue('press', 'PRESS', 'How hard the log leans on the tape', BARKS, { fmt: pct }),
  thingValue('rough', 'ROUGH', 'How sharp the bark is', BARKS, { fmt: pct }),
  thingValue('turn', 'FACE', 'Which side of the log the tape runs over. Turn it and the wear falls in another rhythm', BARKS, { fmt: (/** @type {number} */ v) => Math.round(v) + '\u00b0' }),
  thingValue('spin', 'TURNING', 'How fast the log turns, in turns a minute', BARKS, { step: 0.1, fmt: (/** @type {number} */ v) => r1(v) + ' rpm' }),
  thingValue('strength', 'STRENGTH', 'How strong the magnet is', ['MAGNET'], { fmt: pct }),
  thingValue('dist', 'HEIGHT', 'How near the tape it swings', ['MAGNET'], { step: 0.1, fmt: (/** @type {number} */ v) => r1(v) + ' cm' }),
  thingValue('period', 'SWING TIME', 'How long one swing takes. Near a part of the loop\u2019s length, its marks fall in nearly the same places', ['MAGNET'], { step: 0.05, fmt: (/** @type {number} */ v) => Math.round(v * 100) / 100 + ' s' }),
  thingValue('swing', 'SWING', 'How far it swings to each side', ['MAGNET'], { step: 0.1, fmt: (/** @type {number} */ v) => r1(v) + ' cm' }),
  { ...thingValue('magnetAt', 'PLACE', 'Where along the tape the magnet hangs', ['MAGNET']), value: { path: (/** @type {CommandCtx} */ _c, /** @type {CommandArgs} */ a) => ['tapeWarren', 'things', a.k, 'at'], step: 0.001, map: (/** @type {number} */ v) => Math.round((v - Math.floor(v)) * 1e5) / 1e5 } },

  // ---- something to put on it
  { id: 'tapeWarren.chord', args: { value: 'str?' }, label: 'RECORD A CHORD', icon: 'chords', tip: 'Hold a chord in the song\u2019s key and record it on the loop', writes: ['tapeWarren'], when: c => open(c) && canMake(), whyNot: 'Here, record what you play', opts: () => CHORDS.map(x => ({ label: x.name, value: x.id })), get: () => '', noGen: 1,
    run: (c, a) => makeChord(c, CHORDS.find(x => x.id === a.value) || CHORDS[0]) },
  { id: 'tapeWarren.drone', args: { value: 'str?' }, label: 'RECORD A DRONE', icon: 'synth', tip: 'Record one of the Drone Lab\u2019s drones on the loop', writes: ['tapeWarren'], when: c => open(c) && canMake() && !!drones(), whyNot: 'Here, record what you play', opts: () => (drones() ? drones().PRESETS.map((/** @type {any} */ p) => ({ label: p.name, value: p.id })) : []), get: () => '', noGen: 1,
    run: (c, a) => { const D = drones(), s = D.preset(a.value || 'cab55'); s.root = c.s.key || 0; return made(c, D.song(s), [[0, D.root(s), 100]], 6, (D.PRESETS.find((/** @type {any} */ p) => p.id === a.value) || { name: 'DRONE' }).name); } },
].map((/** @type {any} */ c) => (c.gen || c.noGen || !c.writes ? c : { ...c, gen: () => ({}) })));

// ======================================================================= a held sound, made off line and put on the tape
const canMake = () => !!(/** @type {any} */ (window).S88Web && /** @type {any} */ (window).S88Web.offline);
const drones = () => /** @type {any} */ (window).S88DroneVoices;
/** what a chord is played on: a sound low and one over it */
const CHORDS = [
  { id: 'PAD', name: 'SAWS AND GLASS', under: 'Drifting saw pad', over: 'Glass pad' },
  { id: 'CHOIR', name: 'VOICES', under: 'Ooh choir, cube', over: 'Aah choir, cube' },
  { id: 'REEDS', name: 'REEDS', under: 'Harmonium, model', over: 'Swelling partials' },
  { id: 'ANALOG', name: 'ANALOG', under: 'Huge analog pad', over: 'Halo pad, sampled' },
];
A.tapeChords = CHORDS;
/** a wide chord on the key, with its ninth: a minor eleventh, or a major ninth @param {any} s */
A.tapeChord = s => { const minor = /MINOR|DORIAN|PHRYGIAN|LOCRIAN|BLUES/.test(String(s.scale || 'MINOR')), root = 36 + (((s.key || 0) + 3) % 12) - 3; return (minor ? [0, 12, 19, 22, 26, 29, 36] : [0, 12, 19, 23, 26, 31, 40]).map(n => root + n); };
/** @type {Promise<any[]> | null} */ let bank = null;
const patchOf = async (/** @type {string} */ name) => { bank = bank || fetch('presets/patches.json').then(r => r.json()); const p = (await bank).find(x => x.name === name); if (!p) throw new Error('no sound called ' + name); return clone(p.patch); };
const makeChord = async (/** @type {CommandCtx} */ c, /** @type {any} */ kind) => {
  const s = M.initSong(2), notes = A.tapeChord(c.s);
  s.tracks[0].patch = M.patch(await patchOf(kind.under)); s.tracks[1].patch = M.patch(await patchOf(kind.over));
  s.tracks.forEach((/** @type {any} */ t, /** @type {number} */ i) => { t.mode = 0; t.level = i ? 58 : 66; t.pan = 0; });
  return made(c, s, [...notes.map((/** @type {number} */ n) => [0, n, 72]), ...notes.slice(1).map((/** @type {number} */ n) => [1, n + 12, 58])], 6, 'CHORD');
};
let making = 0;
/** song played on an engine of its own, its notes held: a loop's length of it, and what came before for the splice */
const made = async (/** @type {CommandCtx} */ c, /** @type {any} */ song, /** @type {number[][]} */ notes, /** @type {number} */ lead, /** @type {string} */ name) => {
  const id = ++making, W = /** @type {any} */ (window).S88Web, t = table(c.s), was = M.song.id;
  Host.say('Recording ' + name.toLowerCase());
  if (M.start) await M.start(); M.flush();
  const rate = M.sampleRate() || 48000, secs = A.tapeSecs(), before = Math.round(clamp(t.cut || 0.03, 0.005, Math.min(2, secs / 4)) * rate), n = Math.round(secs * rate), e = await W.offline(rate);
  song.bpm = M.song.bpm;
  if (e.call('setSong', JSON.stringify(song)) !== true) throw new Error('The sound did not start');
  e.call('transport', { mode: 'PATTERN' }); e.call('play'); for (const x of notes) e.call('noteOn', ...x);
  const out = new Float32Array((before + n) * 2); let till = performance.now() + 24, peak = 0;
  for (let at = -Math.ceil(lead * rate / 128) * 128; at < before + n; at += 128) {
    const m = Math.min(128, before + n - at), [l, r] = e.process(at < 0 ? 128 : m);
    if (at >= 0) for (let i = 0; i < m; ++i) { out[2 * (at + i)] = l[i]; out[2 * (at + i) + 1] = r[i]; peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i])); }
    if (performance.now() > till) { await new Promise(ok => setTimeout(ok, 0)); till = performance.now() + 24; if (id !== making || M.song.id !== was || !table(M.song)) return null; }
  }
  e.free();
  if (peak > 0) { const g = Math.min(4, 0.6 / peak); for (let i = 0; i < out.length; ++i) out[i] *= g; }
  let media = 0; const PART = 65536 * 2; // (a part at a time, so the music goes on)
  for (let at = 0; at < out.length && media >= 0; at += PART) media = await W.takePut(media, { name: 'TAPE: ' + name, rate, bpm: M.song.bpm, ...(at ? { more: 1 } : {}), ...(at + PART < out.length ? { open: 1 } : {}) }, out.slice(at, at + PART));
  if (!(media > 0)) { Host.say('There is no room for the recording'); return null; }
  M.flush(); await M.call('warrenPut', media, before, t.lock === 'FREE' ? 0 : secs / (15 / M.song.bpm));
  setTimeout(() => { if (A.audioGc) A.audioGc(); }, 2000); // (the engine keeps the loop as a take of its own: this one goes)
  return null;
};
})();
