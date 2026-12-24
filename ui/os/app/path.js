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
  time: ['TIME', 0, 600000, 400, 'How long the path takes to reach this place from the one before, in ms'],
  sync: ['SYNC', 0, 12, 0, 'The time as a note length at the tempo instead of ms. 0: the ms'],
  smooth: ['SMOOTH', 0, 1, 0, 'The leg into this place eased in and out, not straight'],
};
const SYNCS = ['MS', '4 BARS', '2 BARS', '1 BAR', '1/2', '1/4', '1/8', '1/16', '1/32', '1/4 T', '1/8 T', '1/16 T', '1/8 DOT'];
const needPath = () => /** @type {[string, CommandArgs]} */ (['path.add', {}]);
C.defs('path', [
  { id: 'path.add', args: {}, label: 'ADD A PATH', short: 'PATH', icon: 'plus', when: c => !!c.tr && pathsOf(c).length < M.NUM_PATHS,
    tip: 'Add a path: a point that moves through a cube by itself', gen: () => ({}),
    run: c => { const n = pathsOf(c).length; Host.say('Path ' + (n + 1) + ': PATH ' + (n + 1) + ' X, Y and Z on MOD'); return [O.set(PPATH(c), pathsOf(c).concat([M.path()]))]; } },
  { id: 'path.remove', args: { n: 'int' }, label: 'REMOVE THE PATH', short: 'REMOVE', icon: 'del', when: okPath, needs: needPath,
    tip: 'Take the path off the sound. Routes and oscillators it moved stand still', gen: (c, r) => pathsOf(c).length ? { n: rnd(r, pathsOf(c).length) } : null,
    run: (c, a) => {
      const ops = /** @type {Operator[]} */ (patchOf(c).ops || []), out = [O.set(PPATH(c), pathsOf(c).filter((_, i) => i !== a.n))];
      ops.forEach((o, k) => { const d = (o && o.drive || 0) | 0; if (d === a.n + 1) out.push(O.set(PP(c).concat('ops', k, 'drive'), 0)); else if (d > a.n + 1) out.push(O.set(PP(c).concat('ops', k, 'drive'), d - 1)); }); // (the paths after it move down)
      Host.say('Path ' + (a.n + 1) + ' is gone'); return out;
    } },
  { id: 'path.place', args: { n: 'int', i: 'int', key: 'str' }, label: 'A PLACE ON THE PATH', noIcon: 'a field', when: (c, a) => okPath(c, a) && !!PLACE[a.key] && a.i >= 0 && a.i < placesOf(c, a.n).length, needs: needPath,
    tip: (c, a) => (PLACE[a.key] || PLACE.x)[4],
    value: { path: (c, a) => PPATH(c, a.n, 'places', a.i, a.key), min: (c, a) => (PLACE[a.key] || PLACE.x)[1], max: (c, a) => (PLACE[a.key] || PLACE.x)[2], def: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (PLACE[a.key] || PLACE.x)[3],
      fmtOf: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a.key === 'sync' ? (/** @type {number} */ v) => SYNCS[clamp(v | 0, 0, 12)] : a.key === 'time' ? C.fmt.ms : undefined,
      also: (c, a, v) => { const p = /** @type {SoundPath} */ (pathAt(c, a.n)); if (!p.lib) return []; const pl = placesOf(c, a.n).slice(); pl[a.i] = Object.assign({}, pl[a.i], { [a.key]: v }); return synced(c, a.n, Object.assign({}, p, { places: pl })); } },
    gen: (c, r) => { const n = pathsOf(c).length; if (!n) return null; const p = rnd(r, n), m = placesOf(c, p).length, keys = Object.keys(PLACE), key = keys[rnd(r, keys.length)], [, lo, hi] = PLACE[key];
      return m ? { n: p, i: rnd(r, m), key, value: lo + rnd(r, Math.min(128, hi - lo + 1)) } : null; } },
  { id: 'path.addPlace', args: { n: 'int', x: 'num?', y: 'num?', z: 'num?', time: 'num?', at: 'int?' }, label: 'ADD A PLACE', short: '+', icon: 'plus', when: (c, a) => okPath(c, a) && placesOf(c, a.n).length < M.PATH_MAX, needs: needPath,
    tip: 'Add a place to the path, at the end or at the number given', gen: (c, r) => pathsOf(c).length ? { n: rnd(r, pathsOf(c).length), x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128) } : null,
    run: (c, a) => { const p = /** @type {SoundPath} */ (pathAt(c, a.n)), pl = placesOf(c, a.n), at = a.at == null ? pl.length : clamp(a.at | 0, 0, pl.length);
      const prev = pl[Math.max(0, at - 1)] || M.place(), q = M.place({ x: prev.x, y: prev.y, z: prev.z, time: prev.time == null ? 400 : prev.time, smooth: prev.smooth || 0 });
      for (const k of /** @type {('x' | 'y' | 'z')[]} */ (['x', 'y', 'z'])) if (a[k] != null) q[k] = clamp(+a[k], 0, 127);
      if (a.time != null) q.time = clamp(+a.time, 0, 600000);
      const up = (/** @type {number | undefined} */ v) => v == null || v < 0 ? -1 : v >= at && at < pl.length ? v + 1 : v; // (the loop and release points stay on their places)
      const np = Object.assign({}, p, { places: pl.slice(0, at).concat([q], pl.slice(at)), loop: up(p.loop), rel: up(p.rel) });
      return [O.set(PPATH(c, a.n), np)].concat(synced(c, a.n, np)); } },
  { id: 'path.delPlace', args: { n: 'int', i: 'int' }, label: 'DELETE THE PLACE', short: 'DEL', icon: 'del', when: (c, a) => okPath(c, a) && a.i >= 0 && a.i < placesOf(c, a.n).length && placesOf(c, a.n).length > 1, needs: needPath,
    tip: 'Take a place off the path', gen: (c, r) => { const n = pathsOf(c).length; if (!n) return null; const p = rnd(r, n); return { n: p, i: rnd(r, Math.max(1, placesOf(c, p).length)) }; },
    run: (c, a) => { const p = /** @type {SoundPath} */ (pathAt(c, a.n)), pl = placesOf(c, a.n).filter((_, i) => i !== a.i);
      const fix = (/** @type {number | undefined} */ v) => v == null || v < 0 ? -1 : v === a.i ? -1 : v > a.i ? v - 1 : v;
      const np = Object.assign({}, p, { places: pl, loop: fix(p.loop), rel: fix(p.rel) }); return [O.set(PPATH(c, a.n), np)].concat(synced(c, a.n, np)); } },
  { id: 'path.point', args: { n: 'int', key: 'str' }, label: (c, a) => a.key === 'rel' ? 'RELEASE POINT' : 'LOOP POINT', short: (c, a) => a.key === 'rel' ? 'REL' : 'LOOP', noIcon: 'a field',
    when: (c, a) => okPath(c, a) && (a.key === 'loop' || a.key === 'rel'), needs: needPath,
    tip: (c, a) => a.key === 'rel' ? 'Where a held note waits (or loops back from). Let go, the path goes on' : 'Where the path goes back to when it comes round',
    value: { path: (c, a) => PPATH(c, a.n, a.key), min: -1, max: (c, a) => placesOf(c, a.n).length - 1, def: -1,
      map: (/** @type {number} */ v, /** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => clamp(Math.round(v), -1, placesOf(c, a.n).length - 1), fmt: (/** @type {number} */ v) => v < 0 ? 'OFF' : String(v + 1),
      also: (c, a, v) => { const p = /** @type {SoundPath} */ (pathAt(c, a.n)); return p.lib ? synced(c, a.n, Object.assign({}, p, { [a.key]: v })) : []; } },
    gen: (c, r) => { const n = pathsOf(c).length; if (!n) return null; const p = rnd(r, n); return { n: p, key: r() < 0.5 ? 'loop' : 'rel', value: rnd(r, placesOf(c, p).length + 1) - 1 }; } },
  { id: 'path.set', args: { n: 'int', places: 'list', loop: 'int?', rel: 'int?' }, label: 'SET A PATH', noIcon: 'a script', when: (c, a) => Number.isInteger(a.n) && a.n >= 0 && a.n < M.NUM_PATHS && a.n <= pathsOf(c).length && Array.isArray(a.places),
    tip: 'A whole path at once, from a script: its places, its loop and release points', gen: (c, r) => ({ n: Math.min(pathsOf(c).length, M.NUM_PATHS - 1), places: [{ x: 0 }, { x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128), time: 500 }], loop: -1 }),
    run: (c, a) => { const pl = /** @type {any[]} */ (a.places).slice(0, M.PATH_MAX).map(q => { const g = M.place(q && typeof q === 'object' ? q : {});
        return { x: clamp(+g.x || 0, 0, 127), y: clamp(+g.y || 0, 0, 127), z: clamp(+g.z || 0, 0, 127), time: clamp(+(g.time ?? 0) || 0, 0, 600000), sync: clamp((g.sync || 0) | 0, 0, 12), smooth: g.smooth ? 1 : 0 }; });
      const pt = (/** @type {any} */ x) => Number.isInteger(x) && x >= 0 && x < pl.length ? x : -1;
      const all = pathsOf(c).slice(); all[a.n] = { places: pl, loop: pt(a.loop), rel: pt(a.rel) }; return [O.set(PPATH(c), all)]; } },
]);
// ======================================================================= what every cube gets (docs/HIG.md 1)
// WANDER: a slow smooth walk of the operator's point of its own (a looping path of eight places round where it stands,
// eased legs; again, another walk on the same path). A NEW PATH: one place where the point stands, to click more onto.
// RETRACE and a played gesture are paths.record. Each a path of the library (song.paths) laid on the operator, one
// undo step. EXPAND: the cube the whole width of SOUND.
const opPath = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => PP(c).concat('ops', k);
const cubeOp = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const o = /** @type {Operator | undefined} */ ((patchOf(c).ops || [])[a.k | 0]); return !!c.tr && !!o && o.type === 'TABLE' ? o : null; };
const full = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const o = cubeOp(c, a); return !!o && !(((o.drive || 0) | 0) > 0) && pathsOf(c).length >= M.NUM_PATHS || libOf(c.s).length >= M.LIB_PATHS; };
C.defs('path', [
  { id: 'cube.wander', args: { k: 'int', seed: 'int?' }, label: 'WANDER', short: 'WANDER', icon: 'random', when: (c, a) => !!cubeOp(c, a) && !full(c, a),
    whyNot: (c, a) => cubeOp(c, a) ? 'Four paths already: remove one first' : 'A cube oscillator wanders',
    tip: 'Make a looping path that wanders round the point. Again for another',
    gen: (c, r) => ({ k: rnd(r, 4), seed: 1 + rnd(r, 9999) }),
    run: (c, a) => {
      const o = /** @type {Operator} */ (cubeOp(c, a)), d = (o.drive || 0) | 0, had = d > 0 ? placesOf(c, d - 1)[0] : null;
      const home = had ? [had.x, had.y, had.z] : [o.pos || 0, o.posY || 0, o.posZ || 0];
      let r = (a.seed == null ? Math.floor(Host.now()) : a.seed | 0) >>> 0 || 1; const rand = () => { r ^= r << 13; r >>>= 0; r ^= r >>> 17; r ^= r << 5; r >>>= 0; return r / 4294967296; };
      const at = home.slice(), places = [M.place({ x: home[0], y: home[1], z: home[2], time: 0, smooth: 1 })];
      const bounce = (/** @type {number} */ v) => clamp(Math.round(v < 0 ? -v : v > 127 ? 254 - v : v), 0, 127); // (off an edge: back in, as far again)
      for (let i = 1; i < 8; ++i) { for (let q = 0; q < 3; ++q) at[q] = bounce(at[q] + (rand() - 0.5) * 56 + (home[q] - at[q]) * 0.25);
        places.push(M.place({ x: at[0], y: at[1], z: at[2], time: 1400 + Math.round(rand() * 1600), smooth: 1 })); }
      places.push(M.place({ x: home[0], y: home[1], z: home[2], time: 2000, smooth: 1 })); // (home again: the loop is seamless)
      const put = makeLaid(c, a.k | 0, { places, loop: 0, rel: -1 }, 'WANDER', true); if (!put) return [];
      window.S88State.U.pathSel = put.i; Host.say(OPN(a.k) + ' wanders: ' + put.name + ', eight places, round and round'); return put.out;
    } },
  { id: 'cube.path', args: { k: 'int' }, label: 'A NEW PATH', short: 'NEW', icon: 'plus', when: (c, a) => !!cubeOp(c, a) && pathsOf(c).length < M.NUM_PATHS && libOf(c.s).length < M.LIB_PATHS,
    whyNot: (c, a) => cubeOp(c, a) ? 'Four paths already: remove one first' : 'A cube oscillator has a path',
    tip: 'Start a path where the point stands. Then each click in the cube adds a place', gen: (c, r) => ({ k: rnd(r, 4) }),
    run: (c, a) => { const o = /** @type {Operator} */ (cubeOp(c, a)), all = pathsOf(c), n = all.length, lp = M.libPath({ name: freeName(c.s, 'PATH'), col: libOf(c.s).length % 8, places: [M.place({ x: o.pos || 0, y: o.posY || 0, z: o.posZ || 0, time: 0 })], loop: -1 });
      Host.say(OPN(a.k) + ' walks ' + lp.name + ': click in the cube to add places'); window.S88State.U.pathSel = libOf(c.s).length;
      return [O.set(['paths'], libOf(c.s).concat([lp])), O.set(PPATH(c), all.concat([toCopy(lp, bpmOf(c.s))])), O.set(opPath(c, a.k | 0).concat('drive'), n + 1)]; } },
  { id: 'cube.try', args: { name: 'str', lfo: 'bool?' }, label: (c, a) => a.name ? 'TRY ' + String(a.name) : 'TRY A CUBE', short: 'TRY', icon: 'play',
    when: (c, a) => !!c.tr && c.tr.mode !== 4 && (a.name === 'HARMONY' || !!setNamed(c, String(a.name))), whyNot: (c, a) => c.tr && c.tr.mode === 4 ? 'An AUDIO track has no sound to play a cube' : 'No set called ' + a.name,
    tip: (c, a) => a.name === 'HARMONY' ? 'The harmony cube: CHORDS, the song\'s chords as a path over the 24 triads' : a.lfo ? 'LFO 1 reads its shape from ' + a.name + ', and a note plays' : 'The operator you are on plays ' + (a.name || 'a set') + ', and a note plays',
    gen: (c, r) => { const all = D.tableSets(c.s).filter(q => !q.cube); return all.length ? { name: all[rnd(r, all.length)].name } : null; },
    run: (c, a) => {
      const name = String(a.name), U = window.S88State.U;
      if (name === 'HARMONY') { U.chords.view = 0; Host.go('chords'); return []; }
      const k = clamp(U.op | 0, 0, 3), out = a.lfo ? [O.set(PP(c).concat('lfo', 0), Object.assign({}, (patchOf(c).lfo || [])[0] || M.lfo(), { shape: 13, table: name }))]
        : [O.set(opPath(c, k), Object.assign({}, (patchOf(c).ops || [])[k] || {}, { type: 'TABLE', table: name }))];
      const n = 48 + ((c.s.key || 0) % 12), t = c.t; setTimeout(() => { if (M.start) M.start(); if (M.noteOn) M.noteOn(t, n, 100); setTimeout(() => { if (M.noteOff) M.noteOff(t, n); }, 900); }, 0);
      Host.say(a.lfo ? 'LFO 1 reads ' + name : OPN(k) + ' plays ' + name); return out; } },
  { id: 'cube.make', args: { script: 'str' }, label: (c, a) => a.script ? 'MAKE ' + String(a.script).replace(/^.*cube-/, '').toUpperCase() : 'MAKE A CUBE', short: 'MAKE', icon: 'studyCode',
    when: (c, a) => !!c.tr && c.tr.mode !== 4 && GALLERY_SCRIPTS.some(g => g.script === a.script), whyNot: () => 'One of the gallery\'s scripts: ' + GALLERY_SCRIPTS.map(g => g.script).join(', '),
    tip: (c, a) => { const g = GALLERY_SCRIPTS.find(q => q.script === a.script); return g ? 'Run a script that makes ' + g.name + ', then play it here' : 'Run a script that makes a cube'; },
    gen: (c, r) => ({ script: GALLERY_SCRIPTS[rnd(r, GALLERY_SCRIPTS.length)].script }),
    run: (c, a) => { const g = /** @type {{ script: string, name: string }} */ (GALLERY_SCRIPTS.find(q => q.script === a.script));
      return Promise.resolve(window.S88L.fetchText('spl/' + g.script + '.spl')).then(src => src ? A.splRun(src) : /** @type {any} */ ({ ok: false, error: 'No script ' + g.script })).then((/** @type {any} */ r) => {
        if (!r.ok) { Host.say(r.error || 'The script stopped'); return null; }
        if (C.can('cube.try', { name: g.name })) C.exec('cube.try', { name: g.name }); return null; }); } },
  { id: 'menu.cubeMake', screen: 'It opens a list on the page', args: { open: 'fn?' }, label: 'GENERATE', icon: 'plus', tip: 'A new set: made by a script of the cube library, or resampled from the sound', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
]);
const A = window.S88App;
const D = window.S88D;
/** a set of the song's or the machine's, by name @param {CommandCtx} c @param {string} name */
const setNamed = (c, name) => D.tableSets(c.s).find(q => q.name === name) || (M.GEN[name] ? { name } : null);
// the cubes the gallery's scripts make (ui/spl/examples/cube-*.spl, with the cube library): what each is called
const GALLERY_SCRIPTS = [
  { script: 'examples/cube-glass', name: 'GLASS', tip: 'Bell-like waves: X the upper partials, Y the odd over the even, Z folds the top' },
  { script: 'examples/cube-pipe', name: 'PIPE', tip: 'Thin buzzing waves: X narrows the pulse, Y leans it to a saw, Z a breath of noise' },
  { script: 'examples/cube-tide', name: 'TIDE', tip: 'A row of eight: a sine folded more at each' },
  { script: 'examples/cube-gravel', name: 'GRAVEL', tip: 'Sine to square across, dirtier up: four corners named in a map' }];
// the gallery (the CUBE page's GALLERY): each section a heading and its cubes, each a set's name (or HARMONY), how a
// click tries it, and, for a script's, the script that makes it
A.cubeScripts = () => GALLERY_SCRIPTS.slice();
A.cubeGallery = () => {
  const s = M.song, sets = D.tableSets(s), rom = sets.filter(q => q.rom && !q.cube && q.name !== 'LFO SHAPES' && !M.GEN[q.name]).map(q => q.name);
  return [{ head: 'THE MACHINE\'S SETS', items: rom.map(name => ({ name, cmd: 'cube.try', args: { name } })) },
    { head: 'MADE AS THEY PLAY', items: Object.keys(M.GEN).map(name => ({ name, cmd: 'cube.try', args: { name } })) },
    { head: 'SLOW SHAPES, FOR AN LFO', items: ['LFO SHAPES'].filter(n => sets.some(q => q.name === n)).map(name => ({ name, cmd: 'cube.try', args: { name, lfo: true } })) },
    { head: 'MADE BY SCRIPTS', items: GALLERY_SCRIPTS.map(g => ({ name: g.name, script: g.script, cmd: sets.some(q => q.name === g.name) ? 'cube.try' : 'cube.make', args: sets.some(q => q.name === g.name) ? { name: g.name } : { script: g.script } })) },
    { head: 'THE HARMONY CUBE', items: [{ name: 'HARMONY', cmd: 'cube.try', args: { name: 'HARMONY' } }] }];
};
const OPN = (/** @type {unknown} */ k) => 'ABCD'[(+(k || 0)) & 3];
// a path edited on a cube: each change its command, a drag's many one undo step (the merge the cube gives)
/** @param {number} n @returns {CubePathEdit} */
A.cubePathEdit = n => {
  const xyz = /** @type {('x' | 'y' | 'z')[]} */ (['x', 'y', 'z']), mo = (/** @type {string | undefined} */ m) => m ? { merge: m } : {};
  return { cmds: ['path.addPlace', 'path.place', 'path.delPlace', 'path.point', 'path.tool'], tools: { n },
    add: (at, p, m) => { C.exec('path.addPlace', { n, at, x: Math.round(p[0]), y: Math.round(p[1]), z: Math.round(p[2]) }, mo(m)); },
    move: (i, p, m) => { xyz.forEach((key, q) => { const v = Math.round(clamp(p[q], 0, 127)), cur = (placesOf(C.ctx(), n)[i] || {})[key]; if (cur !== v) C.exec('path.place', { n, i, key, value: v }, mo(m)); }); },
    del: i => { C.exec('path.delPlace', { n, i }); },
    point: (key, i, m) => { C.exec('path.point', { n, key, value: i }, mo(m)); },
    time: (i, ms, m) => { const q = placesOf(C.ctx(), n)[i]; if (q && q.sync) C.exec('path.place', { n, i, key: 'sync', value: 0 }, mo(m)); C.exec('path.place', { n, i, key: 'time', value: Math.round(clamp(ms, 0, 600000)) }, mo(m)); },
    smooth: (i, on) => { C.exec('path.place', { n, i, key: 'smooth', value: on ? 1 : 0 }); },
    ms: q => q.sync ? M._internal.SYNC_BEATS[clamp(q.sync | 0, 0, 12)] * 60000 / Math.max(1, (M.song && M.song.bpm) || 120) : +(q.time == null ? 400 : q.time) };
};
// ======================================================================= THE PATHS LIBRARY (song.paths)
// docs/CUBE.md, "Paths are first-class". A path of the song's own: named, coloured, with its own clock (bars, ratio,
// RESET or FREE), on no cube of its own. LAY copies it into a sound (patch.paths, which the engine plays), marked with
// its name (lib) and the scale its times were laid at; an edit to the copy (path.*) is written back to the library
// and to every other copy, and an edit of the library is laid again on every copy: one undo step each. Delete it and
// the sounds keep their copies, their own now. Derived paths (mirror, reverse, slide, stretch, delay, quantise) are new
// paths of the library; their maths is here, once (A.pathMath), and the SPL cube-paths library's mirrors it on a script's paths.
const libOf = (/** @type {SongData} */ s) => /** @type {LibPath[]} */ (Array.isArray(s.paths) ? s.paths : []);
const libAt = (/** @type {SongData} */ s, /** @type {number} */ i) => libOf(s)[i | 0] || null;
const libIdx = (/** @type {SongData} */ s, /** @type {string | undefined} */ name) => name ? libOf(s).findIndex(p => p.name === name) : -1;
const okLib = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => Number.isInteger(a.i) && a.i >= 0 && a.i < libOf(c.s).length;
const needLib = () => /** @type {[string, CommandArgs]} */ (['paths.new', {}]);
/** a name not taken: BASE, else BASE 2, BASE 3 ... @param {SongData} s @param {string} base */
const freeName = (s, base) => { base = String(base || 'PATH').toUpperCase().slice(0, 13).trim() || 'PATH'; const taken = new Set(libOf(s).map(p => p.name)); if (!taken.has(base)) return base; for (let n = 2; ; ++n) if (!taken.has(base + ' ' + n)) return base + ' ' + n; };
const bpmOf = (/** @type {SongData} */ s) => Math.max(20, +(s.bpm || 120));
const legMs = (/** @type {PathPlace} */ q, /** @type {number} */ bpm) => q.sync ? M._internal.SYNC_BEATS[clamp(q.sync | 0, 0, 12)] * 60000 / bpm : +(q.time == null ? 400 : q.time);
/** the factor a library path's times are laid at: its bars (one round in that many) over its own length, over its ratio @param {LibPath} lp @param {number} bpm */
const scaleOf = (lp, bpm) => { const own = (lp.places || []).slice(1).reduce((t, q) => t + legMs(q, bpm), 0) + (lp.loop === 0 && lp.places.length > 1 ? legMs(lp.places[0], bpm) : 0);
  const f = lp.bars > 0 && own > 0 ? lp.bars * 4 * 60000 / bpm / own : 1; return clamp(f / clamp(+lp.ratio || 1, 0.125, 8), 0.001, 1000); };
/** a library path as a sound plays it: its times scaled by its clock (a tempo division kept as one when nothing scales it) @param {LibPath} lp @param {number} bpm @returns {SoundPath} */
const toCopy = (lp, bpm) => { const f = scaleOf(lp, bpm), one = Math.abs(f - 1) < 1e-9;
  return { places: lp.places.map(q => M.place({ x: q.x, y: q.y, z: q.z, time: one ? q.time : clamp(Math.round(legMs(q, bpm) * f), 0, 600000), sync: one ? ((q.sync || 0) | 0) : 0, smooth: q.smooth ? 1 : 0 })), loop: lp.loop, rel: lp.rel, lib: lp.name, scale: f, free: lp.free ? 1 : 0 }; };
/** a copy's places as the library keeps them: its times over the scale it was laid at @param {SoundPath} sp @param {number} bpm */
const fromCopy = (sp, bpm) => { const f = +(sp.scale || 1), one = Math.abs(f - 1) < 1e-9;
  return (sp.places || []).map(q => M.place({ x: q.x, y: q.y, z: q.z, time: one ? q.time : clamp(Math.round(legMs(q, bpm) / f), 0, 600000), sync: one ? ((q.sync || 0) | 0) : 0, smooth: q.smooth ? 1 : 0 })); };
/** every copy of library path NAME in the song: where each is @param {SongData} s @param {string} name @returns {(string | number)[][]} */
const copiesOf = (s, name) => { const out = /** @type {(string | number)[][]} */ ([]);
  (s.tracks || []).forEach((t, ti) => { /** @type {[(string | number)[], any][]} */ const ps = [[['tracks', ti, 'patch'], t.patch]]; (t.kit || []).forEach((p, k) => ps.push([['tracks', ti, 'kit', k], p]));
    ps.forEach(([w, p]) => ((p && p.paths) || []).forEach((/** @type {SoundPath} */ q, /** @type {number} */ n) => { if (q && q.lib === name) out.push(w.concat('paths', n)); })); });
  return out; };
const same = (/** @type {(string | number)[]} */ a, /** @type {(string | number)[]} */ b) => a.length === b.length && a.every((v, i) => v === b[i]);
/** the library path set to LP (at i, or a new one), laid again on every copy (but SKIP's) @param {SongData} s @param {number} i @param {LibPath} lp @param {(string | number)[]} [skip] */
const libPut = (s, i, lp, skip) => { const all = libOf(s).slice(), old = all[i]; all[i] = lp; const out = [O.set(['paths'], all)], cp = toCopy(lp, bpmOf(s));
  for (const w of copiesOf(s, old ? old.name : lp.name)) if (!skip || !same(w, skip)) out.push(O.set(w, Object.assign({}, cp)));
  return out; };
/** what an edit of sound path N (to NP) writes besides: the library path it is a copy of, and the other copies @param {CommandCtx} c @param {number} n @param {SoundPath} np */
const synced = (c, n, np) => { const li = libIdx(c.s, np.lib); if (li < 0) return [];
  const lp = /** @type {LibPath} */ (libOf(c.s)[li]); return libPut(c.s, li, Object.assign({}, lp, { places: fromCopy(np, bpmOf(c.s)), loop: np.loop == null ? -1 : np.loop, rel: np.rel == null ? -1 : np.rel }), PPATH(c, n)); };
/** a library path laid on cube operator K of the sound: in the slot its PATH names, else the slot that has this path, else a new one @param {CommandCtx} c @param {number} k @param {LibPath} lp @returns {{ n: number, out: Op[] } | null} */
const layOn = (c, k, lp) => { const o = /** @type {Operator} */ ((patchOf(c).ops || [])[k]), d = (o.drive || 0) | 0, all = pathsOf(c).slice(), had = all.findIndex(q => q && q.lib === lp.name);
  const n = d > 0 && d <= all.length ? d - 1 : had >= 0 ? had : all.length; if (n >= M.NUM_PATHS) return null;
  all[n] = toCopy(lp, bpmOf(c.s)); const out = [O.set(PPATH(c), all)]; if (d !== n + 1) out.push(O.set(opPath(c, k).concat('drive'), n + 1));
  return { n, out }; };
/** a new library path made and laid on operator K (or, with K's path already a copy of one of BASE's, that one made again) @param {CommandCtx} c @param {number} k @param {Partial<LibPath>} lp @param {string} base @param {boolean} again */
const makeLaid = (c, k, lp, base, again) => {
  const o = /** @type {Operator} */ ((patchOf(c).ops || [])[k]), d = (o.drive || 0) | 0, cur = d > 0 ? pathAt(c, d - 1) : null, li = again && cur ? libIdx(c.s, cur.lib) : -1;
  const keep = li >= 0 && String(libOf(c.s)[li].name).startsWith(base) ? libOf(c.s)[li] : null;
  const all = libOf(c.s), i = keep ? li : all.length; if (!keep && all.length >= M.LIB_PATHS) return null;
  const np = M.libPath(Object.assign({ col: keep ? keep.col : all.length % 8 }, lp, { name: keep ? keep.name : freeName(c.s, base) }));
  const lay = layOn(c, k, np); if (!lay) return null;
  return { i, n: lay.n, name: np.name, out: [O.set(['paths'], all.slice(0, i).concat([np], all.slice(i + 1)))].concat(keep ? libPut(c.s, i, np, PPATH(c, lay.n)).slice(1) : [], lay.out) }; };
// the maths of a path (places in, places out), in one place: the derive commands use it, and the SPL library's own
// mirrors it (ui/spl/libraries/cube-paths.spl)
const PM = {
  /** across the middle along each axis named ("x", "yz") */
  mirror: (/** @type {PathPlace[]} */ pl, /** @type {string} */ axes) => pl.map(q => M.place(Object.assign({}, q, { x: /x/i.test(axes) ? 127 - q.x : q.x, y: /y/i.test(axes) ? 127 - q.y : q.y, z: /z/i.test(axes) ? 127 - q.z : q.z }))),
  /** backwards: the places in the other order, each leg's time and ease with the leg it was */
  reverse: (/** @type {PathPlace[]} */ pl) => { const n = pl.length; return pl.map((_, j) => { const q = pl[n - 1 - j], leg = j ? pl[n - j] : pl[0]; return M.place({ x: q.x, y: q.y, z: q.z, time: leg.time, sync: leg.sync, smooth: leg.smooth }); }); },
  /** moved by [dx, dy, dz], kept in the cube */
  slide: (/** @type {PathPlace[]} */ pl, /** @type {number[]} */ by) => pl.map(q => M.place(Object.assign({}, q, { x: clamp(q.x + (by[0] || 0), 0, 127), y: clamp(q.y + (by[1] || 0), 0, 127), z: clamp(q.z + (by[2] || 0), 0, 127) }))),
  /** its times by K (2: twice as long); a tempo division made ms first */
  stretch: (/** @type {PathPlace[]} */ pl, /** @type {number} */ k, /** @type {number} */ bpm) => pl.map(q => M.place(Object.assign({}, q, { time: clamp(Math.round(legMs(q, bpm) * k), 0, 600000), sync: 0 }))),
  /** a rest of MS at the first place before it sets off (each time round, when it loops to the first) */
  delay: (/** @type {PathPlace[]} */ pl, /** @type {number} */ ms) => pl.length >= M.PATH_MAX ? pl.slice() : [pl[0], M.place({ x: pl[0].x, y: pl[0].y, z: pl[0].z, time: clamp(Math.round(ms), 0, 600000) })].concat(pl.slice(1)),
  /** each place on the nearest place of a lattice of N a side */
  quantise: (/** @type {PathPlace[]} */ pl, /** @type {number} */ n) => { const st = 127 / Math.max(1, n - 1), qz = (/** @type {number} */ v) => Math.round(Math.round(v / st) * st); return pl.map(q => M.place(Object.assign({}, q, { x: qz(q.x), y: qz(q.y), z: qz(q.z) }))); },
  /** a gesture (places with the ms since it began) thinned to at most sixteen: the places where it turned most, its times kept */
  thin: (/** @type {{ x: number, y: number, z: number, t: number }[]} */ g, /** @type {number} */ most) => {
    const pts = g.filter(q => q && typeof q === 'object'); if (pts.length <= most) return pts.slice();
    const keep = new Set([0, pts.length - 1]), d3 = (/** @type {any} */ p, /** @type {any} */ a, /** @type {any} */ b) => { const ab = [b.x - a.x, b.y - a.y, b.z - a.z, (b.t - a.t) / 20], ap = [p.x - a.x, p.y - a.y, p.z - a.z, (p.t - a.t) / 20], L = ab.reduce((s0, v) => s0 + v * v, 0) || 1, f = clamp(ab.reduce((s0, v, i) => s0 + v * ap[i], 0) / L, 0, 1); return Math.hypot(...ap.map((v, i) => v - ab[i] * f)); };
    while (keep.size < most) { const ks = [...keep].sort((a, b) => a - b); let best = -1, bd = -1; for (let s0 = 1; s0 < ks.length; ++s0) for (let i = ks[s0 - 1] + 1; i < ks[s0]; ++i) { const dd = d3(pts[i], pts[ks[s0 - 1]], pts[ks[s0]]); if (dd > bd) { bd = dd; best = i; } } if (best < 0) break; keep.add(best); }
    return [...keep].sort((a, b) => a - b).map(i => pts[i]); },
  // ---- the tools that change a path where it is (path.tool, paths.tool): places in, places out
  /** every leg K times as long (2: half the speed); a tempo division moves to the division K times as long where there is one, else to ms */
  tempo: (/** @type {PathPlace[]} */ pl, /** @type {number} */ k, /** @type {number} */ bpm) => { const SB = /** @type {number[]} */ (M._internal.SYNC_BEATS);
    return pl.map(q => { if (q.sync) { const want = SB[clamp(q.sync | 0, 0, 12)] * k, j = SB.findIndex((v, i) => i > 0 && Math.abs(v - want) < 1e-6); if (j > 0) return M.place(Object.assign({}, q, { sync: j })); }
      return M.place(Object.assign({}, q, { time: clamp(Math.round(legMs(q, bpm) * k), 0, 600000), sync: 0 })); }); },
  /** every leg eased (ON), or every leg straight */
  ease: (/** @type {PathPlace[]} */ pl, /** @type {boolean} */ on) => pl.map(q => M.place(Object.assign({}, q, { smooth: on ? 1 : 0 }))),
  /** whether every leg is eased already */
  eased: (/** @type {PathPlace[]} */ pl) => pl.length > 0 && pl.every(q => !!q.smooth),
  /** about a third fewer places (never under two): the ones where it turns most stay, and the ones in KEEP (its loop and
   * release points). A leg that swallows others takes their times, so the whole is as long. map: where each old place went (-1: gone) */
  simpler: (/** @type {PathPlace[]} */ pl, /** @type {number[]} */ keep, /** @type {number} */ bpm) => { const n = pl.length, same = { places: pl.slice(), map: pl.map((_, i) => i) }; if (n <= 2) return same;
    let t = 0; const g = pl.map((q, i) => { t += i ? legMs(q, bpm) : 0; return { x: q.x, y: q.y, z: q.z, t, i }; });
    const ks = new Set(/** @type {{ i: number }[]} */ (/** @type {unknown} */ (PM.thin(g, Math.max(2, Math.ceil(n * 2 / 3))))).map(q => q.i)); (keep || []).forEach(i => { if (i >= 0 && i < n) ks.add(i); });
    const idx = [...ks].sort((p0, p1) => p0 - p1); if (idx.length >= n) return same;
    return { places: idx.map((i, j) => j && i !== idx[j - 1] + 1 ? M.place(Object.assign({}, pl[i], { time: clamp(Math.round(g[i].t - g[idx[j - 1]].t), 0, 600000), sync: 0 })) : pl[i]), map: pl.map((_, i) => idx.indexOf(i)) }; },
  /** the same time on every leg, the whole as long as it was */
  even: (/** @type {PathPlace[]} */ pl, /** @type {number} */ bpm) => { const n = pl.length; if (n < 2) return pl.slice(); const each = Math.round(pl.slice(1).reduce((t, q) => t + legMs(q, bpm), 0) / (n - 1));
    return pl.map((q, i) => i ? M.place(Object.assign({}, q, { time: clamp(each, 0, 600000), sync: 0 })) : q); },
  /** one round in ms: its legs, and the leg home where it loops to its first place */
  length: (/** @type {PathPlace[]} */ pl, /** @type {number | undefined} */ loop, /** @type {number} */ bpm) => (pl || []).slice(1).reduce((t, q) => t + legMs(q, bpm), 0) + (loop === 0 && pl.length > 1 ? legMs(pl[0], bpm) : 0),
  /** a length said: whole beats as bars or beats at the tempo, else seconds */
  said: (/** @type {number} */ ms, /** @type {number} */ bpm) => { const beats = ms * bpm / 60000, rb = Math.round(beats);
    if (rb >= 1 && Math.abs(beats - rb) < 0.02) return rb % 4 === 0 ? rb / 4 + (rb === 4 ? ' BAR' : ' BARS') : rb + (rb === 1 ? ' BEAT' : ' BEATS');
    return (ms < 10000 ? (ms / 1000).toFixed(1) : String(Math.round(ms / 1000))) + ' S'; },
};
A.pathMath = PM;
A.pathLegMs = (/** @type {PathPlace} */ q) => legMs(q, bpmOf(M.song));
/** a gesture or a trail (places, each with its time from the one before, or t: ms from the start) as a library path's places @param {any[]} list */
const takePlaces = list => { const g = /** @type {any[]} */ (list).filter(q => q && typeof q === 'object'); let t = 0;
  const pts = g.map((q, i) => { t = q.t != null ? +q.t : t + (i ? +q.time || 0 : 0); return { x: clamp(Math.round(+q.x || 0), 0, 127), y: clamp(Math.round(+q.y || 0), 0, 127), z: clamp(Math.round(+q.z || 0), 0, 127), t }; });
  const th = PM.thin(pts, M.PATH_MAX - 1); // (one place kept for the way home: the gesture loops from where it ended to where it began)
  return th.map((q, i) => M.place({ x: q.x, y: q.y, z: q.z, time: i ? clamp(Math.round(q.t - th[i - 1].t), 20, 600000) : clamp(Math.round(th.length > 1 ? (th[th.length - 1].t - th[0].t) / Math.max(1, th.length - 1) : 400), 20, 2000), smooth: 1 })); };
const DERIVE = /** @type {Record<string, string>} */ ({ mirror: 'MIRRORED', reverse: 'BACKWARDS', slide: 'SLID', stretch: 'STRETCHED', delay: 'LATE', quantise: 'ON THE LATTICE' });
const SUFFIX = /** @type {Record<string, string>} */ ({ mirror: 'M', reverse: 'R', slide: 'S', stretch: 'X', delay: 'D', quantise: 'Q' });
const CLOCK = /** @type {Record<string, [string, number, number, number, string]>} */ ({
  bars: ['BARS', 0, 64, 0, 'One round of the path in this many bars. 0: its times as drawn'],
  ratio: ['RATIO', 0.125, 8, 1, 'How fast it goes round: 2 twice as fast, 0.5 half'] });
const libSel = () => { const U = window.S88State.U, n = libOf(M.song).length; return n ? clamp(U.pathSel | 0, 0, n - 1) : -1; };
A.pathLib = () => libOf(M.song);
A.pathSel = libSel;
const TOOLS = /** @type {Record<string, string>} */ ({ slower: 'SLOWER', faster: 'FASTER', smooth: 'SMOOTH', simpler: 'SIMPLER', even: 'EVEN' });
const TOOL_ICON = /** @type {Record<string, string>} */ ({ slower: 'clipHalf', faster: 'clipDouble', smooth: 'smooth', simpler: 'noteJoin', even: 'ruler' });
/** whether tool HOW has anything to do to a path (BARS: the bars its clock holds a round to, 0 none) @param {{ places: PathPlace[], loop?: number }} p @param {string} how @param {number} bpm @param {number} [bars] */
const toolOk = (p, how, bpm, bars) => { const pl = p.places || [], n = pl.length;
  if (how === 'slower') return bars ? bars * 2 <= 64 : n > 1 && pl.every(q => legMs(q, bpm) * 2 <= 600000);
  if (how === 'faster') return bars ? bars / 2 >= 0.125 : n > 1 && PM.length(pl, p.loop, bpm) >= 40;
  if (how === 'simpler') return n > 2;
  if (how === 'even') return n > 2;
  return n > 0; };
const toolWhy = (/** @type {string} */ how) => how === 'simpler' ? 'Two places already: none to spare' : how === 'even' ? 'A path of three places or more' : how === 'faster' ? 'As fast as it goes' : how === 'slower' ? 'As slow as it goes' : 'slower, faster, smooth, simpler or even';
const toolTip = (/** @type {string} */ how, /** @type {boolean} */ eased) => (/** @type {Record<string, string>} */ ({ slower: 'Twice as long on every leg, so the path goes round at half the speed', faster: 'Half as long on every leg, so the path goes round twice as fast',
  smooth: eased ? 'Every leg eases in and out. Click for straight legs' : 'Ease every leg in and out, so the point never turns sharply in time',
  simpler: 'Take off a third of the places, where the path turns least, its length kept', even: 'Give every leg the same time and keep the length of the whole' }))[how] || 'Change the path where it is';
/** a path's places, loop and release points after tool HOW @param {{ places: PathPlace[], loop?: number, rel?: number }} p @param {string} how @param {number} bpm */
const tooled = (p, how, bpm) => { const pl = p.places || [], loop = p.loop == null ? -1 : p.loop, rel = p.rel == null ? -1 : p.rel;
  if (how === 'simpler') { const r = PM.simpler(pl, [loop, rel], bpm), at = (/** @type {number} */ v) => v >= 0 && v < r.map.length ? r.map[v] : -1; return { places: r.places, loop: at(loop), rel: at(rel) }; }
  return { places: how === 'slower' ? PM.tempo(pl, 2, bpm) : how === 'faster' ? PM.tempo(pl, 0.5, bpm) : how === 'smooth' ? PM.ease(pl, !PM.eased(pl)) : PM.even(pl, bpm), loop, rel }; };
/** one round of a library path as the sounds play it, in ms @param {LibPath} lp @param {number} bpm */
const libMs = (lp, bpm) => PM.length(lp.places, lp.loop, bpm) * scaleOf(lp, bpm);
/** tool HOW on library path i: its clock where BARS holds its round (SLOWER and FASTER), else its places @param {CommandCtx} c @param {number} i @param {string} how @returns {Op[]} */
const toolLib = (c, i, how) => { const lp = /** @type {LibPath} */ (libAt(c.s, i)), bpm = bpmOf(c.s), tempo = how === 'slower' || how === 'faster';
  const np = tempo && lp.bars > 0 ? Object.assign({}, lp, { bars: clamp(lp.bars * (how === 'slower' ? 2 : 0.5), 0.125, 64) }) : Object.assign({}, lp, tooled(lp, how, bpm));
  Host.say(lp.name + ': ' + (how === 'simpler' ? np.places.length + ' places' : how === 'smooth' ? (PM.eased(np.places) ? 'every leg eased' : 'every leg straight') : PM.said(libMs(np, bpm), bpm) + ' round')); return libPut(c.s, i, np); };
/** what a path's tools are (a library path by its place i, a sound's own by its slot n) and what it says of itself */
A.pathTools = (/** @type {{ i?: number, n?: number }} */ at) => { const c = C.ctx(), bpm = bpmOf(c.s), sp = at.n != null ? pathAt(c, at.n) : null, li = at.i != null ? at.i : sp ? libIdx(c.s, sp.lib) : -1, lp = li >= 0 ? libAt(c.s, li) : null;
  if (!lp && !sp) return null; const cmd = lp ? 'paths.tool' : 'path.tool', args = lp ? { i: li } : { n: /** @type {number} */ (at.n) };
  return { cmd, args, hows: Object.keys(TOOLS), said: PM.said(lp ? libMs(lp, bpm) : PM.length(/** @type {SoundPath} */ (sp).places || [], /** @type {SoundPath} */ (sp).loop, bpm), bpm), places: (lp || /** @type {SoundPath} */ (sp)).places.length,
    items: Object.keys(TOOLS).map(how => ({ cmd, args: Object.assign({ how }, args) })) }; };
C.defs('paths', [
  { id: 'paths.new', args: { name: 'str?' }, label: 'NEW PATH', short: 'NEW', icon: 'plus', when: c => libOf(c.s).length < M.LIB_PATHS, whyNot: () => 'The library holds ' + M.LIB_PATHS + ' paths',
    tip: 'A new path in the library: drag it onto a cube, then click places in it', gen: (c, r) => ({ name: 'P' + rnd(r, 99) }),
    run: (c, a) => { const all = libOf(c.s), np = M.libPath({ name: freeName(c.s, a.name ? String(a.name) : 'PATH'), col: all.length % 8, places: [M.place({ x: 0, y: 0, z: 0, time: 1000, smooth: 1 }), M.place({ x: 127, y: 64, z: 64, time: 1000, smooth: 1 })] });
      window.S88State.U.pathSel = all.length; Host.say(np.name + ': drag it onto a cube to lay it there'); return [O.set(['paths'], all.concat([np]))]; } },
  { id: 'paths.name', args: { i: 'int', value: 'str' }, label: 'NAME THE PATH', short: 'NAME', icon: 'rename', when: okLib, needs: needLib, tip: 'The path\'s name, on every cube it is laid on',
    gen: (c, r) => libOf(c.s).length ? { i: rnd(r, libOf(c.s).length), value: 'P' + rnd(r, 999) } : null, get: (c, a) => (libAt(c.s, a.i) || { name: '' }).name,
    run: (c, a) => { const lp = /** @type {LibPath} */ (libAt(c.s, a.i)), v = String(a.value || '').toUpperCase().slice(0, 16).trim(); if (!v || v === lp.name || libIdx(c.s, v) >= 0) return [];
      const all = libOf(c.s).slice(); all[a.i] = Object.assign({}, lp, { name: v }); return [O.set(['paths'], all)].concat(copiesOf(c.s, lp.name).map(w => O.set(w.concat('lib'), v))); } },
  { id: 'paths.colour', args: { i: 'int' }, label: 'PATH COLOUR', short: 'COLOUR', noIcon: 'a field', when: okLib, needs: needLib, tip: 'The path\'s colour in the library',
    value: { path: (c, a) => ['paths', a.i, 'col'], min: 0, max: 7, def: 0 }, gen: (c, r) => libOf(c.s).length ? { i: rnd(r, libOf(c.s).length), value: rnd(r, 8) } : null },
  { id: 'paths.copy', args: { i: 'int' }, label: 'DUPLICATE THE PATH', short: 'DUP', icon: 'dup', when: (c, a) => okLib(c, a) && libOf(c.s).length < M.LIB_PATHS, needs: needLib, tip: 'A copy of the path, to change on its own',
    gen: (c, r) => libOf(c.s).length ? { i: rnd(r, libOf(c.s).length) } : null,
    run: (c, a) => { const all = libOf(c.s), lp = /** @type {LibPath} */ (libAt(c.s, a.i)); window.S88State.U.pathSel = all.length; return [O.set(['paths'], all.concat([Object.assign({}, lp, { name: freeName(c.s, lp.name), col: (lp.col + 1) % 8 })]))]; } },
  { id: 'paths.delete', args: { i: 'int' }, label: 'DELETE THE PATH', short: 'DEL', icon: 'trash', when: okLib, needs: needLib, tip: 'Take the path out of the library. Cubes it is laid on keep it',
    gen: (c, r) => libOf(c.s).length ? { i: rnd(r, libOf(c.s).length) } : null,
    run: (c, a) => { const lp = /** @type {LibPath} */ (libAt(c.s, a.i)); Host.say(lp.name + ' is out of the library, and the sounds it was laid on keep it');
      return [O.set(['paths'], libOf(c.s).filter((_, i) => i !== a.i))].concat(copiesOf(c.s, lp.name).map(w => O.set(w.concat('lib'), ''))); } },
  { id: 'paths.clock', args: { i: 'int', key: 'str' }, label: (c, a) => (CLOCK[a.key] || CLOCK.bars)[0], noIcon: 'a field', when: (c, a) => okLib(c, a) && !!CLOCK[a.key], needs: needLib,
    tip: (c, a) => (CLOCK[a.key] || CLOCK.bars)[4],
    value: { path: (c, a) => ['paths', a.i, a.key], min: (c, a) => (CLOCK[a.key] || CLOCK.bars)[1], max: (c, a) => (CLOCK[a.key] || CLOCK.bars)[2], def: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (CLOCK[a.key] || CLOCK.bars)[3],
      step: 0.125, fmtOf: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a.key === 'ratio' ? (/** @type {number} */ v) => 'x' + (+v).toFixed(3).replace(/\.?0+$/, '') : (/** @type {number} */ v) => +v ? (+v).toFixed(3).replace(/\.?0+$/, '') : 'AS DRAWN',
      also: (c, a, v) => { const lp = /** @type {LibPath} */ (libAt(c.s, a.i)); return libPut(c.s, a.i, Object.assign({}, lp, { [a.key]: v })).slice(1); } },
    gen: (c, r) => { if (!libOf(c.s).length) return null; const key = ['bars', 'ratio'][rnd(r, 2)]; return { i: rnd(r, libOf(c.s).length), key, value: key === 'bars' ? rnd(r, 9) : [0.5, 1, 2][rnd(r, 3)] }; } },
  { id: 'paths.free', args: { i: 'int' }, label: (c, a) => (libAt(c.s, a.i) || { free: 0 }).free ? 'FREE' : 'RESET', short: (c, a) => (libAt(c.s, a.i) || { free: 0 }).free ? 'FREE' : 'RESET', icon: 'loop', on: (c, a) => !!(libAt(c.s, a.i) || { free: 0 }).free, when: okLib, needs: needLib,
    tip: (c, a) => (libAt(c.s, a.i) || { free: 0 }).free ? 'Each note picks the path up where the last left it, click to restart it' : 'Each note starts the path from its first place, click to carry it on',
    gen: (c, r) => libOf(c.s).length ? { i: rnd(r, libOf(c.s).length) } : null,
    run: (c, a) => { const lp = /** @type {LibPath} */ (libAt(c.s, a.i)); return libPut(c.s, a.i, Object.assign({}, lp, { free: lp.free ? 0 : 1 })); } },
  { id: 'paths.derive', args: { i: 'int', how: 'str', axes: 'str?', by: 'list?', k: 'num?', ms: 'num?', n: 'int?' }, label: (c, a) => DERIVE[a.how] ? DERIVE[a.how] : 'DERIVE A PATH', short: (c, a) => DERIVE[a.how] || 'DERIVE', icon: 'dup',
    when: (c, a) => okLib(c, a) && !!DERIVE[a.how] && libOf(c.s).length < M.LIB_PATHS, needs: needLib, whyNot: (c, a) => DERIVE[a.how] ? 'The library is full' : 'mirror, reverse, slide, stretch, delay or quantise',
    tip: (c, a) => (/** @type {Record<string, string>} */ ({ mirror: 'A new path: this one turned over across the middle of the cube', reverse: 'A new path: this one backwards', slide: 'A new path: this one moved through the cube',
      stretch: 'A new path: this one slower (or faster)', delay: 'A new path: this one after a rest at its start', quantise: 'A new path: each place on the lattice' }))[a.how] || 'A new path made from this one',
    gen: (c, r) => libOf(c.s).length ? { i: rnd(r, libOf(c.s).length), how: Object.keys(DERIVE)[rnd(r, 6)] } : null,
    run: (c, a) => { const lp = /** @type {LibPath} */ (libAt(c.s, a.i)), pl = lp.places, how = String(a.how), bpm = bpmOf(c.s);
      const by = Array.isArray(a.by) ? /** @type {number[]} */ (a.by).map(v => +v || 0) : [16, 0, 0];
      const out = how === 'mirror' ? PM.mirror(pl, String(a.axes || 'y')) : how === 'reverse' ? PM.reverse(pl) : how === 'slide' ? PM.slide(pl, by) : how === 'stretch' ? PM.stretch(pl, a.k == null ? 2 : clamp(+a.k, 0.0625, 16), bpm)
        : how === 'delay' ? PM.delay(pl, a.ms == null ? 60000 / bpm * 4 : +a.ms) : PM.quantise(pl, a.n == null ? 4 : clamp(a.n | 0, 2, 16));
      const all = libOf(c.s), np = Object.assign({}, lp, { name: freeName(c.s, lp.name.slice(0, 11) + ' ' + SUFFIX[how]), col: (lp.col + all.length) % 8, places: out,
        loop: how === 'reverse' ? (lp.loop >= 0 ? 0 : -1) : how === 'delay' && lp.loop > 0 && out.length > pl.length ? lp.loop + 1 : lp.loop, rel: how === 'reverse' ? -1 : how === 'delay' && lp.rel >= 0 && out.length > pl.length ? lp.rel + 1 : lp.rel });
      window.S88State.U.pathSel = all.length; Host.say(np.name + ': ' + lp.name + ' ' + DERIVE[how].toLowerCase()); return [O.set(['paths'], all.concat([np]))]; } },
  // the tools that change a path where it is: SLOWER, FASTER, SMOOTH, SIMPLER, EVEN. One undo step, every copy laid again
  { id: 'paths.tool', args: { i: 'int', how: 'str' }, label: (c, a) => TOOLS[a.how] || 'CHANGE THE PATH', short: (c, a) => TOOLS[a.how] || 'PATH', icon: (c, a) => TOOL_ICON[a.how] || 'pencil',
    on: (c, a) => a.how === 'smooth' && okLib(c, a) && PM.eased(/** @type {LibPath} */ (libAt(c.s, a.i)).places),
    when: (c, a) => okLib(c, a) && !!TOOLS[a.how] && toolOk(/** @type {LibPath} */ (libAt(c.s, a.i)), String(a.how), bpmOf(c.s), /** @type {LibPath} */ (libAt(c.s, a.i)).bars), needs: needLib, whyNot: (c, a) => toolWhy(String(a.how)),
    tip: (c, a) => toolTip(String(a.how), okLib(c, a) && PM.eased(/** @type {LibPath} */ (libAt(c.s, a.i)).places)),
    gen: (c, r) => libOf(c.s).length ? { i: rnd(r, libOf(c.s).length), how: Object.keys(TOOLS)[rnd(r, 5)] } : null,
    run: (c, a) => toolLib(c, a.i | 0, String(a.how)) },
  // a library path's places by hand (a graph: time across, where it is up): moved, added, taken off, and where it
  // loops and waits. Every sound it is laid on follows (libPut)
  { id: 'paths.place', args: { i: 'int', k: 'int', x: 'num?', y: 'num?', z: 'num?', time: 'num?', smooth: 'int?' }, label: 'MOVE A PLACE', short: 'PLACE', noIcon: 'a handle',
    when: (c, a) => okLib(c, a) && a.k >= 0 && a.k < /** @type {LibPath} */ (libAt(c.s, a.i)).places.length, needs: needLib, whyNot: () => 'The path has no such place',
    tip: 'Where the path is at this place, and how long it takes to get there',
    gen: (c, r) => { const n = libOf(c.s).length; if (!n) return null; const i = rnd(r, n); return { i, k: rnd(r, libOf(c.s)[i].places.length), x: rnd(r, 128), time: 100 + rnd(r, 900) }; },
    run: (c, a) => { const lp = /** @type {LibPath} */ (libAt(c.s, a.i)), pl = lp.places.slice(), q = Object.assign({}, pl[a.k]);
      for (const key of /** @type {('x' | 'y' | 'z')[]} */ (['x', 'y', 'z'])) if (a[key] != null) q[key] = clamp(Math.round(+a[key]), 0, 127);
      if (a.time != null && a.k > 0) { q.time = clamp(Math.round(+a.time), 1, 600000); q.sync = 0; }
      if (a.smooth != null) q.smooth = a.smooth ? 1 : 0;
      pl[a.k] = q; return libPut(c.s, a.i | 0, Object.assign({}, lp, { places: pl })); } },
  { id: 'paths.addPlace', args: { i: 'int', at: 'int', f: 'num?', x: 'num?', y: 'num?', z: 'num?' }, label: 'ADD A PLACE', short: 'ADD', icon: 'plus',
    when: (c, a) => okLib(c, a) && a.at >= 1 && a.at <= /** @type {LibPath} */ (libAt(c.s, a.i)).places.length && /** @type {LibPath} */ (libAt(c.s, a.i)).places.length < M.PATH_MAX, needs: needLib,
    whyNot: () => 'The path is full', tip: 'A new place on the path, between two others or at the end',
    gen: (c, r) => { const n = libOf(c.s).length; if (!n) return null; const i = rnd(r, n), m = libOf(c.s)[i].places.length; return m < M.PATH_MAX ? { i, at: 1 + rnd(r, m), f: 0.5, x: rnd(r, 128) } : null; },
    run: (c, a) => { const lp = /** @type {LibPath} */ (libAt(c.s, a.i)), pl = lp.places.slice(), at = a.at | 0, bpm = bpmOf(c.s), prev = pl[at - 1], next = pl[at], f = clamp(a.f == null ? 0.5 : +a.f, 0.02, 0.98);
      const T = next ? legMs(next, bpm) : legMs(pl[pl.length - 1], bpm) || 400, mix = (/** @type {'x' | 'y' | 'z'} */ k) => a[k] != null ? clamp(Math.round(+a[k]), 0, 127) : next ? Math.round(prev[k] + (next[k] - prev[k]) * f) : prev[k];
      const q = M.place({ x: mix('x'), y: mix('y'), z: mix('z'), time: Math.max(1, Math.round(next ? T * f : T)), smooth: (next || prev).smooth || 0 });
      if (next) pl[at] = Object.assign({}, next, { time: Math.max(1, Math.round(T * (1 - f))), sync: 0 }); // (the leg split: what comes after stays where it was in time)
      pl.splice(at, 0, q); const up = (/** @type {number} */ v) => v >= at ? v + 1 : v;
      window.S88State.U.pathPlace = at; return libPut(c.s, a.i | 0, Object.assign({}, lp, { places: pl, loop: up(lp.loop), rel: up(lp.rel) })); } },
  { id: 'paths.delPlace', args: { i: 'int', k: 'int' }, label: 'DELETE THE PLACE', short: 'DEL', icon: 'del',
    when: (c, a) => okLib(c, a) && a.k >= 0 && a.k < /** @type {LibPath} */ (libAt(c.s, a.i)).places.length && /** @type {LibPath} */ (libAt(c.s, a.i)).places.length > 2, needs: needLib,
    whyNot: () => 'A path keeps two places: where it starts and where it ends', tip: 'Take this place off the path. The rest keeps its time',
    gen: (c, r) => { const n = libOf(c.s).length; if (!n) return null; const i = rnd(r, n), m = libOf(c.s)[i].places.length; return m > 2 ? { i, k: rnd(r, m) } : null; },
    run: (c, a) => { const lp = /** @type {LibPath} */ (libAt(c.s, a.i)), pl = lp.places.slice(), k = a.k | 0, bpm = bpmOf(c.s);
      if (k > 0 && pl[k + 1]) pl[k + 1] = Object.assign({}, pl[k + 1], { time: Math.round(legMs(pl[k + 1], bpm) + legMs(pl[k], bpm)), sync: 0 });
      pl.splice(k, 1); const fix = (/** @type {number} */ v) => v === k ? -1 : v > k ? v - 1 : v;
      window.S88State.U.pathPlace = Math.min(k, pl.length - 1); return libPut(c.s, a.i | 0, Object.assign({}, lp, { places: pl, loop: fix(lp.loop), rel: fix(lp.rel) })); } },
  { id: 'paths.point', args: { i: 'int', key: 'str', k: 'int' }, label: (c, a) => a.key === 'rel' ? 'WAIT HERE' : 'LOOP FROM HERE', short: (c, a) => a.key === 'rel' ? 'WAIT' : 'LOOP', icon: (c, a) => a.key === 'rel' ? 'hand' : 'loop',
    on: (c, a) => okLib(c, a) && /** @type {any} */ (libAt(c.s, a.i))[a.key === 'rel' ? 'rel' : 'loop'] === a.k,
    when: (c, a) => okLib(c, a) && (a.key === 'loop' || a.key === 'rel') && a.k >= -1 && a.k < /** @type {LibPath} */ (libAt(c.s, a.i)).places.length, needs: needLib, whyNot: () => 'The path has no such place',
    tip: (c, a) => a.key === 'rel' ? 'A held note waits at this place. Let go, and the path goes on' : 'At its end the path comes back to this place and goes round',
    gen: (c, r) => { const n = libOf(c.s).length; if (!n) return null; const i = rnd(r, n); return { i, key: r() < 0.5 ? 'loop' : 'rel', k: rnd(r, libOf(c.s)[i].places.length + 1) - 1 }; },
    run: (c, a) => { const lp = /** @type {LibPath} */ (libAt(c.s, a.i)), key = a.key === 'rel' ? 'rel' : 'loop', v = /** @type {any} */ (lp)[key] === a.k ? -1 : a.k | 0; // (pressed again on the same place: off)
      return libPut(c.s, a.i | 0, Object.assign({}, lp, { [key]: v })); } },
  { id: 'paths.edit', args: {}, label: () => window.S88State.U.pathEdit ? 'DONE' : 'EDIT', icon: 'pencil', on: () => !!window.S88State.U.pathEdit, when: c => libOf(c.s).length > 0, needs: needLib, whyNot: () => 'No path yet',
    tip: 'Open the path as a graph: time across, its place up. Drag, add and delete places', gen: () => ({}), run: () => { const U = window.S88State.U; U.pathEdit = U.pathEdit ? 0 : 1; } },
  { id: 'paths.lay', args: { i: 'int', k: 'int?' }, label: (c, a) => a.k != null ? 'LAY ON ' + OPN(a.k) : 'LAY ON THE SOUND', short: 'LAY', icon: 'link',
    when: (c, a) => okLib(c, a) && !!c.tr && (a.k == null ? pathsOf(c).length < M.NUM_PATHS || pathsOf(c).some(q => q && q.lib === (libAt(c.s, a.i) || {}).name) : !!cubeOp(c, a) && !c.drum), needs: needLib,
    whyNot: (c, a) => a.k != null ? 'A cube oscillator takes a path' : 'Four paths already: remove one first',
    tip: (c, a) => a.k != null ? 'Lay the path on operator ' + OPN(a.k) + '\'s cube: its point walks it' : 'Lay the path on the sound: PATH n X, Y and Z on MOD',
    gen: (c, r) => libOf(c.s).length ? { i: rnd(r, libOf(c.s).length), k: rnd(r, 4) } : null,
    run: (c, a) => { const lp = /** @type {LibPath} */ (libAt(c.s, a.i));
      if (a.k == null) { const all = pathsOf(c).slice(), had = all.findIndex(q => q && q.lib === lp.name), n = had >= 0 ? had : all.length; all[n] = toCopy(lp, bpmOf(c.s)); Host.say(lp.name + ' is PATH ' + (n + 1) + ' of the sound'); return [O.set(PPATH(c), all)]; }
      const put = layOn(c, a.k | 0, lp); if (!put) return []; Host.say(OPN(a.k) + ' walks ' + lp.name); return put.out; } },
  { id: 'paths.keep', args: { n: 'int' }, label: 'KEEP THE PATH', short: 'KEEP', icon: 'save', when: (c, a) => okPath(c, a) && !(pathAt(c, a.n) || {}).lib && libOf(c.s).length < M.LIB_PATHS, needs: needPath,
    whyNot: () => 'A path of the sound\'s own (made by a script, or before the library): KEEP puts it in the library', tip: 'Put the sound\'s path in the library, to lay it on other cubes',
    gen: (c, r) => pathsOf(c).length ? { n: rnd(r, pathsOf(c).length) } : null,
    run: (c, a) => { const sp = /** @type {SoundPath} */ (pathAt(c, a.n)), all = libOf(c.s);
      const np = M.libPath({ name: freeName(c.s, 'KEPT'), col: all.length % 8, places: sp.places, loop: sp.loop == null ? -1 : sp.loop, rel: sp.rel == null ? -1 : sp.rel });
      window.S88State.U.pathSel = all.length; Host.say(np.name + ' is in the library'); return [O.set(['paths'], all.concat([np])), O.set(PPATH(c, a.n, 'lib'), np.name), O.set(PPATH(c, a.n, 'scale'), 1)]; } },
  { id: 'paths.save', args: { name: 'str', places: 'list', loop: 'int?', rel: 'int?' }, label: 'SAVE A PATH', noIcon: 'a script', when: (c, a) => !!a.name && Array.isArray(a.places) && a.places.length > 0 && (libIdx(c.s, String(a.name).toUpperCase()) >= 0 || libOf(c.s).length < M.LIB_PATHS),
    whyNot: () => 'A name and its places (the library holds ' + M.LIB_PATHS + ')', tip: 'Save a path to the library by name from a script, over one of that name',
    gen: (c, r) => ({ name: 'SAVED', places: [{ x: rnd(r, 128) }, { x: rnd(r, 128), y: rnd(r, 128), time: 500 }], loop: 0 }),
    run: (c, a) => { const name = String(a.name).toUpperCase().slice(0, 16), pl = /** @type {any[]} */ (a.places).slice(0, M.PATH_MAX).map(q => { const g = M.place(q && typeof q === 'object' ? q : {});
        return M.place({ x: clamp(+g.x || 0, 0, 127), y: clamp(+g.y || 0, 0, 127), z: clamp(+g.z || 0, 0, 127), time: clamp(+(g.time ?? 0) || 0, 0, 600000), sync: clamp((g.sync || 0) | 0, 0, 12), smooth: g.smooth ? 1 : 0 }); });
      const pt = (/** @type {any} */ x) => Number.isInteger(x) && x >= 0 && x < pl.length ? x : -1, i = libIdx(c.s, name), all = libOf(c.s);
      const np = M.libPath(Object.assign({}, i >= 0 ? all[i] : { col: all.length % 8 }, { name, places: pl, loop: pt(a.loop), rel: pt(a.rel) }));
      return i >= 0 ? libPut(c.s, i, np) : [O.set(['paths'], all.concat([np]))]; } },
  { id: 'menu.pathMake', screen: 'It opens a list on the page', args: { open: 'fn?' }, label: 'MAKE', short: 'MAKE', icon: 'dup', tip: 'A new path from this one: mirrored, backwards, slid, stretched, late or snapped', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'menu.pathTools', screen: 'It opens a list on the page', args: { open: 'fn?' }, label: 'CHANGE THE PATH', short: 'PATH', icon: 'pencil', tip: 'How long one round takes. Click to slow, speed, smooth or simplify the path', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'paths.pick', args: { i: 'int' }, label: 'CHOOSE THE PATH', noIcon: 'a row', when: okLib, needs: needLib, on: (c, a) => libSel() === a.i, tip: 'Choose the path: its clock and what can be made from it',
    gen: (c, r) => libOf(c.s).length ? { i: rnd(r, libOf(c.s).length) } : null, run: (c, a) => { window.S88State.U.pathSel = a.i | 0; } },
  { id: 'cube.rec', args: { id: 'str' }, label: 'REC', short: 'REC', icon: 'rec', on: (c, a) => !!window.S88State.U.cubeRec[String(a.id)], when: (c, a) => typeof a.id === 'string' && !!a.id, whyNot: () => 'Name the cube',
    tip: (c, a) => window.S88State.U.cubeRec[String(a.id)] ? 'Recording: drag the point, and the gesture loops as a path' : 'Arm: the next drag of the point is recorded as a path that loops',
    gen: () => ({ id: 'test' }), run: (c, a) => { const R = window.S88State.U.cubeRec, k = String(a.id); if (R[k]) delete R[k]; else R[k] = 1; } },
  { id: 'paths.record', args: { k: 'int', places: 'list', name: 'str?' }, label: 'RECORD A PATH', short: 'RETRACE', icon: 'rec', when: (c, a) => !!cubeOp(c, a) && !c.drum && Array.isArray(a.places) && a.places.length >= 2 && libOf(c.s).length < M.LIB_PATHS,
    whyNot: (c, a) => !cubeOp(c, a) ? 'A cube oscillator records a path' : 'Move the point first: what it did is the path',
    tip: 'A path of where the point went, timed, looping on the cube',
    gen: (c, r) => ({ k: rnd(r, 4), places: [{ x: rnd(r, 128), y: rnd(r, 128), z: 0, t: 0 }, { x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128), t: 300 + rnd(r, 900) }, { x: rnd(r, 128), y: rnd(r, 128), z: 0, t: 1400 }] }),
    run: (c, a) => { const pl = takePlaces(/** @type {any[]} */ (a.places)); if (pl.length < 2) return [];
      const put = makeLaid(c, a.k | 0, { places: pl, loop: 0, rel: -1 }, a.name ? String(a.name) : 'TAKE', false); if (!put) return [];
      window.S88State.U.pathSel = put.i; Host.say(put.name + ': ' + pl.length + ' places, round and round on ' + OPN(a.k)); return put.out; } },
]);
// the same tools on a sound's path (slot n): a copy of a library path changes the library's, and so every copy
C.defs('path', [
  { id: 'path.tool', args: { n: 'int', how: 'str' }, label: (c, a) => TOOLS[a.how] || 'CHANGE THE PATH', short: (c, a) => TOOLS[a.how] || 'PATH', icon: (c, a) => TOOL_ICON[a.how] || 'pencil',
    on: (c, a) => a.how === 'smooth' && okPath(c, a) && PM.eased(placesOf(c, a.n)),
    when: (c, a) => { if (!okPath(c, a) || !TOOLS[a.how]) return false; const sp = /** @type {SoundPath} */ (pathAt(c, a.n)), li = libIdx(c.s, sp.lib), lp = li >= 0 ? libOf(c.s)[li] : null; return toolOk(lp || sp, String(a.how), bpmOf(c.s), lp ? lp.bars : 0); },
    needs: needPath, whyNot: (c, a) => toolWhy(String(a.how)), tip: (c, a) => toolTip(String(a.how), okPath(c, a) && PM.eased(placesOf(c, a.n))),
    gen: (c, r) => pathsOf(c).length ? { n: rnd(r, pathsOf(c).length), how: Object.keys(TOOLS)[rnd(r, 5)] } : null,
    run: (c, a) => { const sp = /** @type {SoundPath} */ (pathAt(c, a.n)), li = libIdx(c.s, sp.lib), how = String(a.how); if (li >= 0) return toolLib(c, li, how);
      const np = Object.assign({}, sp, tooled(sp, how, bpmOf(c.s))); Host.say('Path ' + ((a.n | 0) + 1) + ': ' + (how === 'simpler' ? np.places.length + ' places' : how === 'smooth' ? (PM.eased(np.places) ? 'every leg eased' : 'every leg straight') : PM.said(PM.length(np.places, np.loop, bpmOf(c.s)), bpmOf(c.s)) + ' round'));
      return [O.set(PPATH(c, a.n), np)]; } },
]);
// ======================================================================= THE FILTER's path (docs/HIG.md 13)
// The filter has no operator to lay a path on. What it walks is a sound path that MOD routes to CUTOFF, RESONANCE and
// ENV (PATH n X, Y and Z, sources the engine has: no engine change). A route only adds (amount 100: the path's 0..127
// is 127 of CUTOFF or RESONANCE, 127 of ENV's 254), so the filter's own CUT, RES and ENV are set to where the gesture
// is lowest on each axis, and the path, kept in the library, is the motion above that: laid again, it is the same
// sound. ENV moved more than half its range is held to half (a route of 100 reaches no further).
const FKEY = ['cut', 'res', 'fenv'], FDST = ['CUTOFF', 'RESONANCE', 'ENV'];
const fspan = (/** @type {number} */ a) => { const r = C.range('patch.value', { key: FKEY[a] }); return { lo: +r.min, span: (+r.max - +r.min) || 1 }; };
/** the sound path the filter walks: the one whose X is routed to CUTOFF, else -1 @param {CommandCtx} c */
const filterPath = c => { const ml = A.modLo, mod = /** @type {Route[]} */ (patchOf(c).mod || []);
  for (let n = 0; n < pathsOf(c).length; ++n) if (mod.some(m => ml.assigned(m) && m.src === M.PATH_SRC(n, 0) && ml.dstId(m) === 'CUTOFF')) return n; return -1; };
A.filterPath = () => filterPath(C.ctx());
/** places on the filter's cube (0..127 an axis) as the filter's settings and its path: where each axis is lowest, the rest above it in the destination's units @param {PathPlace[]} pl */
const filterOf = pl => { const lo = [0, 1, 2].map(a => Math.min(...pl.map(q => [q.x, q.y, q.z][a]))), sp = [0, 1, 2].map(fspan);
  const base = lo.map((v, a) => Math.round(sp[a].lo + v / 127 * sp[a].span)), up = (/** @type {number} */ v, /** @type {number} */ a) => clamp(Math.round((v - lo[a]) / 127 * sp[a].span), 0, 127);
  return { base, places: pl.map(q => M.place(Object.assign({}, q, { x: up(q.x, 0), y: up(q.y, 1), z: up(q.z, 2) }))) }; };
/** a library path laid on the filter: in the slot the filter walks, else a new one; its three routes at 100; CUT, RES and ENV set to BASE
 * @param {CommandCtx} c @param {LibPath} lp @param {number[] | null} base @returns {Op[] | null} */
const layFilter = (c, lp, base) => {
  const ml = A.modLo, all = pathsOf(c).slice(), was = filterPath(c), had = all.findIndex(q => q && q.lib === lp.name), n = was >= 0 ? was : had >= 0 ? had : all.length; if (n >= M.NUM_PATHS) return null;
  all[n] = toCopy(lp, bpmOf(c.s)); const out = [O.set(PPATH(c), all)];
  const mod = /** @type {Route[]} */ ((patchOf(c).mod || []).slice()), P = PP(c).concat('mod');
  for (let a = 0; a < 3; ++a) { const src = M.PATH_SRC(n, a), have = mod.findIndex(m => ml.assigned(m) && m.src === src && ml.dstId(m) === FDST[a]), free = mod.findIndex(m => !ml.assigned(m));
    const k = have >= 0 ? have : free >= 0 ? free : mod.length; if (k >= ml.NR()) return null;
    mod[k] = { via: 0, src, dst: FDST[a], amt: 100 }; }
  out.push(O.set(P, mod));
  if (base) FKEY.forEach((key, a) => out.push(O.set(PP(c).concat(key), base[a])));
  return out; };
/** a new library path from places on the filter's cube, laid on the filter @param {CommandCtx} c @param {PathPlace[]} pl @param {string} name @param {number} loop */
const makeFilter = (c, pl, name, loop) => { const all = libOf(c.s); if (all.length >= M.LIB_PATHS) return null;
  const f = filterOf(pl), np = M.libPath({ name: freeName(c.s, name), col: all.length % 8, places: f.places, loop, rel: -1 }), lay = layFilter(c, np, f.base); if (!lay) return null;
  window.S88State.U.pathSel = all.length; return { name: np.name, out: [O.set(['paths'], all.concat([np]))].concat(lay) }; };
const filterOk = (/** @type {CommandCtx} */ c) => !!c.tr && c.tr.mode !== 4 && ((patchOf(c).filter == null ? 1 : patchOf(c).filter) !== 0);
const filterFull = (/** @type {CommandCtx} */ c) => libOf(c.s).length >= M.LIB_PATHS || filterPath(c) < 0 && pathsOf(c).length >= M.NUM_PATHS;
const FWHY = (/** @type {CommandCtx} */ c) => !filterOk(c) ? 'The filter is OFF: choose a FILTER first' : 'Four paths or a full library: remove one first';
C.defs('path', [
  { id: 'filter.record', args: { places: 'list', name: 'str?' }, label: 'RECORD THE FILTER', short: 'RETRACE', icon: 'rec', when: (c, a) => filterOk(c) && !filterFull(c) && Array.isArray(a.places) && a.places.length >= 2, whyNot: FWHY,
    tip: 'A path of where the filter\'s point went, timed, for the filter to loop',
    gen: (c, r) => ({ places: [{ x: rnd(r, 128), y: rnd(r, 128), z: 64, t: 0 }, { x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128), t: 300 + rnd(r, 900) }, { x: rnd(r, 128), y: rnd(r, 128), z: 64, t: 1400 }] }),
    run: (c, a) => { const pl = takePlaces(Array.isArray(a.places) ? /** @type {any[]} */ (a.places) : []); if (pl.length < 2) return [];
      const put = makeFilter(c, pl, a.name ? String(a.name) : 'FILTER', 0); if (!put) return [];
      Host.say(put.name + ': the filter walks it, PATH to CUTOFF, RESONANCE and ENV on MOD'); return put.out; } },
  { id: 'filter.wander', args: { seed: 'int?' }, label: 'WANDER THE FILTER', short: 'WANDER', icon: 'random', when: c => filterOk(c) && !filterFull(c), whyNot: FWHY,
    tip: 'A looping path that wanders round the filter\'s point. Again for another',
    gen: (c, r) => ({ seed: 1 + rnd(r, 9999) }),
    run: (c, a) => { const p = patchOf(c), sp = [0, 1, 2].map(fspan), home = FKEY.map((key, q) => clamp(Math.round((+(/** @type {any} */ (p)[key] ?? 0) - sp[q].lo) / sp[q].span * 127), 0, 127));
      let r = (a.seed == null ? Math.floor(Host.now()) : a.seed | 0) >>> 0 || 1; const rand = () => { r ^= r << 13; r >>>= 0; r ^= r >>> 17; r ^= r << 5; r >>>= 0; return r / 4294967296; };
      const at = home.slice(), bounce = (/** @type {number} */ v) => clamp(Math.round(v < 0 ? -v : v > 127 ? 254 - v : v), 0, 127), places = [M.place({ x: home[0], y: home[1], z: home[2], time: 0, smooth: 1 })];
      for (let i = 1; i < 8; ++i) { for (let q = 0; q < 3; ++q) at[q] = bounce(at[q] + (rand() - 0.5) * 40 + (home[q] - at[q]) * 0.25); places.push(M.place({ x: at[0], y: at[1], z: at[2], time: 1400 + Math.round(rand() * 1600), smooth: 1 })); }
      places.push(M.place({ x: home[0], y: home[1], z: home[2], time: 2000, smooth: 1 }));
      const put = makeFilter(c, places, 'WANDER', 0); if (!put) return [];
      Host.say('The filter wanders: ' + put.name + ', eight places, round and round'); return put.out; } },
  // AUTOMORPH (an older way an operator walked its set: legs between frames) is a path like any other: KEEP puts its legs
  // in the song's PATHS, laid on the operator in its place, and turns the automorph off; one undo step
  { id: 'paths.fromMorph', args: { k: 'int' }, label: 'KEEP THE AUTOMORPH', short: 'KEEP', icon: 'save', when: (c, a) => !!morphPath(c, a) && libOf(c.s).length < M.LIB_PATHS && !full(c, a),
    whyNot: (c, a) => !morphPath(c, a) ? 'An operator on a cube with an AUTOMORPH of its own' : 'Four paths or a full library: remove one first', tip: 'Put the automorph\'s legs in the song\'s PATHS, the operator walking it there',
    gen: (c, r) => ({ k: rnd(r, 4) }),
    run: (c, a) => { const pl = /** @type {PathPlace[]} */ (morphPath(c, a)), op = /** @type {Operator} */ (cubeOp(c, a)), loop = (op.morph.loop | 0) === 1 ? 0 : -1;
      const put = makeLaid(c, a.k | 0, { places: pl, loop, rel: -1 }, 'AUTOMORPH', false); if (!put) return [];
      window.S88State.U.pathSel = put.i; Host.say(put.name + ': the automorph, kept; ' + OPN(a.k) + ' walks it'); return put.out.concat([O.set(opPath(c, a.k | 0).concat('morph', 'on'), 0)]); } },
  { id: 'filter.lay', args: { i: 'int' }, label: 'LAY ON THE FILTER', short: 'LAY', icon: 'link', when: (c, a) => okLib(c, a) && filterOk(c) && !(filterPath(c) < 0 && pathsOf(c).length >= M.NUM_PATHS), needs: needLib, whyNot: FWHY,
    tip: 'The filter walks the path, PATH n to CUTOFF, RESONANCE and ENV on MOD',
    gen: (c, r) => libOf(c.s).length ? { i: rnd(r, libOf(c.s).length) } : null,
    run: (c, a) => { const lp = /** @type {LibPath} */ (libAt(c.s, a.i)), out = layFilter(c, lp, null); if (!out) return []; Host.say('The filter walks ' + lp.name); return out; } },
]);
// ======================================================================= an LFO's shape, walked (docs/CUBE.md, the LFO cube)
// An LFO is a point in its cube; what moves it is a sound path whose X MOD routes to LFO n SHAPE (amount 100: the path's
// 0..127 is 127 of the set's X). As the filter's, the LFO's own SHAPE is set to where the gesture is lowest and the path,
// kept in the library, is the rise above it. Only X: no route moves an LFO's Y
const LDST = (/** @type {number} */ k) => 'LFO ' + (k + 1) + ' SHAPE';
/** the sound path LFO k walks: the one whose X is routed to LFO k SHAPE, else -1 @param {CommandCtx} c @param {number} k */
const lfoPath = (c, k) => { const ml = A.modLo, mod = /** @type {Route[]} */ (patchOf(c).mod || []);
  for (let n = 0; n < pathsOf(c).length; ++n) if (mod.some(m => ml.assigned(m) && m.src === M.PATH_SRC(n, 0) && ml.dstId(m) === LDST(k))) return n; return -1; };
A.lfoPath = (/** @type {number} */ k) => lfoPath(C.ctx(), k);
const lfoAt = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => /** @type {Lfo | undefined} */ ((patchOf(c).lfo || [])[k]);
const lfoOk = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const L = lfoAt(c, a.k | 0); return !!c.tr && c.tr.mode !== 4 && !!L && ((L.shape | 0) === 13 || M.lfoPlace(L.shape | 0) >= 0); };
const lfoFull = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => libOf(c.s).length >= M.LIB_PATHS || lfoPath(c, a.k | 0) < 0 && pathsOf(c).length >= M.NUM_PATHS;
const LWHY = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !lfoOk(c, a) ? 'An LFO with a shape that is a place (not S&H, SMOOTH RANDOM, DRAWN or GLIDE S&H)' : 'Four paths or a full library: remove one first';
/** a library path laid on LFO k: in the slot it walks, else a new one; its route at 100; its SHAPE set to BASE (a place of
 * LFO SHAPES its own shape, else CUBE there) @param {CommandCtx} c @param {number} k @param {LibPath} lp @param {number | null} base @returns {Op[] | null} */
const layLfo = (c, k, lp, base) => {
  const ml = A.modLo, all = pathsOf(c).slice(), was = lfoPath(c, k), had = all.findIndex(q => q && q.lib === lp.name), n = was >= 0 ? was : had >= 0 ? had : all.length; if (n >= M.NUM_PATHS) return null;
  all[n] = toCopy(lp, bpmOf(c.s)); const out = [O.set(PPATH(c), all)];
  const mod = /** @type {Route[]} */ ((patchOf(c).mod || []).slice()), src = M.PATH_SRC(n, 0), have = mod.findIndex(m => ml.assigned(m) && m.src === src && ml.dstId(m) === LDST(k)), free = mod.findIndex(m => !ml.assigned(m));
  const r = have >= 0 ? have : free >= 0 ? free : mod.length; if (r >= ml.NR()) return null;
  mod[r] = { via: 0, src, dst: LDST(k), amt: 100 }; out.push(O.set(PP(c).concat('mod'), mod));
  if (base != null) { const L = /** @type {Lfo} */ (lfoAt(c, k)), q = M.LFO_PLACE_SHAPES.findIndex((_, i) => Math.abs(M.lfoPlacePos(i) - base) < 1e-6);
    const shape = q >= 0 && (L.table || 'LFO SHAPES') === 'LFO SHAPES' && !(L.posY | 0) ? M.LFO_PLACE_SHAPES[q] : 13;
    out.push(O.set(PP(c).concat('lfo', k, 'pos'), base), O.set(PP(c).concat('lfo', k, 'shape'), shape)); }
  return out; };
/** a new library path from places on LFO k's cube (X 0..127), laid on it @param {CommandCtx} c @param {number} k @param {PathPlace[]} pl @param {string} name */
const makeLfo = (c, k, pl, name) => { const all = libOf(c.s); if (all.length >= M.LIB_PATHS) return null;
  const lo = Math.min(...pl.map(q => q.x)), np = M.libPath({ name: freeName(c.s, name), col: all.length % 8, places: pl.map(q => M.place(Object.assign({}, q, { x: clamp(Math.round(q.x - lo), 0, 127), y: 0, z: 0 }))), loop: 0, rel: -1 });
  const lay = layLfo(c, k, np, lo); if (!lay) return null;
  window.S88State.U.pathSel = all.length; return { name: np.name, out: [O.set(['paths'], all.concat([np]))].concat(lay) }; };
C.defs('path', [
  { id: 'lfo.record', args: { k: 'int', places: 'list', name: 'str?' }, label: 'RECORD THE LFO\'S SHAPE', short: 'RETRACE', icon: 'rec', when: (c, a) => lfoOk(c, a) && !lfoFull(c, a) && Array.isArray(a.places) && a.places.length >= 2, whyNot: LWHY,
    tip: (c, a) => 'A path of where LFO ' + ((a.k | 0) + 1) + '\'s point went, timed, for its shape to loop',
    gen: (c, r) => ({ k: rnd(r, 4), places: [{ x: rnd(r, 128), y: 0, z: 0, t: 0 }, { x: rnd(r, 128), y: 0, z: 0, t: 300 + rnd(r, 900) }, { x: rnd(r, 128), y: 0, z: 0, t: 1400 }] }),
    run: (c, a) => { const pl = takePlaces(Array.isArray(a.places) ? /** @type {any[]} */ (a.places) : []); if (pl.length < 2) return [];
      const put = makeLfo(c, a.k | 0, pl, a.name ? String(a.name) : 'LFO ' + ((a.k | 0) + 1)); if (!put) return [];
      Host.say(put.name + ': LFO ' + ((a.k | 0) + 1) + '\'s shape walks it, PATH to LFO ' + ((a.k | 0) + 1) + ' SHAPE on MOD'); return put.out; } },
  { id: 'lfo.wander', args: { k: 'int', seed: 'int?' }, label: 'WANDER THE LFO\'S SHAPE', short: 'WANDER', icon: 'random', when: (c, a) => lfoOk(c, a) && !lfoFull(c, a), whyNot: LWHY,
    tip: (c, a) => 'A looping path that wanders LFO ' + ((a.k | 0) + 1) + '\'s shape, a new one each press',
    gen: (c, r) => ({ k: rnd(r, 4), seed: 1 + rnd(r, 9999) }),
    run: (c, a) => { const k = a.k | 0, home = clamp(Math.round(+(/** @type {Lfo} */ (lfoAt(c, k)).pos || 0)), 0, 127);
      let r = (a.seed == null ? Math.floor(Host.now()) : a.seed | 0) >>> 0 || 1; const rand = () => { r ^= r << 13; r >>>= 0; r ^= r >>> 17; r ^= r << 5; r >>>= 0; return r / 4294967296; };
      let at = home; const bounce = (/** @type {number} */ v) => clamp(Math.round(v < 0 ? -v : v > 127 ? 254 - v : v), 0, 127), places = [M.place({ x: home, y: 0, z: 0, time: 0, smooth: 1 })];
      for (let i = 1; i < 6; ++i) { at = bounce(at + (rand() - 0.5) * 48 + (home - at) * 0.25); places.push(M.place({ x: at, y: 0, z: 0, time: 1600 + Math.round(rand() * 2400), smooth: 1 })); }
      places.push(M.place({ x: home, y: 0, z: 0, time: 2400, smooth: 1 }));
      const put = makeLfo(c, k, places, 'WANDER'); if (!put) return [];
      Host.say('LFO ' + (k + 1) + '\'s shape wanders: ' + put.name + ', round and round'); return put.out; } },
]);
/** an operator's AUTOMORPH as places of a path (0..127 an axis, each leg's time), or null @param {CommandCtx} c @param {CommandArgs} a @returns {PathPlace[] | null} */
const morphPath = (c, a) => { const op = cubeOp(c, a), TP = A.tableParts; if (!op || !TP || !TP.isAuto(op.morph)) return null;
  const set = TP.sets().find(q => q.name === op.table); if (!set) return null; const d = TP.dimsOf(set), p = TP.pathOf(op, d); if (!p || p.pts.length < 2) return null;
  return p.pts.map((q, i) => M.place({ x: d[0] > 1 ? Math.round(q[0] / (d[0] - 1) * 127) : 0, y: d[1] > 1 ? Math.round(q[1] / (d[1] - 1) * 127) : 0, z: d[2] > 1 ? Math.round(q[2] / (d[2] - 1) * 127) : 0, time: i ? Math.round(p.ms[i - 1]) : 0 })); };
window.S88App.pathParts = { PLACE, SYNCS, pathsOf, placesOf, toCopy, fromCopy, copiesOf, CLOCK, DERIVE, FKEY, fspan };
})();
