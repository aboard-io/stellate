// STELLATE 88 song kernel: version 4 to 5. A song had eight fixed send effects (song.fx, in a chain that song.fxOrder set) and
// four groups; now both are buses (song.buses), as many as it has a use for. The groups come first, so what names one by its
// number still does; then each send that had an effect, in its place, holding that effect. What sent to it, moved it or named it
// follows. The sound is as it was: an effect on a bus gives what it gave as a send (docs/machine/mix.md).
// src/stellate88/Song5.cpp does the same for the engine. Pure on the song given.
// Defines window.S88SendsToBuses (and module.exports in node).
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @param {BusSongLike} s @returns {s is BusSongLike & { buses: BusLike[] }} */
const hasBuses = s => Array.isArray(s.buses);
const LETTERS = 'ABCDEFGHIJKLMNOP', COLOURS = ['TEAL', 'SKY', 'PURPLE', 'PINK', 'RED', 'ORANGE', 'YELLOW', 'GREEN'];
/** each effect as a bus is named by it @type {Record<string, string>} */
const NAMES = { VERBLAB:'Verblab', DELAYLAB:'Delaylab', MODLAB:'Modlab', FUZZLAB:'Fuzzlab', LIMITLAB:'Limitlab', FILTERLAB:'Filterlab', FREQLAB:'Freqlab', PITCHLAB:'Pitchlab' };
const WET = 1.4; // (a send came back at 1.4 of its return)
/** @param {unknown} x @returns {x is object} */
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
/** @param {unknown} x @param {number} d @returns {number} */
const num = (x, d) => typeof x === 'number' && Number.isFinite(x) ? x : typeof x === 'boolean' ? +x : d; // (as Json.h)
/** @param {number} x @param {number} a @param {number} b */
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
/** @param {number} x */
const round = x => Math.floor(x * 1000 + 0.5) / 1000;

/** a send's effect as an effect of a bus @template {BusSendSlot} T @param {T} f @param {string} type @returns {T & { mix: number; type: string }} */
function effect(f, type) {
  const out = Object.assign({ mix: 100 }, f, { type });
  Reflect.deleteProperty(out, 'name');
  Reflect.deleteProperty(out, 'ret');
  Reflect.deleteProperty(out, 'feed');
  return out;
}

/** @param {BusSongLike} s @returns {s is BusSongLike & { buses: BusLike[] }} */
const hasBuses = s => Array.isArray(s.buses);

/** @template {BusSongLike} T @param {T} s @returns {T & { buses: BusLike[] }} */
function toBuses(s) {
  if (hasBuses(s)) return s; // (it has them already)
  /** @type {BusLike[]} */
  const groups = (Array.isArray(s.groups) ? s.groups : []).filter(isObj).slice(0, 4);
  const slots = (Array.isArray(s.fx) ? s.fx : []).slice(0, 8), G = groups.length;
  const type = (/** @type {number} */ k) => { const slot = slots[k]; const t = isObj(slot) ? slot.type : null; return t && t !== 'OFF' ? t : ''; };
  /** @type {number[]} */ const on = [];
  /** @type {number[]} */ const off = [];
  for (let k = 0; k < 8; ++k) (type(k) ? on : off).push(k);
  /** the bus each send is now @type {number[]} */ const to = [];
  on.forEach((k, i) => { to[k] = G + i; }); off.forEach((k, i) => { to[k] = G + on.length + i; });
  const n = G + on.length;
  // what is sent to each, in the new order
  /** @param {BusSendHost | null | undefined} o */
  const sends = o => {
    if (!isObj(o)) return;
    for (const key of /** @type {const} */ (['sends', 'sendPre'])) {
      const was = o[key];
      if (Array.isArray(was)) {
        /** @type {number[]} */ const now = Array(n).fill(0);
        for (const k of on) { const dst = to[k]; if (dst !== undefined) now[dst] = num(was[k], 0); }
        o[key] = now;
      }
    }
  };
  for (const t of Array.isArray(s.tracks) ? s.tracks : []) {
    if (!isObj(t)) continue;
    sends(t);
    for (const owner of [t, ...(Array.isArray(t.sounds) ? t.sounds : [])]) if (isObj(owner) && Array.isArray(owner.kit)) for (const p of owner.kit) if (isObj(p)) sends(p.strip);
  }
  for (const g of groups) sends(g);
  sends(s.tapeTable);
  // each send's effect on a bus of its own; a slot that fed the next of the chain sends to it, before its fader
  const order = (() => {
    /** @type {number[]} */
    const o = Array.isArray(s.fxOrder) ? s.fxOrder.filter((k, i, all) => Number.isInteger(k) && k >= 0 && k < 8 && all.indexOf(k) === i) : [];
    for (let k = 0; k < 8; ++k) if (!o.includes(k)) o.push(k);
    return o;
  })();
  /** @type {Record<string, number>} */ const said = {};
  const made = on.map((k, i) => {
    const f = slots[k] || {}, tp = type(k), name = f.name || NAMES[tp] || tp; said[name] = (said[name] || 0) + 1;
    /** @type {BusLike} */
    const bus = { name: (said[name] ?? 0) > 1 ? name + ' ' + said[name] : name, color: COLOURS[(G + i) % 8] ?? 'TEAL', level: clamp(num(f.ret, 0), 0, 100), inserts: [effect(f, tp)] };
    const next = order.slice(order.indexOf(k) + 1).find(q => on.includes(q)), feed = clamp(num(f.feed, 0), 0, 100);
    const nextBus = next != null ? to[next] : undefined;
    if (nextBus !== undefined && feed > 0) {
      bus.sends = Array(n).fill(0); bus.sendPre = Array(n).fill(0);
      bus.sends[nextBus] = round(feed / (WET * 10 ** (clamp(num(f.boost, 0), 0, 24) / 20))); bus.sendPre[nextBus] = 1;
    }
    return bus;
  });
  groups.forEach((g, i) => { if (typeof g.color !== 'string') g.color = COLOURS[i % 8] ?? 'TEAL'; if (typeof g.level !== 'number') g.level = 80; }); // (a group that said no level had 80, and a bus has 100)
  const buses = [...groups, ...made];
  s.buses = buses;
  // what moves a send, or an effect's knob, by its letter: the route and lanes of every sound and pattern, a scene's, a move
  const letter = (/** @type {string} */ l) => { const idx = to[LETTERS.indexOf(l)]; return idx !== undefined ? (LETTERS[idx] ?? '') : ''; };
  const word = (/** @type {string} */ v) => {
    const m = /^(SEND |PAD \d+ SEND |FX )([A-H])( P[1-4])?$/.exec(v);
    if (m && m[1] && m[2]) return m[1] + letter(m[2]) + (m[3] || '');
    if (/^FEED [A-H]$/.test(v)) return 'OFF';
    return v;
  };
  /** @param {object} o */
  const walk = o => {
    for (const k of Array.isArray(o) ? o.keys() : Object.keys(o)) {
      const v = Reflect.get(o, k);
      if (typeof v === 'string') { if (k === 'dst' || k === 'dest') Reflect.set(o, k, word(v)); } else if (v && typeof v === 'object') walk(v);
    }
  };
  for (const k of /** @type {const} */ (['tracks', 'scenes', 'perform'])) {
    const part = s[k];
    if (part && typeof part === 'object') walk(part);
  }
  for (const a of Array.isArray(s.automation) ? s.automation : []) {
    const g = isObj(a) && isObj(a.target) ? a.target : null, k = g ? Math.trunc(num(g.k, 0)) : 0;
    if (!g) continue;
    if (g.module === 'send') {
      g.module = 'bus'; const mapped = to[clamp(k, 0, 7)] ?? 0; g.k = mapped;
      if (g.param === 'send_feed') { const b = made[mapped - G], at = b && b.sends ? b.sends.findIndex(x => x > 0) : -1; g.param = 'bus_send' + (LETTERS[at < 0 ? 0 : at] ?? 'A'); g.lo = round(num(g.lo, 0) / WET); g.hi = round(num(g.hi, 100) / WET); }
      else g.param = 'bus_level';
    } else if (!g.module && g.param && /^send[A-H]$/.test(g.param)) {
      const ch = g.param[4];
      if (ch) g.param = 'send' + letter(ch);
    }
  }
  // (what a console put there and what was there before it: the rooms it has now are the song's)
  for (const o of [s, ...(Array.isArray(s.tracks) ? s.tracks : [])]) if (isObj(o) && isObj(o.mixWas)) for (const sub of [o.mixWas.was, o.mixWas.set]) if (isObj(sub)) for (const k of ['fx', 'sends', 'strips']) Reflect.deleteProperty(sub, k);
  delete s.fx; delete s.fxOrder; delete s.fxPin; delete s.groups;
  return Object.assign(s, { buses });
}

/** the ops that put a song's buses in another order, or take some away: next is the buses then, map where each is now (-1: gone).
 * What plays into a bus, sends to it, turns it or a send to it follows @param {BusSongLike} s @param {readonly (BusLike | undefined)[]} next @param {(g: number) => number} map @returns {Op[]} */
function follow(s, next, map) {
  const O = root.S88Ops, was = s.buses || [];
  /** @type {readonly (keyof Pick<BusSongLike, 'tracks' | 'scenes' | 'perform' | 'tapeTable' | 'automation' | 'stage'>)[]} */
  const keys = ['tracks', 'scenes', 'perform', 'tapeTable', 'automation', 'stage'];
  /** @type {BusLike[]} */
  const nextBuses = O.clone(next).map(b => b || {});
  /** @type {BusSongLike} */
  const now = { buses: nextBuses };
  for (const k of keys) if (s[k] !== undefined) Reflect.set(now, k, O.clone(s[k]));
  const at = (/** @type {number} */ g) => g >= 0 && g < was.length ? map(g) : -1;
  /** @param {object | null | undefined} o @param {string | number} k */
  const out = (o, k) => {
    if (!o) return;
    const v = Reflect.get(o, k);
    if (typeof v === 'number' && v > 0) Reflect.set(o, k, at(v - 1) + 1);
  };
  /** @param {BusSendHost | null | undefined} o */
  const sends = o => {
    if (!isObj(o)) return;
    for (const key of /** @type {const} */ (['sends', 'sendPre'])) {
      const arr = o[key];
      if (Array.isArray(arr) && arr.length) {
        /** @type {number[]} */ const l = Array(next.length).fill(0);
        arr.forEach((v, k) => { const dst = at(k); if (dst >= 0) l[dst] = v; });
        o[key] = l;
      }
    }
  };
  /** @param {BusSoundHolder | null | undefined} x */
  const sound = x => { if (!isObj(x)) return; for (const p of [x.patch, ...(Array.isArray(x.kit) ? x.kit : [])]) if (isObj(p)) { sends(p.strip); for (const op of p.ops || []) out(op, 'out'); } };
  for (const t of now.tracks || []) { if (!t) continue; out(t, 'out'); out(t, 'roomOut'); out(t, 'vca'); if (Array.isArray(t.auxOut)) t.auxOut.forEach((_, i) => out(t.auxOut, i)); sends(t); for (const x of [t, ...(t.sounds || [])]) sound(x); }
  for (const b of now.buses || []) { out(b, 'out'); sends(b); }
  sends(now.tapeTable); out(now.stage, 'bus');
  const word = (/** @type {string} */ v) => v.replace(/^(SEND |PAD \d+ SEND |FX |BUS )([A-P])((?: P[1-4]| PAN| DEPTH)?)$/, (_, a, l, p) => { const g = at(LETTERS.indexOf(l)); return g < 0 ? 'OFF' : a + (LETTERS[g] ?? '') + p; });
  /** @param {object} o */
  const walk = o => { for (const k of Array.isArray(o) ? o.keys() : Object.keys(o)) { const v = Reflect.get(o, k); if (typeof v === 'string') { if (k === 'dst' || k === 'dest') Reflect.set(o, k, word(v)); } else if (v && typeof v === 'object') walk(v); } };
  for (const k of /** @type {const} */ (['tracks', 'scenes', 'perform'])) {
    const part = now[k];
    if (part) walk(part);
  }
  if (Array.isArray(now.automation)) now.automation = now.automation.filter(l => {
    const g = l && isObj(l.target) ? l.target : null; if (!g) return true;
    if (g.module === 'bus') { if ((g.k = at((g.k ?? 0) | 0)) < 0) return false; }
    const m = /^((?:bus_)?send)([A-P])$/.exec(g.param || '');
    if (m && m[1] && m[2]) { const k = at(LETTERS.indexOf(m[2])); if (k < 0) return false; g.param = m[1] + (LETTERS[k] ?? ''); }
    return true;
  });
  return [O.set(['buses'], now.buses)].concat(keys.flatMap(k => s[k] === undefined ? [] : O.diff(s[k], now[k], [k])));
}

/** what a bus is for: 'space', 'echo', or what else its first effect is ('' with none) @param {BusLike | null | undefined} b @returns {string} */
const kindOf = b => { const x = ((b && b.inserts) || []).find(q => q && q.on !== 0 && q.type && q.type !== 'OFF'); return !x ? '' : x.type === 'VERBLAB' ? 'space' : x.type === 'DELAYLAB' ? 'echo' : 'colour'; };
/** the buses that things are sent to and nothing plays into, by number @param {BusSongLike} s @returns {number[]} */
const returns = s => (s.buses || []).map((_, k) => k).filter(k => ![...(s.tracks || []), ...(s.buses || [])].some(x => x && x.out === k + 1));
/** for each bus of FROM the one of TO that does the same work, or -1: the same effect first, then the same kind
 * @param {BusSongLike} from @param {BusSongLike} to @returns {number[]} */
function like(from, to) {
  const fromBuses = from.buses || [], toBuses = to.buses || [];
  const out = fromBuses.map(() => -1), free = new Set(returns(to));
  /** @param {BusLike | undefined} b */
  const first = b => b?.inserts?.[0]?.type;
  /** @type {((a: BusLike | undefined, b: BusLike | undefined) => boolean)[]} */
  const matchers = [(a, b) => first(a) === first(b), (a, b) => kindOf(a) === kindOf(b)];
  for (const same of matchers) {
    for (const k of returns(from)) {
      if ((out[k] ?? -1) < 0 && kindOf(fromBuses[k])) {
        for (const j of free) {
          if (same(fromBuses[k], toBuses[j])) { out[k] = j; free.delete(j); break; }
        }
      }
    }
  }
  return out;
}
/** sends as MAP has them, in a song of so many buses @param {readonly number[] | null | undefined} sends @param {readonly number[]} map @param {number} n @returns {number[]} */
const sent = (sends, map, n) => {
  /** @type {number[]} */ const l = Array(n).fill(0);
  (sends || []).forEach((v, k) => { const dst = map[k]; if (dst !== undefined && dst >= 0) l[dst] = v; });
  return l;
};
/** FROM's returns put in the song: each in the place of the one that does the same work, or after the last. In place.
 * @param {BusSongLike} s @param {BusSongLike} from @returns {number[]} where each is */
function takeReturns(s, from) {
  const map = like(from, s), list = (s.buses ||= []), mine = returns(from), fromBuses = from.buses || [];
  for (const k of mine) if ((map[k] ?? -1) < 0 && kindOf(fromBuses[k]) && list.length < 16) { map[k] = list.length; list.push({}); }
  for (const k of mine) {
    const dst = map[k], b = fromBuses[k];
    if (dst !== undefined && dst >= 0 && b) {
      list[dst] = Object.assign(JSON.parse(JSON.stringify(b)), { out: 0, sends: sent(b.sends, map, list.length), sendPre: sent(b.sendPre, map, list.length) });
    }
  }
  return map;
}
/** a song of version 4 or 5 as one of 5, the one given left as it was @template {BusSongLike} T @param {T} s @returns {T & { buses: BusLike[] }} */
function asBuses(s) {
  if (hasBuses(s)) return s;
  /** @type {T} */
  const copy = JSON.parse(JSON.stringify(s));
  if (copy.v === 4) copy.v = 5;
  return toBuses(copy);
}

const api = { toBuses, asBuses, follow, effect, kindOf, returns, like, sent, takeReturns, NAMES };
root.S88SendsToBuses = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
