// STELLATE 88 song kernel: version 4 to 5. A song had eight fixed send effects (song.fx, in a chain that song.fxOrder set) and
// four groups; now both are buses (song.buses), as many as it has a use for. The groups come first, so what names one by its
// number still does; then each send that had an effect, in its place, holding that effect. What sent to it, moved it or named it
// follows. The sound is as it was: an effect on a bus gives what it gave as a send (docs/machine/mixer.md).
// src/stellate88/Song5.cpp does the same for the engine (tests/fixtures/v5 holds both to it). Pure on the song given.
// Defines window.S88SendsToBuses (and module.exports in node).
(function (root) {
'use strict';
const LETTERS = 'ABCDEFGHIJKLMNOP', COLOURS = ['TEAL', 'SKY', 'PURPLE', 'PINK', 'RED', 'ORANGE', 'YELLOW', 'GREEN'];
/** each effect as a bus is named by it @type {Record<string, string>} */
const NAMES = { HALL: 'Hall', PLATE: 'Plate', ROOM: 'Room', GATED: 'Gated', SHIMMER: 'Shimmer', REVERSE: 'Reverse', ECHO: 'Echo', 'PING-PONG': 'Ping-pong', 'TAPE ECHO': 'Tape echo', ENSEMBLE: 'Ensemble',
  FLANGER: 'Flanger', PHASER: 'Phaser', CRUSHER: 'Crusher', DRIVE: 'Drive', SPRING: 'Spring', HARMONIZER: 'Harmonizer', ROTARY: 'Rotary', SPACE: 'Space', RESONATOR: 'Resonator' };
const ECHOES = ['ECHO', 'PING-PONG', 'TAPE ECHO'], WET = 1.4; // (a send came back at 1.4 of its return)
const isObj = (/** @type {any} */ x) => !!x && typeof x === 'object' && !Array.isArray(x);
const num = (/** @type {any} */ x, /** @type {number} */ d) => typeof x === 'number' && Number.isFinite(x) ? x : typeof x === 'boolean' ? +x : d; // (as Json.h)
const clamp = (/** @type {number} */ x, /** @type {number} */ a, /** @type {number} */ b) => x < a ? a : x > b ? b : x;
const round = (/** @type {number} */ x) => Math.floor(x * 1000 + 0.5) / 1000;
const dB = (/** @type {number} */ x) => 20 * Math.log10(x);

/** a send's effect as an effect of a bus @param {any} f @param {string} type */
function effect(f, type) {
  const p = [0, 1, 2, 3].map(k => clamp(num(Array.isArray(f.p) ? f.p[k] : null, 50), 0, 100)), boost = clamp(num(f.boost, 0), 0, 24), synced = !!num(f.sync, 0), div = Math.trunc(num(f.div, 0));
  /** @type {any} */ const x = { type, p, mix: 100 };
  let gain = boost;
  if (ECHOES.includes(type)) { if (synced) p[0] = div; else x.sync = 0; } // (TIME is a division of the beat, or free)
  else if (synced) { x.sync = 1; x.div = div; }
  if (type === 'DRIVE') { // (the desk's drive is the same curve on other scales)
    const d = 1 + p[0] / 10; gain += dB(WET * WET * (1 - 0.3 * p[2] / 100) * Math.sqrt(d) / 2.56);
    p[0] = p[0] * 10 / 24; p[1] = (700 + 150 * p[1]) / 160; p[2] = 0;
  } else if (type === 'CRUSHER') {
    gain += dB(WET);
    p[0] = 100 - 100 * (1 + Math.floor((100 - p[0]) / 10 + 0.5)) / 14; p[1] *= Math.sqrt(24 / 31); p[2] = Math.min(100, p[2] * 10 / 6); p[3] = (200 + 160 * p[3]) / 170;
  } else if (type === 'ENSEMBLE') gain += dB(WET / 0.45);
  else if (type === 'FLANGER' || type === 'PHASER') gain += dB(WET / 0.7);
  else if (['SPRING', 'HARMONIZER', 'ROTARY', 'SPACE', 'RESONATOR'].includes(type)) gain += dB(WET);
  x.p = p.map(v => round(clamp(v, 0, 100))); // (an old division may be past the end of a list: Insert.cpp holds it in)
  if (round(gain)) x.gain = round(gain);
  return x;
}

/** @param {any} s @returns {any} */
function toBuses(s) {
  if (Array.isArray(s.buses)) return s; // (it has them already)
  const groups = (Array.isArray(s.groups) ? s.groups : []).filter(isObj).slice(0, 4), slots = (Array.isArray(s.fx) ? s.fx : []).slice(0, 8), G = groups.length;
  const type = (/** @type {number} */ k) => { const t = isObj(slots[k]) ? slots[k].type : null, n = t === 'DIMENSION' ? 'SPACE' : t; return NAMES[n] ? n : ''; };
  /** @type {number[]} */ const on = [], off = /** @type {number[]} */ ([]);
  for (let k = 0; k < 8; ++k) (type(k) ? on : off).push(k);
  /** the bus each send is now @type {number[]} */ const to = [];
  on.forEach((k, i) => { to[k] = G + i; }); off.forEach((k, i) => { to[k] = G + on.length + i; });
  const n = G + on.length;
  // what is sent to each, in the new order
  const sends = (/** @type {any} */ o) => {
    if (!isObj(o)) return;
    for (const key of ['sends', 'sendPre']) if (Array.isArray(o[key])) { const was = o[key], now = Array(n).fill(0); for (const k of on) now[to[k]] = num(was[k], 0); o[key] = now; }
  };
  for (const t of Array.isArray(s.tracks) ? s.tracks : []) {
    if (!isObj(t)) continue;
    sends(t);
    for (const of of [t, ...(Array.isArray(t.sounds) ? t.sounds : [])]) if (isObj(of) && Array.isArray(of.kit)) for (const p of of.kit) if (isObj(p)) sends(p.strip);
  }
  for (const g of groups) sends(g);
  sends(s.tapeTable);
  // each send's effect on a bus of its own; a slot that fed the next of the chain sends to it, before its fader
  const order = (() => { const o = Array.isArray(s.fxOrder) ? s.fxOrder.filter((/** @type {any} */ k, /** @type {number} */ i, /** @type {any[]} */ all) => Number.isInteger(k) && k >= 0 && k < 8 && all.indexOf(k) === i) : []; for (let k = 0; k < 8; ++k) if (!o.includes(k)) o.push(k); return o; })();
  const said = /** @type {Record<string, number>} */ ({}), made = on.map((k, i) => {
    const f = slots[k], name = NAMES[type(k)]; said[name] = (said[name] || 0) + 1;
    /** @type {any} */ const bus = { name: said[name] > 1 ? name + ' ' + said[name] : name, color: COLOURS[(G + i) % 8], level: clamp(num(f.ret, 0), 0, 100), inserts: [effect(f, type(k))] };
    const next = order.slice(order.indexOf(k) + 1).find((/** @type {number} */ q) => on.includes(q)), feed = clamp(num(f.feed, 0), 0, 100);
    if (next != null && feed > 0) {
      bus.sends = Array(n).fill(0); bus.sendPre = Array(n).fill(0);
      bus.sends[to[next]] = round(feed / (WET * 10 ** (clamp(num(f.boost, 0), 0, 24) / 20))); bus.sendPre[to[next]] = 1;
    }
    return bus;
  });
  groups.forEach((/** @type {any} */ g, /** @type {number} */ i) => { if (typeof g.color !== 'string') g.color = COLOURS[i % 8]; if (typeof g.level !== 'number') g.level = 80; }); // (a group that said no level had 80, and a bus has 100)
  s.buses = [...groups, ...made];
  // what moves a send, or an effect's knob, by its letter: the route and lanes of every sound and pattern, a scene's, a move
  const letter = (/** @type {string} */ l) => LETTERS[to[LETTERS.indexOf(l)]], word = (/** @type {string} */ v) => {
    let m;
    if ((m = /^(SEND |PAD \d+ SEND |FX )([A-H])( P[1-4])?$/.exec(v))) return m[1] + letter(m[2]) + (m[3] || '');
    if (/^FEED [A-H]$/.test(v)) return 'OFF';
    return v;
  };
  const walk = (/** @type {any} */ o) => {
    for (const k of Array.isArray(o) ? o.keys() : Object.keys(o)) {
      const v = o[k];
      if (typeof v === 'string') { if (k === 'dst' || k === 'dest') o[k] = word(v); } else if (v && typeof v === 'object') walk(v);
    }
  };
  for (const k of ['tracks', 'scenes', 'perform']) if (s[k] && typeof s[k] === 'object') walk(s[k]);
  for (const a of Array.isArray(s.automation) ? s.automation : []) {
    const g = isObj(a) && isObj(a.target) ? a.target : null, k = g ? Math.trunc(num(g.k, 0)) : 0;
    if (!g) continue;
    if (g.module === 'send') {
      g.module = 'bus'; g.k = to[clamp(k, 0, 7)];
      if (g.param === 'send_feed') { const b = made[g.k - G], at = b && b.sends ? b.sends.findIndex((/** @type {number} */ x) => x > 0) : -1; g.param = 'bus_send' + LETTERS[at < 0 ? 0 : at]; g.lo = round(num(g.lo, 0) / WET); g.hi = round(num(g.hi, 100) / WET); }
      else g.param = 'bus_level';
    } else if (!g.module && /^send[A-H]$/.test(g.param)) g.param = 'send' + letter(g.param[4]);
  }
  // (what a console put there and what was there before it: the rooms it has now are the song's)
  for (const o of [s, ...(Array.isArray(s.tracks) ? s.tracks : [])]) if (isObj(o) && isObj(o.mixWas)) for (const of of [o.mixWas.was, o.mixWas.set]) if (isObj(of)) for (const k of ['fx', 'sends', 'strips']) delete of[k];
  for (const k of ['fx', 'fxOrder', 'fxPin', 'groups']) delete s[k];
  return s;
}

/** the ops that put a song's buses in another order, or take some away: next is the buses then, map where each is now (-1: gone).
 * What plays into a bus, sends to it, turns it or a send to it follows @param {any} s @param {any[]} next @param {(g: number) => number} map @returns {Op[]} */
function follow(s, next, map) {
  const O = root.S88Ops, was = s.buses || [], keys = ['tracks', 'scenes', 'perform', 'tapeTable', 'automation', 'stage'];
  /** @type {any} */ const now = { buses: O.clone(next) }; for (const k of keys) if (s[k] !== undefined) now[k] = O.clone(s[k]);
  const at = (/** @type {number} */ g) => g >= 0 && g < was.length ? map(g) : -1, out = (/** @type {any} */ o, /** @type {any} */ k) => { if (o && o[k] > 0) o[k] = at(o[k] - 1) + 1; };
  const sends = (/** @type {any} */ o) => { if (!isObj(o)) return; for (const key of ['sends', 'sendPre']) if (Array.isArray(o[key]) && o[key].length) { const l = Array(next.length).fill(0); o[key].forEach((/** @type {number} */ v, /** @type {number} */ k) => { if (at(k) >= 0) l[at(k)] = v; }); o[key] = l; } };
  const sound = (/** @type {any} */ x) => { if (!isObj(x)) return; for (const p of [x.patch, ...(Array.isArray(x.kit) ? x.kit : [])]) if (isObj(p)) { sends(p.strip); for (const op of p.ops || []) out(op, 'out'); } };
  for (const t of now.tracks || []) { out(t, 'out'); out(t, 'vca'); if (Array.isArray(t.auxOut)) t.auxOut.forEach((/** @type {any} */ _, /** @type {number} */ i) => out(t.auxOut, i)); sends(t); for (const x of [t, ...(t.sounds || [])]) sound(x); }
  for (const b of now.buses) { out(b, 'out'); sends(b); }
  sends(now.tapeTable); out(now.stage, 'bus');
  const word = (/** @type {string} */ v) => v.replace(/^(SEND |PAD \d+ SEND |FX |BUS )([A-P])((?: P[1-4]| PAN| DEPTH)?)$/, (_, a, l, p) => { const g = at(LETTERS.indexOf(l)); return g < 0 ? 'OFF' : a + LETTERS[g] + p; });
  const walk = (/** @type {any} */ o) => { for (const k of Array.isArray(o) ? o.keys() : Object.keys(o)) { const v = o[k]; if (typeof v === 'string') { if (k === 'dst' || k === 'dest') o[k] = word(v); } else if (v && typeof v === 'object') walk(v); } };
  for (const k of ['tracks', 'scenes', 'perform']) if (now[k]) walk(now[k]);
  if (Array.isArray(now.automation)) now.automation = now.automation.filter((/** @type {any} */ l) => {
    const g = isObj(l.target) ? l.target : null; if (!g) return true;
    if (g.module === 'bus') { if ((g.k = at(g.k | 0)) < 0) return false; }
    const m = /^((?:bus_)?send)([A-P])$/.exec(g.param || ''); if (m) { const k = at(LETTERS.indexOf(m[2])); if (k < 0) return false; g.param = m[1] + LETTERS[k]; }
    return true;
  });
  return [O.set(['buses'], now.buses)].concat(keys.flatMap(k => s[k] === undefined ? [] : O.diff(s[k], now[k], [k])));
}

/** what a bus is for: 'space', 'echo', or what else its first effect is ('' with none) @param {any} b @returns {string} */
const kindOf = b => { const x = ((b && b.inserts) || []).find((/** @type {any} */ q) => q && q.on !== 0 && q.type && q.type !== 'OFF'); return !x ? '' : /HALL|PLATE|ROOM|SPRING|SHIMMER|GATED|SPACE|CHAMBER|CHURCH|CAVE|REVERB/.test(x.type) ? 'space' : /ECHO|PING|DELAY/.test(x.type) ? 'echo' : 'colour'; };
/** the buses that things are sent to and nothing plays into, by number @param {any} s @returns {number[]} */
const returns = s => (s.buses || []).map((/** @type {any} */ _, /** @type {number} */ k) => k).filter((/** @type {number} */ k) => ![...(s.tracks || []), ...s.buses].some((/** @type {any} */ x) => x && x.out === k + 1));
/** for each bus of FROM the one of TO that does the same work, or -1: the same effect first, then the same kind
 * @param {any} from @param {any} to @returns {number[]} */
function like(from, to) {
  const out = (from.buses || []).map(() => -1), free = new Set(returns(to)), first = (/** @type {any} */ b) => ((b.inserts || [])[0] || {}).type;
  for (const same of [(/** @type {any} */ a, /** @type {any} */ b) => first(a) === first(b), (/** @type {any} */ a, /** @type {any} */ b) => kindOf(a) === kindOf(b)])
    for (const k of returns(from)) if (out[k] < 0 && kindOf(from.buses[k])) for (const j of free) if (same(from.buses[k], to.buses[j])) { out[k] = j; free.delete(j); break; }
  return out;
}
/** sends as MAP has them, in a song of so many buses @param {any} sends @param {number[]} map @param {number} n @returns {number[]} */
const sent = (sends, map, n) => { const l = Array(n).fill(0); (sends || []).forEach((/** @type {number} */ v, /** @type {number} */ k) => { if (map[k] >= 0) l[map[k]] = v; }); return l; };
/** FROM's returns put in the song: each in the place of the one that does the same work, or after the last. In place.
 * @param {any} s @param {any} from @returns {number[]} where each is */
function takeReturns(s, from) {
  const map = like(from, s), list = (s.buses ||= []), mine = returns(from);
  for (const k of mine) if (map[k] < 0 && kindOf(from.buses[k]) && list.length < 16) { map[k] = list.length; list.push({}); }
  for (const k of mine) if (map[k] >= 0) { const b = from.buses[k]; list[map[k]] = Object.assign(JSON.parse(JSON.stringify(b)), { out: 0, sends: sent(b.sends, map, list.length), sendPre: sent(b.sendPre, map, list.length) }); }
  return map;
}
/** a song of version 4 or 5 as one of 5, the one given left as it was @param {any} s */
const asBuses = s => s.buses ? s : Object.assign(toBuses(JSON.parse(JSON.stringify(s))), s.v === 4 ? { v: 5 } : {});

const api = { toBuses, asBuses, follow, effect, kindOf, returns, like, sent, takeReturns, NAMES };
root.S88SendsToBuses = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
