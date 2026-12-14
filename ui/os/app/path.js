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
  { id: 'path.addPlace', args: { n: 'int', x: 'num?', y: 'num?', z: 'num?', time: 'num?', at: 'int?' }, label: 'ADD A PLACE', short: '+', icon: 'plus', when: (c, a) => okPath(c, a) && placesOf(c, a.n).length < M.PATH_MAX, needs: needPath,
    tip: 'A place more on the path: at the end, or at a number given (the ones after move up); where the one before is, unless given', gen: (c, r) => pathsOf(c).length ? { n: rnd(r, pathsOf(c).length), x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128) } : null,
    run: (c, a) => { const p = /** @type {SoundPath} */ (pathAt(c, a.n)), pl = placesOf(c, a.n), at = a.at == null ? pl.length : clamp(a.at | 0, 0, pl.length);
      const prev = pl[Math.max(0, at - 1)] || M.place(), q = M.place({ x: prev.x, y: prev.y, z: prev.z, time: prev.time == null ? 400 : prev.time, smooth: prev.smooth || 0 });
      for (const k of /** @type {('x' | 'y' | 'z')[]} */ (['x', 'y', 'z'])) if (a[k] != null) q[k] = clamp(+a[k], 0, 127);
      if (a.time != null) q.time = clamp(+a.time, 0, 60000);
      if (at === pl.length) return [O.set(PPATH(c, a.n, 'places'), pl.concat([q]))];
      const up = (/** @type {number | undefined} */ v) => v == null || v < 0 ? -1 : v >= at ? v + 1 : v; // (the loop and release points stay on their places)
      return [O.set(PPATH(c, a.n), Object.assign({}, p, { places: pl.slice(0, at).concat([q], pl.slice(at)), loop: up(p.loop), rel: up(p.rel) }))]; } },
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
// ======================================================================= what every cube gets (K.cube, docs/HIG.md 1)
// WANDER: a slow smooth walk of the operator's point of its own (a looping path of eight places round where it stands,
// eased legs, its PATH setting on it; again, another walk on the same path). RETRACE: where the point has been (the
// places the screen saw it pass, with the times between them) made a path it walks again. EXPAND: the cube the whole
// width of SOUND. Each one undo step.
const opPath = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => PP(c).concat('ops', k);
const cubeOp = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const o = /** @type {Operator | undefined} */ ((patchOf(c).ops || [])[a.k | 0]); return !!c.tr && !!o && o.type === 'TABLE' ? o : null; };
/** a path put on operator k: its own (the one its PATH setting names) again, else a new one; null when four are taken */
const drivePath = (/** @type {CommandCtx} */ c, /** @type {number} */ k, /** @type {SoundPath} */ path) => {
  const o = /** @type {Operator} */ ((patchOf(c).ops || [])[k]), d = o.drive | 0, all = pathsOf(c).slice(), n = d > 0 && d <= all.length ? d - 1 : all.length;
  if (n >= M.NUM_PATHS) return null;
  all[n] = path; const out = [O.set(PPATH(c), all)]; if (d !== n + 1) out.push(O.set(opPath(c, k).concat('drive'), n + 1));
  return { n, out };
};
const full = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const o = cubeOp(c, a); return !!o && !((o.drive | 0) > 0) && pathsOf(c).length >= M.NUM_PATHS; };
C.defs('path', [
  { id: 'cube.wander', args: { k: 'int', seed: 'int?' }, label: 'WANDER', short: 'WANDER', icon: 'random', when: (c, a) => !!cubeOp(c, a) && !full(c, a),
    whyNot: (c, a) => cubeOp(c, a) ? 'Four paths already: remove one first' : 'A cube oscillator wanders',
    tip: 'The point wanders by itself, slowly and smoothly, round where it stands: a looping path. Again for another walk',
    gen: (c, r) => ({ k: rnd(r, 4), seed: 1 + rnd(r, 9999) }),
    run: (c, a) => {
      const o = /** @type {Operator} */ (cubeOp(c, a)), d = o.drive | 0, had = d > 0 ? placesOf(c, d - 1)[0] : null;
      const home = had ? [had.x, had.y, had.z] : [o.pos || 0, o.posY || 0, o.posZ || 0];
      let r = (a.seed == null ? Math.floor(Host.now()) : a.seed | 0) >>> 0 || 1; const rand = () => { r ^= r << 13; r >>>= 0; r ^= r >>> 17; r ^= r << 5; r >>>= 0; return r / 4294967296; };
      const at = home.slice(), places = [M.place({ x: home[0], y: home[1], z: home[2], time: 0, smooth: 1 })];
      const bounce = (/** @type {number} */ v) => clamp(Math.round(v < 0 ? -v : v > 127 ? 254 - v : v), 0, 127); // (off an edge: back in, as far again)
      for (let i = 1; i < 8; ++i) { for (let q = 0; q < 3; ++q) at[q] = bounce(at[q] + (rand() - 0.5) * 56 + (home[q] - at[q]) * 0.25);
        places.push(M.place({ x: at[0], y: at[1], z: at[2], time: 1400 + Math.round(rand() * 1600), smooth: 1 })); }
      places.push(M.place({ x: home[0], y: home[1], z: home[2], time: 2000, smooth: 1 })); // (home again: the loop is seamless)
      const put = drivePath(c, a.k | 0, M.path({ places, loop: 0, rel: -1 })); if (!put) return [];
      Host.say(OPN(a.k) + ' wanders: path ' + (put.n + 1) + ', eight places, round and round'); return put.out;
    } },
  { id: 'cube.retrace', args: { k: 'int', places: 'list' }, label: 'RETRACE', short: 'RETRACE', icon: 'loop', when: (c, a) => !!cubeOp(c, a) && !full(c, a) && Array.isArray(a.places) && a.places.length >= 2,
    whyNot: (c, a) => !cubeOp(c, a) ? 'A cube oscillator retraces' : full(c, a) ? 'Four paths already: remove one first' : 'Move the point first: it retraces where it has been',
    tip: 'Where the point has been, made a path it walks again: the places it passed, with the times between them',
    gen: (c, r) => ({ k: rnd(r, 4), places: [{ x: rnd(r, 128), y: rnd(r, 128), z: 0, time: 0 }, { x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128), time: 300 + rnd(r, 900) }] }),
    run: (c, a) => {
      const pl = /** @type {any[]} */ (a.places).filter(q => q && typeof q === 'object').slice(-M.PATH_MAX).map((q, i) => M.place({ x: clamp(Math.round(+q.x || 0), 0, 127), y: clamp(Math.round(+q.y || 0), 0, 127), z: clamp(Math.round(+q.z || 0), 0, 127), time: i ? clamp(Math.round(+q.time || 0), 20, 60000) : 0, smooth: 1 }));
      const put = drivePath(c, a.k | 0, M.path({ places: pl, loop: 0, rel: -1 })); if (!put) return [];
      Host.say(OPN(a.k) + ' retraces its last ' + pl.length + ' places: path ' + (put.n + 1)); return put.out;
    } },
  { id: 'cube.wide', args: { k: 'int' }, label: (c, a) => A.cubeWideOp(patchOf(c)) === (a.k | 0) ? 'NARROW' : 'EXPAND', short: (c, a) => A.cubeWideOp(patchOf(c)) === (a.k | 0) ? 'NARROW' : 'EXPAND', icon: 'cube16', noIcon: 'a word',
    when: (c, a) => !!cubeOp(c, a) && !c.drum, on: (c, a) => A.cubeWideOp(patchOf(c)) === (a.k | 0), gen: (c, r) => ({ k: rnd(r, 4) }),
    tip: (c, a) => A.cubeWideOp(patchOf(c)) === (a.k | 0) ? 'Back to four operators side by side' : 'The cube the whole width of SOUND: its paths drawn through it, five ways to see it',
    run: (c, a) => { const U = window.S88State.U, on = A.cubeWideOp(patchOf(c)) === (a.k | 0); U.cubeWide = on ? -1 : a.k | 0; U.cubeWideT = U.track; U.op = a.k | 0; if (U.page !== 'sound') Host.go('sound'); } },
]);
const A = window.S88App;
const OPN = (/** @type {unknown} */ k) => 'ABCD'[(+(k || 0)) & 3];
/** the operator shown the whole width (cube.wide), on this track, while it is still a cube; else -1 */
A.cubeWideOp = (/** @type {Partial<Patch>} */ pt) => { const U = window.S88State.U, k = U.cubeWide; return k != null && k >= 0 && U.cubeWideT === U.track && pt === A.patch() && pt.ops && pt.ops[k] && pt.ops[k].type === 'TABLE' ? k : -1; };
// a path edited by K.cube: each change its command, a drag's many one undo step (the merge K.cube gives)
/** @param {number} n @returns {CubePathEdit} */
A.cubePathEdit = n => {
  const xyz = /** @type {('x' | 'y' | 'z')[]} */ (['x', 'y', 'z']), mo = (/** @type {string | undefined} */ m) => m ? { merge: m } : {};
  return { cmds: ['path.addPlace', 'path.place', 'path.delPlace', 'path.point'],
    add: (at, p, m) => { C.exec('path.addPlace', { n, at, x: Math.round(p[0]), y: Math.round(p[1]), z: Math.round(p[2]) }, mo(m)); },
    move: (i, p, m) => { xyz.forEach((key, q) => { const v = Math.round(clamp(p[q], 0, 127)), cur = (placesOf(C.ctx(), n)[i] || {})[key]; if (cur !== v) C.exec('path.place', { n, i, key, value: v }, mo(m)); }); },
    del: i => { C.exec('path.delPlace', { n, i }); },
    point: (key, i, m) => { C.exec('path.point', { n, key, value: i }, mo(m)); },
    time: (i, ms, m) => { const q = placesOf(C.ctx(), n)[i]; if (q && q.sync) C.exec('path.place', { n, i, key: 'sync', value: 0 }, mo(m)); C.exec('path.place', { n, i, key: 'time', value: Math.round(clamp(ms, 0, 60000)) }, mo(m)); },
    smooth: (i, on) => { C.exec('path.place', { n, i, key: 'smooth', value: on ? 1 : 0 }); },
    ms: q => q.sync ? M._internal.SYNC_BEATS[clamp(q.sync | 0, 0, 12)] * 60000 / Math.max(1, (M.song && M.song.bpm) || 120) : +(q.time == null ? 400 : q.time) };
};
window.S88App.pathParts = { PLACE, SYNCS, pathsOf, placesOf };
})();
