// STELLATE 88: VISUAL TRANSFORMATION LANGUAGE ENGINE (docs/TRANSFORMS.md; ui/os/music/transforms.js).
// Grid evaluator, pure grid editors, lossless SPL round-trip, and built-in presets (including 4-part fugue).
// Pure: zero DOM, zero clock, deterministic seed. Defines window.S88Transforms (and module.exports in Node).
(function (root) {
'use strict';
const TT = root.S88TransformTiles || (typeof require === 'function' ? /** @type {any} */ (require)('./transform-tiles.js') : null);
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));

/** @typedef {{ r: number, c: number, tile: string, params?: Record<string, any>, down?: boolean, up?: boolean, bypass?: boolean, mute?: boolean }} TCell */
/** @typedef {{ id: string, name: string, about?: string, rows: number, cols: number, seed: number, live?: boolean, cells: TCell[] }} TProgram */

/** Deep-clone plain JSON-safe data. */
function clone(/** @type {any} */ v) { return JSON.parse(JSON.stringify(v)); }

/** Normalize a program object into canonical shape.
 * @param {any} raw @returns {TProgram} */
function normalize(raw) {
  const p = raw && typeof raw === 'object' ? raw : {};
  const rawCells = Array.isArray(p.cells) ? p.cells : [];
  let maxR = 0, maxC = 0;
  /** @type {Map<string, TCell>} */
  const byPos = new Map();
  for (const item of rawCells) {
    if (!item || typeof item !== 'object') continue;
    const r = Number(item.r), c = Number(item.c);
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= 8 || c < 0 || c >= 16) {
      throw new Error('Cell outside the grid');
    }
    if (byPos.has(r + ':' + c)) throw new Error('Two cells at the same position');
    const tile = typeof item.tile === 'string' ? item.tile : '';
    const cell = /** @type {TCell} */ ({ r, c, tile });
    if (item.params && typeof item.params === 'object' && Object.keys(item.params).length) {
      cell.params = clone(item.params);
    }
    if (item.down) cell.down = true;
    if (item.up) cell.up = true;
    if (item.bypass) cell.bypass = true;
    if (item.mute) cell.mute = true;
    byPos.set(r + ':' + c, cell);
    if (r > maxR) maxR = r;
    if (c > maxC) maxC = c;
  }
  const rows = clamp(Math.max(Math.round(Number(p.rows) || 1), maxR + 1), 1, 8);
  const cols = clamp(Math.max(Math.round(Number(p.cols) || 4), maxC + 1), 1, 16);
  const cells = [...byPos.values()].sort((a, b) => a.r - b.r || a.c - b.c);
  const out = /** @type {TProgram} */ ({
    id: String(p.id || 'custom'),
    name: String(p.name || 'Transform'),
    rows,
    cols,
    seed: Number.isFinite(Number(p.seed)) ? Math.round(Number(p.seed)) : 1,
    cells,
  });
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

function cellAt(/** @type {TProgram} */ prog, /** @type {number} */ r, /** @type {number} */ c) {
  return (prog.cells || []).find(x => x.r === r && x.c === c) || null;
}

function addTile(/** @type {TProgram} */ prog, /** @type {number} */ r, /** @type {number} */ c, /** @type {string} */ tileId, /** @type {Record<string, any>} */ params = {}, /** @type {{ down?: boolean, up?: boolean }} */ flags = {}) {
  const next = normalize(prog);
  const rr = clamp(Math.round(r), 0, 7), cc = clamp(Math.round(c), 0, 15);
  next.cells = next.cells.filter(x => !(x.r === rr && x.c === cc));
  const cell = /** @type {TCell} */ ({ r: rr, c: cc, tile: tileId });
  const merged = TT ? TT.defaultsOf(tileId, params) : { ...params };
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

function setTile(/** @type {TProgram} */ prog, /** @type {number} */ r, /** @type {number} */ c, /** @type {Record<string, any>} */ patch) {
  const next = normalize(prog);
  const cell = cellAt(next, r, c);
  if (!cell) return next;
  if (patch.bypass !== undefined) { if (patch.bypass) cell.bypass = true; else delete cell.bypass; }
  if (patch.mute !== undefined) { if (patch.mute) cell.mute = true; else delete cell.mute; }
  if (patch.down !== undefined) { if (patch.down) cell.down = true; else delete cell.down; }
  if (patch.down === false && cell.tile === 'split') cell.tile = '';
  if (patch.up !== undefined) { if (patch.up) cell.up = true; else delete cell.up; }
  if (patch.params && typeof patch.params === 'object') {
    const cur = TT ? TT.defaultsOf(cell.tile, cell.params || {}) : { ...(cell.params || {}) };
    const merged = { ...cur, ...patch.params };
    const stripped = stripDefaults(cell.tile, merged);
    if (Object.keys(stripped).length) cell.params = stripped; else delete cell.params;
  }
  if (patch.key !== undefined) {
    const cur = TT ? TT.defaultsOf(cell.tile, cell.params || {}) : { ...(cell.params || {}) };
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

function stripDefaults(/** @type {string} */ tileId, /** @type {Record<string, any>} */ params) {
  const def = TT ? TT.get(tileId) : null;
  if (!def) return { ...params };
  /** @type {Record<string, any>} */
  const out = {};
  for (const pr of def.params) {
    if (params[pr.key] !== undefined && params[pr.key] !== pr.def) out[pr.key] = params[pr.key];
  }
  return out;
}

// ========================================================================= Grid evaluator

/** Merge two optional note streams.
 * @param {any[] | null} a @param {any[] | null} b @returns {any[] | null} */
function mergeStreams(a, b) {
  if (a === null) return b === null ? null : TT.cloneNotes(b);
  if (b === null) return TT.cloneNotes(a);
  return TT.sortNotes(TT.cloneNotes(a).concat(TT.cloneNotes(b)));
}

/** Reject feedback before running any cell, including in an empty preview.
 * @param {TProgram} prog @param {Record<string, TProgram>} library */
function validate(prog, library) {
  const visiting = new Set(), done = new Set();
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
      if (!library[ref]) throw new Error('Unknown program ' + ref);
      visit(library[ref]);
    }
    visiting.delete(p.id);
    done.add(p.id);
  }
  visit(prog);
}

/** Evaluate a transformation grid program deterministically on input notes.
 * @param {any} rawProgram @param {any[]} inputNotes @param {any} [rawCtx]
 * @returns {{ notes: any[], rows: Record<number, any[]>, trace: any[][][], check: any, program: TProgram, empty?: boolean, keyInfo?: { key: number, scale: string, inferred: boolean } }} */
function run(rawProgram, inputNotes, rawCtx = {}) {
  const prog = normalize(rawProgram);
  const library = buildLibraryMap(rawCtx.library);
  validate(prog, library);
  const srcNotes = Array.isArray(inputNotes) ? TT.sortNotes(inputNotes) : [];
  /** @type {any[][][]} */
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
    runProgram: (/** @type {any} */ sub, /** @type {any[]} */ ns, /** @type {any} */ c) => run(sub, ns, c),
  };
  if (!baseCtx.drums && prog.cells.some(cell => cell.tile === 'counterpoint' && !cell.bypass && !cell.mute)) {
    baseCtx.csTemplate = TT.generateCountersubjectTemplate(srcNotes, baseCtx);
  }

  /** @type {Map<string, TCell>} */
  const cellMap = new Map(prog.cells.map(cell => [cell.r + ':' + cell.c, cell]));
  /** @type {(any[] | null)[]} */
  let h = Array.from({ length: prog.rows }, (_, r) => r === 0 ? TT.cloneNotes(srcNotes) : null);

  for (let c = 0; c < prog.cols; ++c) {
    /** @type {(any[] | null)[]} */
    const downBuf = Array.from({ length: prog.rows }, () => null);
    /** @type {(any[] | null)[]} */
    const out = Array.from({ length: prog.rows }, () => null);

    // Phase 1: top-down evaluation and downward branching within column c
    for (let r = 0; r < prog.rows; ++r) {
      const cell = cellMap.get(r + ':' + c) || null;
      const hIn = h[r];
      const dIn = downBuf[r];
      const inp = mergeStreams(hIn, dIn);
      if (inp === null) {
        out[r] = null;
        trace[r][c] = [];
        continue;
      }

      const cellSeed = ((baseCtx.seed * 73856093) ^ (r * 19349663) ^ (c * 83492791)) | 0;
      // Collect all currently sounding voices in OTHER rows (evaluated rows 0..r-1 from `out`, remaining from `h`)
      /** @type {any[]} */
      const against = [];
      for (let rr = 0; rr < prog.rows; ++rr) {
        if (rr === r) continue;
        const stream = rr < r ? out[rr] : h[rr];
        if (stream && stream.length) against.push(...stream);
      }

      const tileDef = cell && cell.tile ? TT.get(cell.tile) : null;
      if (cell && cell.tile === 'split') {
        if (!cell.bypass && r + 1 < prog.rows) {
          downBuf[r + 1] = mergeStreams(downBuf[r + 1], inp);
        }
        out[r] = cell.mute ? [] : TT.cloneNotes(inp);
      } else if (cell && tileDef) {
        if (cell.mute) {
          out[r] = [];
        } else if (cell.bypass) {
          out[r] = TT.cloneNotes(inp);
        } else {
          const params = TT.defaultsOf(cell.tile, cell.params || {});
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
          downBuf[r + 1] = mergeStreams(downBuf[r + 1], out[r]);
        }
      } else {
        // Wire passthrough (empty cell or unknown tile)
        out[r] = cell && cell.mute ? [] : TT.cloneNotes(inp);
        if (cell && cell.down && !cell.mute && r + 1 < prog.rows) {
          downBuf[r + 1] = mergeStreams(downBuf[r + 1], out[r]);
        }
      }
      if ((out[r]?.length || 0) > 16384) throw new Error('Transform is too large');
      trace[r][c] = TT.cloneNotes(out[r] || []);
    }

    // Phase 2: bottom-up upward joins within column c
    for (let r = prog.rows - 1; r >= 1; --r) {
      const cell = cellMap.get(r + ':' + c) || null;
      if (cell && cell.up && out[r] !== null) {
        const target = cellMap.get((r - 1) + ':' + c) || null;
        const merged = mergeStreams(out[r - 1], out[r]);
        if (target && target.tile === 'join' && !target.bypass && !target.mute) {
          const params = TT.defaultsOf('join', target.params || {});
          out[r - 1] = TT.get('join').run(merged || [], params, baseCtx);
        } else {
          out[r - 1] = merged;
        }
        trace[r - 1][c] = TT.cloneNotes(out[r - 1] || []);
        out[r] = null;
      }
    }

    h = out;
  }

  /** @type {Record<number, any[]>} */
  const rowsOut = {};
  /** @type {any[]} */
  const combined = [];
  for (let r = 0; r < prog.rows; ++r) {
    if (h[r] !== null) {
      rowsOut[r] = TT.cleanVoiceNotes(/** @type {any[]} */ (h[r]));
      combined.push(...rowsOut[r]);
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

function buildLibraryMap(/** @type {any} */ extra) {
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

function splVal(/** @type {any} */ v) {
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
 * @param {any} raw @returns {string} */
function toSpl(raw) {
  const prog = normalize(raw);
  const byPos = new Map(prog.cells.map(c => [c.r + ':' + c.c, c]));
  const lines = [];
  lines.push('# @title ' + prog.name.replace(/[\r\n]+/g, ' '));
  if (prog.about) lines.push('# @about ' + prog.about.replace(/[\r\n]+/g, ' '));
  lines.push('use "transforms"');
  lines.push('');
  const meta = /** @type {Record<string, any>} */ ({ id: prog.id, rows: prog.rows, cols: prog.cols, seed: prog.seed });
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
        /** @type {Record<string, any>} */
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
    const ch = text[i];
    if (inStr) {
      clean += ch;
      if (ch === '\\' && i + 1 < text.length) { clean += text[++i]; continue; }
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

  const ws = () => { while (pos < clean.length && /\s/.test(clean[pos])) pos++; };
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
        const e = clean[pos++];
        out += e === 'n' ? '\n' : e === 't' ? '\t' : e === 'r' ? '\r' : e;
      } else out += clean[pos++];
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

  /** @returns {any} */
  const parseValue = () => {
    const ch = peek();
    if (ch === '"') return parseString();
    if (ch === '[') {
      expect('[');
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
      /** @type {Record<string, any>} */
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
      const args = [];
      while (peek() !== ')') {
        args.push(parseValue());
        if (peek() === ',') pos++;
      }
      expect(')');
      if (id === 'tile') {
        const cell = /** @type {any} */ ({ tile: String(args[0] || '') });
        if (args[1] && typeof args[1] === 'object' && Object.keys(args[1]).length) cell.params = args[1];
        if (args[2] && typeof args[2] === 'object') Object.assign(cell, args[2]);
        return cell;
      }
      if (id === 'wire') {
        return { tile: '', ...(args[0] && typeof args[0] === 'object' ? args[0] : {}) };
      }
      if (id === 'transform_grid') {
        const name = String(args[0] || (titleMatch ? titleMatch[1].trim() : 'Transform'));
        const gridRows = Array.isArray(args[1]) ? args[1] : [];
        const opts = args[2] && typeof args[2] === 'object' ? args[2] : {};
        /** @type {TCell[]} */
        const cells = [];
        let maxC = 0;
        gridRows.forEach((/** @type {any} */ row, /** @type {number} */ r) => {
          if (!Array.isArray(row)) return;
          if (row.length > maxC) maxC = row.length;
          row.forEach((/** @type {any} */ item, /** @type {number} */ c) => {
            if (!item || typeof item !== 'object') return;
            cells.push({ r, c, ...item });
          });
        });
        return normalize({
          id: opts.id || 'custom',
          name,
          about: opts.about || (aboutMatch ? aboutMatch[1].trim() : undefined),
          rows: opts.rows || Math.max(1, gridRows.length),
          cols: opts.cols || Math.max(4, maxC),
          seed: opts.seed ?? 1,
          live: opts.live,
          cells,
        });
      }
      throw new Error('Unknown transform call: ' + id);
    }
    throw new Error('Unexpected token: ' + id);
  };

  const parsed = parseValue();
  return normalize(parsed);
}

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
  validate(/** @type {TProgram} */ prog, /** @type {any} */ library) {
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
