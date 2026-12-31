// STELLATE 88: genre intelligence bridge (ui/genre-intel.js).
// Connects declarative genre scripts (ui/genre-spl.js) to Stellate's full kit ecosystem:
//   - VERBLAB 25 built-in convolution IRs (src/stellate88/LabImpulses.h, LabSpace.h)
//   - 3D Stage presets & Space Cube placement + LFOs (ui/os/app/stage.js, ui/kit/space-cube.js)
//   - Studio Templates (library/studio-templates/index.json)
//   - Era masters & microphones (ui/presets/masters.json, ui/presets/mics.json)
//   - PerformerKit gestures & CompositionKit regional maqam intonation profiles
//   - Visual Transformation Language (ui/os/music/transforms.js)
//   - Quality curve defaults (ui/genre-qualities.js)
//   - NotationKit SMuFL engraving, Handwriting Canvas, PerformanceKit / Trading Fours, and Voice Lab
// Pure: zero DOM, zero audio engine. Exposes window.S88GenreIntel (and module.exports in Node).
(function (/** @type {typeof globalThis} */ root) {
'use strict';

/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const isObj = (/** @type {unknown} */ x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const clone = (/** @type {any} */ x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));

// ---------------------------------------------------------------------------
// Canonical catalogs (matched 1:1 with repo sources)
// ---------------------------------------------------------------------------

/** 25 built-in VERBLAB convolution IRs: index 0..24 matching LabImpulses.h & face.ftl (p4=91, p53=index*4). */
const VERBLAB_IRS = Object.freeze({
  'hollow-room':     { index: 0,  p53: 0,  name: 'Hollow room' },
  'wood-studio':     { index: 1,  p53: 4,  name: 'Wood studio' },
  'concert-hall':    { index: 2,  p53: 8,  name: 'Concert hall' },
  'stone-cathedral': { index: 3,  p53: 12, name: 'Stone cathedral' },
  'jazz-club':       { index: 4,  p53: 16, name: 'Jazz club' },
  'gold-plate':      { index: 5,  p53: 20, name: 'Gold plate' },
  'parking-garage':  { index: 6,  p53: 24, name: 'Parking garage' },
  'stairwell':       { index: 7,  p53: 28, name: 'Stairwell' },
  'tiled-bathroom':  { index: 8,  p53: 32, name: 'Tiled bathroom' },
  'dark-plate':      { index: 9,  p53: 36, name: 'Dark plate' },
  'spring-tank':     { index: 10, p53: 40, name: 'Spring tank' },
  'subway-tunnel':   { index: 11, p53: 44, name: 'Subway tunnel' },
  'piano-harp':      { index: 12, p53: 48, name: 'Piano harp' },
  'tape-chamber':    { index: 13, p53: 52, name: 'Tape chamber' },
  'oil-cistern':     { index: 14, p53: 56, name: 'Oil cistern' },
  'small-box':       { index: 15, p53: 60, name: 'Small box' },
  'forest-clearing': { index: 16, p53: 64, name: 'Forest clearing' },
  'empty-silo':      { index: 17, p53: 68, name: 'Empty silo' },
  'glass-atrium':    { index: 18, p53: 72, name: 'Glass atrium' },
  'canyon-echo':     { index: 19, p53: 76, name: 'Canyon echo' },
  'large-box':       { index: 20, p53: 80, name: 'Large box' },
  'metallic-bell':   { index: 21, p53: 84, name: 'Metallic bell' },
  'reverse-bloom':   { index: 22, p53: 88, name: 'Reverse bloom' },
  'broken-radio':    { index: 23, p53: 92, name: 'Broken radio' },
  'glass-harp':      { index: 24, p53: 96, name: 'Glass harp' },
});
const VERBLAB_CONVOLVE_P4 = 91; // LabSpace.h special(p[4]) == 10 (convolution)

/** Studio Templates in library/studio-templates/index.json */
const STUDIO_TEMPLATES = Object.freeze({
  'classical-orchestra': 'Concert Hall Orchestra',
  'drone-cathedral': 'Drone Cathedral',
  'house': 'Chicago House Studio',
  'string-quartet': 'String Quartet Chamber',
  'tape-lab': 'Tape & Chalk Lab',
  'techno': 'Detroit Techno Desk',
});

/** Stage presets in ui/spl/rooms/stages.spl */
const STAGE_PRESETS = Object.freeze({
  duo:       { size: 15, walls: 35, ear: 20 },
  quartet:   { size: 25, walls: 45, ear: 25 },
  orchestra: { size: 70, walls: 55, ear: 30 },
  church:    { size: 95, walls: 55, ear: 30 },
  around:    { size: 20, walls: 40, ear: 0 },
  line:      { size: 40, walls: 40, ear: 30 },
});

/** 3D Space Cube LFO shapes in ui/kit/space-cube.js */
const SPACE_LFO_SHAPES = Object.freeze({
  off: 0,
  orbit: 1,
  fig8: 2,
  helix: 3,
  pendulum: 4,
  bounce: 5,
  drift: 6,
});

/** Microphones in ui/presets/mics.json */
const MICS = Object.freeze({
  'Ribbon': 1,
  'Large condenser': 1,
  'Small omni': 1,
  'Stage dynamic': 1,
  'Carbon': 1,
  'Direct': 1,
});

/** Era masters in ui/presets/masters.json */
const ERAS = Object.freeze({
  'Shellac, 1930s': 1,
  'Single, 1965': 1,
  'LP, 1975': 1,
  'CD, 1985': 1,
  'CD, 2007': 1,
  'Streaming': 1,
  'Cassette': 1,
});

/** NotationKit SMuFL font packs */
const NOTATION_FONTS = Object.freeze({
  bravura: 1,
  petaluma: 1,
  leland: 1,
  sebastian: 1,
  leipzig: 1,
});

const ACCIDENTALS = Object.freeze({ standard: 1, quarter: 1, arrow: 1, cents: 1 });
const REPEATS_MODES = Object.freeze({ expand: 1, barline: 1 });
const CANVAS_PAPERS = Object.freeze({ slate: 1, parchment: 1, graph: 1, staff: 1, chalk: 1 });
const DENSITIES = Object.freeze({ sparse: 1, medium: 1, dense: 1 });
const PRACTICE_MODES = Object.freeze({ normal: 1, close: 1, wide: 1 });

/** PerformerKit & CompositionKit regional intonation profiles (matching kits/composition-kit/maqam.mjs) */
const PERFORMER_PROFILES = Object.freeze({
  'shelf':       { about: 'Unmodified theory shelf intonation' },
  'levant-folk': { about: 'Bayati sixth lowered 20 cents', mode: /bayati/i, index: 8, cents: -20 },
  'egypt':       { about: 'Rast third lowered 12 cents', mode: /rast/i, index: 3, cents: -12 },
  'syria':       { about: 'Rast third raised 12 cents', mode: /rast/i, index: 3, cents: 12 },
});

const PERFORMER_ORNAMENTS = Object.freeze({ plain: 1, roll: 1, octave: 1, turn: 1 });
const PERFORMER_TIMINGS = Object.freeze({ strict: 1, pocket: 1, rubato: 1, elastic: 1, free: 1 });
const PERFORMER_ARTICULATIONS = Object.freeze({ legato: 1, staccato: 1, detached: 1, accented: 1, breathy: 1, plucked: 1 });

const VOCAL_STYLES = Object.freeze({
  plain: 1, chest: 1, operatic: 1, folk: 1, whisper: 1, nasal: 1, bright: 1, dark: 1, gravel: 1,
});
const VOCAL_REGISTERS = Object.freeze({ chest: 1, mix: 1, head: 1, falsetto: 1 });
const QUALITY_AXES = Object.freeze(['energy', 'complexity', 'tension', 'groove', 'space', 'warmth']);

/** Known built-in visual transform preset ids (ui/os/music/transforms.js) */
const TRANSFORM_PRESETS = Object.freeze([
  'identity', 'invert-canon', 'retrograde', 'fugue-4', 'euclid-pulse', 'swing-echo', 'mirror-harmony',
]);

// ---------------------------------------------------------------------------
// Converters & song application
// ---------------------------------------------------------------------------

/** Convert a script space_lfo map into the Stage.cpp SpaceLfo object.
 * @param {any} spec */
function toSpaceLfo(spec) {
  if (!isObj(spec)) return null;
  const key = String(spec.shape || '').toLowerCase();
  const shape = Object.hasOwn(SPACE_LFO_SHAPES, key) ? SPACE_LFO_SHAPES[/** @type {keyof typeof SPACE_LFO_SHAPES} */ (key)] : 0;
  if (!shape) return null;
  return {
    shape,
    rate: clamp(Number(spec.rate ?? 32), 0, 100),
    size: clamp(Number(spec.size ?? 35), 0, 100),
    sync: spec.sync === false ? 0 : 1,
    phase: clamp(Number(spec.phase ?? 0), 0, 360),
    tilt: clamp(Number(spec.tilt ?? 0), -90, 90),
  };
}

/** Resolve a track index on a built song for a core member index or extra seat name.
 * @param {any} song @param {string} key */
function trackIndexFor(song, key) {
  const tracks = Array.isArray(song?.tracks) ? song.tracks : [];
  if (!tracks.length) return -1;
  const members = song?.band?.members;
  if (/^[0-3]$/.test(key) && Array.isArray(members) && Number.isInteger(members[+key])) {
    const idx = members[+key];
    return idx >= 0 && idx < tracks.length ? idx : -1;
  }
  const want = key.toUpperCase();
  return tracks.findIndex((/** @type {any} */ t) => String(t?.name || '').toUpperCase() === want);
}

/** Apply a VERBLAB convolution IR to the song's first VERBLAB bus insert (preserving decay/mix/tone).
 * @param {any} song @param {string} irId */
function applyVerblabIr(song, irId) {
  const ir = VERBLAB_IRS[/** @type {keyof typeof VERBLAB_IRS} */ (String(irId || '').toLowerCase())];
  if (!ir || !Array.isArray(song?.buses)) return false;
  for (const bus of song.buses) {
    if (!bus) continue;
    const slots = [];
    if (bus.type === 'VERBLAB') slots.push(bus);
    if (Array.isArray(bus.inserts)) {
      for (const ins of bus.inserts) if (ins && ins.type === 'VERBLAB') slots.push(ins);
    }
    if (slots.length) {
      const slot = slots[0];
      if (!Array.isArray(slot.p)) slot.p = Array(54).fill(0);
      while (slot.p.length < 54) slot.p.push(0);
      slot.p[4] = VERBLAB_CONVOLVE_P4;
      slot.p[53] = ir.p53;
      slot.irId = irId;
      slot.irName = ir.name;
      return true;
    }
  }
  return false;
}

/** Apply regional maqam intonation offset (matching kits/composition-kit/maqam.mjs) onto song.tuning.
 * @param {any} song @param {{ profile?: string, amount?: number }} perf @param {any} genre */
function applyRegionalProfile(song, perf, genre) {
  if (!perf?.profile || perf.profile === 'shelf') return false;
  const rule = PERFORMER_PROFILES[/** @type {keyof typeof PERFORMER_PROFILES} */ (perf.profile)];
  if (!rule || !('index' in rule) || !rule.mode) return false;
  const scaleLabel = String(song?.tuning?.name || genre?.theory?.scale || genre?.scale || genre?.mode || '');
  if (!rule.mode.test(scaleLabel)) return false;
  if (!song?.tuning || !Array.isArray(song.tuning.scale) || song.tuning.scale.length < 12) return false;
  const strength = clamp(perf.amount ?? 100, 0, 100) / 100;
  if (strength <= 0) return false;
  const next = song.tuning.scale.slice();
  // Apply offset idempotently relative to base profile marker
  const prev = song.tuning.profileOffset || 0;
  const delta = rule.cents * strength;
  next[rule.index] = Math.round((next[rule.index] - prev + delta) * 100) / 100;
  song.tuning = { ...song.tuning, scale: next, profile: perf.profile, profileAmount: Math.round(strength * 100), profileOffset: delta };
  return true;
}

/** Apply a genre's intelligence declarations onto a freshly built song.
 * @param {any} song
 * @param {any} genre
 * @param {{ transforms?: any, qanun?: Function }} [deps]
 * @returns {any} */
function apply(song, genre, deps = {}) {
  if (!song || !genre) return song;
  const band = (song.band ||= {});

  // 1. 3D Stage & Space Cube (room geometry + preset)
  const sp = isObj(genre.space) ? genre.space : null;
  const hasStage3d = isObj(genre.stage3d) && Object.keys(genre.stage3d).length > 0;
  if (sp && (sp.stage || sp.size != null || sp.walls != null || sp.ear != null || sp.aspect != null || hasStage3d)) {
    const preset = sp.stage && Object.hasOwn(STAGE_PRESETS, sp.stage)
      ? STAGE_PRESETS[/** @type {keyof typeof STAGE_PRESETS} */ (sp.stage)]
      : null;
    song.stage = {
      on: 1,
      size: sp.size ?? preset?.size ?? song.stage?.size ?? 40,
      walls: sp.walls ?? preset?.walls ?? song.stage?.walls ?? 45,
      ear: sp.ear ?? preset?.ear ?? song.stage?.ear ?? 25,
      aspect: sp.aspect ?? song.stage?.aspect ?? 50,
      mix: song.stage?.mix ?? 100,
      level: song.stage?.level ?? 50,
      ...(sp.stage ? { preset: sp.stage } : {}),
    };
  }
  if (sp) band.space = clone(sp);

  // 2. Per-member / extra-seat 3D placement, Space Cube LFOs, and microphones
  if (hasStage3d) {
    for (const [key, cfg] of Object.entries(genre.stage3d)) {
      if (!isObj(cfg)) continue;
      const idx = trackIndexFor(song, key);
      if (idx < 0) continue;
      const tr = song.tracks[idx];
      if (!tr) continue;
      if (cfg.depth != null) tr.depth = clamp(Number(cfg.depth), 0, 100);
      if (cfg.height != null) tr.height = clamp(Number(cfg.height), -100, 100);
      if (cfg.space_lfo) {
        const lfo = toSpaceLfo(cfg.space_lfo);
        if (lfo) {
          tr.spaceLfo = lfo;
          if (tr.depth == null) tr.depth = 30;
        }
      }
      if (cfg.mic && Object.hasOwn(MICS, cfg.mic)) {
        tr.mic = { name: cfg.mic, near: clamp(Number(cfg.mic_near ?? 0.5), 0, 30) };
      }
    }
  }

  // 3. VERBLAB convolution IR
  if (sp?.ir) {
    const ok = applyVerblabIr(song, sp.ir);
    if (!band.space) band.space = {};
    band.space.irApplied = ok;
  }

  // 4. Era master
  if (genre.era && Object.hasOwn(ERAS, genre.era)) {
    song.console = { ...(song.console || {}), era: genre.era };
    band.era = genre.era;
  }

  // 5. Studio Template room link
  if (genre.room) band.room = genre.room;

  // 6. PerformerKit & regional maqam intonation profile
  if (isObj(genre.performer)) {
    band.performer = clone(genre.performer);
    applyRegionalProfile(song, genre.performer, genre);
    if (genre.performer.ornament && genre.performer.ornament !== 'plain' && typeof deps.qanun === 'function') {
      const leadIdx = trackIndexFor(song, '3');
      const leadTrack = leadIdx >= 0 ? song.tracks[leadIdx] : null;
      if (leadTrack && Array.isArray(leadTrack.patterns)) {
        for (const pat of leadTrack.patterns) {
          if (Array.isArray(pat?.notes) && pat.notes.length) {
            pat.notes = deps.qanun(pat.notes, { bpm: song.bpm || 120, ornament: genre.performer.ornament });
          }
        }
      }
    }
  }

  // 7. Visual Transformation Language (ui/os/music/transforms.js)
  if (isObj(genre.transform)) {
    band.transform = clone(genre.transform);
    const T = deps.transforms || /** @type {any} */ (root).S88Transforms;
    if (T && typeof T.run === 'function' && Array.isArray(genre.transform.steps) && genre.transform.steps.length) {
      const leadIdx = trackIndexFor(song, '3');
      const leadTrack = leadIdx >= 0 ? song.tracks[leadIdx] : null;
      if (leadTrack && Array.isArray(leadTrack.patterns)) {
        const prog = {
          id: 'genre-transform',
          name: String(genre.name || 'Genre'),
          rows: 1,
          cols: genre.transform.steps.length,
          seed: song.band?.seed || 1,
          cells: genre.transform.steps.map((/** @type {any} */ st, /** @type {number} */ c) => ({
            r: 0, c, tile: st.tile, ...(isObj(st.params) ? { params: clone(st.params) } : {}),
          })),
        };
        try {
          const out = T.run(prog, leadTrack.patterns.map((/** @type {any} */ p) => p.notes || []));
          if (Array.isArray(out) && out.length === leadTrack.patterns.length) {
            leadTrack.patterns.forEach((/** @type {any} */ p, /** @type {number} */ i) => {
              if (Array.isArray(out[i])) p.notes = out[i];
            });
            band.transformApplied = true;
          }
        } catch { /* non-fatal: keep generated notes if transform program cannot run */ }
      }
    }
  }

  // 8. Qualities, Notation, Handwriting Canvas, Performance/Trading Fours, and Voice Lab metadata
  if (isObj(genre.qualities)) band.qualities = clone(genre.qualities);
  if (isObj(genre.notation)) band.notation = clone(genre.notation);
  if (isObj(genre.canvas)) band.canvas = clone(genre.canvas);
  if (isObj(genre.performance)) band.performance = clone(genre.performance);
  if (isObj(genre.vocal)) band.vocal = clone(genre.vocal);

  return song;
}

/** Audit how many genres declare each intelligence capability.
 * @param {any[]} genres */
function coverage(genres) {
  const list = Array.isArray(genres) ? genres : [];
  const count = (/** @type {(g: any) => boolean} */ fn) => list.filter(fn).length;
  return {
    total: list.length,
    room: count(g => !!g.room),
    era: count(g => !!g.era),
    console: count(g => !!g.console),
    space: count(g => !!g.space),
    ir: count(g => !!g.space?.ir),
    stage: count(g => !!g.space?.stage),
    stage3d: count(g => !!g.stage3d && Object.keys(g.stage3d).length > 0),
    mic: count(g => !!g.stage3d && Object.values(g.stage3d).some((/** @type {any} */ x) => !!x?.mic)),
    spaceLfo: count(g => !!g.stage3d && Object.values(g.stage3d).some((/** @type {any} */ x) => !!x?.space_lfo)),
    performer: count(g => !!g.performer),
    transform: count(g => !!g.transform),
    qualities: count(g => !!g.qualities),
    notation: count(g => !!g.notation),
    canvas: count(g => !!g.canvas),
    performance: count(g => !!g.performance),
    vocal: count(g => !!g.vocal),
    theory: count(g => !!g.theory),
    tuning: count(g => !!g.tuning || !!g.theory?.tuning),
    returns: count(g => !!g.returns),
  };
}

const API = {
  VERBLAB_IRS,
  VERBLAB_CONVOLVE_P4,
  STUDIO_TEMPLATES,
  STAGE_PRESETS,
  SPACE_LFO_SHAPES,
  MICS,
  ERAS,
  NOTATION_FONTS,
  ACCIDENTALS,
  REPEATS_MODES,
  CANVAS_PAPERS,
  DENSITIES,
  PRACTICE_MODES,
  PERFORMER_PROFILES,
  PERFORMER_ORNAMENTS,
  PERFORMER_TIMINGS,
  PERFORMER_ARTICULATIONS,
  VOCAL_STYLES,
  VOCAL_REGISTERS,
  QUALITY_AXES,
  TRANSFORM_PRESETS,
  toSpaceLfo,
  trackIndexFor,
  applyVerblabIr,
  applyRegionalProfile,
  apply,
  coverage,
};

root.S88GenreIntel = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
