// STELLATE 88: VISUAL TRANSFORMATION LANGUAGE ENGINE (docs/TRANSFORMS.md; ui/os/music/transforms.js).
// Grid evaluator, pure grid editors, lossless SPL round-trip, and built-in presets (including 4-part fugue).
// Pure: zero DOM, zero clock, deterministic seed. Defines window.S88Transforms (and module.exports in Node).
(function (/** @type {typeof globalThis} */ root) {
'use strict';

/** @param {unknown} v @returns {v is S88TransformTilesApi} */
function isTilesApi(v) {
  return typeof v === 'object' && v !== null && 'LIST' in v && 'get' in v && 'checkVoices' in v;
}

/** @returns {S88TransformTilesApi} */
function loadTiles() {
  if (root.S88TransformTiles) return root.S88TransformTiles;
  if (typeof require === 'function') {
    const mod = require('./transform-tiles.js');
    if (isTilesApi(mod)) return mod;
  }
  throw new Error('S88TransformTiles is required before S88Transforms');
}

const TT = loadTiles();
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));

/** @typedef {TransformCell} TCell */
/** @typedef {TransformProgram} TProgram */
/** @typedef {null | boolean | number | string | SplValue[] | { [k: string]: SplValue }} SplValue */

/** Deep-clone plain JSON-safe data.
 * @template T @param {T} v @returns {T} */
function clone(v) { return JSON.parse(JSON.stringify(v)); }

/** @param {unknown} v @returns {v is object} */
function isObj(v) { return typeof v === 'object' && v !== null && !Array.isArray(v); }

/** @param {unknown} v @returns {v is TransformParamValue} */
function isParamValue(v) {
  return typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean';
}

/** @param {unknown} raw @returns {TransformParams} */
function copyParams(raw) {
  /** @type {TransformParams} */
  const out = {};
  if (!isObj(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (isParamValue(v)) out[k] = v;
  }
  return out;
}

/** Normalize a program object into canonical shape.
 * @param {unknown} raw @returns {TProgram} */
function normalize(raw) {
  /** @type {Partial<Record<'id'|'name'|'about'|'rows'|'cols'|'seed'|'live'|'cells', unknown>>} */
  const p = isObj(raw) ? raw : {};
  const rawCells = Array.isArray(p.cells) ? p.cells : [];
  let maxR = 0, maxC = 0;
  /** @type {Map<string, TCell>} */
  const byPos = new Map();
  for (const item of rawCells) {
    if (!isObj(item)) continue;
    /** @type {Partial<Record<'r'|'c'|'tile'|'params'|'down'|'up'|'bypass'|'mute', unknown>>} */
    const rec = item;
    const r = Number(rec.r), c = Number(rec.c);
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= 8 || c < 0 || c >= 16) {
      throw new Error('Cell outside the grid');
    }
    if (byPos.has(r + ':' + c)) throw new Error('Two cells at the same position');
    const tile = typeof rec.tile === 'string' ? rec.tile : '';
    /** @type {TCell} */
    const cell = { r, c, tile };
    const params = copyParams(rec.params);
    if (Object.keys(params).length) cell.params = params;
    if (rec.down) cell.down = true;
    if (rec.up) cell.up = true;
    if (rec.bypass) cell.bypass = true;
    if (rec.mute) cell.mute = true;
    byPos.set(r + ':' + c, cell);
    if (r > maxR) maxR = r;
    if (c > maxC) maxC = c;
  }
  const rows = clamp(Math.max(Math.round(Number(p.rows) || 1), maxR + 1), 1, 8);
  const cols = clamp(Math.max(Math.round(Number(p.cols) || 4), maxC + 1), 1, 16);
  const cells = [...byPos.values()].sort((a, b) => a.r - b.r || a.c - b.c);
  /** @type {TProgram} */
  const out = {
    id: String(p.id || 'custom'),
    name: String(p.name || 'Transform'),
    rows,
    cols,
    seed: Number.isFinite(Number(p.seed)) ? Math.round(Number(p.seed)) : 1,
    cells,
  };
  if (p.about) out.about = String(p.about);
  if (p.live != null) out.live = !!p.live;
  return out;
}

/** Create an empty grid program. */
function empty(/** @type {string} */ name = 'New transform', /** @type {number} */ rows = 2, /** @type {number} */ cols = 4) {
  return normalize({ id: 'custom-' + Math.abs(hashStr(name)), name, rows, cols, seed: 1, live: true, cells: [] });
}

function hashStr(/** @type {string} */ s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; ++i) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h | 0;
}

// ========================================================================= Pure grid editors

function cellAt(/** @type {Partial<TProgram>} */ prog, /** @type {number} */ r, /** @type {number} */ c) {
  return (prog.cells || []).find(x => x.r === r && x.c === c) || null;
}

function addTile(/** @type {TProgram} */ prog, /** @type {number} */ r, /** @type {number} */ c, /** @type {string} */ tileId, /** @type {TransformParams} */ params = {}, /** @type {{ down?: boolean, up?: boolean }} */ flags = {}) {
  const next = normalize(prog);
  const rr = clamp(Math.round(r), 0, 7), cc = clamp(Math.round(c), 0, 15);
  next.cells = next.cells.filter(x => !(x.r === rr && x.c === cc));
  /** @type {TCell} */
  const cell = { r: rr, c: cc, tile: tileId };
  const merged = TT.defaultsOf(tileId, params);
  const stripped = stripDefaults(tileId, merged);
  if (Object.keys(stripped).length) cell.params = stripped;
  if (flags.down || tileId === 'split') cell.down = true;
  if (flags.up) cell.up = true;
  next.cells.push(cell);
  next.rows = Math.max(next.rows, rr + 1 + (cell.down ? 1 : 0));
  next.cols = Math.max(next.cols, cc + 1);
  return normalize(next);
}

function moveTile(/** @type {TProgram} */ prog, /** @type {number} */ r, /** @type {number} */ c, /** @type {number} */ toR, /** @type {number} */ toC) {
  const next = normalize(prog);
  const src = cellAt(next, r, c);
  if (!src) return next;
  const rr = clamp(Math.round(toR), 0, 7), cc = clamp(Math.round(toC), 0, 15);
  const dst = cellAt(next, rr, cc);
  next.cells = next.cells.filter(x => !(x.r === r && x.c === c) && !(x.r === rr && x.c === cc));
  next.cells.push({ ...src, r: rr, c: cc });
  if (dst) next.cells.push({ ...dst, r, c });
  return normalize(next);
}

function removeTile(/** @type {TProgram} */ prog, /** @type {number} */ r, /** @type {number} */ c) {
  const next = normalize(prog);
  next.cells = next.cells.filter(x => !(x.r === r && x.c === c));
  return normalize(next);
}

function setTile(/** @type {TProgram} */ prog, /** @type {number} */ r, /** @type {number} */ c, /** @type {TransformCellPatch} */ patch) {
  const next = normalize(prog);
  const cell = cellAt(next, r, c);
  if (!cell) return next;
  if (patch.bypass !== undefined) { if (patch.bypass) cell.bypass = true; else delete cell.bypass; }
  if (patch.mute !== undefined) { if (patch.mute) cell.mute = true; else delete cell.mute; }
  if (patch.down !== undefined) { if (patch.down) cell.down = true; else delete cell.down; }
  if (patch.down === false && cell.tile === 'split') cell.tile = '';
  if (patch.up !== undefined) { if (patch.up) cell.up = true; else delete cell.up; }
  if (patch.params && typeof patch.params === 'object') {
    const cur = TT.defaultsOf(cell.tile, cell.params || {});
    const merged = { ...cur, ...patch.params };
    const stripped = stripDefaults(cell.tile, merged);
    if (Object.keys(stripped).length) cell.params = stripped; else delete cell.params;
  }
  if (patch.key !== undefined && patch.value !== undefined) {
    const cur = TT.defaultsOf(cell.tile, cell.params || {});
    cur[patch.key] = patch.value;
    const stripped = stripDefaults(cell.tile, cur);
    if (Object.keys(stripped).length) cell.params = stripped; else delete cell.params;
  }
  if (cell.down) next.rows = Math.max(next.rows, r + 2);
  return normalize(next);
}

function toggleBranch(/** @type {TProgram} */ prog, /** @type {number} */ r, /** @type {number} */ c, /** @type {boolean | undefined} */ on = undefined) {
  const next = normalize(prog);
  let cell = cellAt(next, r, c);
  if (!cell && on === false) return next;
  if (!cell) {
    cell = { r, c, tile: 'split', down: true };
    next.cells.push(cell);
  } else {
    const val = on !== undefined ? !!on : !cell.down;
    if (val) cell.down = true;
    else {
      delete cell.down;
      if (cell.tile === 'split') cell.tile = '';
    }
  }
  if (cell.down) next.rows = Math.max(next.rows, r + 2);
  return normalize(next);
}

function toggleJoin(/** @type {TProgram} */ prog, /** @type {number} */ r, /** @type {number} */ c, /** @type {boolean | undefined} */ on = undefined) {
  if (r < 1) return normalize(prog);
  const next = normalize(prog);
  let cell = cellAt(next, r, c);
  if (!cell && on === false) return next;
  if (!cell) {
    cell = { r, c, tile: '', up: true };
    next.cells.push(cell);
  } else {
    const val = on !== undefined ? !!on : !cell.up;
    if (val) cell.up = true; else delete cell.up;
  }
  return normalize(next);
}

function stripDefaults(/** @type {string} */ tileId, /** @type {TransformParams} */ params) {
  const def = TT.get(tileId);
  if (!def) return { ...params };
  /** @type {TransformParams} */
  const out = {};
  for (const pr of def.params) {
    const val = params[pr.key];
    if (val !== undefined && val !== pr.def) out[pr.key] = val;
  }
  return out;
}

// ========================================================================= Grid evaluator

/** Merge two optional note streams.
 * @param {TransformNote[] | null} a @param {TransformNote[] | null} b @returns {TransformNote[] | null} */
function mergeStreams(a, b) {
  if (a === null) return b === null ? null : TT.cloneNotes(b);
  if (b === null) return TT.cloneNotes(a);
  return TT.sortNotes(TT.cloneNotes(a).concat(TT.cloneNotes(b)));
}

/** Reject feedback before running any cell, including in an empty preview.
 * @param {TProgram} prog @param {Record<string, TProgram>} library */
function validate(prog, library) {
  /** @type {Set<string>} */
  const visiting = new Set();
  /** @type {Set<string>} */
  const done = new Set();
  function visit(/** @type {TProgram} */ p) {
    if (visiting.has(p.id)) throw new Error('Program cycle at ' + p.id);
    if (done.has(p.id)) return;
    visiting.add(p.id);
    for (const cell of p.cells) {
      if (cell.tile && !TT.get(cell.tile)) throw new Error('Unknown tile ' + cell.tile);
      if (cell.r === 7 && (cell.down || cell.tile === 'split')) {
        throw new Error('No row below this branch');
      }
      if (cell.up) {
        if (cell.r === 0) throw new Error('No row above this join');
        const above = cellAt(p, cell.r - 1, cell.c);
        if (above?.down || above?.tile === 'split') throw new Error('Branch cycle in column ' + cell.c);
      }
      if (cell.tile !== 'program' || cell.bypass || cell.mute) continue;
      const ref = String(cell.params?.ref || '').trim();
      if (!ref) continue;
      if (visiting.has(ref)) throw new Error('Program cycle at ' + ref);
      const target = library[ref];
      if (!target) throw new Error('Unknown program ' + ref);
      visit(target);
    }
    visiting.delete(p.id);
    done.add(p.id);
  }
  visit(prog);
}

/** Evaluate a transformation grid program deterministically on input notes.
 * @param {unknown} rawProgram @param {readonly Note[]} inputNotes @param {TransformCtxInput} [rawCtx]
 * @returns {TransformRunResult} */
function run(rawProgram, inputNotes, rawCtx = {}) {
  const prog = normalize(rawProgram);
  const library = buildLibraryMap(rawCtx.library);
  validate(prog, library);
  const normalizedIn = Array.isArray(inputNotes)
    ? inputNotes.map(n => ({ ...n, l: n.l ?? 1 }))
    : [];
  const srcNotes = TT.sortNotes(normalizedIn);
  /** @type {TransformNote[][][]} */
  const trace = Array.from({ length: prog.rows }, () => Array.from({ length: prog.cols }, () => []));
  if (!srcNotes.length) {
    return {
      notes: [],
      rows: {},
      trace,
      check: { ok: true, issues: [], stats: { voices: 0, parallel: 0, dissonance: 0, crossing: 0, range: 0 } },
      program: prog,
      empty: true,
    };
  }

  const infer = prog.cells.some(c => !c.bypass && !c.mute &&
    (c.tile === 'answer' || c.tile === 'counterpoint'));
  const keyInfo = rawCtx.drums || !infer
    ? { key: Number(rawCtx.key || 0), scale: String(rawCtx.scale || 'MAJOR'), inferred: false }
    : TT.inferSubjectKey(srcNotes, Number(rawCtx.key || 0), String(rawCtx.scale || 'MAJOR'));

  /** @type {TransformCtx} */
  const baseCtx = {
    key: keyInfo.key,
    scale: keyInfo.scale,
    chords: Array.isArray(rawCtx.chords) ? rawCtx.chords : [],
    barSteps: Number(rawCtx.barSteps || 16),
    beatSteps: Number(rawCtx.beatSteps || 4),
    bars: Number(rawCtx.bars || 4),
    drums: !!rawCtx.drums,
    seed: Number(rawCtx.seed ?? prog.seed ?? 1),
    subject: TT.cloneNotes(srcNotes),
    csTemplate: null,
    against: [],
    secondary: [],
    library,
    chordAt: rawCtx.chordAt,
    depth: Number(rawCtx.depth || 0),
    runProgram: (sub, ns, c) => run(sub, ns, c),
  };
  if (!baseCtx.drums && prog.cells.some(cell => cell.tile === 'counterpoint' && !cell.bypass && !cell.mute)) {
    baseCtx.csTemplate = TT.generateCountersubjectTemplate(srcNotes, baseCtx);
  }

  /** @type {Map<string, TCell>} */
  const cellMap = new Map(prog.cells.map(cell => [cell.r + ':' + cell.c, cell]));
  /** @type {(TransformNote[] | null)[]} */
  let h = Array.from({ length: prog.rows }, (_, r) => r === 0 ? TT.cloneNotes(srcNotes) : null);

  for (let c = 0; c < prog.cols; ++c) {
    /** @type {(TransformNote[] | null)[]} */
    const downBuf = Array.from({ length: prog.rows }, () => null);
    /** @type {(TransformNote[] | null)[]} */
    const out = Array.from({ length: prog.rows }, () => null);

    // Phase 1: top-down evaluation and downward branching within column c
    for (let r = 0; r < prog.rows; ++r) {
      const cell = cellMap.get(r + ':' + c) || null;
      const hIn = h[r] ?? null;
      const dIn = downBuf[r] ?? null;
      const inp = mergeStreams(hIn, dIn);
      const traceRow = trace[r];
      if (inp === null) {
        out[r] = null;
        if (traceRow) traceRow[c] = [];
        continue;
      }

      const cellSeed = ((baseCtx.seed * 73856093) ^ (r * 19349663) ^ (c * 83492791)) | 0;
      // Collect all currently sounding voices in OTHER rows (evaluated rows 0..r-1 from `out`, remaining from `h`)
      /** @type {TransformNote[]} */
      const against = [];
      for (let rr = 0; rr < prog.rows; ++rr) {
        if (rr === r) continue;
        const stream = rr < r ? (out[rr] ?? null) : (h[rr] ?? null);
        if (stream && stream.length) against.push(...stream);
      }

      const tileDef = cell && cell.tile ? TT.get(cell.tile) : null;
      if (cell && cell.tile === 'split') {
        if (!cell.bypass && r + 1 < prog.rows) {
          downBuf[r + 1] = mergeStreams(downBuf[r + 1] ?? null, inp);
        }
        out[r] = cell.mute ? [] : TT.cloneNotes(inp);
      } else if (cell && tileDef) {
        if (cell.mute) {
          out[r] = [];
        } else if (cell.bypass) {
          out[r] = TT.cloneNotes(inp);
        } else {
          const params = TT.defaultsOf(cell.tile, cell.params || {});
          /** @type {TransformCtx} */
          const cellCtx = {
            ...baseCtx,
            seed: cellSeed,
            against,
            secondary: (hIn !== null && dIn !== null) ? TT.cloneNotes(dIn) : [],
          };
          const primaryIn = (cell.tile === 'rhythmMap' && hIn !== null && dIn !== null) ? TT.cloneNotes(hIn) : inp;
          out[r] = tileDef.run(primaryIn, params, cellCtx);
        }
        if (cell.down && !cell.mute && r + 1 < prog.rows) {
          downBuf[r + 1] = mergeStreams(downBuf[r + 1] ?? null, out[r] ?? null);
        }
      } else {
        // Wire passthrough (empty cell or unknown tile)
        out[r] = cell && cell.mute ? [] : TT.cloneNotes(inp);
        if (cell && cell.down && !cell.mute && r + 1 < prog.rows) {
          downBuf[r + 1] = mergeStreams(downBuf[r + 1] ?? null, out[r] ?? null);
        }
      }
      const curOut = out[r];
      if ((curOut?.length || 0) > 16384) throw new Error('Transform is too large');
      if (traceRow) traceRow[c] = TT.cloneNotes(curOut || []);
    }

    // Phase 2: bottom-up upward joins within column c
    for (let r = prog.rows - 1; r >= 1; --r) {
      const cell = cellMap.get(r + ':' + c) || null;
      const curOut = out[r] ?? null;
      if (cell && cell.up && curOut !== null) {
        const target = cellMap.get((r - 1) + ':' + c) || null;
        const merged = mergeStreams(out[r - 1] ?? null, curOut);
        const joinTile = TT.get('join');
        if (target && target.tile === 'join' && !target.bypass && !target.mute && joinTile) {
          const params = TT.defaultsOf('join', target.params || {});
          out[r - 1] = joinTile.run(merged || [], params, baseCtx);
        } else {
          out[r - 1] = merged;
        }
        const upTrace = trace[r - 1];
        if (upTrace) upTrace[c] = TT.cloneNotes(out[r - 1] || []);
        out[r] = null;
      }
    }

    h = out;
  }

  /** @type {Record<number, TransformNote[]>} */
  const rowsOut = {};
  /** @type {TransformNote[]} */
  const combined = [];
  for (let r = 0; r < prog.rows; ++r) {
    const rowNotes = h[r];
    if (rowNotes != null) {
      const cleaned = TT.cleanVoiceNotes(rowNotes);
      rowsOut[r] = cleaned;
      combined.push(...cleaned);
    }
  }
  const notes = TT.cleanVoiceNotes(combined);
  const check = TT.checkVoices(notes, baseCtx);
  return { notes, rows: rowsOut, trace, check, program: prog, keyInfo };
}

// ========================================================================= Built-in Presets (ordinary tiles only)

/** @type {TProgram[]} */
const PRESETS = [
  normalize({
    id: 'fugue-4',
    name: 'Fugue, four voices',
    about: 'Four-voice exposition: Soprano subject, Alto tonal answer with invertible countersubject, Tenor subject, Bass tonal answer, and authentic cadence',
    rows: 4,
    cols: 6,
    seed: 1,
    live: true,
    cells: [
      // Soprano starts the subject and carries the first countersubject.
      { r: 0, c: 0, tile: 'voice', params: { voice: 1, range: 'soprano' }, down: true },
      { r: 0, c: 3, tile: 'counterpoint', params: { style: 'countersubject', voice: 1, range: 'soprano' } },
      { r: 0, c: 4, tile: 'counterpoint', params: { style: 'free', voice: 1, range: 'soprano' } },
      { r: 0, c: 5, tile: 'codetta', params: { target: 'cadence' } },
      // Alto answers after one subject, then accompanies the tenor.
      { r: 1, c: 0, tile: 'shift', params: { subject: 1 }, down: true },
      { r: 1, c: 1, tile: 'answer', params: { mode: 'tonal', interval: 'fourth' } },
      { r: 1, c: 2, tile: 'voice', params: { voice: 2, range: 'alto' } },
      { r: 1, c: 3, tile: 'counterpoint', params: { style: 'countersubject', voice: 2, range: 'alto' } },
      { r: 1, c: 4, tile: 'counterpoint', params: { style: 'free', voice: 2, range: 'alto' } },
      { r: 1, c: 5, tile: 'codetta', params: { target: 'cadence' } },
      // Tenor brings the subject back in the home key.
      { r: 2, c: 0, tile: 'shift', params: { subject: 1 }, down: true },
      { r: 2, c: 1, tile: 'voice', params: { voice: 3, range: 'tenor' } },
      { r: 2, c: 3, tile: 'counterpoint', params: { style: 'countersubject', voice: 3, range: 'tenor' } },
      { r: 2, c: 5, tile: 'codetta', params: { target: 'cadence' } },
      // Bass answers the tenor.
      { r: 3, c: 0, tile: 'shift', params: { subject: 1 } },
      { r: 3, c: 1, tile: 'answer', params: { mode: 'tonal', interval: 'fourth' } },
      { r: 3, c: 2, tile: 'voice', params: { voice: 4, range: 'bass' } },
      { r: 3, c: 5, tile: 'codetta', params: { target: 'cadence' } },
    ],
  }),
  normalize({
    id: 'canon',
    name: 'Canon',
    about: 'Two-voice strict canon entering one bar later a fifth below',
    rows: 2,
    cols: 4,
    seed: 1,
    live: true,
    cells: [
      { r: 0, c: 0, tile: 'voice', params: { voice: 1, range: 'soprano' }, down: true },
      { r: 1, c: 0, tile: 'shift', params: { bars: 1 } },
      { r: 1, c: 1, tile: 'transpose', params: { mode: 'semitone', amount: -7 } },
      { r: 1, c: 2, tile: 'voice', params: { voice: 2, range: 'free' } },
    ],
  }),
  normalize({
    id: 'round',
    name: 'Round',
    about: 'Three-voice perpetual round with staggered entries',
    rows: 3,
    cols: 4,
    seed: 1,
    live: true,
    cells: [
      { r: 0, c: 0, tile: 'repeat', params: { times: 3 }, down: true },
      { r: 0, c: 1, tile: 'voice', params: { voice: 1, range: 'soprano' } },
      { r: 1, c: 0, tile: 'shift', params: { bars: 1 }, down: true },
      { r: 1, c: 1, tile: 'voice', params: { voice: 2, range: 'alto' } },
      { r: 2, c: 0, tile: 'shift', params: { bars: 1 } },
      { r: 2, c: 1, tile: 'voice', params: { voice: 3, range: 'tenor' } },
    ],
  }),
  normalize({
    id: 'variations',
    name: 'Theme and variations',
    about: 'Original theme followed by ornamented, inverted, and diminished variations',
    rows: 4,
    cols: 5,
    seed: 1,
    live: true,
    cells: [
      { r: 0, c: 0, tile: 'split', down: true },
      { r: 0, c: 4, tile: 'join' },
      { r: 1, c: 0, tile: 'shift', params: { bars: 2 }, down: true },
      { r: 1, c: 1, tile: 'ornament', params: { style: 'passing' } },
      { r: 1, c: 4, tile: '', up: true },
      { r: 2, c: 0, tile: 'shift', params: { bars: 2 }, down: true },
      { r: 2, c: 1, tile: 'invert', params: { mode: 'diatonic', axis: 'first' } },
      { r: 2, c: 3, tile: '', up: true },
      { r: 3, c: 0, tile: 'shift', params: { bars: 2 } },
      { r: 3, c: 1, tile: 'diminish', params: { factor: 0.5, tile: 1 } },
      { r: 3, c: 2, tile: '', up: true },
    ],
  }),
  normalize({
    id: 'call-answer',
    name: 'Call and answer',
    about: 'Original phrase answered by an inverted reply after a two-bar shift',
    rows: 2,
    cols: 4,
    seed: 1,
    live: true,
    cells: [
      { r: 0, c: 0, tile: 'split', down: true },
      { r: 0, c: 3, tile: 'join' },
      { r: 1, c: 0, tile: 'shift', params: { bars: 2 } },
      { r: 1, c: 1, tile: 'answer', params: { mode: 'tonal', interval: 'fifth' } },
      { r: 1, c: 2, tile: 'dynamics', params: { shape: 'dim', low: 64, high: 98 } },
      { r: 1, c: 3, tile: '', up: true },
    ],
  }),
  normalize({
    id: 'drum-fill',
    name: 'Drum fill',
    about: 'Groove repeats three bars, then thins and plays a rising drum fill on bar four',
    rows: 2,
    cols: 5,
    seed: 1,
    live: true,
    cells: [
      { r: 0, c: 0, tile: 'repeat', params: { times: 4 }, down: true },
      { r: 0, c: 1, tile: 'onBar', params: { from: 1, to: 3 } },
      { r: 0, c: 4, tile: 'join' },
      { r: 1, c: 1, tile: 'onBar', params: { from: 4, to: 4 } },
      { r: 1, c: 2, tile: 'thin', params: { mode: 'dropWeak' } },
      { r: 1, c: 3, tile: 'fill', params: { mode: 'roll', beats: 2, density: 4 } },
      { r: 1, c: 4, tile: '', up: true },
    ],
  }),
  normalize({
    id: 'walking-bass',
    name: 'Walking bass',
    about: 'Smooth quarter-note walking bass line in bass register with light swing',
    rows: 1,
    cols: 3,
    seed: 1,
    live: true,
    cells: [
      { r: 0, c: 0, tile: 'bass', params: { style: 'walking', low: 40, high: 58 } },
      { r: 0, c: 1, tile: 'swing', params: { amount: 25, grid: 4 } },
      { r: 0, c: 2, tile: 'voice', params: { voice: 4, range: 'bass' } },
    ],
  }),
];

/** @param {readonly TProgram[] | Record<string, TProgram> | undefined} extra @returns {Record<string, TProgram>} */
function buildLibraryMap(extra) {
  /** @type {Record<string, TProgram>} */
  const map = Object.create(null);
  for (const p of PRESETS) map[p.id] = p;
  if (Array.isArray(extra)) {
    for (const p of extra) if (p && p.id) map[p.id] = normalize(p);
  } else if (extra && typeof extra === 'object') {
    for (const [k, v] of Object.entries(extra)) if (v) map[k] = normalize(v);
  }
  return map;
}

function preset(/** @type {string} */ id) {
  const found = PRESETS.find(p => p.id === id || p.name.toLowerCase() === String(id || '').toLowerCase());
  return found ? clone(found) : null;
}

// ========================================================================= SPL Round-Trip Serializer & Parser

const SPL_RESERVED = new Set([
  'let', 'repeat', 'as', 'end', 'if', 'elif', 'else', 'say', 'fail', 'and', 'or', 'not',
  'true', 'false', 'song', 'for', 'in', 'while', 'break', 'continue', 'def', 'return',
  'use', 'none', 'here', 'export', 'min', 'max', 'step', 'range', 'round', 'filter',
  'map', 'join', 'split', 'reverse', 'sort', 'slice', 'fill', 'seed', 'len', 'keys',
]);

function splKey(/** @type {string} */ k) {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(k) && !SPL_RESERVED.has(k) ? k : JSON.stringify(k);
}

/** @param {unknown} v @returns {string} */
function splVal(v) {
  if (v === null || v === undefined) return 'none';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '0';
  if (typeof v === 'string') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(splVal).join(', ') + ']';
  if (typeof v === 'object') {
    const entries = Object.entries(v).filter(([, val]) => val !== undefined);
    return '{' + entries.map(([k, val]) => splKey(k) + ': ' + splVal(val)).join(', ') + '}';
  }
  return 'none';
}

/** Serialize a transform program into readable, editable, round-trippable SPL.
 * @param {unknown} raw @returns {string} */
function toSpl(raw) {
  const prog = normalize(raw);
  const byPos = new Map(prog.cells.map(c => [c.r + ':' + c.c, c]));
  const lines = [];
  lines.push('# @title ' + prog.name.replace(/[\r\n]+/g, ' '));
  if (prog.about) lines.push('# @about ' + prog.about.replace(/[\r\n]+/g, ' '));
  lines.push('use "transforms"');
  lines.push('');
  /** @type {{ id: string, rows: number, cols: number, seed: number, live?: boolean | number, about?: string }} */
  const meta = { id: prog.id, rows: prog.rows, cols: prog.cols, seed: prog.seed };
  if (prog.live !== undefined) meta.live = prog.live;
  if (prog.about) meta.about = prog.about;
  lines.push('let program = transform_grid(' + JSON.stringify(prog.name) + ', [');
  for (let r = 0; r < prog.rows; ++r) {
    /** @type {string[]} */
    const rowExprs = [];
    for (let c = 0; c < prog.cols; ++c) {
      const cell = byPos.get(r + ':' + c);
      if (!cell) {
        rowExprs.push('none');
      } else {
        /** @type {{ down?: boolean, up?: boolean, bypass?: boolean, mute?: boolean }} */
        const flags = {};
        if (cell.down) flags.down = true;
        if (cell.up) flags.up = true;
        if (cell.bypass) flags.bypass = true;
        if (cell.mute) flags.mute = true;
        const hasFlags = Object.keys(flags).length > 0;
        const params = cell.params && Object.keys(cell.params).length ? cell.params : null;
        if (!cell.tile) {
          rowExprs.push('wire(' + splVal(flags) + ')');
        } else if (params && hasFlags) {
          rowExprs.push('tile(' + JSON.stringify(cell.tile) + ', ' + splVal(params) + ', ' + splVal(flags) + ')');
        } else if (params) {
          rowExprs.push('tile(' + JSON.stringify(cell.tile) + ', ' + splVal(params) + ')');
        } else if (hasFlags) {
          rowExprs.push('tile(' + JSON.stringify(cell.tile) + ', {}, ' + splVal(flags) + ')');
        } else {
          rowExprs.push('tile(' + JSON.stringify(cell.tile) + ')');
        }
      }
    }
    // Trim trailing `none` slots for readability while keeping row order
    while (rowExprs.length && rowExprs[rowExprs.length - 1] === 'none') rowExprs.pop();
    lines.push('  [' + rowExprs.join(', ') + '],');
  }
  lines.push('], ' + splVal(meta) + ')');
  return lines.join('\n') + '\n';
}

/** Lightweight recursive-descent parser for SPL transform literals & transform_grid(...) expressions.
 * Handles comments, none/true/false, numbers, strings, lists, maps, tile(...), wire(...), transform_grid(...). */
function fromSpl(/** @type {string} */ src) {
  const text = String(src || '');
  // Extract @title / @about headers if present
  const titleMatch = text.match(/^\s*#\s*@title\s+(.+)$/m);
  const aboutMatch = text.match(/^\s*#\s*@about\s+(.+)$/m);

  // Strip comments (outside strings)
  let clean = '';
  let inStr = false;
  for (let i = 0; i < text.length; ++i) {
    const ch = text[i] || '';
    if (inStr) {
      clean += ch;
      if (ch === '\\' && i + 1 < text.length) { clean += text[++i] || ''; continue; }
      if (ch === '"') inStr = false;
    } else if (ch === '"') {
      inStr = true;
      clean += ch;
    } else if (ch === '#') {
      while (i < text.length && text[i] !== '\n') ++i;
      clean += '\n';
    } else {
      clean += ch;
    }
  }

  // Locate `transform_grid(` or top-level `{`
  const gridIdx = clean.indexOf('transform_grid(');
  const objIdx = clean.indexOf('{');
  let pos = gridIdx >= 0 ? gridIdx : objIdx;
  if (pos < 0) throw new Error('No transform_grid(...) or program map found in SPL');

  const ws = () => {
    while (pos < clean.length) {
      const ch = clean[pos];
      if (!ch || !/\s/.test(ch)) break;
      pos++;
    }
  };
  const peek = () => { ws(); return clean[pos] || ''; };
  const expect = (/** @type {string} */ ch) => { ws(); if (clean[pos] !== ch) throw new Error('Expected ' + ch + ' at ' + pos); pos++; };

  const parseIdent = () => {
    ws();
    const m = clean.slice(pos).match(/^[A-Za-z_][A-Za-z0-9_]*/);
    if (!m) throw new Error('Expected identifier at ' + pos);
    pos += m[0].length;
    return m[0];
  };

  const parseString = () => {
    expect('"');
    let out = '';
    while (pos < clean.length && clean[pos] !== '"') {
      if (clean[pos] === '\\') {
        pos++;
        const e = clean[pos++] || '';
        out += e === 'n' ? '\n' : e === 't' ? '\t' : e === 'r' ? '\r' : e;
      } else out += clean[pos++] || '';
    }
    expect('"');
    return out;
  };

  const parseNumber = () => {
    ws();
    const m = clean.slice(pos).match(/^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/);
    if (!m) throw new Error('Expected number at ' + pos);
    pos += m[0].length;
    return Number(m[0]);
  };

  /** @returns {SplValue} */
  const parseValue = () => {
    const ch = peek();
    if (ch === '"') return parseString();
    if (ch === '[') {
      expect('[');
      /** @type {SplValue[]} */
      const arr = [];
      while (peek() !== ']') {
        arr.push(parseValue());
        if (peek() === ',') pos++;
      }
      expect(']');
      return arr;
    }
    if (ch === '{') {
      expect('{');
      /** @type {{ [k: string]: SplValue }} */
      const obj = {};
      while (peek() !== '}') {
        const k = peek() === '"' ? parseString() : parseIdent();
        expect(':');
        obj[k] = parseValue();
        if (peek() === ',') pos++;
      }
      expect('}');
      return obj;
    }
    if (ch === '-' || (ch >= '0' && ch <= '9') || ch === '.') return parseNumber();
    const id = parseIdent();
    if (id === 'true') return true;
    if (id === 'false') return false;
    if (id === 'none' || id === 'null') return null;
    if (peek() === '(') {
      expect('(');
      /** @type {SplValue[]} */
      const args = [];
      while (peek() !== ')') {
        args.push(parseValue());
        if (peek() === ',') pos++;
      }
      expect(')');
      if (id === 'tile') {
        /** @type {{ [k: string]: SplValue }} */
        const cell = { tile: String(args[0] || '') };
        const pArg = args[1];
        if (pArg && typeof pArg === 'object' && !Array.isArray(pArg) && Object.keys(pArg).length) {
          cell.params = pArg;
        }
        const fArg = args[2];
        if (fArg && typeof fArg === 'object' && !Array.isArray(fArg)) {
          Object.assign(cell, fArg);
        }
        return cell;
      }
      if (id === 'wire') {
        const fArg = args[0];
        return { tile: '', ...(fArg && typeof fArg === 'object' && !Array.isArray(fArg) ? fArg : {}) };
      }
      if (id === 'transform_grid') {
        const name = String(args[0] || (titleMatch && titleMatch[1] ? titleMatch[1].trim() : 'Transform'));
        const gridRows = Array.isArray(args[1]) ? args[1] : [];
        const rawOpts = args[2];
        /** @type {{ [k: string]: SplValue }} */
        const opts = rawOpts && typeof rawOpts === 'object' && !Array.isArray(rawOpts) ? rawOpts : {};
        /** @type {{ [k: string]: SplValue }[]} */
        const cells = [];
        let maxC = 0;
        gridRows.forEach((row, r) => {
          if (!Array.isArray(row)) return;
          if (row.length > maxC) maxC = row.length;
          row.forEach((item, c) => {
            if (!item || typeof item !== 'object' || Array.isArray(item)) return;
            cells.push({ r, c, ...item });
          });
        });
        /** @type {{ [k: string]: SplValue }} */
        const out = {
          id: opts.id || 'custom',
          name,
          rows: opts.rows || Math.max(1, gridRows.length),
          cols: opts.cols || Math.max(4, maxC),
          seed: opts.seed ?? 1,
          cells,
        };
        const about = opts.about || (aboutMatch && aboutMatch[1] ? aboutMatch[1].trim() : null);
        if (about != null) out.about = about;
        if (opts.live !== undefined) out.live = opts.live;
        return out;
      }
      throw new Error('Unknown transform call: ' + id);
    }
    throw new Error('Unexpected token: ' + id);
  };

  const parsed = parseValue();
  return normalize(parsed);
}

/** @type {S88TransformsApi} */
const api = {
  PRESETS,
  preset,
  normalize,
  empty,
  cellAt,
  addTile,
  moveTile,
  removeTile,
  setTile,
  toggleBranch,
  toggleJoin,
  run,
  validate(prog, library) {
    validate(normalize(prog), buildLibraryMap(library));
  },
  toSpl,
  fromSpl,
  checkVoices: TT.checkVoices,
  tiles: TT,
};

root.S88Transforms = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
