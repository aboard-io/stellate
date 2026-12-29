// STELLATE 88 core: MOD (docs/STELLATE88.md sections 15 and 31; spec 48). The LFOs, the mod envelope and the routes of
// the sound in front, and MODULATE and AUTOMATE from any control, as commands: no drawing.
// What a surface reads of the routes is A.modLo.
(function () {
'use strict';
const Host = window.S88Host;
const clamp = Host.clamp;
const M = window.S88, D = window.S88D, A = window.S88App, C = window.S88C, O = window.S88Ops, U = window.S88State.U;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const NL = () => M.NUM_LFOS || 4, NR = () => M.MAX_ROUTES || 32;
const PP = (/** @type {CommandCtx} */ c) => c.drum ? ['tracks', c.t, 'kit', Math.min(U.pad, (c.tr.kit || []).length - 1)] : ['tracks', c.t, 'patch'];
const patchOf = (/** @type {CommandCtx} */ c) => /** @type {Partial<Patch>} */ (O.get(c.s, PP(c)) || {});
/** @param {string} key @param {Partial<NonNullable<CommandSpec['value']>>} [extra] */
const lfoV = (key, extra) => Object.assign({ path: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => PP(c).concat('lfo', a.k, key) }, extra);
/** @param {string} key @param {Partial<NonNullable<CommandSpec['value']>>} [extra] */
const routeV = (key, extra) => Object.assign({ path: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => PP(c).concat('mod', a.k, key) }, extra);
const hasLfo = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!(patchOf(c).lfo || [])[a.k];
const hasRoute = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!(patchOf(c).mod || [])[a.k];
const GROUPS = () => M.MOD_GROUPS || [];
const groupOf = (/** @type {Route} */ m) => (M.modGroupOf ? M.modGroupOf(m.dst) : -1);
const dstId = (/** @type {Partial<Route>} */ m) => M.destId ? M.destId(m.dst) : /** @type {string} */ (m.dst);
const assigned = (/** @type {Route | null | undefined} */ m) => !!m && (dstId(m) !== 'OFF' || m.src > 0 || m.amt !== 0); // a route in use (an empty one is a free slot)
const SRC_SHORT = ['OFF', 'MENV', 'LFO1', 'LFO2', 'GLFO', 'VEL', 'KEY', 'WHEEL', 'RAND', 'AENV', 'LANE', 'SING', 'LFO3', 'LFO4', 'RVEL', 'PRES'];
const lfoOf = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (patchOf(c).lfo || [])[a.k] || /** @type {Partial<Lfo>} */ ({});
// a CUBE LFO (shape 13, docs/CUBE.md): the sets it can read, the one it reads, and that one's size along X, Y and Z.
// Every LFO but a generator is a point in a cube (docs/CUBE.md, the LFO cube): a closed-form shape stands at its place in
// LFO SHAPES (M.lfoPlace), and a move of the point, or another set, makes it CUBE there
const CUBE = 13, isCube = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => hasLfo(c, a) && (lfoOf(c, a).shape | 0) === CUBE;
const placed = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => hasLfo(c, a) && ((lfoOf(c, a).shape | 0) === CUBE || M.lfoPlace(lfoOf(c, a).shape | 0) >= 0);
// the point moved to X: on a place of LFO SHAPES (within half a step, either way: a whole step a click or a typed value
// rounds to, as 64 for SQUARE's 63.5), that place's own shape,
// exact, as a preset keeps it; else CUBE
/** the place of LFO SHAPES the point at X is on, or -1 @param {CommandCtx} c @param {CommandArgs} a @param {number} v @param {string} [table] */
const placeAt = (c, a, v, table) => { const L = lfoOf(c, a); if ((table || L.table || 'LFO SHAPES') !== 'LFO SHAPES' || (L.posY | 0)) return -1; return M.LFO_PLACE_SHAPES.findIndex((_, i) => Math.abs(M.lfoPlacePos(i) - v) <= 0.5); };
/** @param {CommandCtx} c @param {CommandArgs} a @param {number} v @param {string} [table] */
const toPlace = (c, a, v, table) => { const L = lfoOf(c, a), q = placeAt(c, a, v, table), P = PP(c).concat('lfo', a.k);
  const on = q >= 0, to = on ? M.LFO_PLACE_SHAPES[q] : CUBE;
  return ((L.shape | 0) === to ? [] : [O.set(P.concat('shape'), to)]).concat(on && v !== M.lfoPlacePos(q) ? [O.set(P.concat('pos'), M.lfoPlacePos(q))] : []); };
const sets = () => D.tableSets(M.song);
const setAt = (/** @type {unknown} */ name) => Math.max(0, sets().findIndex(s => s.name === (name || 'LFO SHAPES')));
const dimsOfSet = (/** @type {TableSetView | undefined} */ s) => s ? (A.tableDims ? A.tableDims(s) : [s.frames.length, 1, 1]) : [1, 1, 1];
const hasY = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => dimsOfSet(sets()[setAt(lfoOf(c, a).table)])[1] > 1;
const frameArt = (/** @type {ArrayLike<number> | undefined} */ f) => (/** @type {number} */ p) => f && f.length ? Math.max(-1, Math.min(1, +f[Math.min(f.length - 1, Math.floor(p * f.length))] || 0)) : 0;
// where a CUBE LFO stands, as a picture that runs (docs/HIG.md 9)
const cubeArt = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const L = lfoOf(c, a), set = sets().find(q => q.name === L.table); return (/** @type {number} */ p, /** @type {number} */ t) => M.cubeAt(set || 'LFO SHAPES', L.pos || 0, L.posY || 0, p + t * 0.5, L.posZ || 0); };
const divOf = (/** @type {Partial<Lfo>} */ L) => L.div != null ? L.div : M.lfoDivOfSync ? M.lfoDivOfSync((L.sync || 0) | 0) : 0;
// DRAWN's steps: as drawn, or (none drawn yet) the old drawn curve at 16 steps
const stepsOf = (/** @type {Partial<Lfo>} */ L) => Array.isArray(L.steps) && L.steps.length ? L.steps.slice() : Array.from({ length: 16 }, (_, i) => Math.round(M.lfoShapeAt(11, (i + 0.5) / 16, { steps: [] }) * 100));
// a route's amount in its unit (section 31: a pitch in cents, the cutoff in semitones, a level in dB)
/** @type {(m: Partial<Route> | null | undefined) => RouteUnit} */
const unitOf = m => M.routeUnit ? M.routeUnit(m && m.dst != null ? m.dst : 'OFF') : { show: a => a, unshow: v => v, min: -100, max: 100, step: 1, fmt: v => C.fmt.signed(Math.round(v)), unit: '%' };
// List higher insert destinations only where the insert has that knob.
/** @type {(id: string, t?: number) => boolean} */
const destShown = (id, t) => { const m = /^INSERT (\d+) P(\d+)$/.exec(id); if (!m || +m[2] <= 4) return true; const tr = M.song && M.song.tracks[t != null ? t : U.track], x = tr && A.inserts(tr)[+m[1] - 1]; return !!x && !M.LABS[x.type]?.fields[+m[2]-1]?.[3] && D.insertParams(x, M.song).length >= +m[2]; };
A.destShown = destShown;
const groupDests = (/** @type {number} */ g) => (GROUPS()[g] || { dsts: [] }).dsts.filter(id => destShown(id)).concat(GROUPS()[g]?.id === 'INSERTS' ? M.furtherDests(M.song?.tracks[U.track]) : []);
/** @type {Record<string, string>} */
const GSHORT = { 'OP A': 'OP A', 'OP B': 'OP B', 'OP C': 'OP C', 'OP D': 'OP D', VOICE: 'VOICE', FILTER: 'FILTER', AMP: 'AMP', ENVELOPES: 'ENVS', LFOS: 'LFOS', DAC: 'DAC', SPEECH: 'SING', 'TRACK/MIX': 'MIX', INSERTS: 'INS', EFFECTS: 'FX', VIDEO: 'VID' };
// where a new route goes: the first free slot, else a new one (twelve at most)
const freeSlot = A.freeModSlot = (/** @type {CommandCtx} */ c) => { const mod = patchOf(c).mod || []; const k = mod.findIndex(m => !assigned(m)); return k >= 0 ? k : mod.length < NR() ? mod.length : -1; };

// the four LFOs as sources, the note length one runs at until it is told (1/4), and the axes of a cube
const LFO_SRC = [2, 3, 12, 13], LFO_DIV = 9, AXES3 = ['X', 'Y', 'Z'];
/** the destination that moves one axis of operator K's cube: a TABLE's own; a NEURON keeps X, Y and Z in others @type {(op: Partial<Operator> | null | undefined, k: number, axis: string) => string} */
A.cubeDest = (op, k, axis) => 'OP ' + OPN[clamp(Math.round(k || 0), 0, 3)] + ' ' + (op && op.type === 'TABLE' ? 'TABLE ' + axis : axis === 'X' ? 'TABLE Y' : axis === 'Y' ? 'TABLE Z' : 'DAMP');
/** what sweeps each axis of operator K's cube now @param {CommandCtx} c @param {number} k */
const swept = (c, k) => AXES3.map(x => { const d = A.cubeDest(A.soundOp(c, k), k, x); return (patchOf(c).mod || []).some(m => !!m && m.amt !== 0 && dstId(m) === d); });
/** the ops that make source SRC, an LFO, one that can be heard, starting as START says @param {CommandCtx} c @param {number} src @param {any} [start] @returns {Op[]} */
const lfoReady = (c, src, start) => {
  const i = LFO_SRC.indexOf(src), had = patchOf(c).lfo || []; if (!start || i < 0) return []; const list = had.slice(); while (list.length <= i) list.push(M.lfo({ div: LFO_DIV }));
  const next = M.lfo(Object.assign({}, list[i], O.clone(start))); if (!(Number(next.depth) > 0)) next.depth = 100; if (had[i]) return O.equal(had[i], next) ? [] : [O.set(PP(c).concat('lfo', i), next)]; list[i] = next; return [O.set(PP(c).concat('lfo'), list)];
};
/** a wave on a stage of an envelope that is NATURAL would move nothing: the envelope is laid over the instrument first @param {CommandCtx} c @param {string} dst @returns {any[]} */
const envReady = (c, dst) => {
  const m = /^(?:OP ([A-D])|AMP) ENV ([ADSR])$/.exec(dst); if (!m) return [];
  return (patchOf(c).ops || []).flatMap((/** @type {any} */ o, /** @type {number} */ k) => {
    if ((m[1] && k !== 'ABCD'.indexOf(m[1])) || D.envKind(o?.env, o) !== 'NATURAL') return [];
    const all = D.envTouch(o, o.env, { [m[2].toLowerCase()]: D.envShown(o.env, o)[m[2].toLowerCase()] ?? 0, s: m[2] === 'D' ? 50 : 100 });
    return Object.keys(all).filter(q => all[q] !== o.env[q]).map(q => O.set(PP(c).concat('ops', k, 'env', q), all[q]));
  });
};
// mod.wire's source: a number, or its name (LFO 1, PATH 2 Y ...); -1 none
const wireSrc = (/** @type {unknown} */ v) => typeof v === 'number' ? (Number.isInteger(v) && v > 0 && v < M.MOD_SRCS.length ? v : -1) : M.MOD_SRCS.indexOf(String(v).toUpperCase());
const wireIssue = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => {
  if (!c.tr || c.tr.mode === 4) return 'Only a track with a sound has routes';
  if (wireSrc(a.src) <= 0) return 'No source ' + a.src + ': ' + M.MOD_SRCS.slice(1, 5).join(', ') + ' ...';
  const part = /^INSERT (\d+) P(\d+)$/.exec(a.dst);
  const x = part && A.inserts(c.tr)[+part[1]-1];
  if (!(M.destOf && M.destOf(a.dst)) || (part && x && M.LABS[x.type]?.fields[+part[2]-1]?.[3])) return 'No destination ' + a.dst;
  if (typeof a.amt !== 'number' || !Number.isFinite(a.amt)) return 'The amount is a number, -100 to 100';
  const src = wireSrc(a.src), have = (patchOf(c).mod || []).some(m => !!m && m.src === src && dstId(m) === a.dst);
  return have || freeSlot(c) >= 0 ? '' : 'Every route is taken';
};
// ======================================================================= the commands (the page's)
C.need('mod.lfo', hasLfo, 'an LFO of the sound (k)');
// HIG 11: a step drawn on an LFO of another shape makes it DRAWN (shape 11), in the same undo step
const asDrawn = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (lfoOf(c, a).shape | 0) === 11 ? [] : [O.set(PP(c).concat('lfo', a.k, 'shape'), 11)];
/** what each way of running sets @type {Record<string, Partial<Lfo>>} */
const RUNS = { note: { retrig: 1, once: 0, share: 0 }, once: { retrig: 1, once: 1, share: 0 }, free: { retrig: 0, once: 0, share: 0 }, shared: { retrig: 0, once: 0, share: 1 } };
A.lfoRuns = L => L.once ? 'once' : L.retrig ? 'note' : L.share ? 'shared' : 'free';
const pointsOf = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (hasLfo(c, a) && D.lfoPoints(lfoOf(c, a))) || [];
const noPoints = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !hasLfo(c, a) ? 'An LFO is 0 to 3' : !pointsOf(c, a).length ? 'A random shape, or a cube, has no points' : a.i != null && !pointsOf(c, a)[a.i] ? 'No point ' + a.i : '';
/** the LFO with some of its settings others @param {CommandCtx} c @param {CommandArgs} a @param {Partial<Lfo>} what */
const changed = (c, a, what) => { const was = lfoOf(c, a), next = M.lfo(Object.assign({}, was, what)); return O.equal(was, next) ? [] : [O.set(PP(c).concat('lfo', a.k), next)]; };
C.need('mod.route', hasRoute, 'a route of the sound (k)');
C.defs('mod', [
  { id: 'mod.init', args: {}, label: 'INIT MODULATION', short: 'INIT', icon: 'init', tip: 'Reset the LFOs, mod envelope and routes', gen: () => ({}),
    run: c => { const f = D.initPatch(), P = PP(c); return [O.set(P.concat('lfo'), M.patch({}).lfo), O.set(P.concat('mod'), f.mod), O.set(P.concat('menv'), f.menv)]; } },
  { id: 'lfo.shape', args: { k: 'int' }, label: 'LFO SHAPE', short: 'SHAPE', noIcon: 'a choice', requires: ['mod.lfo'], tip: (c, a) => (M.LFO_SHAPE_TIPS || [])[lfoOf(c, a).shape | 0] || 'LFO shape',
    value: lfoV('shape', { choices: (c, a) => M.LFO_SHAPES.map((n, i) => ({ label: n, tip: (M.LFO_SHAPE_TIPS || [])[i] || n, art: D.lfoArt(i, lfoOf(c, a)) })),
      also: (c, a, v) => { const pl = M.lfoPlace(v | 0); return pl < 0 ? [] : ['table', 'pos', 'posY'].map((key, q) => O.set(PP(c).concat('lfo', a.k, key), [/** @type {any} */ ('LFO SHAPES'), M.lfoPlacePos(pl), 0][q])); } }), // (a closed form: the point at its place)
    gen: (c, r) => ({ k: rnd(r, NL()), value: rnd(r, M.LFO_SHAPES.length) }) },
  // CUBE (docs/CUBE.md): the set the LFO reads its shape from (kept by name), and where it stands along the set's X and Y
  { id: 'lfo.table', args: { k: 'int' }, label: 'LFO wave cube', short: 'Wave cube', whyNot: 'Choose a shape with a place in a wave cube', noIcon: 'a choice', when: placed, needs: (c) => ['lfo.shape', { k: 0, value: 0 }],
    tip: 'Choose the wave cube that gives the LFO its shape',
    value: lfoV('table', { choices: () => sets().map(s => ({ label: s.name, art: frameArt(s.frames[0]) })), show: setAt, unshow: (/** @type {number} */ i) => (sets()[i | 0] || { name: 'LFO SHAPES' }).name,
      map: (/** @type {unknown} */ v) => typeof v === 'number' ? (sets()[v | 0] || { name: 'LFO SHAPES' }).name : String(v), also: (c, a, v) => toPlace(c, a, +(lfoOf(c, a).pos || 0), String(v)) }),
    gen: (c, r) => ({ k: 0, value: rnd(r, sets().length) }) },
  { id: 'lfo.pos', args: { k: 'int' }, label: 'LFO shape position', whyNot: 'Choose a shape with a place in a wave cube', short: 'SHAPE', noIcon: 'a slider', when: placed, needs: (c) => ['lfo.shape', { k: 0, value: 0 }], art: cubeArt,
    tip: (c, a) => 'Where LFO ' + ((a.k | 0) + 1) + ' stands in its cube, on a shape or blended between two',
    // (already that place's shape: a value rounded near it is that place, so going there again changes nothing, no undo step)
    value: lfoV('pos', { min: 0, max: 127, def: 0, also: toPlace, map: (/** @type {unknown} */ v, /** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const q = typeof v === 'number' ? placeAt(c, a, v) : -1; return q >= 0 && (lfoOf(c, a).shape | 0) === M.LFO_PLACE_SHAPES[q] ? M.lfoPlacePos(q) : v; } }), gen: (c, r) => ({ k: 0, value: rnd(r, 128) }) },
  { id: 'lfo.posY', args: { k: 'int' }, label: 'LFO shape Y', whyNot: 'Choose a wave cube that uses Y', short: 'Y', noIcon: 'a slider', when: (c, a) => isCube(c, a) && hasY(c, a), art: cubeArt,
    needs: (c) => ['lfo.table', { k: 0, value: Math.max(0, sets().findIndex(s => dimsOfSet(s)[1] > 1)) }],
    tip: "Where the LFO stands along its set's second side, for a set that has one",
    value: lfoV('posY', { min: 0, max: 127, def: 0 }), gen: (c, r) => ({ k: 0, value: rnd(r, 128) }) },
  { id: 'lfo.posZ', args: { k: 'int' }, label: 'LFO shape Z', short: 'Z', noIcon: 'a slider', when: (c, a) => isCube(c, a) && dimsOfSet(sets()[setAt(lfoOf(c, a).table)])[2] > 1, whyNot: 'Its set has no third side', art: cubeArt,
    needs: (c) => ['lfo.table', { k: 0, value: Math.max(0, sets().findIndex(s => dimsOfSet(s)[2] > 1)) }],
    tip: "Where the LFO stands along its set's third side, for a set that has one",
    value: lfoV('posZ', { min: 0, max: 127, def: 0 }), gen: (c, r) => ({ k: 0, value: rnd(r, 128) }) },
  // (section 31: divisions short to long, then 1, 2, 3, 4, 8, 16 and 32 bars; the command's id is as it was)
  { id: 'lfo.sync', args: { k: 'int' }, label: 'LFO SYNC', short: 'SYNC', noIcon: 'a choice', requires: ['mod.lfo'], tip: 'FREE, or a note length or a number of bars at the tempo', value: lfoV('div', { choices: () => D.LFO_DIVS }), gen: (c, r) => ({ k: rnd(r, NL()), value: rnd(r, D.LFO_DIVS.length) }) },
  { id: 'lfo.depth', args: { k: 'int' }, label: 'LFO DEPTH', short: 'DEPTH', noIcon: 'a slider', requires: ['mod.lfo'], tip: 'How much of the LFO the routes get. A route to LFO AMOUNT moves it',
    value: lfoV('depth', { fmt: C.fmt.pct }), gen: (c, r) => ({ k: rnd(r, NL()), value: rnd(r, 101) }) },
  { id: 'lfo.glide', args: { k: 'int' }, label: 'LFO GLIDE', short: 'GLIDE', noIcon: 'a slider', requires: ['mod.lfo'],
    tip: 'How rounded the shape is. Of drawn steps and GLIDE S&H: how much of each step glides from the last',
    value: lfoV('glide', { fmt: C.fmt.pct }), gen: (c, r) => ({ k: 0, value: rnd(r, 101) }) },
  { id: 'lfo.step', place: ['tracks.@track.patch.lfo.$k.steps.$i', 'tracks.@track.kit.@pad.lfo.$k.steps.$i'], args: { i: 'int', k: 'int', value: 'int' }, label: 'A DRAWN STEP', noIcon: 'drawn', when: (c, a) => hasLfo(c, a) && a.i >= 0 && a.i < 32,
    tip: 'Draw the steps with the mouse or a finger',
    gen: (c, r) => ({ k: 0, i: rnd(r, 16), value: rnd(r, 201) - 100 }),
    run: (c, a) => { const st = stepsOf(lfoOf(c, a)); if (a.i >= st.length) return []; const v = Math.max(-100, Math.min(100, Math.round(a.value))), drawn = asDrawn(c, a); if (!drawn.length && Array.isArray(lfoOf(c, a).steps) && lfoOf(c, a).steps.length && st[a.i] === v) return []; st[a.i] = v; return drawn.concat([O.set(PP(c).concat('lfo', a.k, 'steps'), st)]); } },
  { id: 'lfo.steps', args: { k: 'int', n: 'int' }, label: (c, a) => (a.n === 32 ? '32' : '16') + ' STEPS', noIcon: 'its label', when: (c, a) => hasLfo(c, a) && (a.n === 16 || a.n === 32),
    on: (c, a) => stepsOf(lfoOf(c, a)).length === a.n, tip: (c, a) => 'Draw ' + (a.n === 32 ? 'thirty-two' : 'sixteen') + ' steps',
    gen: (c, r) => ({ k: 0, n: r() < 0.5 ? 16 : 32 }),
    run: (c, a) => { const st = stepsOf(lfoOf(c, a)), drawn = asDrawn(c, a); if (!drawn.length && st.length === a.n && (lfoOf(c, a).steps || []).length) return []; const out = Array.from({ length: a.n }, (_, i) => st[Math.floor(i * st.length / a.n)]); return drawn.concat([O.set(PP(c).concat('lfo', a.k, 'steps'), out)]); } },
  { id: 'lfo.rate', args: { k: 'int' }, label: 'LFO RATE', short: 'RATE', noIcon: 'a slider', requires: ['mod.lfo'], tip: 'Free rate, 0.02 Hz to 80 Hz', value: lfoV('rate'), gen: (c, r) => ({ k: rnd(r, NL()), value: rnd(r, 128) }) },
  { id: 'lfo.delay', args: { k: 'int' }, label: 'LFO DELAY', short: 'DELAY', noIcon: 'a slider', requires: ['mod.lfo'], tip: 'How long the LFO takes to come in, once it has begun', value: lfoV('delay', { max: 5000, step: 10, fmt: C.fmt.ms }), gen: (c, r) => ({ k: rnd(r, NL()), value: rnd(r, 5000) }) },
  { id: 'lfo.wait', args: { k: 'int' }, label: 'LFO WAIT', short: 'WAIT', noIcon: 'a slider', requires: ['mod.lfo'], tip: 'How long after the note the LFO begins', value: lfoV('wait', { min: 0, max: 5000, def: 0, step: 10, fmt: C.fmt.ms }), gen: (c, r) => ({ k: rnd(r, NL()), value: rnd(r, 5000) }) },
  { id: 'lfo.phase', args: { k: 'int' }, label: 'LFO PHASE', short: 'PHASE', noIcon: 'a slider', requires: ['mod.lfo'], tip: 'Where in its turn the LFO starts, in degrees', value: lfoV('phase', { min: 0, max: 360, def: 0 }), gen: (c, r) => ({ k: rnd(r, NL()), value: rnd(r, 361) }) },
  { id: 'lfo.skew', args: { k: 'int' }, label: 'LFO SKEW', short: 'SKEW', noIcon: 'a slider', requires: ['mod.lfo'], tip: "The middle of the turn, earlier or later. A square's width", value: lfoV('skew', { min: -100, max: 100, def: 0, fmt: C.fmt.signed }), gen: (c, r) => ({ k: rnd(r, NL()), value: rnd(r, 201) - 100 }) },
  // when it runs: NOTE from its start with each note; ONCE one turn a note; FREE each note goes on from where its voice was; SHARED one
  // for all the notes, that goes on between them (a drum's own LFO has no others to share with)
  { id: 'lfo.runs', args: { k: 'int', how: 'str' }, writes: ['tracks'], label: (c, a) => ({ note: 'START WITH EACH NOTE', once: 'ONE TURN A NOTE', free: 'RUN FREE', shared: 'ONE FOR ALL THE NOTES' })[/** @type {'note'} */ (a.how)] || 'WHEN THE LFO RUNS', noIcon: 'a choice',
    when: (c, a) => hasLfo(c, a) && !!RUNS[a.how] && !(c.drum && a.how === 'shared'), whyNot: (c, a) => !hasLfo(c, a) ? 'An LFO is 0 to 3' : c.drum ? 'A drum plays one note at a time' : 'Say note, once, free or shared', on: (c, a) => A.lfoRuns(lfoOf(c, a)) === a.how,
    tip: 'Whether the LFO starts with each note, turns once, runs free, or is one for all the notes', gen: (c, r) => ({ k: rnd(r, NL()), how: ['note', 'once', 'free'][rnd(r, 3)] }),
    run: (c, a) => changed(c, a, RUNS[a.how]) },
  // the points of a drawn shape. A shape that has steps, or is one of the others, is first made of points, as near as they come
  { id: 'lfo.point', args: { k: 'int', i: 'int', at: 'num?', level: 'num?', bend: 'num?' }, writes: ['tracks'], label: 'MOVE A POINT OF THE LFO', noIcon: 'drawn', when: (c, a) => !!pointsOf(c, a)[a.i], whyNot: (c, a) => noPoints(c, a),
    tip: "Move a point of the shape, or bend the line that leads to it: at is its place in the turn, 0 to 1000", gen: (c, r) => ({ k: 0, i: 0, level: rnd(r, 201) - 100, bend: rnd(r, 201) - 100 }), needs: () => ['lfo.shape', { k: 0, value: 0 }],
    run: (c, a) => { const l = pointsOf(c, a), q = l[a.i], from = l[a.i - 1]?.[0] ?? 0, to = l[a.i + 1]?.[0] ?? 1000; l[a.i] = [Math.round(clamp(a.at ?? q[0], from, to)), Math.round(clamp(a.level ?? q[1], -100, 100)), Math.round(clamp(a.bend ?? q[2], -100, 100))]; return changed(c, a, { shape: 11, pts: l }); } },
  { id: 'lfo.pointAdd', args: { k: 'int', at: 'num', level: 'num?' }, writes: ['tracks'], label: 'ADD A POINT TO THE LFO', noIcon: 'drawn', when: (c, a) => pointsOf(c, a).length > 0 && pointsOf(c, a).length < M.LFO_POINTS_MAX, whyNot: (c, a) => noPoints(c, a) || 'A shape has ' + M.LFO_POINTS_MAX + ' points at most',
    tip: 'Put a point on the shape, at a place in the turn, 0 to 1000', gen: (c, r) => ({ k: 0, at: rnd(r, 1001), level: rnd(r, 201) - 100 }), needs: () => ['lfo.shape', { k: 0, value: 0 }],
    run: (c, a) => { const l = pointsOf(c, a), at = Math.round(clamp(a.at, 0, 1000)), i = l.findIndex(q => q[0] > at), level = a.level ?? M.lfoPoints(l, at / 1000) * 100; l.splice(i < 0 ? l.length : i, 0, [at, Math.round(clamp(level, -100, 100)), 0]); return changed(c, a, { shape: 11, pts: l }); } },
  { id: 'lfo.pointRemove', args: { k: 'int', i: 'int' }, writes: ['tracks'], label: 'REMOVE A POINT OF THE LFO', icon: 'trash', when: (c, a) => pointsOf(c, a).length > 1 && !!pointsOf(c, a)[a.i], whyNot: (c, a) => noPoints(c, a) || 'The last point stays',
    tip: 'Take a point off the shape', gen: () => ({ k: 0, i: 0 }), needs: () => ['lfo.shape', { k: 0, value: 0 }],
    run: (c, a) => { const l = pointsOf(c, a); l.splice(a.i, 1); return changed(c, a, { shape: 11, pts: l }); } },
  { id: 'lfo.retrig', place: ['tracks.@track.patch.lfo.$k.retrig', 'tracks.@track.kit.@pad.lfo.$k.retrig'], toggles: true, args: { k: 'int' }, label: 'KEY SYNC', short: 'KEY', noIcon: 'its label', requires: ['mod.lfo'], on: (c, a) => !!O.get(c.s, PP(c).concat('lfo', a.k, 'retrig')), tip: 'Restart with each note', gen: (c, r) => ({ k: rnd(r, NL()) }), run: (c, a) => { const p = PP(c).concat('lfo', a.k, 'retrig'); return [O.set(p, O.get(c.s, p) ? 0 : 1)]; } },
  { id: 'lfo.uni', place: ['tracks.@track.patch.lfo.$k.uni', 'tracks.@track.kit.@pad.lfo.$k.uni'], toggles: true, args: { k: 'int' }, label: 'UNIPOLAR', short: 'UNI', noIcon: 'its label', requires: ['mod.lfo'], on: (c, a) => !!O.get(c.s, PP(c).concat('lfo', a.k, 'uni')), tip: 'Unipolar: 0 to 1 instead of -1 to 1', gen: (c, r) => ({ k: rnd(r, NL()) }), run: (c, a) => { const p = PP(c).concat('lfo', a.k, 'uni'); return [O.set(p, O.get(c.s, p) ? 0 : 1)]; } },
  { id: 'mod.src', args: { k: 'int' }, label: 'ROUTE SOURCE', noIcon: 'a choice', requires: ['mod.route'], tip: (c, a) => 'Route ' + (a.k + 1) + ' source', value: routeV('src', { choices: () => M.MOD_SRCS }), gen: (c, r) => ({ k: rnd(r, 6), value: rnd(r, M.MOD_SRCS.length) }) },
  { id: 'mod.group', args: { k: 'int', value: 'int' }, label: 'ROUTE DESTINATION GROUP', noIcon: 'a choice', requires: ['mod.route'], tip: (c, a) => 'Route ' + (a.k + 1) + ' destination group',
    gen: (c, r) => ({ k: rnd(r, 6), value: rnd(r, GROUPS().length) }), run: (c, a) => { const ds = groupDests(a.value); return ds.length ? [O.set(PP(c).concat('mod', a.k, 'dst'), ds[0])] : []; } },
  { id: 'mod.dst', place: ['tracks.@track.patch.mod.$k.dst', 'tracks.@track.kit.@pad.mod.$k.dst'], args: { k: 'int', value: 'str' }, label: 'ROUTE DESTINATION', noIcon: 'a choice', when: (c, a) => hasRoute(c, a) && !!(M.destOf && M.destOf(a.value)),
    tip: (c, a) => { const d = M.destOf && M.destOf(dstId((patchOf(c).mod || [])[a.k] || {})); return 'Route ' + (a.k + 1) + ' destination'; },
    gen: (c, r) => ({ k: rnd(r, 6), value: M.DESTS[1 + rnd(r, M.DESTS.length - 1)].id }), run: (c, a) => [O.set(PP(c).concat('mod', a.k, 'dst'), a.value)] },
  { id: 'mod.via', args: { k: 'int' }, label: 'ROUTE VIA', short: 'VIA', noIcon: 'a choice', requires: ['mod.route'], tip: (c, a) => 'Scale route ' + (a.k + 1) + ' by a second source, as the wheel scales vibrato',
    value: routeV('via', { choices: () => ['NO VIA'].concat(M.MOD_SRCS.slice(1)) }), gen: (c, r) => ({ k: rnd(r, 6), value: rnd(r, M.MOD_SRCS.length) }) },
  { id: 'mod.amt', args: { k: 'int' }, label: 'ROUTE AMOUNT', short: 'AMOUNT', noIcon: 'a slider', requires: ['mod.route'],
    tip: (c, a) => { const u = unitOf((patchOf(c).mod || [])[a.k]).unit; return 'Route amount, ' + ({ ct: 'in cents', st: 'in semitones', dB: 'in dB at the top of its source' }[u] || 'positive or negative'); },
    value: routeV('amt', { fmt: (/** @type {number} */ v) => C.fmt.signed(Math.round(v)) }), gen: (c, r) => ({ k: rnd(r, 6), value: rnd(r, 201) - 100 }) },
  { id: 'mod.add', args: { g: 'int' }, label: 'ADD A ROUTE', icon: 'plus', when: (c, a) => !!GROUPS()[a.g] && freeSlot(c) >= 0,
    tip: (c, a) => 'Add a route to ' + (GROUPS()[a.g] ? GROUPS()[a.g].name : ''), gen: (c, r) => ({ g: rnd(r, GROUPS().length) }),
    run: (c, a) => {
      const k = freeSlot(c), mod = patchOf(c).mod || [], P = PP(c).concat('mod');
      const r = { src: 2, dst: groupDests(a.g)[0] || 'OFF', amt: 0, via: 0 };
      return k < mod.length ? [O.set(P.concat(k), r)] : [O.insert(P, k, r)];
    } },
  // a route from a script (the SPL library cube's drive): a source to a destination by an amount; the route already
  // joining the two takes the amount, else the first free one. One op, one undo step
  // CLEAR: a zero removes only this pair.
  // ONE: the only route to that destination, whatever moved it before, and an amount of 0 takes it out. LFO: what its LFO is to be
  // where it has none, or was not used; it is turned up if it was at 0. A route to the VECTOR turns the VECTOR on
  // (an envelope stage of a sound that shapes its own notes moves nothing until the envelope is laid over it: os/core/envelope-kinds.js)
  { id: 'mod.wire', args: { src: 'int|str', dst: 'str', amt: 'num', one: 'bool?', clear: 'bool?', lfo: 'obj?', key: 'str?' }, writes: ['tracks', 'micro', 'tables'], label: 'WIRE A ROUTE', noIcon: 'a script', when: (c, a) => !wireIssue(c, a), whyNot: (c, a) => wireIssue(c, a),
    tip: 'A route from a script: a source, a destination and an amount, in a free slot',
    gen: (c, r) => ({ src: 'LFO ' + (1 + rnd(r, 2)), dst: M.DESTS[1 + rnd(r, M.DESTS.length - 1)].id, amt: rnd(r, 201) - 100 }),
    run: (c, a) => {
      // (KEY: a knob of the track's rack that has none of the twelve places yet. It takes one in the same step)
      if (a.key) { const r = /** @type {any} */ (window).S88Hosts.assignOps(c.s, c.t, a.key); if (r.error) return []; const next = O.applyAll(c.s, r.ops), dst = 'RACK ' + (r.slot + 1); return r.ops.concat(/** @type {any} */ (C.get('mod.wire')).run({ ...c, s: next, tr: next.tracks[c.t] }, { ...a, dst, key: undefined })); }
      const src = wireSrc(a.src), mod = patchOf(c).mod || [], have = mod.findIndex(m => !!m && (a.one || m.src === src) && dstId(m) === a.dst), k = have >= 0 ? have : freeSlot(c), P = PP(c).concat('mod');
      if ((a.one || a.clear) && !+a.amt) return have >= 0 ? [O.remove(P, have)] : [];
      const more = lfoReady(c, src, a.lfo).concat(!c.drum && (a.dst === 'VEC X' || a.dst === 'VEC Y') && +a.amt && !c.tr.vecOn ? [O.set(['tracks', c.t, 'vecOn'], 1)] : []).concat(+a.amt ? envReady(c, String(a.dst)) : []);
      const r = Object.assign({ via: 0 }, mod[k] || {}, { src, dst: a.dst, amt: Math.max(-100, Math.min(100, +a.amt)) });
      if (!patchOf(c).mod) return [O.set(P, /** @type {any} */ ([r])), ...more];
      return (k < mod.length ? O.equal(mod[k], r) ? [] : [O.set(P.concat(k), r)] : [O.insert(P, k, r)]).concat(more); } },
  // the cube of an operator swept: LFO 1 along X, 2 along Y, and 3 along Z where it has a Z. Again: all of them off
  { id: 'mod.sweep', args: { k: 'int' }, writes: ['tracks'], label: 'Sweep the wave cube', short: 'SWEEP', noIcon: 'its label', when: (c, a) => !!A.soundOp(c, a.k), whyNot: 'No operator there', on: (c, a) => swept(c, a.k | 0).some(Boolean),
    tip: 'Move through the cube by itself, each side at its own slow rate', gen: (c, r) => ({ k: rnd(r, 4) }),
    run: (c, a) => { const p = patchOf(c), k = a.k | 0, dst = AXES3.map(x => A.cubeDest(A.soundOp(c, k), k, x)), rest = (p.mod || []).filter(m => !m || !dst.includes(dstId(m))), P = PP(c); if (swept(c, k).some(Boolean)) return [O.set(P.concat('mod'), rest)];
      const op = /** @type {any} */ (A.soundOp(c, k)), q = op.inst && (op.inst.parts || []).find((/** @type {any} */ x) => x && x.kind === 'ddsp'), cube = !!q && (q.set || q.params || {}).coreA === 11, lfo = (p.lfo || []).slice();
      const dims = cube ? M.TABLE_ROM[(q.set || q.params).cubeIdx || 0]?.dims : op.type === 'TABLE' ? sets().find(s => s.name === op.table)?.dims : [2, 2, 1];
      const plan = (cube ? [[0, 22, 68], [1, 15, 58], [0, 9, 52]] : [[0, 22, 72], [1, 15, 42], [0, 9, 52]])
        .map(([shape, rate, amt], at) => ({ shape, rate, amt, at })).filter(({ at }) => !at || (dims?.[at] || 1) > 1);
      plan.forEach(({ shape, rate, at }) => { const was = lfo[at]; if (!was || was.rate == null || was.rate === 50) lfo[at] = M.lfo(Object.assign({ div: 0, retrig: 0, depth: 100 }, was || {}, { shape, rate })); });
      return [O.set(P.concat('lfo'), lfo), O.set(P.concat('mod'), rest.concat(plan.map(({ amt, at }) => ({ src: LFO_SRC[at], dst: dst[at], amt, via: 0 }))).slice(0, NR()))]; } },
  // some of an LFO's settings at once: a shape with its place, a point in its cube
  { id: 'lfo.put', args: { k: 'int', lfo: 'obj' }, writes: ['tracks'], label: (c, a) => 'LFO ' + ((a.k | 0) + 1), noIcon: 'a script', when: (c, a) => a.k >= 0 && a.k < NL() && !!a.lfo && c.tr.mode !== 4, whyNot: 'An LFO is 0 to 3', tip: 'Set several of an LFO\'s settings at once', gen: (c, r) => ({ k: rnd(r, NL()), lfo: { shape: rnd(r, 8), rate: rnd(r, 128) } }),
    run: (c, a) => { const list = (patchOf(c).lfo || []).slice(), was = list[a.k]; while (list.length <= a.k) list.push(M.lfo({ div: LFO_DIV })); const next = M.lfo(Object.assign({}, list[a.k], O.clone(a.lfo))); /* (a plain shape stands at its place in the cube) */ if (O.equal(was, next)) return []; if (was) return [O.set(PP(c).concat('lfo', a.k), next)]; list[a.k] = next; return [O.set(PP(c).concat('lfo'), list)]; } },
  { id: 'mod.remove', args: { k: 'int' }, label: 'REMOVE THE ROUTE', icon: 'trash', when: (c, a) => assigned((patchOf(c).mod || [])[a.k]), tip: (c, a) => 'Remove route ' + (a.k + 1),
    gen: (c, r) => { const mod = patchOf(c).mod || []; const ks = mod.map((m, k) => assigned(m) ? k : -1).filter(k => k >= 0); return { k: ks.length ? ks[rnd(r, ks.length)] : 0 }; },
    run: (c, a) => [O.set(PP(c).concat('mod', a.k), { src: 0, dst: 'OFF', amt: 0, via: 0 })] },
]);


// ======================================================================= MODULATE and AUTOMATE, from any control (section 15)
// A control bound to a command whose value is a destination says so (C.bind asks A.destFor): {id: a M.DESTS id, t: the
// track it belongs to}. A right-click on it: MODULATE (a route to it, from the first free LFO, a modest amount; MOD
// opens on it) and AUTOMATE (a lane for it in the track's pattern; NOTES opens on it). A cyan M marks a control that a
// route moves; its tooltip says which.
/** @type {Record<string, string>} */
const OPKEY = { sub: 'SUB', dens: 'DENSITY', pmod: 'PITCH MOD', level: 'LEVEL', fine: 'FINE', ratio: 'RATIO', hz: 'HZ', fb: 'FB', detune: 'DETUNE', pan: 'PAN', pw: 'PW', bend: 'BEND', pos: 'TABLE X', posY: 'TABLE Y', posZ: 'TABLE Z',
  start: 'SAMPLE START', vel: 'VELOCITY', vowel: 'VOWEL', cons: 'CONSONANTS', breath: 'BREATH', damp: 'DAMP', snap: 'SNAP' };
/** @type {Record<string, string>} */
const PATCHKEY = { cut: 'CUTOFF', res: 'RESONANCE', drive: 'DRIVE', fenv: 'ENV', keytrack: 'KEYTRACK', grit: 'GRIT', glide: 'GLIDE', width: 'WIDTH', accent: 'ACCENT', slop: 'SLOP', fshape: 'FILTER SHAPE',
  cut2: 'FILTER 2 CUTOFF', res2: 'FILTER 2 RESONANCE', fenv2: 'FILTER 2 ENV', fshape2: 'FILTER 2 SHAPE', push: 'FILTER 2 PUSH',
  level: 'PATCH LEVEL', age: 'AGE', bits: 'BITS', rate: 'RATE', crush: 'CRUSH' };
/** @type {Record<string, string>} */
const VOICEKEY = { 'voice.vowel': 'VOWEL', 'voice.cons': 'CONSONANTS', 'voice.breath': 'BREATH', 'voice.wavePos': 'TABLE Z' };
/** @type {Record<string, string>} */
const SPEECHKEY = { 'voice.rate': 'SPEECH RATE', 'voice.vib': 'SPEECH VIB' };
// the singing voice's (section 21): the patch's first VOICE operator's
/** @type {Record<string, string>} */
const SINGKEY = { 'voice.length': 'TRACT LENGTH', 'voice.rd': 'RD', 'voice.effort': 'EFFORT', 'voice.ring': 'RING', 'voice.open': 'OPEN', 'voice.tongue': 'TONGUE', 'voice.nasal': 'NASAL',
  'voice.growl': 'GROWL', 'voice.fry': 'FRY', 'voice.vibRate': 'VIB RATE', 'voice.vibDelay': 'VIB ONSET', 'voice.vibReg': 'VIB REGULARITY', 'voice.scoop': 'SCOOP', 'voice.overshoot': 'OVERSHOOT',
  'voice.diction': 'DICTION', 'voice.legato': 'LEGATO', 'voice.shape': 'SHAPE', 'voice.engine': 'ENGINE', 'voice.pull': 'VOWEL PULL', 'voice.inhale': 'BREATH SYNC', 'voice.whistle': 'WHISTLE',
  'voice.wharm': 'WHISTLE N', 'voice.just': 'PURE', 'voice.scatter': 'SCATTER', 'voice.spread': 'SPREAD', 'voice.blend': 'BLEND', 'voice.stage': 'STAGE' };
const OPN = 'ABCD';
/** @type {Record<string, string>} */
const LFOKEY = { pos: 'SHAPE', posY: 'Y', posZ: 'Z', rate: 'RATE', depth: 'AMOUNT', delay: 'DELAY', glide: 'GLIDE', skew: 'SKEW', phase: 'PHASE' };
/** @type {Record<string, string>} */
const VIDKEY = { 'vid.fader': 'FADER', 'vid.zoom': 'ZOOM', 'vid.x': 'X', 'vid.y': 'Y', 'vid.rotX': 'ROT X', 'vid.rotY': 'ROT Y', 'vid.rotZ': 'ROT Z', 'vid.speed': 'SPEED' };
/** the stage's settings (stage.js) @type {Record<string, string>} */
const STAGE = { 'stage.size': 'STAGE SIZE', 'stage.walls': 'STAGE WALLS', 'stage.ear': 'STAGE LISTENER', 'stage.mix': 'STAGE MIX', 'stage.level': 'STAGE LEVEL' };
const LETTERS = 'ABCDEFGHIJKLMNOP'; // (the buses, as a route names them)
/** @type {(cmd: string, a?: CommandArgs) => ModDest | null} */
A.destFor = (cmd, a = {}) => { // (the core asks it: C.bind, C.describe)
  if (!M.destOf || !M.song) return null;
  let id = null, t = a.t != null ? a.t : U.track;
  if (cmd === 'op.value' && OPKEY[a.key]) id = 'OP ' + OPN[a.k | 0] + ' ' + OPKEY[a.key];
  else if (cmd === 'env.value' && a.where === 'op') id = 'OP ' + OPN[a.k | 0] + ' ENV ' + String(a.key).toUpperCase();
  else if (cmd === 'env.value' && a.where === 'menv') id = 'MOD ENV ' + String(a.key).toUpperCase();
  else if (cmd === 'patch.value' && PATCHKEY[a.key]) id = PATCHKEY[a.key];
  else if (cmd === 'track.level' || cmd === 'track.pan') id = cmd === 'track.level' ? 'LEVEL' : 'PAN';
  else if (cmd === 'track.send') id = 'SEND ' + LETTERS[a.k | 0];
  else if (cmd === 'stage.depth') id = a.g != null ? `BUS ${LETTERS[a.g | 0]} DEPTH` : a.pad != null ? `PAD ${a.pad + 1} DEPTH` : 'DEPTH';
  else if (STAGE[cmd]) id = STAGE[cmd];
  else if (cmd === 'track.width') id = 'TRACK WIDTH';
  else if (cmd === 'insert.param' && a.g >= 0 && !a.slot && a.k >= 0 && a.k < 4) id = 'FX ' + LETTERS[a.g | 0] + ' P' + (a.k + 1); // (a bus's first effect: any track's route or lane moves it)
  else if ((cmd === 'insert.param' || cmd === 'insert.mix') && (a.g != null || a.pad != null)) return null;
  else if (cmd === 'insert.param' && a.k >= 0 && a.k < M.INSERT_CAPACITY) id = 'INSERT ' + ((a.slot | 0) + 1) + ' P' + (a.k + 1);
  else if (cmd === 'insert.mix') id = 'INSERT ' + ((a.slot | 0) + 1) + ' MIX';
  else if (cmd === 'lfo.pos') id = 'LFO ' + ((a.k | 0) + 1) + ' SHAPE'; // (a CUBE LFO's place in its set)
  else if (cmd.startsWith('lfo.') && LFOKEY[cmd.slice(4)]) id = 'LFO ' + ((a.k | 0) + 1) + ' ' + LFOKEY[cmd.slice(4)];
  else if (VOICEKEY[cmd]) { const k = (A.patch().ops || []).findIndex(o => o && o.type === 'VOICE'); if (k >= 0) id = 'OP ' + OPN[k] + ' ' + VOICEKEY[cmd]; }
  else if (SPEECHKEY[cmd]) id = SPEECHKEY[cmd];
  else if (SINGKEY[cmd]) id = SINGKEY[cmd];
  else if (VIDKEY[cmd]) id = 'VID ' + ((a.ch != null ? a.ch | 0 : ((window.S88App.vidSel && window.S88App.vidSel()) | 0)) + 1) + ' ' + VIDKEY[cmd]; // (the picture's: MODULATE from VID's controls, Paul's "same idea")
  return id && M.destOf(id) ? { id, t } : null;
};
/** the settings of a track, and of a drum's own strip, as a route names them @type {Record<string, string>} */
const OF_TRACK = { level: 'LEVEL', pan: 'PAN', depth: 'DEPTH', width: 'TRACK WIDTH' };
const OF_EQ = /** @type {Record<string, string>} */ ({ low: 'EQ LOW', mid: 'EQ MID', midF: 'EQ MID FREQ', high: 'EQ HIGH' });
/** the name a route has for the setting OWN of the sound P of track TR, or nothing. A setting that the engine would not move as things
 *  stand (an EQ that is off) has none
 *  @type {(own: string, p: any, tr: any, t: number) => string | undefined | false} */
const routeName = (own, p, tr, t) => {
  /** @type {(re: RegExp) => string[]} */
  const has = re => re.exec(own)?.slice(1) || [];
  const [op, opKey] = has(/^patch\.ops\.(\d)\.(\w+)$/), [env, step] = has(/^patch\.ops\.(\d)\.env\.([adsr])$/), [free] = has(/^patch\.menv\.([adsr])$/);
  const [control] = has(/^patch\.instrument\.controls\.(\w+)$/);
  if (control) {
    const binding = M.INSTRUMENTS[p?.instrument?.id]?.bindings[control];
    if (typeof binding !== 'string') return;
    const [at, field] = binding.split('.');
    if (at === 'patch') return PATCHKEY[field];
    if (at === 'rack') return 'RACK ' + (+field + 1);
    const key = OPKEY[field || at];
    return key && 'OP ' + (at === 'second' ? 'B ' : 'A ') + key;
  }
  const [speech] = has(/^patch\.speech\.(\w+)$/);
  if (speech) return SPEECHKEY['voice.' + speech];
  if (opKey && p?.ops?.[op]?.type === 'VOICE') {
    const key = ({len:'length',singRing:'ring',vsq:'pull'})[opKey] || opKey;
    const dst = SINGKEY['voice.' + key];
    if (dst) return dst;
  }
  if (opKey === 'coarse') return p?.ops?.[op]?.type === 'SAMPLE' && `OP ${OPN[+op]} COARSE`;
  if (opKey) return OPKEY[opKey] && `OP ${OPN[+op]} ${OPKEY[opKey]}`;
  if (step) return `OP ${OPN[+env]} ENV ${step.toUpperCase()}`;
  if (free) return `MOD ENV ${free.toUpperCase()}`;
  const [lfo, what] = has(/^patch\.lfo\.(\d)\.(\w+)$/), [key] = has(/^patch\.(\w+)$/), [knob] = has(/^patch\.rack\.(\d+)$/), [front] = has(/^host:(.+)$/);
  if (what) return /^pos[YZ]?$/.test(what) ? M.LFO_SHAPES[p?.lfo?.[lfo]?.shape] === 'CUBE' && `LFO ${+lfo + 1} ${LFOKEY[what]}` : LFOKEY[what] && `LFO ${+lfo + 1} ${LFOKEY[what]}`;
  if (key) return PATCHKEY[key];
  if (knob) return `RACK ${+knob + 1}`;
  if (front) {
    const H = /** @type {any} */ (window).S88Hosts, x = H?.at(M.song, t)?.kind === 'rack' && H.knob(M.song, t, front);
    const slot = x ? H.slotFor(M.song, t, front) : -1; return slot >= 0 && `RACK ${slot + 1}`;
  }
  const [slot, k] = has(/^inserts\.(\d+)\.p\.(\d+)$/), [mix] = has(/^inserts\.(\d+)\.mix$/), [send] = has(/^sends\.(\d)$/), [eq] = has(/^eq\.(\w+)$/);
  if (k) return !!A.inserts(tr)[+slot] && `INSERT ${+slot + 1} P${+k + 1}`;
  if (mix) return !!A.inserts(tr)[+mix] && `INSERT ${+mix + 1} MIX`;
  if (send) return +send < 3 && `SEND ${'ABC'[+send]}`;
  if (eq) return !!tr.eq && tr.eq.on !== 0 && OF_EQ[eq];
  return OF_TRACK[own];
};
/** the setting at a place in the song, as a route names it: a sound's, a drum's of a kit, an effect's, the track's own, a shared effect's.
 *  null: no route can move it. pad: the drum whose routes they are, or -1. DRUM and TRACK: whose routes, where the place does not say
 *  @type {(at: string, drum?: number, track?: number) => {id: string, t: number, pad: number} | null} */
A.destAt = (at, drum = U.pad, track = U.track) => {
  const place = String(at || ''), m = /^tracks\.(\d+)\.(.+)$/.exec(place), shared = /^buses\.(\d+)\.inserts\.0\.p\.([0-3])$/.exec(place);
  // (the stage's room, and where a bus stands on it: any track's route moves them)
  const stood = /^buses\.(\d+)\.(pan|depth)$/.exec(place), whole = STAGE[place] && !!M.song?.stage ? STAGE[place] : stood && A.stage.stands({ g: +stood[1] }) ? `BUS ${LETTERS[+stood[1]]} ${stood[2].toUpperCase()}` : '';
  // (the envelope of all the layers at once, which the page has one knob for: a sound's, or a drum's length)
  const all = m && /^env:([adsr])$/.exec(m[2])?.[1] || (place === 'pad.len' ? 'd' : '');
  const t = m ? +m[1] : shared || whole || all ? track : -1, tr = M.song?.tracks[t];
  if (!tr || tr.mode === 4 || (shared && !M.song.buses?.[+shared[1]]?.inserts?.[0])) return null;
  const kit = m && /^kit\.(\d+)\.(.+)$/.exec(m[2]), pad = kit ? +kit[1] : tr.mode === 3 ? drum : -1, p = pad >= 0 ? tr.kit?.[pad] : tr.patch;
  if (!p) return null;
  const [, strip, send] = kit && /^strip\.(?:(level|pan|depth)|sends\.(\d+))$/.exec(kit[2]) || [];
  const id = whole ? whole : all ? 'AMP ENV ' + all.toUpperCase() : shared ? `FX ${LETTERS[+shared[1]]} P${+shared[2] + 1}`
    : strip || send ? `PAD ${pad + 1} ${strip ? strip.toUpperCase() : 'SEND ' + LETTERS[+send]}`
    : m && routeName(kit ? 'patch.' + kit[2] : m[2], p, tr, t);
  // (a knob of a rack that nothing has moved yet takes one of its twelve places as it is joined: key says which knob)
  const key = m && !kit && id && String(id).startsWith('RACK ') && m[2].startsWith('host:') && /** @type {any} */ (window).S88Hosts.knob(M.song, t, m[2].slice(5));
  return id && M.destOf(id) ? { id, t, pad, ...(key && key.slot < 0 ? { key: key.key } : {}) } : null;
};
/** the ways of a wave cube, each a setting of its own: [{ axis, id, t, pad }]. AT: the layer's place, or its cube's
 *  @type {(at: string) => {axis: string, id: string, t: number, pad: number}[]} */
A.cubeDests = at => {
  const of = String(at).replace(/\.cube$/, ''), op = /** @type {any} */ (O.get(M.song, of.split('.'))), dims = sets().find(q => q.name === op?.table)?.dims || [8, 1, 1];
  return ['pos', 'posY', 'posZ'].flatMap((k, i) => {
    const to = (dims[i] || 1) > 1 ? A.destAt(of + '.' + k) : null;
    return to ? [{ axis: AXES3[i], ...to }] : [];
  });
};
/** where a route takes a setting that stands at BASE, as the engine does (Dests.cpp, destMove). X: the sum of what its sources say, 1 a
 *  route at its full amount @type {(id: string, base: number, x: number) => number} */
A.movedTo = (id, base, x) => {
  const d = M.destOf(id);
  if (!d || !x) return base;
  if (/^OP . LEVEL$/.test(id)) return base * Math.max(0, 1 + 2 * x);
  if (d.curve === 'log') return Math.max(1, base) * 2 ** (x * 8);
  return base + x * (d.max - d.min) * (d.min < 0 ? .5 : 1);
};
/** the routes that move ID in the sound P, and how far they can take it together, down and up. A wave goes both ways, unless it only
 *  goes up. So do Chance, the key and a bend; the rest go one way
 *  @type {(p: any, id: string) => {routes: Route[], lo: number, hi: number}} */
A.reachOf = (p, id) => {
  const routes = (p?.mod || []).filter((/** @type {any} */ r) => r && r.amt && r.src > 0 && dstId(r) === id);
  let lo = 0, hi = 0;
  for (const r of routes) {
    const i = LFO_SRC.indexOf(r.src), l = i >= 0 ? p.lfo?.[i] || {} : null, far = r.amt / 100 * (l ? (l.depth ?? 100) / 100 : 1);
    const both = l ? !l.uni : /^(RANDOM|KEY|BEND|GLOBAL LFO|LANE)$/.test(M.MOD_SRCS[r.src]);
    if (both || far < 0) lo -= Math.abs(far);
    if (both || far > 0) hi += Math.abs(far);
  }
  return { routes, lo, hi };
};
/** @type {Record<string, string>} */
const KEY_OF_DEST = Object.fromEntries(Object.entries(OPKEY).map(([k, v]) => [v, k]));
// a destination as a person reads it: an insert's parameter by the insert it is (INSERT 1 · BEATLAB · GRID),
// and a modelled operator's knob by its model's name (OP A BREATH, OP A HAMMER, OP A SLIDE)
/** @type {(id: string, t?: number | null, short?: boolean) => string} */
A.destLabel = (id, t, short) => {
  const ti = t != null ? t : U.track, tr = M.song && M.song.tracks[ti];
  const m = /^INSERT (\d+) (P(\d+)|MIX)$/.exec(id || '');
  if (m && tr) { const ins = A.inserts(tr)[+m[1] - 1]; if (ins) { const q = m[3] ? (D.insertParams(ins, M.song)[+m[3] - 1] || /** @type {Partial<ParamDef>} */ ({})).label : 'MIX'; return (short ? 'INS ' + m[1] : 'INSERT ' + m[1]) + ' · ' + ins.type + ' · ' + (q || 'P' + m[3]); } }
  const to = /^(SEND|PAD (\d+) SEND) ([A-P])$/.exec(id || ''), bus = to && M.song && (M.song.buses || [])[LETTERS.indexOf(to[3])];
  if (bus) return to[2] ? id.replace(/SEND .$/, short ? '' : 'SEND · ') + bus.name : (short ? 'TO ' : 'SEND · ') + bus.name;
  const fm = /^FX ([A-P]) P(\d)$/.exec(id || ''); // (a bus's first effect: by the bus and the setting's name)
  if (fm && M.song) { const b = (M.song.buses || [])[LETTERS.indexOf(fm[1])], x = b && (b.inserts || [])[0], q = x && x.type !== 'OFF' && (D.insertParams(x, M.song) || [])[+fm[2] - 1]; if (q && b) return b.name + ' · ' + q.label; }
  const sm = /^BUS ([A-P]) (PAN|DEPTH)$/.exec(id || ''), sb = sm && M.song?.buses?.[LETTERS.indexOf(sm[1])]; if (sm && sb) return sb.name + ' · ' + sm[2]; // (where a bus stands on the stage)
  const pm = /^PAD (\d) MUTE$/.exec(id || ''); // (a drum pad's mute: by the pad's name)
  if (pm && tr && tr.mode === 3) { const nm = A.padName(tr, +pm[1] - 1); return short ? nm + ' MUTE' : id + ' · ' + nm; }
  const patch = tr && patchOfT(ti);
  if (patch?.instrument) {
    const ui = /** @type {any} */ (window);
    const control = ui.S88InstrumentSpecs?.[patch.instrument.id]?.controls.find(
      (/** @type {{key:string}} */ c) => routeName('patch.instrument.controls.' + c.key, patch, tr, ti) === id);
    if (control) return ui.S88L10n.t(control.label);
  }
  const om = /^OP ([ABCD]) (.+)$/.exec(id || ''); // (a modelled kind's field: HAMMER, BREATH, SLIDE, LID instead of TABLE X/Y/Z)
  if (om && M.song && M.KINDS && M.kindFields) {
    const p = patchOfT(ti), op = p && p.ops && p.ops[OPN.indexOf(om[1])], fk = KEY_OF_DEST[om[2]];
    if (op && M.KINDS[op.type] && fk) { const q = M.kindFields(op).find(f => f[0] === fk); if (q) return (short ? om[1] + ' ' : 'OP ' + om[1] + ' ') + q[1]; }
  }
  return short && M.destShort ? M.destShort(id) : id;
};
/** @type {(t: number) => Patch | null} */
const patchOfT = t => { const tr = M.song.tracks[t]; return tr ? (tr.mode === 3 && tr.kit ? tr.kit[Math.min(U.pad, tr.kit.length - 1)] : tr.patch) : null; };
const PPt = (/** @type {number} */ t) => { const tr = M.song.tracks[t]; return tr.mode === 3 ? ['tracks', t, 'kit', Math.min(U.pad, (tr.kit || []).length - 1)] : ['tracks', t, 'patch']; };
const routesTo = (/** @type {ModDest} */ dest) => { const p = patchOfT(dest.t); return ((p && p.mod) || []).map(/** @returns {[Route, number]} */ (m, k) => [m, k]).filter(([m]) => assigned(m) && dstId(m) === dest.id && m.src > 0 && m.amt !== 0); };
A.routesTo = routesTo;
const LFO_SRCS = [2, 3, 12, 13]; // LFO 1 .. 4 in M.MOD_SRCS
const okDest = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!M.destOf(a.dst) && a.dst !== 'OFF' && !!c.s.tracks[a.t != null ? a.t : c.t];
const anyDest = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const ds = M.DESTS.filter(x => x.id !== 'OFF'); return { dst: ds[rnd(r, ds.length)].id, t: rnd(r, c.s.tracks.length) }; };
C.need('mod.dest', okDest, 'a destination that exists, on a track that does (dst, t)');
C.defs('global', [
  { id: 'mod.modulate', args: { dst: 'str', t: 'int', src: 'int?', stay: 'bool?' }, label: (c, a) => 'MODULATE ' + A.destLabel(a.dst, a.t) + '…', icon: 'pMod', when: (c, a) => okDest(c, a) && (patchOfT(a.t != null ? a.t : c.t) || /** @type {Partial<Patch>} */ ({})).mod != null,
    tip: (c, a) => 'Add an LFO route to ' + A.destLabel(a.dst, a.t) + ' and open MOD', gen: anyDest,
    run: (c, a) => {
      const t = a.t != null ? a.t : c.t; if (t !== U.track) A.selectTrack(t);
      const p = /** @type {Patch} */ (patchOfT(t)), mod = p.mod || [], used = new Set(mod.filter(assigned).map(m => m.src)), src = a.src != null && M.MOD_SRCS[a.src] ? a.src : LFO_SRCS.find(x => !used.has(x)) || 2; // (a source dragged onto a control: that one)
      const k = mod.findIndex(m => !assigned(m)), at = k >= 0 ? k : mod.length; if (at >= NR()) { Host.say('All ' + NR() + ' routes are in use'); return []; }
      const u = unitOf({ dst: a.dst }), amt = u.unit === 'ct' ? u.unshow(10) : 25; // (a pitch: 10 cents, a modest vibrato)
      const r = { src, dst: a.dst, amt, via: 0 }, P = PPt(t).concat('mod');
      Host.say(M.MOD_SRCS[src] + ' now moves ' + A.destLabel(a.dst, t) + ', route ' + (at + 1));
      if (!a.stay) Host.go('mod'); // (dragged: stay where the control is)
      return at < mod.length ? [O.set(P.concat(at), r)] : [O.insert(P, at, r)];
    } },
  { id: 'lane.automate', args: { dst: 'str', t: 'int' }, label: (c, a) => 'AUTOMATE ' + A.destLabel(a.dst, a.t), icon: 'pPattern', requires: ['mod.dest'],
    tip: (c, a) => 'Add a lane for ' + A.destLabel(a.dst, a.t) + ' and open NOTES', gen: anyDest,
    run: (c, a) => {
      const t = a.t != null ? a.t : c.t; if (t !== U.track) A.selectTrack(t);
      const tr = c.s.tracks[t], pi = tr.cur || 0, pat = tr.patterns[pi], j = pat.lanes.findIndex(l => l.dst === a.dst);
      Host.go('notes');
      if (j >= 0) { U.roll.lane = j; Host.say('Showing its lane'); return []; }
      if (pat.lanes.length >= 32) { Host.say('All 32 lanes are in use'); return []; }
      U.roll.lane = pat.lanes.length; Host.say('Added a lane for ' + A.destLabel(a.dst, t));
      return window.S88Edits.addLane(c.s, t, pi, a.dst);
    } },
]);
// what a surface reads of the routes and LFOs to draw them
A.modLo = { GROUPS, groupOf, groupDests, assigned, dstId, SRC_SHORT, GSHORT, NL, NR, stepsOf, divOf, unitOf };
})();
