// STELLATE 88 core: THE PATH (docs/CUBE.md part two): a sound's paths (patch.paths, up to four), each a point moving in
// time through a cube: places (x, y, z 0..127, the time to reach each, a straight or smooth leg), a loop point and a
// release point. Each is a source of three on MOD (PATH n X, Y, Z); a cube operator's PATH setting (op.value drive)
// takes all three to its point at once. The commands only: a script (SPL) and the screen set paths through them. The
// walk is the engine's (src/stellate88/Path.h); M.pathStep is its mirror, for pictures.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const C = window.S88C;
const O = window.S88Ops;
const clamp = Host.clamp, rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const PP = (/** @type {CommandCtx} */ c) => c.drum ? ['tracks', c.t, 'kit', Math.min(window.S88State.U.pad, (c.tr.kit || []).length - 1)] : ['tracks', c.t, 'patch'];
const patchOf = (/** @type {CommandCtx} */ c) => /** @type {Partial<Patch>} */ (O.get(c.s, PP(c)) || {});
/** @returns {SoundPath[]} */
const pathsOf = (/** @type {CommandCtx} */ c) => { const p = patchOf(c).paths; return Array.isArray(p) ? p : []; };
const pathAt = (/** @type {CommandCtx} */ c, /** @type {number} */ n) => pathsOf(c)[n | 0] || null;
const placesOf = (/** @type {CommandCtx} */ c, /** @type {number} */ n) => { const p = pathAt(c, n); return p && Array.isArray(p.places) ? p.places : []; };
const okPath = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => Number.isInteger(a.n) && a.n >= 0 && a.n < pathsOf(c).length;
const PPATH = (/** @type {CommandCtx} */ c, /** @type {(string | number)[]} */ ...rest) => PP(c).concat('paths', ...rest);
// a place's settings: label, min, max, default, tip
/** @type {Record<string, [string, number, number, number, string]>} */
const PLACE = {
  x: ['X', 0, 127, 0, 'Where the place is along X'], y: ['Y', 0, 127, 0, 'Where the place is along Y'], z: ['Z', 0, 127, 0, 'Where the place is along Z'],
  time: ['TIME', 0, 60000, 400, 'How long the path takes to reach this place from the one before, in ms'],
  sync: ['SYNC', 0, 12, 0, 'The time as a note length at the tempo instead of ms. 0: the ms'],
  smooth: ['SMOOTH', 0, 1, 0, 'The leg into this place eased in and out, not straight'],
};
const SYNCS = ['MS', '4 BARS', '2 BARS', '1 BAR', '1/2', '1/4', '1/8', '1/16', '1/32', '1/4 T', '1/8 T', '1/16 T', '1/8 DOT'];
const needPath = () => /** @type {[string, CommandArgs]} */ (['path.add', {}]);
C.defs('path', [
  { id: 'path.add', args: {}, label: 'ADD A PATH', short: 'PATH', icon: 'plus', when: c => !!c.tr && pathsOf(c).length < M.NUM_PATHS,
    tip: 'A point that moves through a cube on its own: PATH X, Y and Z on MOD, or a cube oscillator\'s PATH', gen: () => ({}),
    run: c => { const n = pathsOf(c).length; Host.say('Path ' + (n + 1) + ': PATH ' + (n + 1) + ' X, Y and Z on MOD'); return [O.set(PPATH(c), pathsOf(c).concat([M.path()]))]; } },
  { id: 'path.remove', args: { n: 'int' }, label: 'REMOVE THE PATH', short: 'REMOVE', icon: 'del', when: okPath, needs: needPath,
    tip: 'Take the path off the sound. Routes and oscillators it moved stand still', gen: (c, r) => pathsOf(c).length ? { n: rnd(r, pathsOf(c).length) } : null,
    run: (c, a) => {
      const ops = /** @type {Operator[]} */ (patchOf(c).ops || []), out = [O.set(PPATH(c), pathsOf(c).filter((_, i) => i !== a.n))];
      ops.forEach((o, k) => { const d = o && o.drive | 0; if (d === a.n + 1) out.push(O.set(PP(c).concat('ops', k, 'drive'), 0)); else if (d > a.n + 1) out.push(O.set(PP(c).concat('ops', k, 'drive'), d - 1)); }); // (the paths after it move down)
      Host.say('Path ' + (a.n + 1) + ' is gone'); return out;
    } },
  { id: 'path.place', args: { n: 'int', i: 'int', key: 'str' }, label: 'A PLACE ON THE PATH', noIcon: 'a field', when: (c, a) => okPath(c, a) && !!PLACE[a.key] && a.i >= 0 && a.i < placesOf(c, a.n).length, needs: needPath,
    tip: (c, a) => (PLACE[a.key] || PLACE.x)[4],
    value: { path: (c, a) => PPATH(c, a.n, 'places', a.i, a.key), min: (c, a) => (PLACE[a.key] || PLACE.x)[1], max: (c, a) => (PLACE[a.key] || PLACE.x)[2], def: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (PLACE[a.key] || PLACE.x)[3],
      fmtOf: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a.key === 'sync' ? (/** @type {number} */ v) => SYNCS[clamp(v | 0, 0, 12)] : a.key === 'time' ? C.fmt.ms : undefined },
    gen: (c, r) => { const n = pathsOf(c).length; if (!n) return null; const p = rnd(r, n), m = placesOf(c, p).length, keys = Object.keys(PLACE), key = keys[rnd(r, keys.length)], [, lo, hi] = PLACE[key];
      return m ? { n: p, i: rnd(r, m), key, value: lo + rnd(r, Math.min(128, hi - lo + 1)) } : null; } },
  { id: 'path.addPlace', args: { n: 'int', x: 'num?', y: 'num?', z: 'num?', time: 'num?' }, label: 'ADD A PLACE', short: '+', icon: 'plus', when: (c, a) => okPath(c, a) && placesOf(c, a.n).length < M.PATH_MAX, needs: needPath,
    tip: 'A place more at the end of the path: where the last one is, unless given', gen: (c, r) => pathsOf(c).length ? { n: rnd(r, pathsOf(c).length), x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128) } : null,
    run: (c, a) => { const pl = placesOf(c, a.n), last = pl[pl.length - 1] || M.place(), q = M.place({ x: last.x, y: last.y, z: last.z, time: last.time == null ? 400 : last.time });
      for (const k of /** @type {('x' | 'y' | 'z')[]} */ (['x', 'y', 'z'])) if (a[k] != null) q[k] = clamp(+a[k], 0, 127);
      if (a.time != null) q.time = clamp(+a.time, 0, 60000);
      return [O.set(PPATH(c, a.n, 'places'), pl.concat([q]))]; } },
  { id: 'path.delPlace', args: { n: 'int', i: 'int' }, label: 'DELETE THE PLACE', short: 'DEL', icon: 'del', when: (c, a) => okPath(c, a) && a.i >= 0 && a.i < placesOf(c, a.n).length && placesOf(c, a.n).length > 1, needs: needPath,
    tip: 'Take a place off the path. The loop and release points stay where they were, or go', gen: (c, r) => { const n = pathsOf(c).length; if (!n) return null; const p = rnd(r, n); return { n: p, i: rnd(r, Math.max(1, placesOf(c, p).length)) }; },
    run: (c, a) => { const p = /** @type {SoundPath} */ (pathAt(c, a.n)), pl = placesOf(c, a.n).filter((_, i) => i !== a.i);
      const fix = (/** @type {number | undefined} */ v) => v == null || v < 0 ? -1 : v === a.i ? -1 : v > a.i ? v - 1 : v;
      return [O.set(PPATH(c, a.n), Object.assign({}, p, { places: pl, loop: fix(p.loop), rel: fix(p.rel) }))]; } },
  { id: 'path.point', args: { n: 'int', key: 'str' }, label: (c, a) => a.key === 'rel' ? 'RELEASE POINT' : 'LOOP POINT', short: (c, a) => a.key === 'rel' ? 'REL' : 'LOOP', noIcon: 'a field',
    when: (c, a) => okPath(c, a) && (a.key === 'loop' || a.key === 'rel'), needs: needPath,
    tip: (c, a) => a.key === 'rel' ? 'Where a held note waits (or loops back from). Let go, the path goes on' : 'Where the path goes back to when it comes round',
    value: { path: (c, a) => PPATH(c, a.n, a.key), min: -1, max: (c, a) => placesOf(c, a.n).length - 1, def: -1,
      map: (/** @type {number} */ v, /** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => clamp(Math.round(v), -1, placesOf(c, a.n).length - 1), fmt: (/** @type {number} */ v) => v < 0 ? 'OFF' : String(v + 1) },
    gen: (c, r) => { const n = pathsOf(c).length; if (!n) return null; const p = rnd(r, n); return { n: p, key: r() < 0.5 ? 'loop' : 'rel', value: rnd(r, placesOf(c, p).length + 1) - 1 }; } },
  { id: 'path.set', args: { n: 'int', places: 'list', loop: 'int?', rel: 'int?' }, label: 'SET A PATH', noIcon: 'a script', when: (c, a) => Number.isInteger(a.n) && a.n >= 0 && a.n < M.NUM_PATHS && a.n <= pathsOf(c).length && Array.isArray(a.places),
    tip: 'A whole path at once, from a script: its places, its loop and release points', gen: (c, r) => ({ n: Math.min(pathsOf(c).length, M.NUM_PATHS - 1), places: [{ x: 0 }, { x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128), time: 500 }], loop: -1 }),
    run: (c, a) => { const pl = /** @type {any[]} */ (a.places).slice(0, M.PATH_MAX).map(q => { const g = M.place(q && typeof q === 'object' ? q : {});
        return { x: clamp(+g.x || 0, 0, 127), y: clamp(+g.y || 0, 0, 127), z: clamp(+g.z || 0, 0, 127), time: clamp(+g.time || 0, 0, 60000), sync: clamp(g.sync | 0, 0, 12), smooth: g.smooth ? 1 : 0 }; });
      const pt = (/** @type {any} */ x) => Number.isInteger(x) && x >= 0 && x < pl.length ? x : -1;
      const all = pathsOf(c).slice(); all[a.n] = { places: pl, loop: pt(a.loop), rel: pt(a.rel) }; return [O.set(PPATH(c), all)]; } },
]);
window.S88App.pathParts = { PLACE, SYNCS, pathsOf, placesOf };
})();
