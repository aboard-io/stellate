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
const A = window.S88App;
const GS = () => window.S88GenreSlider;
const clamp = Host.clamp;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);

/** @type {Song | null} The song at position 0 (restored bit-for-bit on return to 0). */
let anchor = null;
/** @type {Song | null} Last song object written by a slider command. */
let written = null;
/** @type {boolean} True while a slider command's own dispatch is in flight. */
let applying = false;
/** @type {string} Target cache key for the current target descriptor. */
let targetKey = '';
/** @type {any} Cached target descriptor built from current target spec + seed. */
let targetCache = null;

/** Ensure the slider has an anchor matching the current open song session. */
function ensureAnchor() {
  if (!anchor || (M.song !== written && M.song !== anchor)) {
    anchor = O.clone(M.song);
    written = M.song;
  }
  return anchor;
}

// External song loads or non-slider edits start a fresh anchor at position 0.
Doc.listeners.push(why => {
  if (applying) {
    written = M.song;
    applying = false;
    return;
  }
  if (why === 'undo' || why === 'redo') {
    if (anchor && O.equal(M.song, anchor)) {
      written = M.song;
      U.slider.position = 0;
      U.slider.held = {};
      U.slider.account = [];
      U.slider.summary = '';
    }
    return;
  }
  if (why === 'load' || M.song !== written) {
    anchor = O.clone(M.song);
    written = M.song;
    U.slider.position = 0;
    U.slider.held = {};
    U.slider.account = [];
    U.slider.summary = '';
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
  return GS().slide(base, target, { position: p, held: h, seed, deps: { M, band, S } });
}

/** Apply the slider result to the open song as a single undoable Op[]. */
function applyNow() {
  const res = compute();
  U.slider.account = res.account;
  U.slider.summary = res.summary;
  const next = S.migrate(res.song);
  if (S.validate(next).length) return [];
  if (O.equal(M.song, next)) {
    written = M.song;
    return [];
  }
  applying = true;
  if (M.replaceSoon) M.replaceSoon();
  return [O.set([], next)];
}

/** Whether any layer is currently non-zero. */
function isActive() {
  if ((U.slider.position | 0) > 0) return true;
  return Object.values(U.slider.held || {}).some(v => (v | 0) > 0);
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
      ensureAnchor();
      U.slider.genre = String(a.genre).toUpperCase().trim();
      if (a.blend !== undefined) U.slider.blendGenre = String(a.blend || '').toUpperCase().trim();
      if (a.mix !== undefined) U.slider.blendAmount = clamp(a.mix | 0, 0, 100);
      else if (a.blend) U.slider.blendAmount = U.slider.blendAmount || 50;
      else if (a.blend === '') U.slider.blendAmount = 0;
      targetKey = '';
      if (isActive()) return applyNow();
      refreshAccount();
      return [];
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
    run: (c, a) => {
      ensureAnchor();
      U.slider.position = clamp(a.value | 0, 0, 100);
      return applyNow();
    },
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
    run: (c, a) => {
      ensureAnchor();
      U.slider.held = Object.assign({}, U.slider.held || {}, { [a.layer]: clamp(a.value | 0, 0, 100) });
      return applyNow();
    },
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
        const cur = GS().layerPositions(U.slider.position, held);
        held[a.layer] = cur[/** @type {GenreSliderLayerId} */ (a.layer)];
      } else {
        delete held[a.layer];
      }
      U.slider.held = held;
      return applyNow();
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
    run: (c, a) => {
      ensureAnchor();
      U.slider.seed = clamp(a.value | 0, 1, 9999);
      targetKey = '';
      if (isActive()) return applyNow();
      refreshAccount();
      return [];
    },
  },
  {
    id: 'band.sliderReset',
    args: {},
    label: 'RESET SLIDER',
    icon: 'undo',
    when: () => !L.band().stub && !!GS(),
    tip: 'Return the slider to 0, release all held layers, and restore the original song bit-for-bit',
    gen: () => ({}),
    run: () => {
      ensureAnchor();
      U.slider.position = 0;
      U.slider.held = {};
      return applyNow();
    },
  },
  {
    id: 'band.sliderCommit',
    args: {},
    label: 'KEEP SLIDER RESULT',
    icon: 'save',
    when: () => !L.band().stub && !!GS(),
    tip: 'Keep the current slid song as the new starting point at 0',
    gen: () => ({}),
    run: () => {
      anchor = O.clone(M.song);
      written = M.song;
      U.slider.position = 0;
      U.slider.held = {};
      refreshAccount();
      Host.say('Kept as the new starting song at 0%.');
      return [];
    },
  },
]);

A.slider = {
  state() {
    ensureAnchor();
    const layers = GS().layerPositions(U.slider.position, U.slider.held);
    if (!U.slider.account || !U.slider.account.length) refreshAccount();
    return {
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
})();
