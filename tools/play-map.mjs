// Shared play-map generator for all compiled instruments (tools/instrument.mjs).
// Extracts exact playable geometry (keys, manuals, bars, strings, frets, holes, pads,
// valves, slide, skins, cymbals) directly from each instrument's compiled parts and
// draw list in its declared centimetre sizes, transformed into standing Room space.

/**
 * @typedef {[number, number, number]} Vec3
 * @typedef {{ x?: number | undefined, y?: number | undefined, z?: number | undefined, roll?: number | undefined, tip?: number | undefined, turn?: number | undefined }} Pose
 * @typedef {{
 *   channel?: number | undefined,
 *   vector?: number | undefined,
 *   pivot?: Vec3 | undefined,
 *   move?: Vec3 | undefined,
 *   roll?: number | undefined,
 *   rpm?: number | undefined,
 *   threshold?: number | undefined,
 *   told?: unknown,
 * }} MotionObj
 * @typedef {MotionObj | number | readonly unknown[]} MotionValue
 * @typedef {{
 *   at: Vec3,
 *   size?: Vec3 | undefined,
 *   rod?: [number, number] | undefined,
 *   rings?: [number, number][] | undefined,
 *   line?: Vec3[] | undefined,
 *   radius?: number | undefined,
 *   axis?: string | undefined,
 *   angle?: number | undefined,
 *   turn?: number | undefined,
 *   offset?: number | undefined,
 *   mount?: Pose | undefined,
 *   holder?: unknown,
 *   colour?: string | undefined,
 *   of?: string | undefined,
 *   piece?: unknown,
 *   arch?: unknown,
 *   motion?: MotionValue | undefined,
 * }} DrawItem
 * @typedef {{ pose?: Pose | undefined, centre?: Vec3 | undefined, span?: Vec3 | undefined }} StandSpec
 * @typedef {{ note: number, channel: number }} VoiceSpec
 * @typedef {{ dial?: string | undefined, at: Vec3, by: Vec3 }} HandleSpec
 * @typedef {{
 *   family?: string | undefined,
 *   stand?: StandSpec | null | undefined,
 *   draw?: DrawItem[] | undefined,
 *   voices?: VoiceSpec[] | undefined,
 *   outlets?: Vec3[] | undefined,
 *   worldPath?: Vec3[] | undefined,
 *   path?: Vec3[] | undefined,
 *   buttons?: Vec3[] | undefined,
 *   motions?: MotionObj[] | undefined,
 *   travel?: number | undefined,
 *   handles?: HandleSpec[] | undefined,
 *   open?: number | undefined,
 *   holes?: number | undefined,
 *   frame?: ((note: number, vel: number) => readonly unknown[]) | undefined,
 * }} InstrumentSpec
 * @typedef {{ type?: string | undefined }} PartSpec
 * @typedef {{ c: Vec3, s: Vec3, lo: Vec3, hi: Vec3 }} Bounds
 * @typedef {[number, number, number, number, number, number, number, number, number]} BarItem
 * @typedef {[number, number, number, number, number, number, number, number, number, number]} StringItem
 * @typedef {[number, number, number, number, number, number, number, number]} HeadItem
 * @typedef {{ at: number[], vector?: number | undefined, channel?: number | undefined, basis?: Vec3[] | undefined }} GripEntry
 * @typedef {{ at: number[], dir: Vec3, len: number, frog: number[], tip: number[], travel: number, vector?: number | undefined, basis?: Vec3[] | undefined, offset?: number[] | undefined }} BowInfo
 * @typedef {{
 *   kind: string,
 *   player: string,
 *   wide: number,
 *   range: [number, number],
 *   front: number[],
 *   up?: number[] | undefined,
 *   selfWhy?: string | undefined,
 *   manuals?: number | undefined,
 *   items?: BarItem[] | undefined,
 *   bass?: number[] | undefined,
 *   frets?: number | undefined,
 *   fretless?: boolean | undefined,
 *   strings?: StringItem[] | undefined,
 *   bow?: BowInfo | undefined,
 *   mouth?: number[] | undefined,
 *   holes?: unknown[][] | undefined,
 *   bag?: number[] | undefined,
 *   bell?: number[] | undefined,
 *   hold?: number[] | undefined,
 *   valves?: number[][] | undefined,
 *   valveTold?: unknown[] | undefined,
 *   slide?: { at: number[], dir: Vec3, span: number } | undefined,
 *   heads?: HeadItem[] | undefined,
 *   pedal?: number[] | undefined,
 *   grips?: GripEntry[] | undefined,
 * }} PlayMap
 */

const SHARP = new Set([1, 3, 6, 8, 10]);
/** @param {number} v */
const r3 = v => Math.round(v * 1000) / 1000;
/** @param {number} v */
const r2 = v => Math.round(v * 100) / 100;

/** @param {Vec3} p @param {Pose | null | undefined} o @returns {Vec3} */
function applyIn(p, o) {
  if (!o) return p;
  let [x, y, z] = p;
  if (o.roll) {
    const c = Math.cos(o.roll), s = Math.sin(o.roll);
    [y, z] = [c * y - s * z, s * y + c * z];
  }
  if (o.tip) {
    const c = Math.cos(o.tip), s = Math.sin(o.tip);
    [x, y] = [c * x - s * y, s * x + c * y];
  }
  if (o.turn) {
    const c = Math.cos(o.turn), s = Math.sin(o.turn);
    [x, z] = [c * x - s * z, s * x + c * z];
  }
  return [x + (o.x || 0), y + (o.y || 0), z + (o.z || 0)];
}

/** @param {Vec3} v @param {Pose | null | undefined} o @returns {Vec3} */
function applyDir(v, o) {
  if (!o) return v;
  return applyIn(v, { roll: o.roll, tip: o.tip, turn: o.turn });
}

/** @param {Vec3} v @returns {Vec3} */
function norm(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [r3(v[0] / l), r3(v[1] / l), r3(v[2] / l)];
}

/** @param {Vec3} p @param {DrawItem | null | undefined} q @param {StandSpec | null | undefined} stand @returns {Vec3} */
function worldPoint(p, q, stand) {
  let out = p;
  if (q && (q.turn || q.offset)) out = applyIn(out, { x: q.offset || 0, turn: q.turn || 0 });
  if (q?.mount) out = applyIn(out, q.mount);
  if (stand?.pose) out = applyIn(out, stand.pose);
  return out;
}

/** @param {Vec3} v @param {DrawItem | null | undefined} q @param {StandSpec | null | undefined} stand @returns {Vec3} */
function worldVec(v, q, stand) {
  let out = v;
  if (q?.turn) out = applyDir(out, { turn: q.turn });
  if (q?.mount) out = applyDir(out, q.mount);
  if (stand?.pose) out = applyDir(out, stand.pose);
  return norm(out);
}

/**
 * Axis-aligned bounding box of a single draw item in standing local space.
 * @param {DrawItem} q
 * @param {StandSpec | null | undefined} stand
 * @returns {Bounds | null}
 */
function itemBounds(q, stand) {
  /** @type {Vec3[]} */
  const pts = [];
  if (q.size) {
    const [w, h, d] = q.size, [x, y, z] = q.at;
    for (const sx of [-0.5, 0.5]) for (const sy of [-0.5, 0.5]) for (const sz of [-0.5, 0.5])
      pts.push(worldPoint([x + sx * w, y + sy * h, z + sz * d], q, stand));
  } else if (q.rod) {
    const [r, len] = q.rod, [x, y, z] = q.at, ax = q.axis || 'y';
    /** @type {Vec3} */
    const d0 = ax === 'x' ? [len, 0, 0] : ax === 'z' ? [0, 0, len] : [0, len, 0];
    /** @type {Vec3} */
    const p0 = [x, y, z];
    /** @type {Vec3} */
    const p1 = [x + d0[0], y + d0[1], z + d0[2]];
    for (const p of [p0, p1]) {
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1])
        pts.push(worldPoint([p[0] + (ax === 'x' ? 0 : sx * r), p[1] + (ax === 'y' ? 0 : sy * r), p[2] + (ax === 'z' ? 0 : sz * r)], q, stand));
    }
  } else if (q.rings) {
    const [x, y, z] = q.at, ax = q.axis || 'y';
    let maxR = 0, loH = Infinity, hiH = -Infinity;
    for (const [r, h] of q.rings) { maxR = Math.max(maxR, r); loH = Math.min(loH, h); hiH = Math.max(hiH, h); }
    for (const h of [loH, hiH]) for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) {
      /** @type {Vec3} */
      const p = ax === 'x' ? [x + h, y + s1 * maxR, z + s2 * maxR]
        : ax === 'z' ? [x + s1 * maxR, y + s2 * maxR, z + h]
          : [x + s1 * maxR, y + h, z + s2 * maxR];
      pts.push(worldPoint(p, q, stand));
    }
  } else if (q.line) {
    const r = q.radius || 0.2;
    for (const p of q.line) {
      pts.push(worldPoint([p[0] - r, p[1] - r, p[2] - r], q, stand));
      pts.push(worldPoint([p[0] + r, p[1] + r, p[2] + r], q, stand));
    }
  }
  if (!pts.length) return null;
  /** @type {Vec3} */ const lo = [Infinity, Infinity, Infinity];
  /** @type {Vec3} */ const hi = [-Infinity, -Infinity, -Infinity];
  for (const p of pts) for (const i of /** @type {const} */ ([0, 1, 2])) { if (p[i] < lo[i]) lo[i] = p[i]; if (p[i] > hi[i]) hi[i] = p[i]; }
  return {
    c: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2],
    s: [Math.max(0.2, hi[0] - lo[0]), Math.max(0.2, hi[1] - lo[1]), Math.max(0.2, hi[2] - lo[2])],
    lo, hi
  };
}

// Self-playing or non-hand instruments in the compiled set
/** @type {Record<string, string>} */
const SELF_PLAYING = {
  'music-box': 'Pinned cylinder turns and plucks the comb',
  'applause-hands': 'Mechanical clapper hands built into the body',
  'bird': 'Bellows and cam drive the songbird pipe',
  'blast-barrel': 'Mechanical barrel striker',
  'breath-mouth': 'Self-driven bellows and lips',
  'fret-hand': 'Mechanical fretting demonstrator',
  'helicopter': 'Self-spinning rotor blades',
  'orchestra-box': 'Self-playing orchestral box',
  'tapper': 'Actuator stick that strikes another thing',
  'telephone': 'Electromagnetic bell ringer',
};

const HAND_DRUMS = new Set(['bongo', 'conga', 'tabla', 'dhol', 'kendang', 'mridangam', 'tambourine']);
const KICK_DRUMS = new Set(['jazz-kick', 'room-kick']);
const OPEN_STRINGS = new Set(['pedal-harp', 'koto']);

// Musical MIDI ranges for single-voice wind & brass instruments
/** @type {Record<string, [number, number]>} */
const WIND_RANGE = {
  flute: [60, 93], piccolo: [74, 105], oboe: [58, 90], 'english-horn': [52, 81],
  bassoon: [34, 72], contrabassoon: [22, 55], 'bass-clarinet': [36, 72],
  'alto-sax': [49, 80], 'soprano-sax': [56, 87], 'tenor-sax': [44, 75], 'baritone-sax': [36, 68],
  recorder: [60, 86], shakuhachi: [62, 86], shehnai: [60, 84], ocarina: [69, 89],
  bagpipe: [67, 81], whistle: [72, 96], conch: [55, 79],
};
/** @type {Record<string, [number, number]>} */
const BRASS_RANGE = {
  trumpet: [54, 84], 'muted-trumpet': [54, 84], flugelhorn: [54, 82],
  cornett: [57, 84], horn: [41, 77], tuba: [28, 58],
  'tenor-trombone': [40, 72], 'bagpipe-trumpet': [54, 82],
};
/** @type {Record<string, number>} */
const DRUM_NOTE = {
  'jazz-kick': 36, 'room-kick': 36,
  'jazz-snare': 38, 'room-snare': 38, 'wood-hoop-snare': 38,
  'closed-hat': 42, 'open-hat': 46, 'paired-disc': 46,
  'floor-tom': 43, 'melodic-tom': 48,
  crash: 49, 'jazz-ride': 51, tambourine: 54, cowbell: 56,
  bongo: 60, conga: 63, timbales: 65, agogo: 67,
  tabla: 60, dhol: 55, kendang: 58, mridangam: 60, surdo: 41, taiko: 45,
  woodblock: 76, 'gong-ageng': 55,
};

/** @param {MotionValue | undefined} m @returns {m is MotionObj} */
function isMotion(m) {
  return Boolean(m && typeof m === 'object' && !Array.isArray(m));
}

/** @param {DrawItem} q */
function motionChannel(q) {
  if (isMotion(q.motion) && q.motion.channel != null)
    return q.motion.channel;
  return -1;
}

/** @param {DrawItem} q @param {StandSpec | null | undefined} stand @returns {Vec3[]} */
function basis(q, stand) {
  /** @type {Vec3[]} */
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  return axes.map(axis => worldVec(axis, q, stand));
}

// The instrument already owns its beaters. A pivot stays in the palm,
// a translating mallet carries the grip at the far end of its shaft.
/** @param {PlayMap} play @param {InstrumentSpec} spec */
function grips(play, spec) {
  /** @type {Map<string, GripEntry>} */
  const found = new Map();
  for (const q of spec.draw || []) {
    const m = q.motion;
    if (!isMotion(m) || q.holder || m.rpm) continue;
    const vector = m.vector;
    if (vector == null && !(m.pivot && q.colour === 'blue' && m.channel != null)) continue;
    const key = vector == null ? 'p' + m.channel : 'v' + vector;
    if (found.has(key)) continue;
    const src = m.pivot || q.at;
    /** @type {Vec3} */
    const grip = [src[0], src[1], src[2]];
    if (!m.pivot && q.rod) {
      const length = q.rod[1] * .89;
      const d = applyDir([0, length, 0], { roll: q.axis === 'z' ? Math.PI / 2 : q.angle });
      for (const i of /** @type {const} */ ([0, 1, 2])) grip[i] += d[i];
    }
    found.set(key, { at: worldPoint(grip, q, spec.stand).map(r2), vector, channel: m.channel,
      ...(vector != null && q.mount ? { basis: basis(q, spec.stand) } : {}) });
  }
  if (found.size) {
    const all = [...found.values()];
    // The other pivot in a bank of translating mallets is the damper pedal.
    play.grips = all.some(x => x.vector != null) ? all.filter(x => x.vector != null) : all;
  }
}

/** @param {string} id @param {InstrumentSpec} spec @param {Record<string, PartSpec> | undefined} parts @returns {PlayMap} */
export function buildPlayMap(id, spec, parts) {
  const play = geometry(id, spec, parts);
  if (['sticks','hands','mallets','thumbs'].includes(play.player)) grips(play, spec);
  return play;
}

/** @param {string} id @param {InstrumentSpec} spec @param {Record<string, PartSpec> | undefined} parts @returns {PlayMap} */
function geometry(id, spec, parts) {
  const stand = spec.stand || null;
  const draw = spec.draw || [];
  const voices = spec.voices || [];
  const pList = Object.values(parts || {});
  /** @param {string} t */
  const hasType = t => pList.some(p => p.type === t);
  const nonHolder = draw.filter(q => !q.holder);

  // ---- 1. SELF-PLAYING / SPECIAL WILD INSTRUMENTS (still finger-playable!)
  if (SELF_PLAYING[id]) {
    /** @type {BarItem[]} */
    const items = [];
    if (voices.length > 1) {
      for (const v of voices) {
        const q = nonHolder.find(d => motionChannel(d) === v.channel);
        const b = q && itemBounds(q, stand);
        if (b) items.push([v.note, r2(b.c[0]), r2(b.c[1]), r2(b.c[2]), r2(b.s[0]), r2(b.s[1]), r2(b.s[2]), 0, 0]);
      }
    }
    if (!items.length) {
      const c = stand?.centre || [0, 80, 0];
      const sp = stand?.span || [24, 20, 24];
      const note = voices[0]?.note || 60;
      items.push([note, r2(c[0]), r2(c[1]), r2(c[2]), r2(Math.max(8, sp[0] * 0.6)), r2(Math.max(8, sp[1] * 0.6)), r2(Math.max(8, sp[2] * 0.6)), 0, 0]);
    }
    const notes = items.map(x => x[0]);
    return {
      kind: 'bars', player: 'self', selfWhy: SELF_PLAYING[id],
      wide: 2.4, range: [Math.min(...notes), Math.max(...notes)],
      front: [0, 0, 1], up: [0, 1, 0], items,
    };
  }

  // ---- 2. KEYBOARDS (1 or 2 manuals, accordion, bandoneon, celesta, open-piano)
  if ((spec.family === 'keyboard' || spec.family === 'keys' || spec.family === 'upright') && id !== 'harmonica') {
    /** @type {BarItem[]} */
    const items = [];
    const isBandoneon = id === 'bandoneon';
    const isAccordion = id === 'accordion';
    const nVoices = voices.length;
    for (const v of voices) {
      const ch = isBandoneon ? (nVoices + 1 + v.channel) : v.channel;
      // Find key cap(s) for this voice channel: keyCaps have pivot + roll (or button rods for bandoneon)
      const caps = nonHolder.filter(d => {
        if (motionChannel(d) !== ch) return false;
        if (isBandoneon) return Boolean(d.rod && d.of !== 'brass');
        // Key cap has size and pivot+roll; skip thin copper contacts or long beech key levers behind the manual
        if (!d.size || !isMotion(d.motion) || !d.motion.pivot || d.size[2] < 3) return false;
        // Prefer ivory/ebony/key cap material or blue-tinted caps
        return ['ivorySubstitute', 'ebony', 'bone', 'beech', 'maple', 'walnut', 'spruce', 'boxwood', 'acrylic'].includes(d.of ?? '')
          && d.size[2] < 20;
      });
      // For two-manual organ (tonewheel-organ), there are TWO keyCaps per channel (upper & lower)!
      // For single-manual keyboards, pick the primary front key cap (largest z or first matching).
      let chosen = caps;
      if (caps.length > 1) {
        // Group by distinct Y height (> 2 cm apart => two manuals!)
        /** @type {{ c: DrawItem, b: Bounds }[]} */
        const ys = [];
        for (const c of caps) {
          const b = itemBounds(c, stand);
          if (!b) continue;
          const existing = ys.find(g => Math.abs(g.b.c[1] - b.c[1]) < 2.2);
          if (!existing) ys.push({ c, b });
          else if (b.s[2] > existing.b.s[2] || b.c[2] > existing.b.c[2]) { existing.c = c; existing.b = b; }
        }
        chosen = ys.map(g => g.c);
      }
      const sharp = SHARP.has(v.note % 12) ? 1 : 0;
      chosen.forEach((cap, mIdx) => {
        const b = itemBounds(cap, stand);
        if (!b) return;
        items.push([v.note, r2(b.c[0]), r2(b.c[1]), r2(b.c[2]), r2(b.s[0]), r2(b.s[1]), r2(b.s[2]), sharp | (isBandoneon ? 2 : 0), mIdx]);
      });
    }
    if (items.length) {
      const notes = items.map(x => x[0]);
      const naturals = items.filter(x => !(x[7] & 1) && x[8] === 0);
      let wide = 2.35;
      if (naturals.length >= 2) {
        const xs = naturals.map(x => x[1]).sort((a, b) => a - b);
        /** @type {number[]} */
        const diffs = [];
        for (let i = 1; i < xs.length; ++i) {
          const cur = xs[i], prev = xs[i - 1];
          if (cur !== undefined && prev !== undefined && cur - prev > 0.3) diffs.push(cur - prev);
        }
        if (diffs.length) {
          diffs.sort((a, b) => a - b);
          const med = diffs[Math.floor(diffs.length / 2)];
          if (med !== undefined) wide = r2(med);
        }
      }
      const manuals = Math.max(...items.map(x => x[8])) + 1;
      const front = isAccordion || isBandoneon ? [0, 0, 1] : [0, 0, 1];
      const up = isAccordion ? [0, 0, 1] : isBandoneon ? [-1, 0, 0] : [0, 1, 0];
      const bass = isAccordion
        ? worldPoint([21, 14, 13], null, stand).map(r2)
        : undefined;
      return {
        kind: 'keys',
        player: isAccordion || isBandoneon ? 'accordion' : 'keys',
        manuals, wide,
        range: [Math.min(...notes), Math.max(...notes)],
        front, up, items, ...(bass ? { bass } : {}),
      };
    }
  }

  // ---- 3. BOWED & PLUCKED STRINGS (violin family, guitars, basses, harp, koto, dulcimer, banjo, sitar, oud, etc.)
  if (spec.family === 'string' || spec.family === 'guitar') {
    /** @type {StringItem[]} */
    const strings = [];
    for (const v of voices) {
      const q = nonHolder.find(d => motionChannel(d) === v.channel && d.line && d.line.length >= 2);
      const pNut = q?.line?.[0], pBridge = q?.line?.[1];
      if (!q || !pNut || !pBridge) continue;
      const nut = worldPoint(pNut, q, stand);
      const bridge = worldPoint(pBridge, q, stand);
      // Bow/pluck contact ~11% from bridge for bowed, ~18% from bridge for plucked, ~35% for harp/koto
      const frac = spec.family === 'string' ? 0.11 : OPEN_STRINGS.has(id) ? 0.35 : id === 'dulcimer' ? 0.22 : 0.18;
      /** @type {Vec3} */
      const contact = [
        bridge[0] + (nut[0] - bridge[0]) * frac,
        bridge[1] + (nut[1] - bridge[1]) * frac,
        bridge[2] + (nut[2] - bridge[2]) * frac,
      ];
      strings.push([v.note, r2(nut[0]), r2(nut[1]), r2(nut[2]), r2(bridge[0]), r2(bridge[1]), r2(bridge[2]), r2(contact[0]), r2(contact[1]), r2(contact[2])]);
    }
    if (strings.length) {
      // Determine playing normal ("front"): direction from strings out toward player
      const v0 = voices[0];
      const firstQ = v0 ? nonHolder.find(d => motionChannel(d) === v0.channel && d.line) : undefined;
      /** @type {Vec3} */
      let front = firstQ ? worldVec([0, 1, 0], firstQ, stand) : [0, 0, 1];
      if (OPEN_STRINGS.has(id) && id === 'pedal-harp') front = [0, 0, 1];
      // Find bow geometry if bowed
      /** @type {BowInfo | null} */
      let bow = null;
      const isBowed = spec.family === 'string' || hasType('bow');
      if (isBowed) {
        const hair = nonHolder.find(d => d.of === 'horsehair' || (d.motion && motionChannel(d) === voices.length && (d.rod || d.line)));
        if (hair) {
          /** @type {Vec3 | undefined} */ let p0;
          /** @type {Vec3 | undefined} */ let p1;
          if (hair.line && hair.line.length >= 2) {
            /** @param {Vec3} v */
            const point = v => worldPoint([v[0] + hair.at[0], v[1] + hair.at[1], v[2] + hair.at[2]], hair, stand);
            const h0 = hair.line[0], h1 = hair.line.at(-1);
            if (h0 && h1) {
              p0 = point(h0);
              p1 = point(h1);
            }
          } else if (hair.rod) {
            const [x, y, z] = hair.at, len = hair.rod[1], ax = hair.axis || 'z';
            /** @type {Vec3} */
            const end = ax === 'x' ? [x + len, y, z] : ax === 'y' ? [x, y + len, z] : [x, y, z + len];
            p0 = worldPoint([x, y, z], hair, stand);
            p1 = worldPoint(end, hair, stand);
          }
          if (p0 && p1) {
            const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
            const dir = norm([p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]);
            const mid = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2];
            const block = nonHolder.find(q => q.of === 'ebony' && q.piece === hair.piece && q.motion);
            const frog = block ? worldPoint(block.at, block, stand) : p1;
            const hairMove = isMotion(hair.motion) ? hair.motion.move : undefined;
            bow = { at: mid.map(r2), dir, len: r2(len), frog: frog.map(r2), tip: p0.map(r2),
              travel: hairMove ? r2(Math.hypot(...hairMove)) : 0 };
            if (block?.line && isMotion(block.motion)) {
              bow.vector = block.motion.vector;
              bow.basis = basis(block, stand);
              const bl0 = block.line[0], bl2 = block.line[2];
              if (bl0 && bl2) bow.offset = bl2.map((x, i) => (x + (bl0[i] ?? 0)) / 2);
            }
          }
        }
      }
      const isOpen = OPEN_STRINGS.has(id) || id === 'dulcimer';
      const frets = isOpen ? 0 : isBowed ? 24 : 20;
      const opens = strings.map(s => s[0]);
      const lo = Math.min(...opens);
      const hi = isOpen ? Math.max(...opens) : Math.max(...opens) + frets;
      const player = isBowed ? 'bowed'
        : id === 'dulcimer' ? 'mallets'
          : OPEN_STRINGS.has(id) ? 'harp'
            : 'plucked';
      return {
        kind: 'strings', player, frets, fretless: isBowed || id === 'fretless-bass' || id === 'upright-bass' || id === 'plucked-cello' || id === 'oud',
        wide: isOpen ? 2.0 : 3.2,
        range: [lo, hi], front, strings, ...(bow ? { bow } : {}),
      };
    }
  }

  // ---- 4. STRUCK BARS / BELLS / PANS / KALIMBA / CROTALES / WOODBLOCK / AGOGO / GONG-AGENG
  if (spec.family === 'struck') {
    /** @type {BarItem[]} */
    const items = [];
    const fallbackBase = DRUM_NOTE[id] ?? 60;
    const usedNotes = new Set();
    voices.forEach((v, idx) => {
      // Find the vibrating bar/bell/cymbal/tine/field for this voice
      const matches = nonHolder.filter(d => motionChannel(d) === v.channel && d.of !== 'redFelt' && d.of !== 'iron');
      const best = (id === 'woodblock' && matches.at(-1)) || matches.find(d => d.size && d.size[2] > 2) || matches.find(d => d.rings) || matches.find(d => d.rod) || matches[0];
      const b = best && itemBounds(best, stand);
      let note = v.note >= 12 ? v.note : fallbackBase + idx;
      if (id === 'agogo' && spec.frame) {
        while (note > 0 && !spec.frame(note, 1)[v.channel]) --note;
      }
      while (usedNotes.has(note)) note++;
      usedNotes.add(note);
      if (b && best) {
        const sharp = voices.length > 12 && id !== 'steel-pan' && id !== 'kalimba' && SHARP.has(note % 12) ? 1 : 0;
        const disc = best.rings || best.rod ? 2 : 0;
        items.push([note, r2(b.c[0]), r2(b.c[1]), r2(b.c[2]), r2(b.s[0]), r2(b.s[1]), r2(b.s[2]), sharp | disc, 0]);
      }
    });
    if (!items.length && spec.outlets?.length) {
      const outlets = spec.outlets;
      voices.forEach((v, i) => {
        const p = outlets[Math.min(i, outlets.length - 1)];
        if (!p) return;
        const note = v.note >= 12 ? v.note : fallbackBase + i;
        items.push([note, r2(p[0]), r2(p[1]), r2(p[2]), 5, 2, 5, 0, 0]);
      });
    }
    if (items.length) {
      const notes = items.map(x => x[0]);
      const up = id === 'tubular-bells' || id === 'gong-ageng' ? [0, 0, 1] : [0, 1, 0];
      const front = [0, 0, 1];
      const wide = id === 'kalimba' ? 1.2 : id === 'tubular-bells' ? 3.5 : id === 'crotales' ? 6.0 : 4.2;
      const player = id === 'kalimba' ? 'thumbs' : 'mallets';
      return {
        kind: 'bars', player, wide,
        range: [Math.min(...notes), Math.max(...notes)],
        front, up, items,
      };
    }
  }

  // ---- 5. MULTI-PIPE WINDS (pan-pipes, blown-bottle, harmonica)
  if (id === 'pan-pipes' || id === 'blown-bottle' || id === 'harmonica') {
    /** @type {BarItem[]} */
    const items = [];
    if (id === 'harmonica') {
      // 10 holes along x at comb front
      const c = stand?.centre || [0, 142, 0];
      const seen = new Set();
      for (const v of voices) {
        const hole = v.channel >> 1;
        if (seen.has(hole)) continue;
        seen.add(hole);
        const x = (hole - 4.5) * 0.8;
        const p = applyIn([x, c[1], c[2] + 1.5], null);
        items.push([v.note, r2(p[0]), r2(p[1]), r2(p[2]), 0.8, 1.8, 3.0, 0, 0]);
      }
    } else {
      for (const v of voices) {
        const idx = v.channel;
        const out = spec.outlets?.[idx];
        const q = nonHolder.find(d => motionChannel(d) === idx);
        const b = q && itemBounds(q, stand);
        if (b) items.push([v.note, r2(b.c[0]), r2(b.c[1]), r2(b.c[2]), r2(b.s[0]), r2(b.s[1]), r2(b.s[2]), 2, 0]);
        else if (out) items.push([v.note, r2(out[0]), r2(out[1]), r2(out[2]), 2.2, 6, 2.2, 2, 0]);
      }
    }
    const midItem = items[Math.floor(items.length / 2)];
    if (items.length && midItem) {
      const notes = items.map(x => x[0]);
      return {
        kind: 'bars', player: 'winds', wide: id === 'harmonica' ? 1.2 : 2.6,
        range: [Math.min(...notes), Math.max(...notes)],
        front: [0, 0, 1], up: [0, 1, 0], items,
        mouth: [r2(midItem[1]), r2(midItem[2]), r2(midItem[3])],
      };
    }
  }

  // ---- 6. WOODWINDS (flute, piccolo, oboe, bassoon, saxes, clarinet, recorder, shakuhachi, shehnai, ocarina, bagpipe, whistle, conch)
  if (spec.family === 'woodwind' || id === 'conch') {
    const [lo, hi] = WIND_RANGE[id] || [60, 84];
    // Mouthpiece / reed / jet: channel 0 motion item, or top of instrument
    const mouthQ = nonHolder.find(d => motionChannel(d) === 0);
    const mouthB = mouthQ && itemBounds(mouthQ, stand);
    const c = stand?.centre || [0, 120, 0];
    const sp = stand?.span || [12, 40, 12];
    // A flute held across the lips is blown near one end, not in the middle.
    const across = id === 'flute' || id === 'piccolo';
    /** @type {Vec3} */
    const mouth = mouthB ? mouthB.c
      : across ? [c[0] - sp[0] * 0.425, c[1] + 0.6, c[2] + 0.8]
      : [c[0], c[1] + sp[1] * 0.45, c[2]];
    // Collect unique tone holes / pads (channel >= 1)
    /** @type {Map<number, { ch: number, c: Vec3, move: number[] | undefined, r: number }>} */
    const byChannel = new Map();
    for (const q of nonHolder) {
      const ch = motionChannel(q);
      if (ch < 1) continue;
      const b = itemBounds(q, stand);
      if (!b) continue;
      // Prefer pearl/pad/cup (small cylindrical or pad)
      const prev = byChannel.get(ch);
      if (!prev || q.of === 'ivorySubstitute' || q.of === 'leather' || q.of === 'rubber') {
        const mMove = isMotion(q.motion) ? q.motion.move : undefined;
        const origin = worldPoint([0, 0, 0], q, stand);
        byChannel.set(ch, {
          ch, c: b.c,
          move: mMove && worldPoint(mMove, q, stand).map((x, i) => r3(x - (origin[i] ?? 0))),
          r: Math.max(0.6, Math.min(2.2, Math.max(b.s[0], b.s[1], b.s[2]) * 0.5)),
        });
      }
    }
    const sorted = [...byChannel.values()].sort((a, b) => {
      const da = Math.hypot(a.c[0] - mouth[0], a.c[1] - mouth[1], a.c[2] - mouth[2]);
      const db = Math.hypot(b.c[0] - mouth[0], b.c[1] - mouth[1], b.c[2] - mouth[2]);
      return da - db;
    });
    const halfN = Math.ceil(sorted.length / 2);
    /** @type {(number | null)[][]} */
    const holes = sorted.map((h, idx) => [
      r2(h.c[0]), r2(h.c[1]), r2(h.c[2]), r2(h.r),
      idx < halfN ? 0 : 1, // 0 = left hand (upper), 1 = right hand (lower)
      idx < halfN ? Math.min(4, idx) : Math.min(4, idx - halfN),
      h.ch, ...(h.move ? [null,...h.move] : []),
    ]);
    // If no holes (whistle, conch), add 2 holding/finger spots along the body
    if (!holes.length) {
      holes.push([r2(c[0]), r2(c[1]), r2(c[2] + 2), 2.5, 0, 1, 1]);
      holes.push([r2(c[0]), r2(c[1] - 4), r2(c[2] + 2), 2.5, 1, 1, 2]);
    }
    return {
      kind: 'winds', player: 'winds', wide: 2.4,
      range: [lo, hi],
      mouth: mouth.map(r2),
      front: [0, 0, 1],
      holes,
      bag: id === 'bagpipe' ? [r2(c[0] - 12), r2(c[1]), r2(c[2])] : undefined,
    };
  }

  // ---- 7. BRASS (trumpet, flugelhorn, horn, tuba, muted-trumpet, bagpipe-trumpet, tenor-trombone, cornett)
  if (spec.family === 'brass') {
    const [lo, hi] = BRASS_RANGE[id] || [52, 82];
    const wPath = spec.worldPath || spec.path || [];
    const mouthQ = nonHolder.find(d => motionChannel(d) === 0);
    const mouthB = mouthQ && itemBounds(mouthQ, stand);
    const wp0 = wPath[0], wpLast = wPath.at(-1);
    /** @type {Vec3} */
    const mouth = wp0 ? [wp0[0], wp0[1], wp0[2]] : (mouthB ? mouthB.c : (stand?.centre || [0, 145, 0]));
    /** @type {Vec3} */
    const bell = wpLast ? [wpLast[0], wpLast[1], wpLast[2]] : [mouth[0] + 40, mouth[1], mouth[2]];
    /** @type {number[][]} */
    let valves = (spec.buttons || []).map((p, i) => {
      const wp = stand?.pose ? applyIn(p, stand.pose) : p;
      const cap = nonHolder.find(q => q.colour === 'blue' && q.rod && q.motion === i);
      const b = cap && itemBounds(cap, stand);
      const m = spec.motions?.[i];
      const arc = cap?.rod && m?.pivot && m.roll ? [r2(cap.at[1] + cap.rod[1] - m.pivot[1]), m.roll] : [];
      return [...(b ? [b.c[0], b.hi[1], b.c[2]] : wp).map(r2), r2(spec.travel || 1.6), ...arc];
    });
    if (!valves.length) {
      // Detect piston valves from motion channels 1..4 moving downward
      /** @type {Map<number, { hi: number, p: Vec3, travel: number }>} */
      const byCh = new Map();
      for (const q of nonHolder) {
        const ch = motionChannel(q);
        if (ch < 1 || ch > 4 || !isMotion(q.motion) || !q.motion.move || q.motion.move[1] >= -0.3) continue;
        const b = itemBounds(q, stand);
        if (!b) continue;
        const prev = byCh.get(ch);
        if (!prev || b.hi[1] > prev.hi) byCh.set(ch, { hi: b.hi[1], p: [b.c[0], b.hi[1], b.c[2]], travel: Math.abs(q.motion.move[1]) });
      }
      valves = [...byCh.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => [...v.p.map(r2), r2(v.travel)]);
    }
    const slideHandle = (spec.handles || []).find(h => h.dial === 'LENGTH');
    /** @type {{ at: number[], dir: Vec3, span: number } | null} */
    let slide = null;
    if (slideHandle && !valves.length) {
      const at = stand?.pose ? applyIn(slideHandle.at, stand.pose) : slideHandle.at;
      const dir = stand?.pose ? applyDir(slideHandle.by, stand.pose) : slideHandle.by;
      slide = { at: at.map(r2), dir: norm(dir), span: r2(Math.min(55, (spec.open || 270) * 0.22)) };
    }
    if (!slide && !valves.length) {
      // Detect trombone slide brace on channel 1 moving along x/z
      const brace = nonHolder.find(q => motionChannel(q) === 1 && q.rod && q.axis === 'y' && isMotion(q.motion) && q.motion.move && Math.hypot(q.motion.move[0], q.motion.move[2]) > 0.5)
        || nonHolder.find(q => motionChannel(q) === 1 && isMotion(q.motion) && q.motion.move && Math.hypot(q.motion.move[0], q.motion.move[2]) > 0.5);
      if (brace && isMotion(brace.motion) && brace.motion.move) {
        const b = itemBounds(brace, stand);
        if (b) {
          const dir = worldVec(brace.motion.move, brace, stand);
          slide = { at: b.c.map(r2), dir, span: 52 };
        }
      }
    }
    // Cornett has finger holes along path
    /** @type {unknown[][] | null} */
    let holes = null;
    if ((spec.holes ?? 0) > 0) {
      holes = [];
      for (let i = 0; i < (spec.holes ?? 0); ++i) {
        const pad = nonHolder.find(q => q.rod && isMotion(q.motion) && q.motion.threshold === i + 1);
        if (!pad || !pad.rod || !isMotion(pad.motion)) continue;
        const b = itemBounds(pad, stand);
        if (b) holes.push([...b.c.map(r2), pad.rod[0], i < 3 ? 0 : 1, i % 3 + 1, i + 1, pad.motion.told]);
      }
    }
    // Left-hand support near middle between mouthpiece & valves/bell
    const v0 = valves[0];
    const mid = v0
      ? [(v0[0] ?? 0) - 4, (v0[1] ?? 0) - 6, v0[2] ?? 0]
      : slide
        ? [mouth[0] + (bell[0] - mouth[0]) * 0.25, mouth[1] - 4, mouth[2]]
        : [mouth[0] + (bell[0] - mouth[0]) * 0.35, mouth[1] - 2, mouth[2]];
    return {
      kind: 'brass',
      player: slide ? 'slide' : holes ? 'winds' : 'brass',
      wide: 3.0,
      range: [lo, hi],
      mouth: mouth.map(r2),
      bell: bell.map(r2),
      hold: mid.map(r2),
      front: [0, 0, 1],
      ...(valves.length ? { valves, valveTold: spec.buttons?.map((_, i) => spec.motions?.[i]?.told) } : {}),
      ...(slide ? { slide } : {}),
      ...(holes ? { holes } : {}),
    };
  }

  // ---- 8. DRUMS & CYMBALS
  if (spec.family === 'drum') {
    const baseNote = DRUM_NOTE[id] ?? 38;
    // Find all drum skins / cymbals in nonHolder draw list
    const headParts = nonHolder.filter(d =>
      ['calfskin', 'polyester', 'skin', 'bronze', 'brass', 'brassLacquered'].includes(d.of ?? '') &&
      (d.rings || (d.rod && d.rod[0] > 3) || d.arch) &&
      motionChannel(d) >= 0
    );
    // Group by distinct spatial centers (> 5 cm apart => 2 heads like bongo, tabla, timbales!)
    /** @type {HeadItem[]} */
    const heads = [];
    for (const q of headParts) {
      const b = itemBounds(q, stand);
      if (!b) continue;
      const r = Math.max(b.s[0], b.s[2], b.s[1]) * 0.5;
      if (r < 3) continue;
      // Normal: vertical drum skins face +y; kick drum batter faces -x
      const side = q.axis === 'x' && !KICK_DRUMS.has(id);
      /** @type {Vec3} */
      const normal = KICK_DRUMS.has(id) ? [-1, 0, 0] : worldVec(side ? [Math.sign(q.at[0]), 0, 0] : [0, 1, 0], q, stand);
      /** @type {Vec3} */
      const top = [
        b.c[0] + normal[0] * b.s[0] / 2,
        b.c[1] + normal[1] * b.s[1] / 2,
        b.c[2] + normal[2] * b.s[2] / 2,
      ];
      if (!heads.some(h => Math.hypot(h[1] - top[0], h[2] - top[1], h[3] - top[2]) < 6)) {
        // Use an actual note that plays this skin, including kits with
        // a different split or alternate strokes on the same drum.
        const channel = motionChannel(q);
        let note = baseNote + heads.length * 3;
        if (spec.frame && heads.length) {
          for (let d = 0; d < 128; ++d) {
            const n = note + (d % 2 ? 1 : -1) * Math.ceil(d / 2);
            if (n >= 0 && n < 128 && spec.frame(n, 1)[channel] && !heads.some(h => h[0] === n)) { note = n; break; }
          }
        }
        heads.push([note, r2(top[0]), r2(top[1]), r2(top[2]), r2(r), normal[0], normal[1], normal[2]]);
      }
    }
    if (!heads.length) {
      const out = spec.outlets?.[0] || stand?.centre || [0, 70, 0];
      const sp = stand?.span || [30, 16, 30];
      const r = Math.max(6, Math.min(26, Math.max(sp[0], sp[2]) * 0.45));
      /** @type {Vec3} */
      const normal = KICK_DRUMS.has(id) ? [-1, 0, 0] : [0, 1, 0];
      heads.push([baseNote, r2(out[0]), r2(out[1]), r2(out[2]), r2(r), normal[0], normal[1], normal[2]]);
    }
    const firstHead = heads[0];
    // Kick pedal position
    /** @type {number[] | null} */
    let pedal = null;
    if (KICK_DRUMS.has(id)) {
      const pedQ = nonHolder.find(d => d.size && isMotion(d.motion) && d.motion.pivot && d.at[1] < 15);
      const pb = pedQ && itemBounds(pedQ, stand);
      pedal = pb ? pb.c.map(r2) : [r2((firstHead ? firstHead[1] : 0) - 20), 6, 0];
    }
    const notes = heads.map(h => h[0]);
    return {
      kind: 'drums',
      player: KICK_DRUMS.has(id) ? 'pedal' : HAND_DRUMS.has(id) ? 'hands' : 'sticks',
      wide: r2(firstHead ? firstHead[4] : 0),
      range: [Math.min(...notes), Math.max(...notes) + (heads.length === 1 ? 2 : 0)],
      front: KICK_DRUMS.has(id) ? [-1, 0, 0] : [0, 0, 1],
      heads,
      ...(pedal ? { pedal } : {}),
    };
  }

  // Fallback (should not happen for any registered instrument)
  const c = stand?.centre || [0, 80, 0];
  return {
    kind: 'bars', player: 'self', selfWhy: 'Instrument body',
    wide: 4, range: [60, 60], front: [0, 0, 1], up: [0, 1, 0],
    items: [[60, r2(c[0]), r2(c[1]), r2(c[2]), 12, 12, 12, 0, 0]],
  };
}
