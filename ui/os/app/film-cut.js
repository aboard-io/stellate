// STELLATE 88 core: cutting the film. Each thing in a scene has a place of its own in the scene's beats (at, len; no len: to
// the scene's end), and a clip has a part of its film (from, to in seconds), a speed, a way to go on, keys, a colour and up
// to four effects. Every edit is a command on the song, as all of the film's are (ui/os/app/film.js), so it is one step of
// undo and SPL can do it. What a cut hides is not lost: a trim is pulled out again.
//   film.trim film.split film.place film.ripple     where it is, and how long
//   film.rate film.source                           its speed and direction, and which part of its film
//   film.key film.grade film.fx                     what moves, its colour, what is done to it
// Held across every command: a trim, a split and a ripple put no clip over another, no clip goes outside its scene,
// keys outside the visible range are kept so trims can be pulled back out and splits preserve eased curves,
// and every numeric field is finite so saved songs open identically.
// ui/video-engine.js draws all of it. No drawing here.
(function () {
  'use strict';
  const Host = window.S88Host,
    C = window.S88C,
    O = window.S88Ops,
    A = window.S88App,
    clamp = Host.clamp,
    copy = O.clone;
  const { thing, inScene, shotAt, placeOf, beatsOf, hasThing, fresh, shots } = A.film;
  const LEAST = 1 / 16,
    SLOTS = 4,
    KEYS = 128;
  /** @typedef {any} Thing */
  /** the poses a key can hold */
  const POSE = ['x', 'y', 'w', 'h', 'scale', 'rot', 'rx', 'ry', 'opacity'];
  const POSE_BOUNDS = /** @type {Record<string, [number, number]>} */ ({
    x: [-200, 300],
    y: [-200, 300],
    w: [0, 500],
    h: [0, 500],
    scale: [1, 1000],
    rot: [-3600, 3600],
    rx: [-3600, 3600],
    ry: [-3600, 3600],
    opacity: [0, 100],
  });
  const EASES = ['LINEAR', 'SMOOTH', 'EASE IN', 'EASE OUT', 'BOUNCE', 'STEP'];
  const LOOPS = ['LOOP', 'PING', 'HOLD', 'ONCE'];
  const DRIVES = ['HELD', 'BEAT', 'BAR', 'SOUND', 'RISE', 'FALL'];
  /** what can be done to a thing's picture. amount is how much, and a and b are its own two knobs, all 0 to 100
   * @type {{ id: string, name: string, group: string, a?: string, b?: string, knobs?: any[], set: Record<string, any>, says: string }[]} */
  const FX = [
    {
      id: 'JPEG',
      name: S88L10n.t('ui-film-cut-bit-rot-label'),
      group: S88L10n.t('ui-film-cut-file-damage-label'),
      a: S88L10n.t('ui-film-cut-crush-label'),
      b: S88L10n.t('ui-film-cut-spread-label'),
      set: { amount: 55, a: 55, b: 40 },
      says: S88L10n.t('ui-film-cut-the-picture-is-written-as-a-says'),
    },
    {
      id: 'TABLES',
      name: S88L10n.t('ui-film-cut-burnt-edges-label'),
      group: S88L10n.t('ui-film-cut-file-damage-label'),
      a: S88L10n.t('ui-film-cut-crush-label'),
      set: { amount: 60, a: 40 },
      says: S88L10n.t('ui-film-cut-the-file-is-read-with-the-says'),
    },
    {
      id: 'DRIFT',
      name: S88L10n.t('ui-film-cut-colour-run-label'),
      group: S88L10n.t('ui-film-cut-file-damage-label'),
      b: S88L10n.t('ui-film-cut-spread-label'),
      set: { amount: 45, b: 35 },
      says: S88L10n.t('ui-film-cut-false-steps-in-the-file-s-says'),
    },
    {
      id: 'ORDER',
      name: S88L10n.t('ui-film-cut-rows-astray-label'),
      group: S88L10n.t('ui-film-cut-file-damage-label'),
      a: S88L10n.t('ui-film-cut-length-label'),
      set: { amount: 45, a: 25 },
      says: S88L10n.t('ui-film-cut-the-file-s-segments-are-read-says'),
    },
    {
      id: 'MELT',
      name: S88L10n.t('ui-film-cut-motion-melt-label'),
      group: S88L10n.t('ui-film-cut-file-damage-label'),
      a: S88L10n.t('ui-film-cut-detail-label'),
      b: S88L10n.t('ui-film-cut-renew-label'),
      set: { amount: 60, a: 30, b: 30 },
      says: S88L10n.t('ui-film-cut-a-film-decoder-that-has-lost-says'),
    },
    {
      id: 'TAPE',
      name: S88L10n.t('ui-film-cut-worn-tape-label'),
      group: S88L10n.t('ui-film-cut-tape-label'),
      a: S88L10n.t('ui-film-cut-colour-late-notice'),
      b: S88L10n.t('ui-film-cut-damage-label'),
      set: { amount: 55, a: 45, b: 40 },
      says: S88L10n.t('ui-film-cut-a-cassette-played-too-often-late-says'),
    },
    {
      id: 'SYNC',
      name: S88L10n.t('ui-film-cut-lost-sync-label'),
      group: S88L10n.t('ui-film-cut-tape-label'),
      a: S88L10n.t('ui-film-cut-roll-label'),
      b: S88L10n.t('ui-film-cut-fineness-label'),
      set: { amount: 45, a: 25, b: 45 },
      says: S88L10n.t('ui-film-cut-the-picture-loses-its-hold-rows-says'),
    },
    {
      id: 'FIELDS',
      name: S88L10n.t('ui-film-cut-split-fields-label'),
      group: S88L10n.t('ui-film-cut-tape-label'),
      a: S88L10n.t('ui-film-cut-down-label'),
      b: S88L10n.t('ui-film-cut-thickness-label'),
      set: { amount: 45, a: 0, b: 45 },
      says: S88L10n.t('ui-film-cut-the-two-fields-of-a-picture-says'),
    },
    {
      id: 'SPLIT',
      name: S88L10n.t('ui-film-cut-colours-apart-label'),
      group: S88L10n.t('ui-film-cut-lens-label'),
      a: S88L10n.t('ui-film-cut-way-label'),
      b: S88L10n.t('ui-film-cut-from-the-middle-notice'),
      set: { amount: 35, a: 0, b: 40 },
      says: S88L10n.t('ui-film-cut-red-one-way-and-blue-the-says'),
    },
    {
      id: 'STUCK',
      name: S88L10n.t('ui-film-cut-stuck-buffer-label'),
      group: S88L10n.t('ui-film-cut-lens-label'),
      a: S88L10n.t('ui-film-cut-size-label'),
      b: S88L10n.t('ui-film-cut-distance-label'),
      set: { amount: 45, a: 55, b: 45 },
      says: S88L10n.t('ui-film-cut-blocks-of-the-picture-shown-from-says'),
    },
    {
      id: 'SMEAR',
      name: S88L10n.t('ui-film-cut-light-smear-label'),
      group: S88L10n.t('ui-film-cut-lens-label'),
      a: S88L10n.t('ui-film-cut-way-label'),
      b: S88L10n.t('ui-film-cut-from-light-notice'),
      set: { amount: 50, a: 25, b: 45 },
      says: S88L10n.t('ui-film-cut-what-is-bright-runs-across-the-says'),
    },
    {
      id: 'TUNNEL',
      name: S88L10n.t('ui-film-cut-feedback-tunnel-label'),
      group: S88L10n.t('ui-film-cut-lens-label'),
      a: S88L10n.t('ui-film-cut-depth-label'),
      b: S88L10n.t('ui-film-cut-turn-label'),
      set: { amount: 60, a: 30, b: 58 },
      says: S88L10n.t('ui-film-cut-a-camera-pointed-at-its-own-says'),
    },
    {
      id: 'MIRROR',
      name: S88L10n.t('ui-film-cut-mirrors-label'),
      group: S88L10n.t('ui-film-cut-lens-label'),
      a: S88L10n.t('ui-film-cut-folds-label'),
      b: S88L10n.t('ui-film-cut-turn-label'),
      set: { amount: 100, a: 45, b: 0 },
      says: S88L10n.t('ui-film-cut-the-picture-folded-round-its-middle-says'),
    },
    {
      id: 'DITHER',
      name: S88L10n.t('ui-film-cut-few-colours-label'),
      group: S88L10n.t('ui-film-cut-print-label'),
      a: S88L10n.t('ui-film-cut-dots-label'),
      b: S88L10n.t('ui-film-cut-ink-label'),
      set: { amount: 70, a: 35, b: 0 },
      says: S88L10n.t('ui-film-cut-a-few-colours-set-in-a-says'),
    },
    {
      id: 'KEY',
      name: S88L10n.t('ui-film-cut-colour-key-label'),
      group: S88L10n.t('ui-film-cut-print-label'),
      a: S88L10n.t('ui-film-cut-reach-label'),
      b: S88L10n.t('ui-film-cut-softness-label'),
      set: { amount: 100, a: 45, b: 25, colour: '#00b140' },
      says: S88L10n.t('ui-film-cut-one-colour-made-clear-so-that-says'),
    },
  ];
  /** a library's effects, put among these: each its own knobs (ui/video-glitch.js says where it is plugged in)
   * @param {any[]} specs */
  const plug = specs => {
    for (const x of specs)
      if (!fxOf(x.id))
        FX.push({
          id: x.id,
          name: x.name,
          group: 'Glitch: ' + x.category,
          knobs: x.controls,
          set: { amount: 100 },
          says: x.about,
        });
  };
  const fxOf = (/** @type {any} */ id) => FX.find(f => f.id === id);
  /** a thing's colour. light: in stops, 50 to one. The rest -100 to 100 @type {[string, string, number, number][]} */
  const GRADE = [
    ['light', S88L10n.t('ui-film-cut-light-label'), -100, 100],
    ['contrast', S88L10n.t('ui-film-cut-contrast-label'), -100, 100],
    ['colour', S88L10n.t('ui-film-cut-colour-label'), -100, 100],
    ['warm', S88L10n.t('ui-film-cut-warmth-label'), -100, 100],
    ['hue', S88L10n.t('ui-film-cut-hue-label'), -100, 100],
    ['fade', S88L10n.t('ui-film-cut-faded-label'), 0, 100],
    ['grain', S88L10n.t('ui-film-cut-grain-label'), 0, 100],
  ];

  const fin = (/** @type {any} */ v) => typeof v === 'number' && Number.isFinite(v);
  /** bar where scene a.i begins in the song @param {Song} s @param {CommandArgs} a */
  const sceneStartBars = (s, a) => {
    const isLinked = A.film.linked(s);
    const list = isLinked ? s.sections : shots(s, a);
    let sum = 0;
    for (let k = 0; k < a.i && k < list.length; k++) {
      const x = list[k];
      sum += isLinked ? Math.max(1, (x.bars || 4) * (x.repeat || 1)) : Math.max(1, x.bars || 4);
    }
    return sum;
  };
  /** Longest section sharing this scene's picture, in beats (same as beatsOf when not shared).
   * @param {Song} s @param {CommandArgs} a */
  const sceneBeats = (s, a) => {
    const own = beatsOf(s, a);
    if (!A.film.linked(s)) return own;
    const sec = s.sections[a.i];
    if (!sec || sec.picture) return own;
    let best = own;
    for (const x of s.sections) {
      if (x.scene === sec.scene && !x.picture) {
        best = Math.max(best, Math.max(1, x.bars * (x.repeat || 1)) * 4);
      }
    }
    return best;
  };
  /** seconds from the start of the song to a beat inside a scene starting at startBars
   * @param {Song} s @param {number} startBars @param {number} beat */
  const beatSecs = (s, startBars, beat) => {
    const absBar = startBars + beat / 4;
    const M = /** @type {any} */ (window).S88;
    const map = M && typeof M.tempoMap === 'function' ? M.tempoMap(s) : null;
    return map ? map.at(absBar * 16) : (absBar * 240) / (s.bpm || 120);
  };
  const round = (/** @type {number} */ v) => {
    const r = Math.round((Number.isFinite(v) ? v : 0) * 1e4) / 1e4;
    return Object.is(r, -0) ? 0 : r;
  };
  const snapped = (/** @type {number} */ v, /** @type {any} */ snap) =>
    fin(snap) && snap > 0 ? Math.round(v / snap) * snap : v;
  /** Matching ease curve with ui/video-engine.js so split/trim boundary keys preserve motion. */
  function applyEase(mode, t) {
    const u = clamp(t, 0, 1);
    switch (mode) {
      case 'EASE IN':
        return u * u;
      case 'EASE OUT':
        return 1 - (1 - u) * (1 - u);
      case 'SMOOTH':
        return u * u * (3 - 2 * u);
      case 'BOUNCE': {
        const n1 = 7.5625,
          d1 = 2.75;
        let x = u;
        if (x < 1 / d1) return n1 * x * x;
        if (x < 2 / d1) {
          x -= 1.5 / d1;
          return n1 * x * x + 0.75;
        }
        if (x < 2.5 / d1) {
          x -= 2.25 / d1;
          return n1 * x * x + 0.9375;
        }
        x -= 2.625 / d1;
        return n1 * x * x + 0.984375;
      }
      case 'STEP':
        return u < 0.5 ? 0 : 1;
      default:
        return u;
    }
  }
  /** where a thing is in its scene, in beats @param {Thing} o @param {number} all the scene's */
  const span = (o, all) => {
    const at = clamp(Number(o.at) || 0, 0, Math.max(0, all - LEAST)),
      len = o.len > 0 ? clamp(Number(o.len) || LEAST, LEAST, all - at) : all - at;
    return { at, len, end: at + len, whole: !(o.len > 0) };
  };
  /** Sorted non-self siblings on a track (layer 0..3).
   * @param {Thing[]} l @param {Thing} o @param {number} layer @param {number} all */
  const neighbors = (l, o, layer, all) =>
    l
      .filter(x => x !== o && (x.layer | 0) === layer)
      .map(x => ({ o: x, ...span(x, all) }))
      .sort((a, b) => a.at - b.at);
  /** its movement as keys, so that a cut does not change it @param {Thing} o @param {number} len */
  const keyed = (o, len) => {
    if (o.keys && o.keys.length) return copy(o.keys);
    const a = o.start || {},
      b = o.end || {};
    if (POSE.every(k => a[k] === b[k])) return [];
    return [
      { at: 0, ...pose(a), ease: o.ease || 'SMOOTH' },
      { at: round(len), ...pose(b) },
    ];
  };
  /** Sort, round and deduplicate keys without discarding keys outside the visible clip range.
   * @param {any[]} keys */
  function cleanKeys(keys) {
    if (!keys || !keys.length) return [];
    const sorted = keys
      .filter(k => k && fin(k.at))
      .map(k => ({ ...k, at: round(k.at) }))
      .sort((a, b) => a.at - b.at);
    const out = [];
    for (const k of sorted) {
      if (out.length && Math.abs(out[out.length - 1].at - k.at) < 1e-6) out[out.length - 1] = k;
      else out.push(k);
    }
    return out.slice(0, KEYS);
  }
  /** Keep A.film.clipKeys for callers (ui/os/app/film.js) without discarding off-range keys.
   * @param {Thing} _o @param {any[]} keys */
  function clipKeys(_o, keys) {
    return cleanKeys(keys);
  }
  /** the thing begun at newAt instead of oldAt: its film, its keys and its movement stay where they were
   * in the song, keeping off-range keys and using the song's tempo map for skipped seconds.
   * @param {Thing} o @param {number} oldAt @param {number} newAt @param {number} len @param {Song} s @param {CommandArgs} a */
  const later = (o, oldAt, newAt, len, s, a) => {
    const by = newAt - oldAt;
    const keys = keyed(o, len);
    if (keys.length) {
      const shifted = keys.map((/** @type {any} */ k) => ({ ...k, at: round(k.at - by) }));
      o.keys = cleanKeys(shifted);
    }
    if (o.kind !== 'CLIP') return;
    if (!(o.fit > 0)) {
      const startBars = sceneStartBars(s, a);
      const deltaSecs = beatSecs(s, startBars, newAt) - beatSecs(s, startBars, oldAt);
      o.skip = round((o.skip || 0) + deltaSecs * (o.rate || 1));
    }
    o.skipB = round((o.skipB || 0) + by);
  };
  const clip = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => {
    const x = shotAt(c.s, a);
    return x && x.objects && x.objects[placeOf(x, a.id)];
  };
  const isClip = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) =>
    hasThing(c, a) && clip(c, a).kind === 'CLIP';
  const base = { ...thing, writes: ['film', 'scenes.*.picture', 'sections.*.picture'] };
  const why =
    (/** @type {string} */ says) => (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) =>
      hasThing(c, a) ? says : typeof thing.whyNot === 'function' ? thing.whyNot(c, a) : thing.whyNot;
  const first = (/** @type {CommandCtx} */ c, /** @type {any} */ more) => {
    const g = thing.gen(c);
    return g && { ...g, ...more };
  };
  const CLIP = {
    kind: 'CLIP',
    name: 'CAT',
    clip: 'cat',
    layer: 3,
    start: { x: 50, y: 50, w: 100, h: 100, scale: 100, opacity: 100 },
    end: { x: 50, y: 50, w: 100, h: 100, scale: 110, opacity: 100 },
  };
  const needsClip = () => /** @type {[string, CommandArgs]} */ (['film.put', { i: 0, thing: CLIP }]);
  /** the first clip of the first scene, for a trial of a command @param {CommandCtx} c @param {any} more */
  const firstClip = (c, more) => {
    const at = ((shotAt(c.s, { i: 0 }) || {}).objects || []).findIndex(
      (/** @type {any} */ o) => o.kind === 'CLIP'
    );
    return at < 0 ? null : { i: 0, id: at, ...more };
  };

  Object.assign(A.film, {
    FX, fxOf, plug, GRADE, DRIVES, LOOPS, EASES, POSE, span, SLOTS, clipKeys, LEAST,
    poseAt: (/** @type {Thing} */ o, /** @type {number} */ at, /** @type {number} */ len) =>
      between(o, keyed(o, len), at),
  });

  C.defs('vid', [
    {
      ...base,
      id: 'film.trim',
      args: { ...base.args, edge: 'str', to: 'num', snap: 'num?', ripple: 'bool?' },
      copyKeys: 'lt',
      icon: 'ruler',
      when: (c, a) =>
        hasThing(c, a) &&
        (a.edge === 'IN' || a.edge === 'OUT') &&
        fin(a.to) &&
        (a.snap == null || fin(a.snap)),
      whyNot: why(S88L10n.t('ui-film-cut-the-edge-is-in-or-out-notice')),

      gen: (c, r) => first(c, { edge: r() < 0.5 ? 'IN' : 'OUT', to: 1 + Math.floor(r() * 3) }),
      run: (c, a) =>
        inScene(c, a, (l, at) => {
          const o = l[at],
            all = sceneBeats(c.s, a),
            was = span(o, all),
            to = snapped(a.to, a.snap),
            sibs = neighbors(l, o, o.layer | 0, all);
          if (a.edge === 'IN') {
            const prevEnd = Math.max(0, ...sibs.filter(s => s.end <= was.at + 1e-6).map(s => s.end));
            const lo = Math.min(was.at, prevEnd);
            const on = clamp(to, lo, Math.max(lo, was.end - LEAST));
            const newLen = was.end - on;
            later(o, was.at, on, was.len, c.s, a);
            o.at = round(on);
            o.len = was.whole ? 0 : round(newLen);
            return;
          }
          const laterSibs = sibs.filter(s => s.at >= was.end - 1e-6);
          if (!a.ripple) {
            const nextAt = laterSibs.length ? laterSibs[0].at : all;
            const hi = Math.max(was.at + LEAST, Math.min(all, nextAt));
            const end = clamp(to, was.at + LEAST, hi);
            const newLen = end - was.at;
            const keys = keyed(o, was.len);
            if (keys.length) o.keys = cleanKeys(keys);
            o.len = end >= all - 1e-6 && !laterSibs.length ? 0 : round(newLen);
            return;
          }
          // Ripple OUT: clamp positive extension so no trailing clip is pushed past the scene end.
          const maxAdd = laterSibs.length
            ? Math.max(
                0,
                Math.min(...laterSibs.map(s => (s.whole ? all - LEAST - s.at : all - s.end)))
              )
            : all - was.end;
          const hi = Math.min(all, was.end + maxAdd);
          const end = clamp(to, was.at + LEAST, Math.max(was.at + LEAST, hi));
          const delta = end - was.end;
          const newLen = end - was.at;
          const keys = keyed(o, was.len);
          if (keys.length) o.keys = cleanKeys(keys);
          o.len = end >= all - 1e-6 && !laterSibs.length ? 0 : round(newLen);
          for (const s of laterSibs) {
            const nextAt = round(clamp(s.at + delta, 0, all - LEAST));
            s.o.at = nextAt;
            if (s.whole && s.o.keys && s.o.keys.length) {
              s.o.keys = cleanKeys(s.o.keys);
            }
          }
        }),
    },
    {
      ...base,
      id: 'film.split',
      args: { ...base.args, at: 'num', snap: 'num?' },
      copyKeys: 'lt',
      icon: 'del',
      when: (c, a) => {
        if (!hasThing(c, a) || !fin(a.at) || (a.snap != null && !fin(a.snap))) return false;
        const w = span(clip(c, a), beatsOf(c.s, a)),
          at = snapped(a.at, a.snap);
        return at >= w.at + LEAST - 1e-9 && at <= w.end - LEAST + 1e-9;
      },
      whyNot: why(S88L10n.t('ui-film-cut-put-the-line-inside-it-first-notice')),

      gen: c => first(c, { at: 1 }),
      run: (c, a) =>
        inScene(c, a, (l, k) => {
          const o = l[k],
            all = beatsOf(c.s, a),
            w = span(o, all),
            at = clamp(snapped(a.at, a.snap), w.at + LEAST, w.end - LEAST),
            by = at - w.at,
            rightLen = w.end - at,
            n = copy(o);
          n.id = fresh(shots(c.s, a), 'o')();
          const keys = keyed(o, w.len);
          if (keys.length) o.keys = cleanKeys(keys);
          later(n, w.at, at, w.len, c.s, a);
          Object.assign(n, {
            at: round(at),
            len: w.whole ? 0 : round(rightLen),
            fadeIn: 0,
            wipeIn: 'NONE',
          });
          Object.assign(o, { at: round(w.at), len: round(by), fadeOut: 0 });
          l.splice(k + 1, 0, n);
        }),
    },
    {
      ...base,
      id: 'film.place',
      args: { ...base.args, at: 'num?', layer: 'int?', len: 'num?', snap: 'num?' },
      copyKeys: 'lt',
      icon: 'hand',
      when: (c, a) => {
        if (!hasThing(c, a)) return false;
        if (a.at == null && a.layer == null && a.len == null) return false;
        if (a.at != null && !fin(a.at)) return false;
        if (a.len != null && !fin(a.len)) return false;
        if (a.snap != null && !fin(a.snap)) return false;
        if (a.layer != null && (!Number.isInteger(a.layer) || a.layer < 0 || a.layer >= 4)) return false;
        return true;
      },
      whyNot: why(S88L10n.t('ui-film-cut-say-a-beat-a-layer-from-notice')),

      gen: (c, r) => first(c, { at: Math.floor(r() * 4) }),
      run: (c, a) =>
        inScene(c, a, (l, k) => {
          const o = l[k],
            all = beatsOf(c.s, a),
            w = span(o, all);
          // Sections of different lengths can share a scene, and this one may not reach the clip's end. Its own length is kept.
          const own = o.len > 0 ? clamp(Number(o.len) || LEAST, LEAST, all) : w.len;
          // (a layer is a stack: words lie over the picture they are about. So a place that is taken is no reason to refuse, or to
          // cut what is moved. It keeps its length, and stops at the scene's edge)
          if (a.layer != null) o.layer = a.layer;
          if (a.at == null && a.len == null) return;
          const wide = a.len != null ? (a.len > 0 ? clamp(a.len, LEAST, all) : 0) : 0;
          const to = a.at != null ? snapped(a.at, a.snap) : w.at;
          // what lasts to the end of the scene goes on doing so, unless it is moved earlier
          const whole = a.len != null ? a.len <= 0 : w.whole && to >= w.at;
          const len = wide || own;
          const at = clamp(to, 0, whole ? all - LEAST : all - len);
          const effLen = whole ? all - at : len;
          o.at = round(at);
          o.len = whole ? 0 : round(effLen);
          if (o.keys && o.keys.length) o.keys = cleanKeys(o.keys);
        }),
    },
    {
      ...base,
      id: 'film.ripple',
      args: { ...base.args, gap: 'bool?' },
      copyKeys: 'lst',

      icon: 'trash',

      run: (c, a) =>
        inScene(c, a, (l, k) => {
          const o = l[k],
            all = sceneBeats(c.s, a),
            w = span(o, all),
            sibs = neighbors(l, o, o.layer | 0, all),
            stay = sibs.filter(s => s.at < w.end - 1e-6),
            laterSibs = sibs.filter(s => s.at >= w.end - 1e-6);
          let by = w.len;
          if (a.gap) {
            const prevEnd = Math.max(0, ...stay.filter(s => s.at < w.at - 1e-6).map(s => s.end));
            by = Math.max(0, w.at - prevEnd);
          }
          for (const m of laterSibs)
            for (const s of stay) by = Math.min(by, Math.max(0, m.at - s.end));
          if (by > 1e-6) {
            if (a.gap) {
              if (w.whole) o.len = round(w.len);
              o.at = round(w.at - by);
            }
            for (const s of laterSibs) {
              if (s.whole) s.o.len = round(s.len);
              s.o.at = round(Math.max(0, s.at - by));
            }
          }
          if (!a.gap) l.splice(k, 1);
        }),
    },
    {
      ...base,
      id: 'film.rate',
      args: { ...base.args, rate: 'num?', rev: 'bool?', loop: 'str?', fit: 'num?' },
      copyKeys: 'lt',
      icon: 'tempo',
      needs: needsClip,
      when: (c, a) =>
        isClip(c, a) &&
        (a.loop == null || LOOPS.includes(a.loop)) &&
        (a.rate == null || fin(a.rate)) &&
        (a.fit == null || fin(a.fit)),
      whyNot: why(S88L10n.t('ui-film-cut-only-a-clip-has-a-speed-notice')),

      gen: (c, r) => firstClip(c, { rate: [0.25, 0.5, 2, 4][Math.floor(r() * 4)] }),
      run: (c, a) =>
        inScene(c, a, (l, k) => {
          const o = l[k];
          if (a.rate != null) {
            const rate = clamp(Math.abs(a.rate) || 1, 0.125, 8);
            o.skip = round(o.skip || 0);
            o.rate = round(rate);
            o.fit = 0;
            if (a.rate < 0) o.rev = true;
          }
          if (a.rev != null) o.rev = !!a.rev;
          if (a.loop != null) o.loop = a.loop;
          if (a.fit != null) o.fit = round(clamp(a.fit, 0, 256));
        }),
    },
    {
      ...base,
      id: 'film.source',
      args: { ...base.args, from: 'num?', to: 'num?', slip: 'num?', film: 'obj?' },
      copyKeys: 'lst',

      icon: 'slide',
      needs: needsClip,
      when: (c, a) => {
        if (!isClip(c, a)) return false;
        if (
          (a.from != null && !fin(a.from)) ||
          (a.to != null && !fin(a.to)) ||
          (a.slip != null && !fin(a.slip))
        )
          return false;
        if (a.from == null && a.to == null) return true;
        const o = clip(c, a),
          reset = !!(a.film && a.film.clip),
          from = a.from != null ? round(clamp(a.from, 0, 1e6)) : reset ? 0 : o.from || 0,
          rawTo = a.to != null ? a.to : reset ? 0 : o.to || 0,
          to = round(clamp(rawTo, 0, 1e6));
        return !(rawTo > 0) || to > from;
      },
      whyNot: why(S88L10n.t('ui-film-cut-its-part-of-the-film-has-notice')),

      gen: (c, r) => firstClip(c, { from: 1, to: 2 + Math.floor(r() * 3) }),
      run: (c, a) =>
        inScene(c, a, (l, k) => {
          const o = l[k];
          if (a.film && a.film.clip)
            Object.assign(o, {
              clip: String(a.film.clip),
              name: a.film.name || o.name,
              from: 0,
              to: 0,
              skip: 0,
              skipB: 0,
              secs: fin(a.film.secs) ? Math.max(0, a.film.secs) : 0,
            });
          if (a.from != null) o.from = round(clamp(a.from, 0, 1e6));
          if (a.to != null) o.to = round(clamp(a.to, 0, 1e6));
          if (a.slip != null) o.skip = round(clamp((o.skip || 0) + a.slip, -1e6, 1e6));
        }),
    },
    {
      ...base,
      id: 'film.key',
      args: { ...base.args, at: 'num', pose: 'obj?', ease: 'str?', off: 'bool?' },
      copyKeys: 'lt',
      icon: 'diamond',
      noIcon: 'a diamond on its line',
      when: (c, a) => {
        if (!hasThing(c, a) || !fin(a.at)) return false;
        const w = span(clip(c, a), beatsOf(c.s, a));
        if (a.at < -1e-6 || a.at > w.len + 1e-6) return false;
        if (a.ease != null && !EASES.includes(a.ease)) return false;
        if (a.pose && !Object.entries(a.pose).every(([k, v]) => POSE.includes(k) && fin(v))) return false;
        return true;
      },
      whyNot: why(S88L10n.t('ui-film-cut-put-the-key-inside-the-clip-notice', { value: String(EASES.join(', ')) })),

      gen: (c, r) => {
        const g = thing.gen(c);
        if (!g) return null;
        const w = span(clip(c, g), beatsOf(c.s, g));
        return { ...g, at: round(r() * w.len), pose: { x: 20 + Math.floor(r() * 60) } };
      },
      run: (c, a) =>
        inScene(c, a, (l, k) => {
          const o = l[k],
            w = span(o, beatsOf(c.s, a)),
            at = round(clamp(a.at, 0, w.len)),
            keys = cleanKeys(keyed(o, w.len));
          let near = -1,
            best = 1 / 32;
          for (let j = 0; j < keys.length; j++) {
            const d = Math.abs(keys[j].at - at);
            if (d < best) {
              best = d;
              near = j;
            }
          }
          if (a.off) {
            if (near < 0) return;
            const [gone] = keys.splice(near, 1);
            if (!keys.length) {
              o.start = pose({ ...o.start, ...gone });
              o.end = copy(o.start);
            }
          } else {
            const was = near >= 0 ? keys[near] : { at, ...between(o, keys, at) },
              n = { ...was, ...pose(a.pose || {}) };
            n.at = near >= 0 ? round(clamp(was.at, 0, w.len)) : at;
            if (a.ease) n.ease = a.ease;
            if (near >= 0) keys[near] = n;
            else if (keys.length < KEYS) keys.push(n);
          }
          o.keys = cleanKeys(keys);
        }),
    },
    {
      ...base,
      id: 'film.grade',
      args: { ...base.args, set: 'obj?' },
      copyKeys: 'lt',
      icon: 'palette',
      noIcon: 'its knobs',
      when: (c, a) =>
        hasThing(c, a) &&
        (!a.set ||
          Object.entries(a.set).every(
            ([k, v]) => GRADE.some(g => g[0] === k) && (v == null || fin(Number(v)))
          )),
      whyNot: why(S88L10n.t('ui-film-cut-colour-has-value-notice', { value: String(GRADE.map(g => g[0]).join(', ')) })),

      gen: (c, r) => first(c, { set: { warm: Math.floor(r() * 80) } }),
      run: (c, a) =>
        inScene(c, a, (l, k) => {
          const o = l[k],
            n = a.set ? { ...(o.grade || {}) } : {};
          for (const [key, , lo, hi] of GRADE)
            if (a.set && a.set[key] != null) n[key] = round(clamp(Number(a.set[key]) || 0, lo, hi));
          for (const key of Object.keys(n)) if (!n[key]) delete n[key];
          o.grade = Object.keys(n).length ? n : null;
        }),
    },
    {
      ...base,
      id: 'film.fx',
      args: { ...base.args, slot: 'int', type: 'str?', set: 'obj?' },
      copyKeys: 'l',
      icon: 'fx',
      noIcon: 'its name',
      when: (c, a) =>
        hasThing(c, a) &&
        Number.isInteger(a.slot) &&
        a.slot >= 0 &&
        a.slot < SLOTS &&
        (!a.type || a.type === 'OFF' || !!fxOf(a.type)) &&
        (!!a.type || !!(clip(c, a).fx || [])[a.slot]) &&
        (!a.set || !a.set.drive || DRIVES.includes(a.set.drive)),
      whyNot: why(
        'A thing has four effects, 0 to 3, each one of ' +
          FX.map(f => f.id).join(', ') +
          '. drive is ' +
          DRIVES.join(', ')
      ),
      tip:
        S88L10n.t('command-film-fx-tip', { value: String(FX.map(f => f.id).join(', ')), value2: String(DRIVES.join(', ')) }),
      gen: (c, r) => first(c, { slot: 0, type: FX[Math.floor(r() * FX.length)].id }),
      run: (c, a) =>
        inScene(c, a, (l, k) => {
          const o = l[k],
            list = o.fx || (o.fx = []),
            at = Math.min(a.slot, list.length);
          if (a.type === 'OFF') {
            list.splice(a.slot, 1);
            return;
          }
          const f = fxOf(a.type || (list[at] || {}).type),
            n =
              f && (!list[at] || list[at].type !== f.id)
                ? { type: f.id, ...copy(f.set), drive: 'HELD', seed: 1 }
                : list[at];
          for (const [key, v] of Object.entries(a.set || {})) {
            if (['amount', 'a', 'b'].includes(key)) {
              const num = Number(v);
              if (Number.isFinite(num)) n[key] = round(clamp(num, 0, 100));
            } else if (key === 'seed') {
              const num = Number(v);
              if (Number.isFinite(num)) n.seed = clamp(Math.round(num), 1, 9999);
            } else if (f && (f.knobs || []).some(x => x.id === key)) {
              const ctrl = (f.knobs || []).find(x => x.id === key);
              if (ctrl.choices) {
                if (ctrl.choices.includes(String(v))) n.set = { ...n.set, [key]: String(v) };
              } else {
                const num = Number(v);
                if (Number.isFinite(num)) {
                  n.set = { ...n.set, [key]: round(clamp(num, ctrl.min, ctrl.max)) };
                }
              }
            } else if (key === 'off') n.off = !!v;
            else if (key === 'drive' || key === 'colour') n[key] = String(v);
          }
          list[at] = n;
        }),
    },
  ]);
  /** only what a pose has, finite and bounded @param {any} o */
  function pose(o) {
    /** @type {any} */
    const n = {};
    for (const k of POSE) {
      if (o[k] != null && fin(Number(o[k]))) {
        const [lo, hi] = POSE_BOUNDS[k];
        n[k] = round(clamp(Number(o[k]), lo, hi));
      }
    }
    return n;
  }
  /** the pose between two keys, for a new one put there: it changes nothing until it is moved
   * @param {Thing} o @param {any[]} keys @param {number} at */
  function between(o, keys, at) {
    if (!keys.length) return pose(o.start || {});
    let i = 0;
    while (i < keys.length - 1 && keys[i + 1].at <= at) i++;
    const a = keys[i],
      b = keys[Math.min(i + 1, keys.length - 1)];
    const rawT = b.at > a.at ? clamp((at - a.at) / (b.at - a.at), 0, 1) : 0;
    const t = applyEase(a.ease || o.ease, rawT);
    const base1 = o.start || {},
      n = pose({});
    for (const k of POSE) {
      const x = a[k] ?? base1[k],
        y = b[k] ?? x;
      if (x != null && fin(Number(x)) && fin(Number(y))) {
        const [lo, hi] = POSE_BOUNDS[k];
        n[k] = round(clamp(Number(x) + (Number(y) - Number(x)) * t, lo, hi));
      }
    }
    return n;
  }
})();
