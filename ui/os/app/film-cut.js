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
    SLOTS = 16,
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
  /** a knob of a step: what it is called, its range and where it starts */
  const knob = (/** @type {string} */ id, /** @type {string} */ label, /** @type {number} */ min, /** @type {number} */ max, /** @type {number} */ def, unit = '', step = 1) => ({ id, label, min, max, default: def, step, unit });
  const oneOf = (/** @type {string} */ id, /** @type {string} */ label, /** @type {string[]} */ choices) => ({ id, label, choices, default: choices[0] });
  /** a step of ui/video-steps.js @param {string} id @param {string} name @param {string} group @param {number} amount @param {any[]} knobs @param {string} says */
  const step = (id, name, group, amount, knobs, says) => ({ id, name, group, knobs, set: { amount, set: Object.fromEntries(knobs.map(q => [q.id, q.default])) }, says });
  /** what can be done to a thing's picture. amount is how much, and a and b are its own two knobs, all 0 to 100
   * @type {{ id: string, name: string, group: string, a?: string, b?: string, knobs?: any[], set: Record<string, any>, says: string }[]} */
  const FX = [
    step('SCRATCH', 'Scratches', 'Film', 80, [knob('lines', 'Lines', 0, 100, 40, '%'), knob('dust', 'Dust', 0, 100, 35, '%'), knob('every', 'Loop', 1, 32, 8, ' beats'), knob('hold', 'Drawn ones last', 2, 100, 100, '%')], 'Lines and dust on the film, and what a hand scratches in it'),
    step('SLIP', 'Slip', 'Film', 35, [knob('every', 'Every', 1, 32, 4, ' beats'), knob('hold', 'For', 0, 90, 15, '%')], 'The film jumps in the gate, and the line between two frames is seen'),
    step('BURN', 'Burn', 'Film', 30, [knob('across', 'Across', 0, 100, 60, '%'), knob('down', 'Down', 0, 100, 45, '%'), oneOf('through', 'Through it', ['Light', 'Black'])], 'The film stops at the lamp and burns through'),
    step('GATE', 'Gate', 'Film', 60, [knob('rate', 'Frames a second', 4, 30, 16), knob('weave', 'Weave', 0, 100, 40, '%'), knob('flicker', 'Flicker', 0, 100, 30, '%'), knob('edge', 'Edge', 0, 100, 40, '%')], 'An old projector: few frames, unsteady, with a dark round edge'),
    step('STRIPS', 'Two strips', 'Film', 70, [oneOf('how', 'Laid', ['Double exposure', 'Contact', 'Difference', 'Add light']), knob('late', 'Behind', 0, 16, 2, ' beats', 0.25), knob('across', 'Across', -100, 100, 0, '%'), knob('down', 'Down', -100, 100, 0, '%'), knob('size', 'Size', 25, 200, 100, '%')], 'A second strip of film over the first: another picture, or the same one later'),
    step('TEAR', 'Torn rows', 'Glitch', 45, [oneOf('how', 'Rows', ['Slide', 'Smear']), knob('rate', 'Times a second', 0, 24, 8)], 'Rows of the picture pulled to the side'),
    step('FREEZE', 'Freeze', 'Glitch', 55, [knob('every', 'Caught every', 0.25, 16, 2, ' beats', 0.25), knob('astray', 'Astray', 0, 100, 30, '%')], 'Blocks that stay as they were while the rest goes on'),
    step('BEND', 'Bend', 'Glitch', 25, [oneOf('way', 'Way', ['Across', 'Down']), knob('waves', 'Waves', 0.5, 24, 3, '', 0.5), knob('speed', 'Speed', 0, 100, 30, '%')], 'The picture bent in waves'),
    {
      id: 'JPEG',
      name: 'Bit rot',
      group: 'File damage',
      a: 'Crush',
      b: 'Spread',
      set: { amount: 55, a: 55, b: 40 },
      says: 'The picture is written as a JPEG, bits of the file are turned over, and it is read back',
    },
    {
      id: 'TABLES',
      name: 'Burnt edges',
      group: 'File damage',
      a: 'Crush',
      set: { amount: 60, a: 40 },
      says: 'The file is read with the wrong quantisation tables',
    },
    {
      id: 'DRIFT',
      name: 'Colour run',
      group: 'File damage',
      b: 'Spread',
      set: { amount: 45, b: 35 },
      says: 'False steps in the file\u2019s DC values: light and colour run on until the next restart',
    },
    {
      id: 'ORDER',
      name: 'Rows astray',
      group: 'File damage',
      a: 'Length',
      set: { amount: 45, a: 25 },
      says: 'The file\u2019s segments are read in the wrong places',
    },
    {
      id: 'MELT',
      name: 'Motion melt',
      group: 'File damage',
      a: 'Detail',
      b: 'Renew',
      set: { amount: 60, a: 30, b: 30 },
      says: 'A film decoder that has lost its whole pictures: only the motion goes on',
    },
    {
      id: 'TAPE',
      name: 'Worn tape',
      group: 'Tape',
      a: 'Colour late',
      b: 'Damage',
      set: { amount: 55, a: 45, b: 40 },
      says: 'A cassette played too often: late colour, an unsteady line, the head change at the foot, dropouts',
    },
    {
      id: 'SYNC',
      name: 'Lost sync',
      group: 'Tape',
      a: 'Roll',
      b: 'Fineness',
      set: { amount: 45, a: 25, b: 45 },
      says: 'The picture loses its hold: rows slide, and the whole rolls',
    },
    {
      id: 'FIELDS',
      name: 'Split fields',
      group: 'Tape',
      a: 'Down',
      b: 'Thickness',
      set: { amount: 45, a: 0, b: 45 },
      says: 'The two fields of a picture, apart',
    },
    {
      id: 'SPLIT',
      name: 'Colours apart',
      group: 'Lens',
      a: 'Way',
      b: 'From the middle',
      set: { amount: 35, a: 0, b: 40 },
      says: 'Red one way and blue the other',
    },
    {
      id: 'STUCK',
      name: 'Blocks',
      group: 'Glitch',
      a: 'Size',
      b: 'Distance',
      set: { amount: 45, a: 55, b: 45 },
      says: 'Blocks of the picture shown from somewhere else',
    },
    {
      id: 'SMEAR',
      name: 'Light smear',
      group: 'Lens',
      a: 'Way',
      b: 'From light',
      set: { amount: 50, a: 25, b: 45 },
      says: 'What is bright runs across the picture',
    },
    {
      id: 'TUNNEL',
      name: 'Feedback tunnel',
      group: 'Lens',
      a: 'Depth',
      b: 'Turn',
      set: { amount: 60, a: 30, b: 58 },
      says: 'A camera pointed at its own screen',
    },
    {
      id: 'MIRROR',
      name: 'Mirrors',
      group: 'Lens',
      a: 'Folds',
      b: 'Turn',
      set: { amount: 100, a: 45, b: 0 },
      says: 'The picture folded round its middle',
    },
    {
      id: 'DITHER',
      name: 'Few colours',
      group: 'Print',
      a: 'Dots',
      b: 'Ink',
      set: { amount: 70, a: 35, b: 0 },
      says: 'A few colours, set in a pattern of dots',
    },
    {
      id: 'KEY',
      name: 'Colour key',
      group: 'Print',
      a: 'Reach',
      b: 'Softness',
      set: { amount: 100, a: 45, b: 25, colour: '#00b140' },
      says: 'One colour made clear, so that what is behind is seen',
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
    ['light', 'Light', -100, 100],
    ['contrast', 'Contrast', -100, 100],
    ['colour', 'Colour', -100, 100],
    ['warm', 'Warmth', -100, 100],
    ['hue', 'Hue', -100, 100],
    ['fade', 'Faded', 0, 100],
    ['grain', 'Grain', 0, 100],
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
  /** which of a thing's effects is meant: the one said, or the next free one for a new one */
  const slotOf = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => {
    const n = (clip(c, a)?.fx || []).length;
    return Number.isInteger(a.slot) ? a.slot : a.type && a.type !== 'OFF' && n < SLOTS ? n : -1;
  };
  const isClip = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) =>
    hasThing(c, a) && clip(c, a).kind === 'CLIP';
  const base = { ...thing, writes: ['film', 'sections.*.picture'] };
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
      label: 'TRIM',
      icon: 'ruler',
      when: (c, a) =>
        hasThing(c, a) &&
        (a.edge === 'IN' || a.edge === 'OUT') &&
        fin(a.to) &&
        (a.snap == null || fin(a.snap)),
      whyNot: why('The edge is IN or OUT'),
      tip: 'Move the beginning (IN) or the end (OUT) of a thing to a beat of its scene. What it shows stays where it is. ripple: what comes after it on its layer moves with its end',
      gen: (c, r) => first(c, { edge: r() < 0.5 ? 'IN' : 'OUT', to: 1 + Math.floor(r() * 3) }),
      run: (c, a) =>
        inScene(c, a, (l, at) => {
          const o = l[at],
            all = beatsOf(c.s, a),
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
      label: 'SPLIT',
      icon: 'del',
      when: (c, a) => {
        if (!hasThing(c, a) || !fin(a.at) || (a.snap != null && !fin(a.snap))) return false;
        const w = span(clip(c, a), beatsOf(c.s, a)),
          at = snapped(a.at, a.snap);
        return at >= w.at + LEAST - 1e-9 && at <= w.end - LEAST + 1e-9;
      },
      whyNot: why('Put the line inside it first'),
      tip: 'Cut a thing in two at a beat of its scene. The two together show what the one did: film.thingSwap puts another picture in one of them',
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
      label: 'PLACE',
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
      whyNot: why('Say a beat, a layer from 0 to 3, or a length'),
      tip: 'Move a thing to a beat of its scene, on to another layer (0 is the front), or give it a length in beats. snap: to the nearest so many beats',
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
      label: 'REMOVE AND CLOSE UP',
      short: 'RIPPLE',
      icon: 'trash',
      tip: 'Take a thing out, and move what comes after it on its layer up into its place. gap: leave it, and only close the gap before it',
      run: (c, a) =>
        inScene(c, a, (l, k) => {
          const o = l[k],
            all = beatsOf(c.s, a),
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
      label: 'SPEED',
      icon: 'tempo',
      needs: needsClip,
      when: (c, a) =>
        isClip(c, a) &&
        (a.loop == null || LOOPS.includes(a.loop)) &&
        (a.rate == null || fin(a.rate)) &&
        (a.fit == null || fin(a.fit)),
      whyNot: why('Only a clip has a speed. It goes on by LOOP, PING, HOLD or ONCE'),
      tip: 'How fast a clip plays, an eighth to eight times; rev: backwards; loop: what it does at its end (LOOP, PING, HOLD, ONCE); fit: its part of the film lasts this many beats whatever the tempo, 0 to stop',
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
      label: 'PART OF THE FILM',
      short: 'SOURCE',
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
      whyNot: why('Its part of the film has to end after it begins'),
      tip: 'Which seconds of its film a clip has, from and to (0: to its end). slip: the film moved so many seconds under a clip that stays where it is. film: another film in its place, {clip, name, secs}',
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
      label: 'KEY',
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
      whyNot: why('Put the key inside the clip, with finite pose numbers and ease ' + EASES.join(', ')),
      tip: 'Where a thing is at a beat of its own time: pose is any of x, y, w, h, scale, rot, rx, ry and opacity. ease: how it goes on to the next. off: take the key there away',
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
      label: 'COLOUR',
      icon: 'palette',
      noIcon: 'its knobs',
      when: (c, a) =>
        hasThing(c, a) &&
        (!a.set ||
          Object.entries(a.set).every(
            ([k, v]) => GRADE.some(g => g[0] === k) && (v == null || fin(Number(v)))
          )),
      whyNot: why('Colour has ' + GRADE.map(g => g[0]).join(', ')),
      tip: 'A thing\u2019s colour: light, contrast, colour, warm and hue from -100 to 100, fade and grain from 0. With nothing set, as it was',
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
      id: 'film.spread',
      label: 'THE SAME IN EVERY SCENE',
      short: 'EVERY SCENE',
      icon: 'dup',
      whyNot: why('Choose a thing in the scene first'),
      tip: 'Give the colour and the effects of a thing to every picture on its layer, through the whole film',
      gen: c => first(c, {}),
      run: (c, a) => {
        const from = clip(c, a);
        let s = c.s;
        /** @type {Op[]} */ const ops = [];
        for (let i = 0; i < shots(c.s, a).length; ++i) {
          const n = copy(shotAt(s, { i }));
          for (const o of n.objects || []) {
            if (o.layer !== from.layer || !['CLIP', 'PHOTO', 'VSE', 'SOLID3D'].includes(o.kind)) continue;
            for (const k of ['grade', 'fx']) if (from[k] && (k !== 'fx' || from.fx.length)) o[k] = copy(from[k]); else delete o[k];
          }
          const l = A.film.putAll({ s }, { i }, n);
          ops.push(...l);
          s = O.applyAll(s, l);
        }
        return ops;
      },
    },
    {
      ...base,
      id: 'film.fx',
      args: { ...base.args, slot: 'int?', type: 'str?', set: 'obj?' },
      label: 'EFFECT',
      icon: 'fx',
      noIcon: 'its name',
      when: (c, a) =>
        hasThing(c, a) &&
        slotOf(c, a) >= 0 &&
        slotOf(c, a) < SLOTS &&
        (!a.type || a.type === 'OFF' || !!fxOf(a.type)) &&
        (!!a.type || !!(clip(c, a).fx || [])[slotOf(c, a)]) &&
        (!a.set || !a.set.drive || DRIVES.includes(a.set.drive)),
      whyNot: (c, a) => {
        if (!hasThing(c, a)) return thing.whyNot(c, a);
        const o = clip(c, a), l = o.fx || [];
        if (a.type && a.type !== 'OFF' && !fxOf(a.type)) return `There is no effect ${a.type}. There are ${FX.map(f => f.id).join(', ')}`;
        if (a.set?.drive && !DRIVES.includes(a.set.drive)) return `drive is one of ${DRIVES.join(', ')}`;
        if (!(slotOf(c, a) >= 0 && slotOf(c, a) < SLOTS)) return `A thing has ${SLOTS} effects at most, slot 0 to ${SLOTS - 1}. The next free one on ${o.id} is ${Math.min(l.length, SLOTS - 1)}`;
        return `${o.id} has no effect in slot ${slotOf(c, a)}. ${l.length ? 'It has ' + l.map((/** @type {any} */ x, /** @type {number} */ i) => i + ' ' + x.type).join(', ') : 'Say which one to put there (type)'}`;
      },
      tip:
        'Put an effect on a thing: type is ' +
        FX.map(f => f.id).join(', ') +
        ', or OFF to take it away. slot: which of its sixteen, 0 to 15, or none for the next free one. set: amount, a and b (0 to 100), its other knobs by name, seed, off, colour, and drive, what moves it: ' +
        DRIVES.join(', ') + '. moves in set says what else moves each knob: {amount: {by: "LEVEL", deep: 50}}, by ' + ((/** @type {any} */ (window)).S88NewSchool?.WAYS || []).join(', '),
      gen: (c, r) => first(c, { slot: 0, type: FX[Math.floor(r() * FX.length)].id }),
      run: (c, a) =>
        inScene(c, a, (l, k) => {
          const o = l[k],
            list = o.fx || (o.fx = []),
            at = Math.min(slotOf(c, a), list.length);
          if (a.type === 'OFF') {
            list.splice(at, 1);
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
            else if (key === 'moves') { const m = /** @type {any} */ (window).S88NewSchool.movers(v); if (Object.keys(m).length) n.moves = m; else delete n.moves; }
            else if (key === 'marks' || key === 'with') { if (v) n[key] = copy(v); else delete n[key]; }
            else if (key === 'drive' || key === 'colour') n[key] = String(v);
          }
          list[at] = n;
        }),
    },
    {
      ...base,
      id: 'film.fxMove',
      args: { ...base.args, slot: 'int', to: 'int' },
      label: 'MOVE THE EFFECT',
      icon: 'fx',
      tip: 'Put an effect of a thing in another place among its effects: they are done one after the other. slot: which, from 0. to: where it goes',
      when: (c, a) => hasThing(c, a) && a.slot !== a.to && [a.slot, a.to].every(k => !!(clip(c, a).fx || [])[k]),
      whyNot: why('There are no two effects there to change about'),
      needs: () => [['film.put', { i: 0, thing: { ...CLIP, fx: [{ type: 'BEND', amount: 25 }, { type: 'TEAR', amount: 45 }] } }]],
      gen: c => {
        const l = (shotAt(c.s, { i: 0 }) || {}).objects || [], id = l.findIndex((/** @type {any} */ o) => (o.fx || []).length > 1);
        return id < 0 ? null : { i: 0, id, slot: 0, to: 1 };
      },
      run: (c, a) => inScene(c, a, (l, k) => { const x = l[k].fx; x.splice(a.to, 0, x.splice(a.slot, 1)[0]); }),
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
