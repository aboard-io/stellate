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
/** @type {Song | null} What the slider alone made of it, without what a hand has changed since. */
let pure = null;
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
    written = pure = M.song;
    U.slider = fresh();
  }
  return anchor;
}

// Keep settings outside the score. The store retains the recorded forward operations even
// when a drag merges or SPL groups several commands into one step.
// (pure null: the song as it is then)
const snapshot = () => ({ anchor, settings: U.slider, pure });
/** @typedef {ReturnType<typeof snapshot>} Snapshot */
/** @type {WeakMap<Op, { before: Snapshot, after: Snapshot }>} */
const edits = new WeakMap();

/** @param {Snapshot} state */
function restore(state) {
  anchor = state.anchor;
  U.slider = state.settings;
  written = M.song;
  pure = state.pure || M.song;
}

// ======================================================================= what a hand has changed on the way
// A note or a setting changed while the slider stands between the two genres stays as it was left, wherever the slider goes next. A
// change to how the song is made up (a track, a part, a pattern more or less) cannot be followed: that song is a new beginning.
const inNotes = (/** @type {Op} */ op) => op.path[0] === 'tracks' && op.path[2] === 'patterns' && op.path[4] === 'notes';
/** @param {Song} was @param {Song} now @returns {Op[] | null} null: it cannot be followed */
const byHand = (was, now) => {
  const ops = O.diff(was, now);
  return ops.every(op => inNotes(op) || op.op === 'set' && op.path.length > 0) ? ops : null;
};
const GRIP = 1.5; // (steps: a note that the slider moved less than this is the same note)
/** the notes changed from WAS to ITS are changed in NOW @param {Note[]} was @param {Note[]} its @param {Note[]} now */
function sameTouch(was, its, now) {
  const text = (/** @type {Note[]} */ l) => new Set(l.map(n => JSON.stringify(n))), old = text(was), young = text(its), list = now.slice();
  const come = its.filter(n => !old.has(JSON.stringify(n))), far = (/** @type {Note} */ a, /** @type {Note} */ b) => Math.abs(a.s - b.s) * 4 + Math.abs(a.n - b.n);
  const near = (/** @type {Note[]} */ l, /** @type {Note} */ n, /** @type {(q: Note) => boolean} */ ok) => l.filter(ok).sort((a, b) => far(a, n) - far(b, n))[0];
  for (const n of was) {
    if (young.has(JSON.stringify(n))) continue;
    // (what became of it: the note that has its time or its pitch)
    const to = near(come, n, q => q.s === n.s || q.n === n.n), at = near(list, n, q => Math.abs(q.s - n.s) < GRIP && Math.abs(q.n - n.n) < 5), i = at ? list.indexOf(at) : -1;
    if (to) come.splice(come.indexOf(to), 1);
    if (i < 0) { if (to) list.push(to); continue; }
    if (!to) { list.splice(i, 1); continue; }
    const set = Object.fromEntries(Object.entries(to).filter(([k, v]) => !O.equal(v, /** @type {any} */ (n)[k])));
    list[i] = { ...list[i], ...set };
  }
  return list.concat(come);
}
/** @param {Op[]} ops @param {Song} was @param {Song} its @param {Song} now */
function follow(ops, was, its, now) {
  const seen = new Set();
  for (const op of ops) {
    const path = inNotes(op) ? op.path.slice(0, 5) : op.path;
    if (!inNotes(op)) { try { now = O.apply(now, O.clone(op)); } catch { /* the other genre has no such place */ } continue; }
    if (seen.has(path.join())) continue;
    seen.add(path.join());
    const here = O.get(now, path);
    if (Array.isArray(here)) now = O.apply(now, O.set(path, O.clone(sameTouch(O.get(was, path) || [], O.get(its, path) || [], here))));
  }
  return now;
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
      if (recorded.length) { Doc.noted.add(recorded[0]); edits.set(recorded[0], edit); }
      restore(edit.after);
      return;
    }
  }
  if (why === 'engine' && !recorded.length) {
    written = M.song;
    return;
  }
  const before = snapshot(), whole = why === 'load' || ops.some(op => !op.path.length);
  const moved = before.anchor && !whole && (U.slider.position > 0 || (U.slider.account || []).some(a => a.pos > 0));
  if (moved && pure && byHand(pure, M.song)) {
    U.slider = { ...U.slider, comparing: false };
    written = M.song;
  } else {
    anchor = written = pure = null;
    U.slider = fresh();
  }
  if (before.settings.comparing) M.replaceSoon?.();
  if (before.anchor && recorded.length && why !== 'undo' && why !== 'redo') {
    Doc.noted.add(recorded[0]);
    edits.set(recorded[0], { before, after: snapshot() });
  }
});

/** @param {string | null | undefined} name */
function knownGenre(name) {
  const n = String(name || '').toUpperCase().trim();
  const band = L.band();
  if (!n || band.stub) return false;
  const g = band.genre(n);
  return !!g && !A.band.isStudy(n);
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
  // (a player that comes with the genre may send to a bus that this song has not)
  res.song.tracks.forEach((/** @type {any} */ tr) => { if (tr.sends?.some((/** @type {number} */ v, /** @type {number} */ k) => v && k >= res.song.buses.length)) tr.sends = tr.sends.map((/** @type {number} */ v, /** @type {number} */ k) => (k < res.song.buses.length ? v : 0)); });
  res.song.tracks.forEach((/** @type {any} */ tr) => { const there = E.knobsThere(tr); if (there) tr.midiKnobs = there; });
  res.song.tracks.forEach((/** @type {any} */ tr, /** @type {number} */ t) => tr.patterns.forEach((/** @type {any} */ q, /** @type {number} */ i) => {
    // (a genre's own lanes say only what they move)
    q.lanes = q.lanes?.map((/** @type {any} */ l) => (l.play && l.on != null ? l : { ...l, play: l.play || 'LOOP', on: l.on ?? 1 }));
    const was = base.tracks[t]?.patterns[i];
    if (!q.spans || !was || q.len === was.len && O.equal(q.notes, was.notes)) return;
    tr.patterns[i] = E.anew(q);
    if (q.len !== was.len) delete tr.patterns[i].spans;
  }));
  return res;
}

const atStart = (/** @type {string[]} */ ids) => Object.fromEntries(ids.map(id => [id, 0]));
/** the layers that would move notes of the tune: the feel too, when the other genre counts its bars another way */
const tuneLayers = () => ['scale', 'ornament'].concat(GS().extractTune(ensureAnchor(), L.band()).pulse.name === currentTarget().pulse.name ? [] : ['feel']);
/** what is held, but for these */
const without = (/** @type {string[]} */ ids) => Object.fromEntries(Object.entries(U.slider.held).filter(([id]) => !ids.includes(id)));
/** what is held as it was in the original */
const heldAtStart = () => Object.fromEntries(Object.entries(U.slider.held).filter(([, v]) => !v));
const tuneKept = () => U.slider.held.scale === 0 && tuneLayers().every(id => U.slider.held[id] === 0);

// Stage a command until dispatch succeeds. A settings-only change needs an undo marker
// even when the music is identical (for example, holding a lane at its current value).
/** @param {Partial<typeof U.slider>} patch @param {{ keep?: boolean, clean?: boolean }} [o] clean: without what a hand changed */
function change(patch, { keep = false, clean = false } = {}) {
  ensureAnchor();
  const before = snapshot(), hand = !keep && !clean && pure && pure !== M.song ? byHand(pure, M.song) || [] : [];
  const kept = !!patch.genre && !clean && !keep && tuneKept();
  try {
    if (keep) anchor = O.clone(M.song);
    U.slider = { ...U.slider, ...patch };
    if (kept) U.slider.held = { ...U.slider.held, ...atStart(tuneLayers()) };
    const res = compute();
    U.slider.account = res.account;
    U.slider.summary = res.summary;
    const to = hand.length ? follow(hand, /** @type {Song} */ (pure), M.song, res.song) : res.song;
    pure = hand.length ? res.song : null;
    const same = O.equal(M.song, to);
    if (same && !keep && O.equal(before.settings, U.slider)) return [];
    const op = same ? O.set(['name'], M.song.name) : O.replaceSound([], to);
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
  const gl = L.band().genres().filter((/** @type {any} */ g) => !A.band.isStudy(g.name));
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
    next: () => (U.slider.position ? [{ command: 'band.sliderCompare', args: { on: true }, why: 'Hear the original beside it' }] : [{ command: 'band.slider', args: { value: 50 }, why: 'Half way there. The tune is still itself' }, ...tuneKept() ? [] : [{ command: 'band.sliderTune', args: { on: true }, why: 'Keep the tune note for note' }]]),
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
    next: (c, a) => [...a.value && Object.keys(heldAtStart()).length === GS().LAYER_IDS.length ? [{ command: 'band.sliderHold', args: { layer: 'drums', on: false }, why: 'Every layer is held. Let the drums cross' }] : [], ...a.value && !tuneKept() ? [{ command: 'band.sliderTune', args: { on: true }, why: 'Keep the tune note for note' }] : [], { command: 'band.sliderCompare', args: { on: true }, why: 'Hear the original beside it' }, ...a.value ? [{ command: 'band.sliderCommit', args: {}, why: 'Go on from here to a third genre' }] : []],
    run: (c, a) => change({ position: a.value, comparing: false,
      // (at 0 the song is itself. What is held there stays held)
      held: a.value ? U.slider.held : heldAtStart() }),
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
    // (a layer that is held could not cross: it is let go)
    run: (c, a) => change({ crossings: { ...U.slider.crossings, [a.layer]: a.value }, held: without([a.layer]) }),
  },
  {
    id: 'band.sliderCompare', whyNot: 'The band is still being read',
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
    next: (c, a) => [{ command: 'band.sliderHold', args: { layer: a.layer, on: false }, why: 'Let it go with the slider again' }, { command: 'band.sliderCompare', args: { on: true }, why: 'Hear the original beside it' }],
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
    next: (c, a) => (U.slider.position ? [{ command: 'band.sliderLayer', args: { layer: a.layer, value: 0 }, why: 'This layer as in the original' }, { command: 'band.sliderCompare', args: { on: true }, why: 'Hear the original beside it' }] : [{ command: 'band.slider', args: { value: 100 }, why: 'Move the layers that are free' }]),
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
    id: 'band.sliderTune',
    args: { on: 'bool?' },
    label: 'KEEP THE TUNE',
    icon: 'link',
    on: tuneKept,
    when: () => !L.band().stub && !!GS(),
    whyNot: 'The genres are not loaded yet',
    tip: 'The tune stays note for note while everything round it moves',
    gen: (c, r) => ({ on: r() < 0.5 }),
    next: () => (U.slider.position ? [{ command: 'band.sliderCompare', args: { on: true }, why: 'Hear the original beside it' }] : [{ command: 'band.slider', args: { value: 70 }, why: 'Move the rest of the song' }]),
    run: (c, a) => {
      const all = tuneLayers(), held = without(all);
      return change({ held: a.on ?? !tuneKept() ? { ...held, ...atStart(all) } : held });
    },
  },
  {
    id: 'band.sliderPick',
    args: {},
    label: 'PICK LAYERS',
    icon: 'sub',
    when: () => !L.band().stub && !!GS(),
    whyNot: 'The genres are not loaded yet',
    tip: 'Every layer as in the original. Let go of the ones that may cross',
    gen: () => ({}),
    next: () => [{ command: 'band.sliderHold', args: { layer: 'drums', on: false }, why: 'Let the drums cross' }, { command: 'band.sliderHold', args: { layer: 'bass', on: false }, why: 'Let the bass cross' }],
    run: () => change({ held: atStart([...GS().LAYER_IDS]) }),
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
    id: 'band.sliderReset', whyNot: 'Move a slider first',
    args: {},
    label: 'RESET SLIDER',
    icon: 'undo',
    when: () => !L.band().stub && !!GS(),
    tip: 'Return the slider to 0, release all held layers, and restore the original song bit-for-bit',
    gen: () => ({}),
    run: () => change(fresh(), { clean: true }),
  },
  {
    id: 'band.sliderCommit', whyNot: 'Move a slider first',
    args: {},
    label: 'KEEP SLIDER RESULT',
    icon: 'save',
    when: () => !L.band().stub && !!GS(),
    tip: 'Keep the current slid song as the new starting point at 0',
    gen: () => ({}),
    // (what stays as it was goes on staying, from here)
    next: () => [{ command: 'band.sliderTarget', args: {}, ask: ['genre'], why: 'Toward another genre from here' }],
    run: () => change({ ...fresh(), held: heldAtStart() }, { keep: true }),
  },
]);

// An imported song need not carry a band record. Estimate its starting genre once per
// original, so a change in tempo or instrumentation never moves the left endpoint.
const sources = new WeakMap();
A.slider = {
  layers: () => GS() ? [...GS().LAYER_IDS] : [],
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
      tune: tuneKept(),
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
};
M.monitorSong = A.slider.monitor;
})();
