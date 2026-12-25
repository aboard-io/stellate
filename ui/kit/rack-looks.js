// What a rack's lamps ask the engine, and how bright each is for the answer. Nothing here draws, so it runs in node too
// (tests/rack-lamps.test.mjs); ui/kit/rack-lamps.js lights with it. Which lamps a module has is ui/kit/rack-faces.js's.
//
//   L.plan(entry, lamps)       ENTRY a design of the song. {asks, size, at}: ASKS for the engine's command `rackLook`
//                              (src/stellate88/RackLook.h); at[i], where in the answer lamp I's readings are
//   L.engine(frame, at, out)   a lamp's reading out of the engine's answer: {lo, hi, last}. False when none was made:
//                              what is cabled to nothing makes no sound, and its lamp is dark
//   L.reckon(read, last, at, out)   the same out of the page's own reckoning (ui/kit/rack-signals.js): READ the reader, LAST what it
//                              gave, AT the lamp's places in it. False for what the page cannot know
//   L.light(lamp, r, how)      its brightness, 0 to 1. A voltage below nought is below nought; a mix past full scale is past 1, and
//                              wholly white at 2. HOW: {f0}, the note's pitch
(function (/** @type {any} */ root) {
'use strict';
const MOST = 128, HEAD = 2, EACH = 3;
const slot = (/** @type {string} */ mod) => 'u ' + String(mod).replace(/\./g, '_'); // (as ui/os/core/rack-net.js names it)

function plan(/** @type {any} */ entry, /** @type {any[]} */ lamps) {
  const by = new Map(entry.graph.nodes.map((/** @type {any} */ n) => [n.id, n])), looks = /** @type {any[]} */ ([]), units = /** @type {any[]} */ ([]);
  const seen = new Map(), key = (/** @type {any} */ p) => p.node + '|' + p.port;
  for (const l of lamps) for (const p of l.at) {
    const n = /** @type {any} */ (by.get(p.node)); if (!n || seen.has(key(p)) || n.type === 'JOINT OUT') continue;
    seen.set(key(p), -1); (n.type === 'MODEL OUT' ? units : looks).push(n.type === 'MODEL OUT' ? { p, ask: [slot(n.mod), n.port] } : { p });
  }
  const c = root.S88Micro.compile(entry.graph, entry.name, false, true, looks.map(x => ({ node: x.p.node, port: x.p.port })));
  // (made another way than what the engine plays: the places would be wrong)
  if (!c.ok || !c.places || c.prog.code.length !== entry.wave.code.length) return { asks: [], size: 0, at: lamps.map(() => []) };
  const asks = /** @type {any[]} */ ([]), put = (/** @type {any} */ p, /** @type {any[]} */ ask) => { if (asks.length < MOST) { seen.set(key(p), asks.length); asks.push(ask); } };
  looks.forEach((x, i) => { const q = c.places[i]; if (q) put(x.p, [q.after, q.op, q.reg, q.block ? 1 : 0]); });
  for (const x of units) put(x.p, x.ask);
  return { asks, size: entry.wave.code.length, at: lamps.map(l => l.at.map((/** @type {any} */ p) => seen.get(key(p))).filter((/** @type {any} */ i) => i >= 0)) };
}

const strong = (/** @type {any} */ r) => Math.max(Math.abs(r.lo), Math.abs(r.hi));
function engine(/** @type {ArrayLike<number>} */ f, /** @type {number[]} */ at, /** @type {any} */ out) {
  let most = -1;
  for (const i of at) {
    const k = HEAD + EACH * i, lo = f[k], hi = f[k + 1]; if (!(lo <= hi)) continue; // (never measured)
    const p = Math.max(Math.abs(lo), Math.abs(hi)); if (p > most) { most = p; out.lo = lo; out.hi = hi; out.last = f[k + 2]; }
  }
  return most >= 0;
}

function reckon(/** @type {any} */ read, /** @type {ArrayLike<number>} */ last, /** @type {number[]} */ at, /** @type {any} */ out) {
  let most = -1; const top = read.top, chance = read.chance || [];
  for (const k of at) {
    if (Number.isNaN(last[k]) || chance[k]) continue;
    const p = Math.max(Math.abs(last[k]), Math.abs(top[k])); if (p > most) { most = p; out.lo = Math.min(last[k], top[k]); out.hi = Math.max(last[k], top[k]); out.last = last[k]; }
  }
  return most >= 0;
}

const one = (/** @type {number} */ v) => Math.max(0, Math.min(1, v));
/** a filter's cutoff, a ratio to the note's own pitch: 0 at 30 Hz, 1 at 16 kHz */
const opening = (/** @type {number} */ ratio, /** @type {number} */ f0) => one(Math.log2(Math.max(1e-6, ratio) * f0 / 30) / Math.log2(16000 / 30));
function light(/** @type {any} */ l, /** @type {any} */ r, /** @type {any} */ how) {
  const p = strong(r);
  switch (l.kind) {
    // (the eye, like the ear, goes by ratios: a tenth of full scale is a third as bright)
    case 'level': return l.clip && p > 1 ? 1 + one(p - 1) : Math.sqrt(one(p));
    case 'volt': {
      // (one that swings both ways inside a picture is too fast to follow: its size, then, not whichever way it was last)
      l.peak = Math.max(p, (l.peak || 0) * 0.98); const fast = Math.min(-r.lo, r.hi) > 0.5 * p && p > 0.6 * l.peak;
      return fast ? one(p) ** 0.7 : Math.sign(r.last) * one(Math.abs(r.last)) ** 0.7;
    }
    case 'open': return one(r.hi) ** 0.7;
    case 'cut': return opening(r.hi, how.f0);
    case 'pulse': return r.hi > 0.5 ? 1 : 0;
    case 'stage': return l.step ? (Math.floor(r.last) + 1 === l.step ? 1 : 0) : r.last > 0.5 ? 1 : 0;
    default: return 0;
  }
}
root.S88RackLooks = { plan, engine, reckon, light, MOST, HEAD, EACH };
})(typeof window !== 'undefined' ? window : globalThis);
