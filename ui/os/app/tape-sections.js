// STELLATE 88 core: THE TAPE TABLE's stretches kept in time (docs/TAPE-TABLE.md; ui/os/core/tape-time.js has the sums). A
// stretch of the loop from one thing to the next is set to a length of music by moving what stands there: a head goes along the
// tape, a post is moved until the tape takes up that much more or less. Then it is kept (S88Doc.rules in tape-table.js): when the
// loop or the tempo is another, a head that is kept stands where that length is now. No drawing.
(function () {
'use strict';
const M = window.S88, A = /** @type {any} */ (window.S88App), C = window.S88C, O = window.S88Ops, Host = window.S88Host;
const Path = /** @type {any} */ (window).S88TapePath, Time = /** @type {any} */ (window).S88TapeTime, Kit = A.tapeKit, table = Kit.table, msg = /** @type {any} */ (window).S88L10n.t;
const inTime = (/** @type {CommandCtx} */ c) => !!table(c.s) && table(c.s).lock !== 'FREE', FREE = 'By its own clock a loop has no beats. Set its clock to the song';
const placeOf = (/** @type {any} */ t, /** @type {string} */ id) => Time.item(t, id)?.at || 0, list = (/** @type {string} */ id) => (id[0] === 'h' ? 'heads' : 'things');
/** what stands on the tape, by name @param {any} t @param {string} id */
const on = (t, id) => { const x = Time.item(t, id); return !!x && /^[ht]\d+$/.test(id) && !Path.free(x) && !x.off; };

/** the loop from stop to stop: { a, b, at, steps, kept, off }. kept: the length it is held to; off: how far it is from that, when
 *  something stands in the way. steps are of the song, or of nothing when the loop goes by its own clock (secs then) @param {string[]} [more] */
A.tapeSections = (more = [], s = M.song) => {
  const t = table(s); if (!t) return []; const l = Time.stops(t, more), n = A.tapeSteps(s), secs = A.tapeSecs(s);
  return l.map((/** @type {string} */ a, /** @type {number} */ i) => { const b = l[(i + 1) % l.length], f = l.length > 1 ? Time.gap(placeOf(t, a), placeOf(t, b), 1) : 1, x = Time.item(t, b), y = Time.item(t, a), kept = l.length < 2 ? 0 : x.after === a && x.gap > 0 ? x.gap : y.after === b && y.gap < 0 ? -y.gap : 0; return { a, b, at: placeOf(t, a), part: f, steps: f * n, secs: f * secs, kept, off: kept && n ? f * n - kept : 0 }; });
};
/** where on the tape something in the hand would stand, by the grid: so far from what it is kept by, or from the stop before it. As
 *  it is when the loop goes by its own clock, or nothing near is clear @param {string} id @param {number} s */
A.tapeSnap = (id, s) => {
  const t = table(M.song), x = t && Time.item(t, id), n = A.tapeSteps(), g = t ? t.grid ?? 4 : 0; if (!x || !n || !(g > 0)) return s; s = Time.one(s);
  let from = x.after && on(t, x.after) ? x.after : ''; if (!from) { let least = Infinity; for (const q of Time.stops(t)) { const d = Time.gap(placeOf(t, q), s, 1); if (q !== id && Time.item(t, q).after !== id && d < least) { least = d; from = q; } } } if (!from) return s;
  const is = Time.gap(placeOf(t, from), s, n), first = Math.round(is / g), path = Path.solve(t);
  for (let i = 0; i < 12; ++i) { const k = first + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (is / g > first ? 1 : -1); if (k <= 0 || k * g >= n - 1e-6) continue; const at = Time.one(placeOf(t, from) + k * g / n); if (Time.free(t, id, at, path)) return at; } return s;
};

/** one kept by another, and by nothing that would then be kept by it @param {any} t @param {string} id @param {string} by @param {number} gap */
const tied = (t, id, by, gap) => {
  const to = { ...t, heads: t.heads.slice(), things: t.things.slice() }, put = (/** @type {string} */ q, /** @type {any} */ x) => { to[list(q)][+q.slice(1)] = x; }, loose = (/** @type {string} */ q) => { const { after: _a, gap: _g, ...x } = Time.item(to, q); put(q, x); };
  if (!by) { loose(id); return to; }
  for (let q = by, n = 0; q && Time.item(to, q) && n < 60; ++n) { const up = Time.item(to, q).after; if (up === id) { loose(q); break; } q = up; }
  put(id, { ...Time.item(to, id), after: by, gap: Math.round(gap * 1e6) / 1e6 }); return to;
};
const said = (/** @type {string} */ why) => { Host.say(why); return null; }, BLOCKED = 'There is no room for it there: something stands in the way';
/** a post or a log moved until the tape from a to it is so long @param {any} t @param {string} a @param {string} b @param {number} steps */
const drawn = (t, a, b, steps) => {
  const k = +b.slice(1); let to = t, n = Kit.stepsOf(t);
  for (let pass = 0; pass < 6; ++pass) { // (as it is threaded once it is there)
    if (pass === 1) n = Kit.lasting(to, Path.solve(to).length).bars * 16; const now = to, is = (/** @type {any} */ x) => { const T = { ...now, things: Kit.swap(now, k, x) }, p = Path.solve(T), at = (/** @type {string} */ id) => (Path.wraps(Time.item(T, id)) ? p.at[+id.slice(1)] : Time.item(T, id).at); return (Time.gap(at(a), at(b), 1) * n - steps) * p.length / n; };
    let x = to.things[k], e = is(x); if (pass > 1 && Math.abs(e) < 0.01) return [O.set(['tapeTable', 'things', k], x), O.set(['tapeTable', 'cm'], Math.round(Path.solve(to).length * 100) / 100), O.set(['tapeTable', 'bars'], n / 16)];
    for (let i = 0; i < 40 && Math.abs(e) > 0.002; ++i) { const gx = (is({ ...x, x: x.x + 0.05 }) - e) / 0.05, gy = (is({ ...x, y: x.y + 0.05 }) - e) / 0.05, all = gx * gx + gy * gy; if (all < 1e-3) return null; const f = Math.min(1, 40 / (Math.abs(e) / Math.sqrt(all))) * e / all; x = { ...x, x: Math.round((x.x - gx * f) * 1000) / 1000, y: Math.round((x.y - gy * f) * 1000) / 1000 }; e = is(x); }
    if (Math.abs(e) > 0.05) return null; to = Kit.solid({ ...t, things: Kit.swap(t, k, x) }, t); if (!to || Math.hypot(to.things[k].x - x.x, to.things[k].y - x.y) > 0.02) return null;
  }
  return null;
};

/** the lengths a loop may be given, as a menu of either page says them: { label, on, secs, run: [command, args] }, '-' a line between */
A.tapeLoops = () => {
  const t = table(M.song), n = A.tapeSteps(), bars = (/** @type {number} */ b) => ['room.tape.bars', { value: b }];
  if (!n) return [5, 10, 30, 60, 300].map(v => ({ secs: v, run: ['room.tape.secs', { value: v }] }));
  return [...[3, 4, 5, 7, 8, 12, 13, 16, 24, 32, 64, 128].map(b => ({ label: Time.say(b * 4), on: b * 4 === n, secs: b * 60 / M.song.bpm, run: bars(b / 4) })), '-',
    { label: msg('tape-table-a-beat-more'), run: bars((n + 4) / 16) }, { label: msg('tape-table-a-beat-less'), off: n <= 4, run: bars((n - 4) / 16) }, { label: msg('tape-table-whole-bars'), off: !C.when('room.tape.even', {}), run: ['room.tape.even', {}] }];
};
/** told by numbers, as places @param {CommandCtx} c @param {any} a */
const placed = (c, a) => (table(c.s) ? { ...a, from: Kit.placeOf(table(c.s), a.from), to: Kit.placeOf(table(c.s), a.to) } : a);
C.defs('tapeTable', [
  { id: 'room.tape.section', args: { from: 'str', to: 'str', value: 'num' }, label: 'SO LONG', noIcon: 'a choice', tip: 'How long the tape runs from one head or thing to another, in sixteenths of the song: 4 is a beat, 16 a bar, 1.5 or 7 as good as any. The head goes along the tape to there and is kept there. Between two posts the second is moved until the tape is that long. 0 lets it go',
    writes: ['tapeTable'], when: (c, a) => { a = placed(c, a); return inTime(c) && a.from !== a.to && on(table(c.s), a.from) && on(table(c.s), a.to); }, whyNot: (c, _a) => (!table(c.s) ? Kit.NONE : inTime(c) ? 'Name two that stand on the tape: h0 is the first head, t0 the first thing' : FREE),
    opts: () => [{ label: 'LET IT GO', value: 0 }, ...Time.LENGTHS.map((/** @type {any[]} */ [label, value]) => ({ label: label.toUpperCase(), value }))], get: (c, a) => { a = placed(c, a); const x = Time.item(table(c.s), a.to), y = Time.item(table(c.s), a.from); return x?.after === a.from ? x.gap : y?.after === a.to ? -y.gap : 0; },
    gen: (c, r) => { const l = inTime(c) ? Time.stops(table(c.s)) : []; return l.length > 1 ? { from: Kit.nameOf(table(c.s), l[0]), to: Kit.nameOf(table(c.s), l[1]), value: 1 + Math.floor(r() * 12) } : null; },
    run: (c, a) => {
      a = placed(c, a); const t = table(c.s), n = Kit.stepsOf(t, c.s.bpm), to = Time.item(t, a.to), v = +a.value || 0, moves = Time.placed(to) ? a.to : Time.placed(Time.item(t, a.from)) ? a.from : '';
      const set = (/** @type {any} */ is) => ['heads', 'things'].filter(k => is[k].some((/** @type {any} */ x, /** @type {number} */ i) => x !== t[k][i])).map(k => O.set(['tapeTable', k], is[k]));
      if (v <= 0) { let is = t; for (const [p, q] of [[a.to, a.from], [a.from, a.to]]) if (Time.item(is, p).after === q) is = tied(is, p, '', 0); return is === t ? null : set(is); }
      if (v >= n - 1e-6) return said('The whole loop is ' + Time.say(n) + '. Make it longer first');
      if (!moves) { const x = drawn(t, a.from, a.to, v); return x || said('The tape there cannot be made that long: something stands in the way'); }
      const is = tied(t, moves, moves === a.to ? a.from : a.to, moves === a.to ? v : -v); if (Time.keep(is, n).off.includes(moves)) return said(BLOCKED); return set(is);
    } },
  { id: 'room.tape.grid', args: { value: 'num' }, label: 'SNAP', noIcon: 'a choice', tip: 'What lengths snap to when something is dragged and the loop goes by the song\u2019s clock. The loop itself is rounded to it too, to a sixteenth at the least', writes: ['tapeTable'], when: inTime, whyNot: FREE,
    opts: () => Time.GRIDS.map((/** @type {any[]} */ [label, value]) => ({ label: label.toUpperCase(), value })), get: c => table(c.s)?.grid ?? 4, gen: (_c, r) => ({ value: [0, 1, 2, 4, 16][Math.floor(r() * 5)] }), run: (c, a) => {
      const grid = Math.max(0, Math.min(64, +a.value || 0));
      return grid === (table(c.s)?.grid ?? 4) ? null : [O.set(['tapeTable', 'grid'], grid)];
    } },
  { id: 'room.tape.even', args: {}, label: 'WHOLE BARS', icon: 'loop', tip: 'Take up tape, or let some out, until the loop is a whole number of bars', writes: ['tapeTable'], when: c => inTime(c) && Kit.stepsOf(table(c.s), c.s.bpm) % 16 !== 0, whyNot: 'It is a whole number of bars', gen: () => ({}),
    run: c => C.get('room.tape.bars').run(c, { value: Math.max(1, Math.round(table(c.s).bars)) }) },
]);
})();
