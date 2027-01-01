// STELLATE 88: genre intelligence bridge (ui/genre-intel.js).
// What a genre says of the room and the players, put on a song just made:
//   - finish(), before the console plans: the era master and the microphones (ui/presets/masters.json, mics.json)
//   - apply(), after it: the stage and who stands on it (ui/os/app/stage.js), a VERBLAB recording (src/stellate88/LabImpulses.h),
//     a region's way with a maqam, and the lead's patterns through the transform tiles (ui/os/music/transforms.js)
// Stored with the genre and shown, and used by nothing yet (KEPT): room, qualities, notation, canvas, performance, vocal, and
// the performer's ornament, timing and articulation.
// Pure: zero DOM, zero audio engine. Exposes window.S88GenreIntel (and module.exports in Node).
(function (/** @type {typeof globalThis} */ root) {
'use strict';

/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** @template T @param {T} x @returns {T} */
const clone = x => (x === undefined ? x : JSON.parse(JSON.stringify(x)));

// ---------------------------------------------------------------------------
// Canonical catalogs (matched 1:1 with repo sources)
// ---------------------------------------------------------------------------

/** 25 built-in VERBLAB convolution IRs: index 0..24 matching LabImpulses.h & face.ftl (p4=91, p53=index*4). */
/** @type {Readonly<Record<string, GenreIr>>} */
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
/** @type {Readonly<Record<string, string>>} */
const STUDIO_TEMPLATES = Object.freeze({
  'classical-orchestra': 'Concert Hall Orchestra',
  'drone-cathedral': 'Drone Cathedral',
  'house': 'Chicago House Studio',
  'string-quartet': 'String Quartet Chamber',
  'tape-lab': 'Tape & Chalk Lab',
  'techno': 'Detroit Techno Desk',
});

/** Stage presets in ui/spl/rooms/stages.spl */
/** @type {S88GenreIntelApi['STAGE_PRESETS']} */
const STAGE_PRESETS = Object.freeze({
  duo:       { size: 15, walls: 35, ear: 20 },
  quartet:   { size: 25, walls: 45, ear: 25 },
  orchestra: { size: 70, walls: 55, ear: 30 },
  church:    { size: 95, walls: 55, ear: 30 },
  around:    { size: 20, walls: 40, ear: 0 },
  line:      { size: 40, walls: 40, ear: 30 },
});

/** 3D Space Cube LFO shapes in ui/kit/space-cube.js */
/** @type {Readonly<Record<string, number>>} */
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
/** @type {Readonly<Record<string, number>>} */
const MICS = Object.freeze({
  'Ribbon': 1,
  'Large condenser': 1,
  'Small omni': 1,
  'Stage dynamic': 1,
  'Carbon': 1,
  'Direct': 1,
});

/** Era masters in ui/presets/masters.json */
/** @type {Readonly<Record<string, number>>} */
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
/** @type {Readonly<Record<string, number>>} */
const NOTATION_FONTS = Object.freeze({
  bravura: 1,
  petaluma: 1,
  leland: 1,
  sebastian: 1,
  leipzig: 1,
});

/** @type {Readonly<Record<string, number>>} */
const ACCIDENTALS = Object.freeze({ standard: 1, quarter: 1, arrow: 1, cents: 1 });
/** @type {Readonly<Record<string, number>>} */
const REPEATS_MODES = Object.freeze({ expand: 1, barline: 1 });
/** @type {Readonly<Record<string, number>>} */
const CANVAS_PAPERS = Object.freeze({ slate: 1, parchment: 1, graph: 1, staff: 1, chalk: 1 });
/** @type {Readonly<Record<string, number>>} */
const DENSITIES = Object.freeze({ sparse: 1, medium: 1, dense: 1 });
/** @type {Readonly<Record<string, number>>} */
const PRACTICE_MODES = Object.freeze({ normal: 1, close: 1, wide: 1 });

/** (index: the step of tuning.scale, whose first is the key above the home note)
 * PerformerKit & CompositionKit regional intonation profiles (matching kits/composition-kit/maqam.mjs) */
/** @type {Readonly<Record<string, GenreRegion>>} */
const PERFORMER_PROFILES = Object.freeze({
  'shelf':       { about: 'Unmodified theory shelf intonation' },
  'levant-folk': { about: 'Bayati sixth lowered 20 cents', mode: /bayati/i, index: 7, cents: -20 },
  'egypt':       { about: 'Rast third lowered 12 cents', mode: /rast/i, index: 3, cents: -12 },
  'syria':       { about: 'Rast third raised 12 cents', mode: /rast/i, index: 3, cents: 12 },
});

/** @type {Readonly<Record<string, number>>} */
const PERFORMER_ORNAMENTS = Object.freeze({ plain: 1, roll: 1, octave: 1, turn: 1 });
/** @type {Readonly<Record<string, number>>} */
const PERFORMER_TIMINGS = Object.freeze({ strict: 1, pocket: 1, rubato: 1, elastic: 1, free: 1 });
/** @type {Readonly<Record<string, number>>} */
const PERFORMER_ARTICULATIONS = Object.freeze({ legato: 1, staccato: 1, detached: 1, accented: 1, breathy: 1, plucked: 1 });

/** @type {Readonly<Record<string, number>>} */
const VOCAL_STYLES = Object.freeze({
  plain: 1, chest: 1, operatic: 1, folk: 1, whisper: 1, nasal: 1, bright: 1, dark: 1, gravel: 1,
});
/** @type {Readonly<Record<string, number>>} */
const VOCAL_REGISTERS = Object.freeze({ chest: 1, mix: 1, head: 1, falsetto: 1 });
const QUALITY_AXES = Object.freeze(['energy', 'complexity', 'tension', 'groove', 'space', 'warmth']);

/** Said of every field that is stored and shown, and that nothing plays or draws by. */
const KEPT = 'Kept with the genre: nothing uses it yet';

// ---------------------------------------------------------------------------
// Converters & song application
// ---------------------------------------------------------------------------

/** A script's space_lfo as the stage's own (ui/os/app/stage.js).
 * @type {S88GenreIntelApi['toSpaceLfo']} */
function toSpaceLfo(spec) {
  const shape = spec ? SPACE_LFO_SHAPES[String(spec.shape || '').toLowerCase()] : 0;
  if (!spec || !shape) return null;
  return {
    shape,
    rate: clamp(spec.rate ?? 32, 0, 100),
    size: clamp(spec.size ?? 35, 0, 100),
    sync: spec.sync === false ? 0 : 1,
    phase: clamp(spec.phase ?? 0, 0, 360),
    tilt: clamp(spec.tilt ?? 0, -90, 90),
  };
}

/** The track of a chair ('0' to '3') or of an extra player, by name; -1: none.
 * @type {S88GenreIntelApi['trackIndexFor']} */
function trackIndexFor(song, key) {
  if (/^[0-3]$/.test(key)) {
    const at = song.band?.members?.[Number(key)];
    return at != null && song.tracks[at] ? at : -1;
  }
  const want = key.toUpperCase();
  return song.tracks.findIndex(t => t.name.toUpperCase() === want);
}

/** An effect slot's dials with a recording in it: the rest of them stay.
 * @type {S88GenreIntelApi['irDials']} */
function irDials(p, ir) {
  const dials = (p || []).slice(), room = VERBLAB_IRS[ir];
  while (dials.length < 54) dials.push(0);
  if (room) { dials[4] = VERBLAB_CONVOLVE_P4; dials[53] = room.p53; }
  return dials;
}

/** The recording put in the song's first VERBLAB on a bus. What the console set there moves with it, so that taking the
 * console off still takes its rooms off.
 * @type {S88GenreIntelApi['applyVerblabIr']} */
function applyVerblabIr(song, ir) {
  const room = VERBLAB_IRS[ir], buses = song.buses;
  if (!room || !buses) return false;
  const was = song.mixWas?.set;
  const consoles = !!was?.buses && JSON.stringify(was.buses) === JSON.stringify(buses);
  for (const bus of buses) {
    const slot = (bus?.inserts || []).find(x => x?.type === 'VERBLAB');
    if (!slot) continue;
    slot.p = irDials(slot.p, ir);
    slot.irId = ir;
    slot.irName = room.name;
    if (was && consoles) was.buses = clone(buses);
    return true;
  }
  return false;
}

/** A region's way with a maqam (as kits/composition-kit/maqam.mjs has it), on the song's tuning.
 * @type {S88GenreIntelApi['applyRegionalProfile']} */
function applyRegionalProfile(song, performer) {
  const now = song.tuning;
  if (!now || !Array.isArray(now.scale)) return false;
  // (first as it was: the step that was moved goes back)
  const { profile: _p, profileAmount: _a, profileIndex: had, profileOffset: off, ...plain } = now, scale = now.scale.slice();
  if (had != null && off && scale[had] != null) scale[had] = cents(scale[had] - off);
  /** @type {Tuning} */
  let next = { ...plain, scale };
  const rule = PERFORMER_PROFILES[performer?.profile || 'shelf'], amount = clamp(performer?.amount ?? 100, 0, 100);
  const at = rule?.index;
  if (rule?.mode?.test(now.name || '') && at != null && scale.length >= 12 && scale[at] != null && amount > 0) {
    const by = cents((rule.cents || 0) * amount / 100);
    scale[at] = cents(scale[at] + by);
    next = { ...next, profile: performer?.profile || 'shelf', profileAmount: amount, profileIndex: at, profileOffset: by };
  }
  if (JSON.stringify(next) === JSON.stringify(now)) return false;
  song.tuning = next;
  return true;
}
const cents = (/** @type {number} */ c) => Math.round(c * 100) / 100;

/** The seats of a genre that have a track in this song.
 * @param {GenreIntelSong} song @param {BandGenre} genre @returns {[Track, GenreSeat][]} */
const seatsOf = (song, genre) => {
  /** @type {[Track, GenreSeat][]} */
  const out = [];
  for (const [key, seat] of Object.entries(genre.stage3d || {})) {
    const track = song.tracks[trackIndexFor(song, key)];
    if (track && seat) out.push([track, seat]);
  }
  return out;
};

/** What the console plans with, so that it is heard: the era the song is finished as, and the microphones.
 * @type {S88GenreIntelApi['finish']} */
function finish(song, genre) {
  if (!genre) return song;
  if (genre.era && Object.hasOwn(ERAS, genre.era)) song.console = { ...(song.console || {}), era: genre.era };
  for (const [track, seat] of seatsOf(song, genre)) {
    if (seat.mic && Object.hasOwn(MICS, seat.mic)) track.mic = { name: seat.mic, near: clamp(seat.mic_near ?? 0.5, 0, 30) };
  }
  return song;
}

/** @type {S88GenreIntelApi['transform']} */
function transform(song,genre,T){
  const band=song.band||(song.band={});
  const steps = genre.transform?.steps;
  if (steps?.length) band.transform = clone({ steps });
  if (steps?.length && T && !band.transformApplied) {
    const lead = song.tracks[trackIndexFor(song, '3')], seed = band.seed || 1;
    for (const [i, pat] of (lead?.patterns || []).entries()) {
      if (!pat.notes?.length) continue;
      const prog = { id: 'genre-transform', name: genre.name, rows: 1, cols: steps.length, seed: seed + i, cells: steps.map((x, c) => ({ r: 0, c, tile: x.tile, params: { ...x.params } })) };
      const played = T.run(prog, pat.notes, { key: song.key ?? 0, scale: song.scale || 'MAJOR', seed: seed + i }).notes;
      const end = pat.len ?? Infinity;
      pat.notes = played.filter(n=>n.s>=0&&n.s<end).map(n=>({...n,l:Math.min(n.l||1,end-n.s)}));
      band.transformApplied = true;
    }
  }

}

/** All that a genre says of the room and the players, on a song just made (and through its console, which had finish() first).
 * @type {S88GenreIntelApi['apply']} */
function apply(song, genre, deps = {}) {
  if (!genre) return song;
  const band = song.band || {};
  song.band = band;
  finish(song, genre);
  if (genre.era) band.era = genre.era;
  const sp = genre.space, seats = seatsOf(song, genre);

  // 1. the stage, and who stands where on it
  if (sp && (sp.stage || sp.size != null || sp.walls != null || sp.ear != null || sp.aspect != null || seats.length)) {
    const preset = STAGE_PRESETS[sp.stage || ''], now = song.stage || {};
    song.stage = {
      on: 1,
      size: sp.size ?? preset?.size ?? now.size ?? 40,
      walls: sp.walls ?? preset?.walls ?? now.walls ?? 45,
      ear: sp.ear ?? preset?.ear ?? now.ear ?? 25,
      aspect: sp.aspect ?? now.aspect ?? 50,
      mix: now.mix ?? 100,
      level: now.level ?? 50,
      ...(sp.stage ? { preset: sp.stage } : {}),
    };
  }
  for (const [track, seat] of seats) {
    if (seat.depth != null) track.depth = clamp(seat.depth, 0, 100);
    if (seat.height != null) track.height = clamp(seat.height, -100, 100);
    const lfo = toSpaceLfo(seat.space_lfo);
    if (lfo) { track.spaceLfo = lfo; track.depth ??= 30; }
  }

  // 2. the recording of a room (band.space is the band's own: the slots one shared space emptied)
  if (sp) band.place = clone(sp);
  if (sp?.ir) applyVerblabIr(song, sp.ir);

  // 3. a region's way with its maqam
  if (genre.performer) { band.performer = clone(genre.performer); applyRegionalProfile(song, genre.performer); }

  // 4. the lead's patterns through its tiles, each with a seed of its own
  transform(song,genre,deps.transforms);

  // 5. kept with the song (KEPT)
  if (genre.room) band.room = genre.room;
  if (genre.qualities) band.qualities = clone(genre.qualities);
  if (genre.notation) band.notation = clone(genre.notation);
  if (genre.canvas) band.canvas = clone(genre.canvas);
  if (genre.performance) band.performance = clone(genre.performance);
  if (genre.vocal) band.vocal = clone(genre.vocal);
  return song;
}

/** How many genres say each thing.
 * @type {S88GenreIntelApi['coverage']} */
function coverage(genres) {
  const count = (/** @type {(g: BandGenre) => unknown} */ has) => genres.filter(has).length;
  const seat = (/** @type {(x: GenreSeat) => unknown} */ has) => count(g => Object.values(g.stage3d || {}).some(has));
  return {
    total: genres.length,
    room: count(g => g.room), era: count(g => g.era), space: count(g => g.space), ir: count(g => g.space?.ir), stage: count(g => g.space?.stage),
    stage3d: seat(() => true), mic: seat(x => x.mic), spaceLfo: seat(x => x.space_lfo),
    performer: count(g => g.performer), transform: count(g => g.transform), qualities: count(g => g.qualities), notation: count(g => g.notation),
    canvas: count(g => g.canvas), performance: count(g => g.performance), vocal: count(g => g.vocal), theory: count(g => g.theory),
    tuning: count(g => g.tuning), returns: count(g => g.returns),
  };
}

/** @type {S88GenreIntelApi} */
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
  KEPT,
  toSpaceLfo,
  trackIndexFor,
  irDials,
  applyVerblabIr,
  applyRegionalProfile,
  finish,
  transform,
  apply,
  coverage,
};

root.S88GenreIntel = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
