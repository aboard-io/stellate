// STELLATE 88 core: THE RABBITS told where to go (docs/TAPE-MOUNTAIN.md). song.tapeTable.walk has the rabbits that are free and
// the orders; each order has the walks it comes to (ui/os/core/tape-walk.js), which the engine follows (src/stellate88/TapeWalk.h).
//   who: 'r0'.. a rabbit, 's0'.. a loudspeaker, 'm0'.. a microphone, 't0'.. a wheel; several with spaces between, or 'rabbits'
// An order by hand is walked at once and is where the song then begins; one with a bar is walked whenever the song gets there.
// A loudspeaker or a microphone goes on a cart, and the nearest rabbit with nothing to do gets behind it and pushes. A wheel's
// own rabbit takes the wheel, and the tape gives: the loop keeps its length, and the heads' places along it slide. No drawing.
(function () {
'use strict';
const M = window.S88, A = /** @type {any} */ (window.S88App), C = window.S88C, O = window.S88Ops;
const Path = /** @type {any} */ (window).S88TapePath, Ground = /** @type {any} */ (window).S88TapeGround, W = /** @type {any} */ (window).S88TapeWalk, Kit = A.tapeKit;
const RABBITS = 8, ORDERS = 48, FAR = 40000, MICS = 4, WHEEL = 6, FREE = 54; // (the engine's numbers: TapeWalk.h walkMics, walkWheels, walkFree)
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), r1 = (/** @type {number} */ v) => Math.round(v * 10) / 10, round = (/** @type {number} */ v) => r1(((v % 360) + 360) % 360);
const table = Kit.table;

// ======================================================================= who, and where they are
const slotOf = (/** @type {string} */ who) => { const k = +who.slice(1); return who[0] === 's' ? k : who[0] === 'm' ? MICS + k : who[0] === 't' ? WHEEL + k : FREE + k; };
const list = (/** @type {any} */ t, /** @type {string} */ who) => (who[0] === 's' ? t.air?.speakers : who[0] === 'm' ? t.air?.mics : who[0] === 't' ? t.things : t.walk?.rabbits) || [];
const one = (/** @type {any} */ t, /** @type {string} */ who) => list(t, who)[+who.slice(1)];
/** @param {any} t @param {any} who @returns {string[]} */
const those = (t, who) => { if (!t) return []; const all = (t.walk?.rabbits || []).map((/** @type {any} */ _x, /** @type {number} */ k) => 'r' + k), l = String(who || '').trim() === 'rabbits' ? all : String(who || '').split(/[\s,]+/); return [...new Set(l)].filter(w => /^[smtr]\d+$/.test(w) && !!one(t, w) && (w[0] !== 't' || (!!t.hill && Path.wraps(one(t, w))))); };
const orders = (/** @type {any} */ t) => t.walk?.orders || [];
const has = (/** @type {any} */ o, /** @type {string} */ who) => (o.legs || []).some((/** @type {any} */ l) => l.who === who);
const home = (/** @type {any} */ t, /** @type {string} */ who) => { const q = one(t, who); return { x: q.x, y: q.y, turn: q.turn || 0 }; };
/** where one is now, as the engine has it; at home it says nothing @param {any} t @param {string} who */
const here = (t, who) => {
  if (!orders(t).some((/** @type {any} */ o) => has(o, who))) return home(t, who);
  const l = A.tapeNow()?.walk || [], s = slotOf(who); for (let i = 0; i + 4 < l.length; i += 5) if (l[i] === s) return { x: r1(l[i + 1]), y: r1(l[i + 2]), turn: r1(l[i + 3]), moves: l[i + 4] > 1 }; return home(t, who);
};
/** what stands in the way of one who is so broad @param {any} t @param {string[]} not @param {number} broad */
const solids = (t, not, broad) => [...(t.air?.speakers || []).map((/** @type {any} */ q, /** @type {number} */ k) => ['s' + k, q.x, q.y, 30]), ...(t.air?.mics || []).map((/** @type {any} */ q, /** @type {number} */ k) => ['m' + k, q.x, q.y, 14]), ...t.things.map((/** @type {any} */ q, /** @type {number} */ k) => ['t' + k, q.x, q.y, Path.wraps(q) ? Path.radius(q) + 6 : 0]), ...(t.walk?.rabbits || []).map((/** @type {any} */ q, /** @type {number} */ k) => ['r' + k, q.x, q.y, 12])]
  .filter(q => q[3] && !not.includes(q[0])).map(q => ({ x: q[1], y: q[2], r: q[3] + broad }));

// ======================================================================= an order made into walks
const CART = 32, FEET = 12;
/** the heads' places while a wheel walks: how far each is from where it will stand @param {any} t @param {number} k @param {number[]} rows @param {boolean} stays */
const slides = (t, k, rows, stays) => {
  const way = Ground.on(t.hill), n = rows.length / 4, was = way.solve(t.things), ats = [];
  for (let i = 0; i < n; ++i) { const p = way.solve(t.things.map((/** @type {any} */ x, /** @type {number} */ j) => (j === k ? { ...x, x: rows[i * 4 + 1], y: rows[i * 4 + 2] } : x))); ats.push(t.heads.map((/** @type {any} */ h) => way.carry(was, p, h.at))); }
  const zero = stays ? t.heads.map((/** @type {any} */ h) => h.at) : ats[n - 1]; return ats.flatMap(a => a.map((/** @type {number} */ s, /** @type {number} */ h) => { const d = s - zero[h]; return Math.round((d - Math.round(d)) * 1e7) / 1e7; }));
};
const seeded = (/** @type {number} */ n) => () => { n = (n * 1103515245 + 12345) & 0x7fffffff; return n / 0x7fffffff; };
/** the walks of one order, for one who stands at `from` @param {any} t @param {any} o @param {any} from @param {(who: string) => any} stands @param {string[]} busy */
const legsOf = (t, o, from, stands, busy) => {
  const who = o.who, cart = who[0] === 's' || who[0] === 'm'; let places = /** @type {number[][]} */ ([]); for (let i = 0; i + 1 < o.places.length; i += 2) places.push([o.places[i], o.places[i + 1]]);
  if (o.kind === 'WANDER') { const r = seeded(o.n * 7919 + slotOf(who) + 1), far = cart ? 260 : 330; places = Array.from({ length: cart ? 4 : 6 }, (_, k) => { const a = (k + 0.2 + 0.6 * r()) / (cart ? 4 : 6) * Math.PI * 2, d = far * (0.45 + 0.55 * r()); return [r1(from.x + Math.cos(a) * d), r1(from.y + Math.sin(a) * d)]; }); }
  const loops = o.kind !== 'GO';
  if (!cart) {
    const S = solids(t, [who], FEET); if (who[0] === 't') { const rows = W.walk(t.hill, from, places[0], { solids: solids(t, [who], FEET + Path.radius(one(t, who))), most: 44 }).flat(); return [{ who, rows, heads: slides(t, +who.slice(1), rows, o.at >= 0) }]; }
    if (!loops) return [{ who, rows: W.walk(t.hill, from, places[0], { solids: S }).flat() }];
    const r = seeded(o.n * 31 + slotOf(who)), g = W.round(t.hill, from, places, { solids: S, rest: () => (o.kind === 'WANDER' ? Math.round((0.4 + 2.6 * r()) * 10) / 10 : 0.5) }); return [{ who, rows: g.rows.flat(), loop: g.loop }];
  }
  // whoever is nearest and has nothing else to do; the one behind it already, if there is one
  const names = (t.walk?.rabbits || []).map((/** @type {any} */ _x, /** @type {number} */ k) => 'r' + k), free = names.filter((/** @type {string} */ n) => !busy.includes(n)), back = W.behind(from), dist = (/** @type {string} */ n) => Math.hypot(stands(n).x - back.x, stands(n).y - back.y);
  const by = o.by && names.includes(o.by) ? o.by : free.sort((/** @type {string} */ a, /** @type {string} */ b) => dist(a) - dist(b))[0]; if (!by) return null;
  const g = W.push(t.hill, from, places, stands(by), { solids: solids(t, [who, by], CART), round: loops }), more = loops ? { lead: g.lead, loop: g.loop } : {};
  return [{ who, rows: g.cart.flat(), ...more }, { who: by, rows: g.rabbit.flat(), ...more }];
};
/** the orders at bars, one after another, each from where the one before leaves them; those by hand are as they were @param {any} t */
const compile = t => {
  const l = orders(t); if (!l.length) return; const done = /** @type {any[]} */ (l.filter((/** @type {any} */ o) => o.at < 0)), later = l.filter((/** @type {any} */ o) => o.at >= 0).sort((/** @type {any} */ a, /** @type {any} */ b) => a.at - b.at || a.n - b.n), out = [...done];
  for (const o of later) {
    const stands = (/** @type {string} */ who) => { let best = /** @type {any} */ (null); for (const q of out) if (has(q, who) && (!best || q.at >= best.at)) best = q; if (!best) return home(t, who); const leg = best.legs.find((/** @type {any} */ x) => x.who === who); if (best.at < 0 && !leg.loop) return home(t, who); const p = W.at(leg, (o.at - Math.max(0, best.at)) * best.beat); return { x: r1(p.x), y: r1(p.y), turn: r1(p.turn) }; };
    const busy = out.filter(q => q.who !== o.who && q.legs.some((/** @type {any} */ x) => x.loop)).flatMap(q => q.legs.map((/** @type {any} */ x) => x.who)); if (!one(t, o.who)) continue;
    const legs = legsOf(t, o, stands(o.who), stands, busy); if (legs) out.push({ ...o, legs });
  }
  t.walk = { ...t.walk, orders: out };
};
/** a rabbit or what it carries stands somewhere else from now on @param {any} t @param {string} who @param {any} p */
const settle = (t, who, p) => { const k = +who.slice(1), q = one(t, who); if (!q) return; const to = { ...q, x: r1(p.x), y: r1(p.y), ...(who[0] !== 't' ? { turn: round(p.turn || 0) } : {}) };
  if (who[0] === 's') t.air = { ...t.air, speakers: t.air.speakers.map((/** @type {any} */ x, /** @type {number} */ i) => (i === k ? to : x)) }; else if (who[0] === 'm') t.air = { ...t.air, mics: t.air.mics.map((/** @type {any} */ x, /** @type {number} */ i) => (i === k ? to : x)) }; else if (who[0] === 'r') t.walk = { ...t.walk, rabbits: t.walk.rabbits.map((/** @type {any} */ x, /** @type {number} */ i) => (i === k ? to : x)) };
  else { const way = Ground.on(t.hill), was = way.solve(t.things), things = way.settle(t.things.map((/** @type {any} */ x, /** @type {number} */ i) => (i === k ? to : x))), is = way.solve(things); t.heads = t.heads.map((/** @type {any} */ h) => ({ ...h, at: way.carry(was, is, h.at) })); t.things = things; } };
/** what one is doing by hand stops where it is, and whoever does it with them @param {any} t @param {string} who @param {any} at who is where, before anything was changed */
const halt = (t, who, at) => { for (const o of orders(t).filter((/** @type {any} */ x) => x.at < 0 && has(x, who))) { for (const l of o.legs) if (one(t, l.who)) settle(t, l.who, at(l.who)); t.walk = { ...t.walk, orders: t.walk.orders.filter((/** @type {any} */ x) => x !== o) }; } };

/** what has changed, as the song's own steps @param {any} was @param {any} t */
const steps = (was, t) => {
  const ops = /** @type {any[]} */ ([]), same = (/** @type {any} */ a, /** @type {any} */ b) => a === b || JSON.stringify(a) === JSON.stringify(b);
  if (!same(was.things, t.things)) {
    // (a loop that is recorded keeps its length, and the tape gives; an empty one is as long as its path)
    if (was.tape || A.tapeNow()?.state === 'PLAY') ops.push(O.set(['tapeTable', 'things'], t.things), O.set(['tapeTable', 'heads'], t.heads)); else ops.push(...Kit.put(was, t.things, t.hill, true));
  }
  if (t.air && !same(was.air, t.air)) ops.push(O.set(['tapeTable', 'air'], A.tapeStand(t.hill, t.air)));
  if (!same(was.walk, t.walk)) ops.push(O.set(['tapeTable', 'walk'], t.walk)); return ops;
};
/** the walks found again, when the ground or what stands on it has changed: tape-table.js and tape-mountain.js ask @param {any} was @param {any} t @param {string} [moved] one put somewhere by hand: what it was told by hand is over */
A.tapeWalkAgain = (was, t, moved) => {
  if (!was.walk) return []; const n = { ...t, walk: was.walk }, same = (/** @type {any[]} */ a, /** @type {any[]} */ b) => a === b || a.length === b.length; let l = orders(n);
  if (!same(was.things, t.things)) l = l.filter((/** @type {any} */ o) => o.who[0] !== 't');
  if (moved || JSON.stringify(was.hill) !== JSON.stringify(t.hill)) l = l.filter((/** @type {any} */ o) => o.at >= 0 || !!moved && !has(o, moved)); else if (was.things !== t.things) l = l.filter((/** @type {any} */ o) => o.at >= 0 || o.who[0] !== 't');
  n.walk = { ...n.walk, orders: l }; compile(n); return JSON.stringify(n.walk) === JSON.stringify(was.walk) ? [] : [O.set(['tapeTable', 'walk'], n.walk)];
};
/** one is taken away: the ones after it are counted again @param {any} t @param {string} who */
A.tapeWalkWithout = (t, who) => {
  if (!t.walk) return t; const k = +who.slice(1), name = (/** @type {string} */ w) => (w[0] === who[0] && +w.slice(1) > k ? w[0] + (+w.slice(1) - 1) : w);
  return { ...t, walk: { ...t.walk, orders: orders(t).filter((/** @type {any} */ o) => !has(o, who) && o.by !== who).map((/** @type {any} */ o) => ({ ...o, who: name(o.who), ...(o.by ? { by: name(o.by) } : {}), legs: o.legs.map((/** @type {any} */ l) => ({ ...l, who: name(l.who) })) })) } };
};
A.tapeWalkSlot = slotOf; A.tapeWho = those; A.tapeHere = (/** @type {string} */ who) => { const t = table(M.song); return t && one(t, who) ? here(t, who) : null; };
A.tapeOrders = (/** @type {string} */ who) => orders(table(M.song) || {}).filter((/** @type {any} */ o) => has(o, who));

// ======================================================================= the commands
const NOONE = 'Choose a rabbit, a loudspeaker, a microphone or a wheel', open = (/** @type {CommandCtx} */ c) => !!table(c.s), can = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => those(table(c.s), a.who).length > 0;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const gen = (/** @type {any} */ more) => (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const t = table(c.s), all = t ? [...(t.walk?.rabbits || []).map((/** @type {any} */ _x, /** @type {number} */ k) => 'r' + k), ...(t.air?.speakers || []).map((/** @type {any} */ _x, /** @type {number} */ k) => 's' + k)] : []; return all.length ? { who: all[rnd(r, all.length)], ...more(r) } : null; };
/** @param {CommandCtx} c @param {any} a @param {string} kind */
const order = (c, a, kind) => {
  const was = table(c.s), t = { ...was, walk: { rabbits: [], orders: [], ...was.walk } }, who = those(t, a.who).filter(w => kind === 'GO' || w[0] !== 't').slice(0, 24), at = a.bar != null && a.bar >= 0 ? clamp(a.bar, 0, 9999) * 16 : -1, now = (/** @type {string} */ w) => (at < 0 ? here(was, w) : home(was, w)); if (!who.length) return null;
  const by = a.by && who.length === 1 && those(t, a.by).length ? a.by : ''; let n = orders(t).reduce((/** @type {number} */ m, /** @type {any} */ o) => Math.max(m, o.n || 0), 0);
  const beat = Math.round(15 / (c.s.bpm || 120) * 1e5) / 1e5, X = clamp(r1(a.x ?? 0), -FAR, FAR), Y = clamp(r1(a.y ?? 0), -FAR, FAR), wide = who.some(w => w[0] !== 'r') ? 100 : 52, used = /** @type {string[]} */ ([]);
  // a cart for each, and someone to push it
  const carts = who.filter(w => w[0] === 's' || w[0] === 'm'), room = () => t.walk.rabbits.length < RABBITS;
  for (const w of carts) { const l = w[0] === 's' ? 'speakers' : 'mics'; if (!one(t, w).cart) t.air = { ...t.air, [l]: t.air[l].map((/** @type {any} */ x, /** @type {number} */ k) => (k === +w.slice(1) ? { ...x, cart: 1 } : x)) }; }
  if (at < 0) for (const w of [...who, ...(by ? [by] : [])]) halt(t, w, now);
  const loops = () => orders(t).filter((/** @type {any} */ o) => o.legs.some((/** @type {any} */ l) => l.loop) || o.at < 0 && o.legs.some((/** @type {any} */ l) => here(was, l.who).moves)).flatMap((/** @type {any} */ o) => o.legs.map((/** @type {any} */ l) => l.who));
  who.forEach((w, i) => {
    const d = i ? wide * Math.sqrt(i) : 0, q = i * 2.4, to = [r1(X + Math.cos(q) * d), r1(Y + Math.sin(q) * d)], from = home(t, w); if (w[0] === 't') { const s = W.clear(to, solids(t, [w], FEET + Path.radius(one(t, w)))); to[0] = r1(s[0]); to[1] = r1(s[1]); }
    const cart = carts.includes(w), o = /** @type {any} */ ({ who: w, kind, at, beat, n: ++n, places: kind === 'WANDER' ? [] : a.also && i === 0 ? [...a.also, ...to] : to, ...(by ? { by } : {}) });
    if (at >= 0) { t.walk = { ...t.walk, orders: [...orders(t).filter((/** @type {any} */ x) => !(x.at === at && x.who === w)), o] }; return; }
    const busy = [...loops(), ...who.filter(x => x[0] === 'r'), ...used];
    if (cart && !by && !t.walk.rabbits.some((/** @type {any} */ _x, /** @type {number} */ k) => !busy.includes('r' + k)) && room()) { const b = W.behind(from); t.walk = { ...t.walk, rabbits: [...t.walk.rabbits, { x: b.x, y: b.y, turn: round(b.turn) }] }; }
    const legs = legsOf(t, o, from, x => home(t, x), busy); if (!legs) return; if (legs[1]) used.push(legs[1].who);
    for (const l of legs) if (kind === 'GO') { const r = l.rows, e = r.length - 4; if (l.who[0] !== 't' || l.who === w) settle(t, l.who, { x: r[e + 1], y: r[e + 2], turn: r[e + 3] }); }
    t.walk = { ...t.walk, orders: [...orders(t), { ...o, legs }] };
  });
  if (at >= 0 && carts.length && !t.walk.rabbits.length) { const b = W.behind(home(t, carts[0])); t.walk = { ...t.walk, rabbits: [{ x: b.x, y: b.y, turn: round(b.turn) }] }; }
  compile(t); if (orders(t).length > ORDERS) return null; return steps(was, t);
};
const WHEN = 'With a bar, it waits for the song to get there';
C.defs('tapeWalk', [
  { id: 'tapeWalk.go', args: { who: 'str', x: 'num', y: 'num', bar: 'num?', by: 'str?' }, label: 'GO THERE', noIcon: 'a tap', tip: 'Send a rabbit there on foot. A loudspeaker or a microphone is pushed there on its cart, and a wheel takes the tape with it. ' + WHEN, writes: ['tapeTable'], when: can, whyNot: NOONE, gen: gen((/** @type {() => number} */ r) => ({ x: rnd(r, 600) - 300, y: rnd(r, 300), ...(r() > 0.7 ? { bar: rnd(r, 8) } : {}) })), run: (c, a) => order(c, a, 'GO') },
  { id: 'tapeWalk.round', args: { who: 'str', x: 'num', y: 'num', bar: 'num?', by: 'str?', more: 'int?' }, label: 'THERE AND BACK', icon: 'loop', tip: 'Walk to that place and back, for as long as the song goes on. With MORE, that place too. ' + WHEN, writes: ['tapeTable'], when: (c, a) => those(table(c.s), a.who).some(w => w[0] !== 't'), whyNot: 'Choose a rabbit, a loudspeaker or a microphone', gen: gen((/** @type {() => number} */ r) => ({ x: rnd(r, 600) - 300, y: rnd(r, 300) })),
    run: (c, a) => { const who = those(table(c.s), a.who)[0], had = a.more && a.bar == null && orders(table(c.s)).find((/** @type {any} */ o) => o.at < 0 && o.kind === 'ROUND' && o.who === who); return order(c, had && had.places.length < 12 ? { ...a, also: had.places } : a, 'ROUND'); } },
  { id: 'tapeWalk.wander', args: { who: 'str', bar: 'num?', by: 'str?' }, label: 'WALK ABOUT', icon: 'dice', tip: 'Walk about near here, with a rest now and then. The same way each time the song is played. ' + WHEN, writes: ['tapeTable'], when: (c, a) => those(table(c.s), a.who).some(w => w[0] !== 't'), whyNot: 'Choose a rabbit, a loudspeaker or a microphone', gen: gen(() => ({})), run: (c, a) => order(c, a, 'WANDER') },
  { id: 'tapeWalk.stay', args: { who: 'str' }, label: 'STAY', icon: 'stop', tip: 'Stop where they are, and forget what they were told', writes: ['tapeTable'], when: (c, a) => those(table(c.s), a.who).some(w => orders(table(c.s)).some((/** @type {any} */ o) => has(o, w))), whyNot: 'They have not been told to go anywhere', gen: gen(() => ({})),
    run: (c, a) => { const was = table(c.s), t = { ...was }, who = those(t, a.who); for (const w of who) halt(t, w, (/** @type {string} */ x) => here(was, x)); t.walk = { ...t.walk, orders: orders(t).filter((/** @type {any} */ o) => !who.some(w => has(o, w))) }; compile(t); return steps(was, t); } },
  { id: 'tapeWalk.cart', args: { who: 'str', value: 'int?' }, label: 'ON A CART', icon: 'speaker', tip: 'Stand a loudspeaker or a microphone on a cart, for a rabbit to push, or take it off', writes: ['tapeTable'], when: (c, a) => those(table(c.s), a.who).some(w => w[0] === 's' || w[0] === 'm'), whyNot: 'Choose a loudspeaker or a microphone', on: (c, a) => those(table(c.s), a.who).some(w => !!one(table(c.s), w).cart), gen: c => (table(c.s)?.air?.speakers?.length ? { who: 's0' } : null),
    run: (c, a) => { const was = table(c.s), t = { ...was }, who = those(t, a.who).filter(w => w[0] === 's' || w[0] === 'm'), on = a.value != null ? (a.value ? 1 : 0) : who.some(w => !one(t, w).cart) ? 1 : 0;
      for (const w of who) { if (!on) { halt(t, w, (/** @type {string} */ x) => here(was, x)); if (t.walk) t.walk = { ...t.walk, orders: orders(t).filter((/** @type {any} */ o) => o.who !== w) }; } const l = w[0] === 's' ? 'speakers' : 'mics'; t.air = { ...t.air, [l]: t.air[l].map((/** @type {any} */ x, /** @type {number} */ k) => (k === +w.slice(1) ? { ...x, cart: on } : x)) }; } if (t.walk) compile(t); return steps(was, t); } },
  { id: 'tapeWalk.rabbit', args: { x: 'num?', y: 'num?' }, label: 'ADD RABBIT', icon: 'plus', tip: 'A rabbit with nothing to do yet: send it somewhere, or let it push a cart', writes: ['tapeTable'], when: c => open(c) && (table(c.s).walk?.rabbits || []).length < RABBITS, whyNot: 'Eight are enough', gen: (_c, r) => ({ x: rnd(r, 500) - 250, y: 120 + rnd(r, 100) }),
    run: (c, a) => { const was = table(c.s), w = { rabbits: [], orders: [], ...was.walk }, n = w.rabbits.length, [x, y] = W.clear([a.x ?? 90 - 60 * n, a.y ?? 230], solids(was, [], FEET)); return [O.set(['tapeTable', 'walk'], { ...w, rabbits: [...w.rabbits, { x: r1(clamp(x, -FAR, FAR)), y: r1(clamp(y, -FAR, FAR)), turn: 90 }] })]; } },
  { id: 'tapeWalk.rabbitMove', args: { k: 'int', x: 'num', y: 'num' }, label: 'PUT RABBIT', noIcon: 'a drag', tip: 'Pick a rabbit up and put it down somewhere else', writes: ['tapeTable'], when: (c, a) => !!table(c.s)?.walk?.rabbits?.[a.k], whyNot: 'Choose a rabbit', gen: (c, r) => (table(c.s)?.walk?.rabbits?.length ? { k: 0, x: rnd(r, 500) - 250, y: 200 } : null),
    run: (c, a) => { const was = table(c.s), t = { ...was }, who = 'r' + a.k; halt(t, who, (/** @type {string} */ x) => here(was, x)); settle(t, who, { x: clamp(a.x, -FAR, FAR), y: clamp(a.y, -FAR, FAR), turn: one(t, who).turn }); compile(t); return steps(was, t); } },
  { id: 'tapeWalk.rabbitTake', args: { k: 'int' }, label: 'TAKE AWAY', icon: 'trash', tip: 'Send this rabbit off home', writes: ['tapeTable'], when: (c, a) => !!table(c.s)?.walk?.rabbits?.[a.k], whyNot: 'Choose a rabbit', gen: c => (table(c.s)?.walk?.rabbits?.length ? { k: 0 } : null),
    run: (c, a) => { const was = table(c.s), t = { ...was }; halt(t, 'r' + a.k, (/** @type {string} */ x) => here(was, x)); const n = A.tapeWalkWithout(t, 'r' + a.k); n.walk = { ...n.walk, rabbits: n.walk.rabbits.filter((/** @type {any} */ _x, /** @type {number} */ k) => k !== a.k) }; compile(n); return steps(was, n); } },
].map((/** @type {any} */ c) => c));
})();
