// STELLATE 88 core: the genre slider commands (docs/GENRE-SLIDER.md). Moves the open song toward
// a target genre (or a mixture of two genres) layer by layer, with exact 0-identity, per-layer
// hold/release, one-undo-step drag merging, and full SPL access. No drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const L = window.S88L;
const U = window.S88State.U;
const C = window.S88C;
const Doc = window.S88Doc;
const O = window.S88Ops;
const S = window.S88Schema;
const E = window.S88Edits;
const A = window.S88App;
const GS = () => window.S88GenreSlider;
const clamp = Host.clamp;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);

/** @type {Song | null} The song at position 0 (restored bit-for-bit on return to 0). */
let anchor = null;
/** @type {Song | null} Last song object written by a slider command. */
let written = null;
let targetKey = '';
/** @type {any} */
let targetCache = null;

function fresh() {
  return { ...U.slider, position: 0, held: {}, crossings: {}, comparing: false,
    account: /** @type {GenreSliderAccountRow[]} */ ([]), summary: '' };
}

function ensureAnchor() {
  if (!anchor || M.song !== written) {
    anchor = O.clone(M.song);
    written = M.song;
    U.slider = fresh();
  }
  return anchor;
}

// Keep settings outside the score. The store retains the recorded forward operations even
// when a drag merges or SPL groups several commands into one step.
const snapshot = () => ({ anchor, settings: U.slider });
/** @typedef {ReturnType<typeof snapshot>} Snapshot */
/** @type {WeakMap<Op, { before: Snapshot, after: Snapshot }>} */
const edits = new WeakMap();

/** @param {Snapshot} state */
function restore(state) {
  anchor = state.anchor;
  U.slider = state.settings;
  written = M.song;
}

Doc.listeners.push((why, ops, recorded) => {
  if (why === 'undo' || why === 'redo') {
    const order = why === 'undo' ? recorded : recorded.slice().reverse();
    for (const op of order) {
      const edit = edits.get(op);
      if (!edit) continue;
      const comparing = U.slider.comparing;
      restore(why === 'undo' ? edit.before : edit.after);
      if (comparing !== U.slider.comparing) M.replaceSoon?.();
      return;
    }
  } else if (ops.length) {
    const edit = edits.get(ops[0]);
    if (edit) {
      if (recorded.length) edits.set(recorded[0], edit);
      restore(edit.after);
      return;
    }
  }
  if (why === 'engine' && !recorded.length) {
    written = M.song;
    return;
  }
  const before = snapshot();
  anchor = null;
  written = null;
  U.slider = fresh();
  if (before.settings.comparing) M.replaceSoon?.();
  if (before.anchor && recorded.length && why !== 'undo' && why !== 'redo') {
    edits.set(recorded[0], { before, after: snapshot() });
  }
});

/** @param {string | null | undefined} name */
function knownGenre(name) {
  const n = String(name || '').toUpperCase().trim();
  const band = L.band();
  if (!n || band.stub) return false;
  const g = band.genre(n);
  return !!g && !A.band.genreRec(n)?.study;
}

/** @param {string | null | undefined} id */
function knownLayer(id) {
  return !!GS()?.LAYER_IDS?.includes(/** @type {GenreSliderLayerId} */ (id));
}

/** Build or reuse the pure target descriptor for current state. */
function currentTarget() {
  const st = U.slider;
  const band = L.band();
  const gA = knownGenre(st.genre) ? String(st.genre).toUpperCase() : 'JAZZ';
  const gB = st.blendGenre && knownGenre(st.blendGenre) ? String(st.blendGenre).toUpperCase() : '';
  const mix = gB ? clamp(st.blendAmount | 0, 0, 100) : 0;
  const seed = clamp(st.seed | 0 || 1, 1, 9999);
  const key = [gA, gB, mix, seed].join('|');
  if (targetCache && targetKey === key) return targetCache;
  targetCache = GS().makeTarget({ M, band, S }, { genre: gA, blendGenre: gB, blendAmount: mix }, seed);
  targetKey = key;
  return targetCache;
}

/** Run the pure slider from the anchor song and return the result. */
/** @param {number} [pos] @param {Record<string, number>} [held] */
function compute(pos, held) {
  const st = U.slider;
  const band = L.band();
  const base = ensureAnchor();
  const p = pos == null ? clamp(st.position | 0, 0, 100) : clamp(pos | 0, 0, 100);
  const h = held || st.held || {};
  const seed = clamp(st.seed | 0 || 1, 1, 9999);
  const target = currentTarget();
  const res = GS().slide(base, target, { position: p, held: h, seed,
    crossings: st.crossings, deps: { M, band, S } });
  // a pattern written anew is no longer the music its clips were cut from (ui/os/doc/cells.js)
  res.song.tracks.forEach((/** @type {any} */ tr, /** @type {number} */ t) => tr.patterns.forEach((/** @type {any} */ q, /** @type {number} */ i) => {
    const was = base.tracks[t]?.patterns[i];
    if (!q.spans || !was || q.len === was.len && O.equal(q.notes, was.notes)) return;
    tr.patterns[i] = E.anew(q);
    if (q.len !== was.len) delete tr.patterns[i].spans;
  }));
  return res;
}

// Stage a command until dispatch succeeds. A settings-only change needs an undo marker
// even when the music is identical (for example, holding a lane at its current value).
/** @param {Partial<typeof U.slider>} patch @param {boolean} [keep] */
function change(patch, keep = false) {
  ensureAnchor();
  const before = snapshot();
  try {
    if (keep) anchor = O.clone(M.song);
    U.slider = { ...U.slider, ...patch };
    const res = compute();
    U.slider.account = res.account;
    U.slider.summary = res.summary;
    const same = O.equal(M.song, res.song);
    if (same && !keep && O.equal(before.settings, U.slider)) return [];
    const op = same ? O.set(['name'], M.song.name) : O.set([], res.song);
    edits.set(op, { before, after: snapshot() });
    if (!same || before.settings.comparing !== U.slider.comparing) M.replaceSoon?.();
    return [op];
  } finally {
    restore(before);
  }
}

/** Refresh the account display without editing the song (when at 0). */
function refreshAccount() {
  try {
    const res = compute();
    U.slider.account = res.account;
    U.slider.summary = res.summary;
  } catch (e) { /* band not loaded yet */ }
}

const pickGenre = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => {
  const gl = L.band().genres().filter((/** @type {any} */ g) => !A.band.genreRec(g.name)?.study);
  return gl.length ? gl[rnd(r, gl.length)].name : 'JAZZ';
};

C.defs('band', [
  {
    id: 'band.sliderTarget',
    args: { genre: 'str', blend: 'str?', mix: 'int?' },
    label: (c, a) => 'SLIDE TOWARD ' + String(a.genre || '').toUpperCase(),
    icon: 'star',
    when: (c, a) => knownGenre(a.genre) && (!a.blend || knownGenre(a.blend)) &&
      (a.mix == null || (a.mix >= 0 && a.mix <= 100)),
    whyNot: 'Choose a known band genre (and an optional second genre with mix 0 to 100)',
    tip: 'Set the target genre (and optional blend genre) for the genre slider',
    gen: (c, r) => ({ genre: pickGenre(c, r) }),
    run: (c, a) => {
      const blendGenre = (a.blend ?? U.slider.blendGenre).toUpperCase().trim();
      const blendAmount = blendGenre ? a.mix ?? (U.slider.blendAmount || 50) : 0;
      return change({ genre: a.genre.toUpperCase().trim(), blendGenre, blendAmount });
    },
  },
  {
    id: 'band.slider',
    args: { value: 'int' },
    label: (c, a) => 'GENRE SLIDER ' + clamp(a.value | 0, 0, 100) + '%',
    noIcon: 'a number',
    when: (c, a) => !L.band().stub && !!GS() && a.value >= 0 && a.value <= 100,
    whyNot: 'Give a slider position from 0 to 100',
    tip: 'Move the open song toward the target genre (0 is unchanged, 100 is wholly in the target)',
    gen: (c, r) => ({ value: [0, 25, 50, 75, 100][rnd(r, 5)] }),
    run: (c, a) => change({ position: a.value, comparing: false,
      held: a.value ? U.slider.held : {} }),
  },
  {
    id: 'band.sliderCross',
    args: { layer: 'str', value: 'int' },
    label: 'LAYER CROSSING',
    noIcon: 'a number',
    when: (c, a) => !L.band().stub && knownLayer(a.layer) && a.value >= 0 && a.value <= 100,
    whyNot: 'Name a layer and a crossing from 0 to 100',
    tip: 'Choose where this layer is halfway to the target',
    gen: (c, r) => ({ layer: 'feel', value: rnd(r, 101) }),
    run: (c, a) => change({ crossings: { ...U.slider.crossings, [a.layer]: a.value } }),
  },
  {
    id: 'band.sliderCompare',
    args: { on: 'bool?' },
    label: 'HEAR ORIGINAL',
    icon: 'play',
    on: () => U.slider.comparing,
    when: () => !L.band().stub,
    tip: 'Switch playback between the original and the slider at the next bar',
    gen: () => ({}),
    run: (c, a) => change({ comparing: a.on ?? !U.slider.comparing }),
  },
  {
    id: 'band.sliderLayer',
    args: { layer: 'str', value: 'int' },
    label: (c, a) => String(a.layer || 'LAYER').toUpperCase() + ' ' + clamp(a.value | 0, 0, 100) + '%',
    noIcon: 'a number',
    when: (c, a) => !L.band().stub && knownLayer(a.layer) && a.value >= 0 && a.value <= 100,
    whyNot: 'Name a slider layer (feel..formMix) and 0 to 100',
    tip: 'Set and hold one layer of the genre slider at its own position',
    gen: (c, r) => ({ layer: GS().LAYER_IDS[rnd(r, GS().LAYER_IDS.length)], value: rnd(r, 101) }),
    run: (c, a) => change({
      position: U.slider.position || (a.value ? 1 : 0),
      held: { ...U.slider.held, [a.layer]: a.value },
    }),
  },
  {
    id: 'band.sliderHold',
    args: { layer: 'str', on: 'bool?' },
    label: (c, a) => (a.on === false ? 'RELEASE ' : 'HOLD ') + String(a.layer || 'LAYER').toUpperCase(),
    icon: 'link',
    on: (c, a) => Object.prototype.hasOwnProperty.call(U.slider.held || {}, a.layer),
    when: (c, a) => !L.band().stub && knownLayer(a.layer),
    whyNot: 'Name a slider layer to hold or let go',
    tip: 'Hold a layer where it stands, or let it follow the main slider again',
    gen: (c, r) => ({ layer: GS().LAYER_IDS[rnd(r, GS().LAYER_IDS.length)], on: r() < 0.5 }),
    run: (c, a) => {
      ensureAnchor();
      const held = Object.assign({}, U.slider.held || {});
      const isHeld = Object.prototype.hasOwnProperty.call(held, a.layer);
      const want = a.on == null ? !isHeld : !!a.on;
      if (want) {
        const cur = GS().layerPositions(U.slider.position, held, U.slider.crossings);
        held[a.layer] = cur[/** @type {GenreSliderLayerId} */ (a.layer)];
      } else {
        delete held[a.layer];
      }
      return change({ held });
    },
  },
  {
    id: 'band.sliderSeed',
    args: { value: 'int' },
    label: 'SLIDER SEED',
    noIcon: 'a number',
    when: (c, a) => a.value >= 1 && a.value <= 9999,
    whyNot: 'Give a seed from 1 to 9999',
    tip: 'Set the seed for the genre slider (same song, target and seed give the same result)',
    gen: (c, r) => ({ value: 1 + rnd(r, 9999) }),
    run: (c, a) => change({ seed: a.value }),
  },
  {
    id: 'band.sliderReset',
    args: {},
    label: 'RESET SLIDER',
    icon: 'undo',
    when: () => !L.band().stub && !!GS(),
    tip: 'Return the slider to 0, release all held layers, and restore the original song bit-for-bit',
    gen: () => ({}),
    run: () => change(fresh()),
  },
  {
    id: 'band.sliderCommit',
    args: {},
    label: 'KEEP SLIDER RESULT',
    icon: 'save',
    when: () => !L.band().stub && !!GS(),
    tip: 'Keep the current slid song as the new starting point at 0',
    gen: () => ({}),
    run: () => change(fresh(), true),
  },
]);

// An imported song need not carry a band record. Estimate its starting genre once per
// original, so a change in tempo or instrumentation never moves the left endpoint.
const sources = new WeakMap();
A.slider = {
  source() {
    const song = ensureAnchor();
    if (!sources.has(song)) {
      const genre = song.band?.genre;
      sources.set(song, genre ? { name: genre, inferred: false } :
        M.band?.inferGenre(/** @type {any} */ (song)) ?? { name: song.name, inferred: false });
    }
    return sources.get(song);
  },
  monitor() {
    return U.slider.comparing ? anchor : null;
  },
  target: currentTarget,
  state() {
    ensureAnchor();
    const layers = GS().layerPositions(U.slider.position, U.slider.held, U.slider.crossings);
    if (!U.slider.account || !U.slider.account.length) refreshAccount();
    return {
      crossings: { ...U.slider.crossings },
      comparing: U.slider.comparing,
      genre: U.slider.genre,
      blendGenre: U.slider.blendGenre,
      blendAmount: U.slider.blendAmount,
      position: U.slider.position,
      seed: U.slider.seed,
      held: Object.assign({}, U.slider.held || {}),
      layers,
      account: U.slider.account || [],
      summary: U.slider.summary || '',
    };
  },
  original() {
    return O.clone(ensureAnchor());
  },
  preview(pos) {
    return compute(pos);
  },
  seal() {
    Doc.seal();
  },
};
M.monitorSong = A.slider.monitor;
})();
