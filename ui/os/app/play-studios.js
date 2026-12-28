// STELLATE 88: Play Studios (SOLAR SYSTEM, THE BANDSTAND, SOUND GARDEN, STORYBOARD, POCKET INSTRUMENT).
// Logic, live state, real-song sync, and S88C commands for five non-DAW playable composing studios.
// No drawing here.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, U = window.S88State.U, O = window.S88Ops, Doc = window.S88Doc;
const H = window.S88Chords, Host = window.S88Host;
const clamp = Host.clamp;
const AA = /** @type {any} */ (A);

/** @typedef {{ id: string, title: string, icon: string, tag: string, about: string, say: string, editor: string }} PlayStudioMeta */
/** @type {PlayStudioMeta[]} */
const PLAY_STUDIOS = [
  { id: 'solar', title: S88L10n.t('ui-play-studios-solar-system-title'), icon: 'noteOrbit', tag: 'PLAY', editor: 'notes',
    about: S88L10n.t('ui-play-studios-orbits-are-rhythms-and-the-sun-about'),
    say: S88L10n.t('ui-play-studios-click-the-sun-to-change-chords-notice') },
  { id: 'bandstand', title: S88L10n.t('ui-play-studios-the-bandstand-title'), icon: 'vidStadium', tag: 'PLAY', editor: 'mix',
    about: S88L10n.t('ui-play-studios-place-your-band-on-an-acoustic-about'),
    say: S88L10n.t('ui-play-studios-drag-players-across-the-stage-for-notice') },
  { id: 'garden', title: S88L10n.t('ui-play-studios-sound-garden-title'), icon: 'vidFlower', tag: 'PLAY', editor: 'notes',
    about: S88L10n.t('ui-play-studios-plant-chime-stones-and-warm-reeds-about'),
    say: S88L10n.t('ui-play-studios-click-terrain-to-plant-stones-reeds-notice') },
  { id: 'storyboard', title: S88L10n.t('ui-play-studios-storyboard-title'), icon: 'vidInMix', tag: 'PLAY', editor: 'arrange',
    about: S88L10n.t('ui-play-studios-compose-in-four-comic-panels-shape-about'),
    say: S88L10n.t('ui-play-studios-click-any-panel-to-hear-its-notice') },
  { id: 'pocket', title: S88L10n.t('ui-play-studios-pocket-play-title'), icon: 'piano', tag: 'PLAY', editor: 'notes',
    about: S88L10n.t('ui-play-studios-expressive-play-surface-chord-harp-scale-about'),
    say: S88L10n.t('ui-play-studios-sweep-across-the-surface-to-play-notice') },
  { id: 'jam', title: S88L10n.t('ui-play-studios-jam-room-title'), icon: 'pBand', tag: 'PLAY', editor: 'mix',
    about: S88L10n.t('ui-play-studios-live-multiuser-ost-jam-sync-song-about'),
    say: S88L10n.t('ui-play-studios-click-start-jam-for-instant-multi-notice') },
  { id: 'subway', title: S88L10n.t('ui-play-studios-harmonic-subway-title'), icon: 'chord', tag: 'PLAY', editor: 'chords',
    about: S88L10n.t('ui-play-studios-plot-a-chord-journey-on-a-about'),
    say: S88L10n.t('ui-play-studios-click-stations-to-plot-your-chord-notice') },
  { id: 'duet', title: S88L10n.t('ui-play-studios-call-response-title'), icon: 'mPOLY', tag: 'PLAY', editor: 'notes',
    about: S88L10n.t('ui-play-studios-play-a-short-phrase-and-hear-about'),
    say: S88L10n.t('ui-play-studios-tap-notes-on-the-scale-strip-notice') },
];
AA.playStudios = PLAY_STUDIOS;

// ======================================================================= musical helpers
const orbitShift = (/** @type {number} */ radius) => (radius < 0.4 ? 1 : radius > 0.72 ? -1 : 0) * (M.octave(M.song)?.per || 12);
/** A key class in octave OCT, counting from C4 at key 60. @param {number} pc @param {number} oct */
function atOctave(pc, oct) {
  const per = M.octave(M.song)?.per || 12;
  return 60 + ((pc - 60) % per + per) % per + (oct - 4) * per;
}
function scaleSteps() {
  return M.octave(M.song)?.steps || M.scaleSteps(M.song.scale) || M.SCALES.MAJOR;
}

/** @param {number} degree @param {number} [baseOct] */
function scaleMidi(degree, baseOct = 4) {
  const st = scaleSteps(), n = st.length, key = M.octave(M.song)?.key ?? M.song.key ?? 0;
  const oct = Math.floor(degree / n), idx = ((degree % n) + n) % n;
  return clamp(atOctave(key, baseOct + oct) + st[idx], 24, 108);
}

/** a chord to fill place k of a short progression: the song's own round again @param {number} k @returns {Chord} */
function fillChord(k) { const chs = ensureChords(); return Object.assign({}, chs[k % chs.length]); }
/** @returns {Chord[]} */
function ensureChords() {
  const progs = M.song.progs || [];
  if (progs[0] && Array.isArray(progs[0].chords) && progs[0].chords.length) return progs[0].chords;
  return [
    { deg: 'I', q: 'MAJ7', inv: 0, beats: 4 },
    { deg: 'VI', q: 'M7', inv: 0, beats: 4 },
    { deg: 'IV', q: 'MAJ7', inv: 0, beats: 4 },
    { deg: 'V', q: '7', inv: 0, beats: 4 },
  ];
}

/** @param {Chord} ch @param {number} [oct] @returns {number[]} */
function chordMidis(ch, oct = 4) {
  ch ||= { deg: 'I', q: 'MAJ', inv: 0, beats: 4 };
  const keyed = M.octave(M.song)?.put(ch);
  const pc = keyed?.root ?? H.rootPc(ch, M.song), ivs = /** @type {number[]} */ (keyed?.tones || H.intervals(ch.q));
  return ivs.map(iv => clamp(atOctave(pc, oct) + iv, 24, 108));
}

/** trigger a short real-engine note on any track without disturbing selection
 * @param {number} t @param {number} midi @param {number} [vel] @param {number} [durMs] */
function playNote(t, midi, vel = 96, durMs = 220) {
  const tr = M.song.tracks[t]; if (!tr) return;
  const n = tr.mode === 3 ? M.padOf(tr, midi) : clamp(Math.round(midi), 24, 108);
  const v = clamp(Math.round(vel), 20, 127);
  if (AA.jam && AA.jam.state && AA.jam.state.connected) {
    AA.jam.sendNote(t, n, v, true);
    setTimeout(() => { if (AA.jam) AA.jam.sendNote(t, n, 0, false); }, durMs);
  }
  try {
    if (M.start) M.start();
    if (M.liveNoteOn) {
      M.liveNoteOn(t, n, v);
      setTimeout(() => { try { if (M.liveNoteOff) M.liveNoteOff(t, n); } catch (e) { /* noop */ } }, durMs);
    } else if (M.noteOn) {
      M.noteOn(t, n, v);
      setTimeout(() => { try { if (M.noteOff) M.noteOff(t, n); } catch (e) { /* noop */ } }, durMs);
    }
  } catch (e) { /* headless or engine idle */ }
}

/** audition a chord gently on the first pitched track
 * @param {Chord} ch @param {number} [t] */
function playChord(ch, t) {
  const trIdx = t != null && M.song.tracks[t] && M.song.tracks[t].mode !== 3 ? t
    : Math.max(0, M.song.tracks.findIndex(tr => tr && tr.mode !== 3 && tr.mode !== 4));
  const notes = chordMidis(ch, 3);
  notes.forEach((n, i) => setTimeout(() => playNote(trIdx, n, 88 - i * 6, 460), i * 24));
}

/** Bjorklund-style Euclidean step distribution @param {number} hits @param {number} steps @param {number} [rot] */
function euclid(hits, steps, rot = 0) {
  const k = clamp(hits | 0, 1, steps), out = [];
  for (let i = 0; i < steps; ++i) {
    const a = Math.floor((i * k) / steps), b = Math.floor(((i + 1) * k) / steps);
    if (b > a) out.push((i + rot) % steps);
  }
  return out;
}

// ======================================================================= live studio state
const WEATHERS = [
  { id: 'DAWN', label: S88L10n.t('ui-play-studios-dawn-label'), key: 0, scale: 'MAJOR', bpm: 104, tip: S88L10n.t('ui-play-studios-c-major-warm-morning-light-at-tip') },
  { id: 'RAIN', label: S88L10n.t('ui-play-studios-rain-label'), key: 2, scale: 'DORIAN', bpm: 88, tip: S88L10n.t('ui-play-studios-d-dorian-reflective-rain-at-88-tip') },
  { id: 'DUSK', label: S88L10n.t('ui-play-studios-dusk-label'), key: 9, scale: 'MINOR', bpm: 96, tip: S88L10n.t('ui-play-studios-a-minor-twilight-breeze-at-96-tip') },
  { id: 'BLOOM', label: S88L10n.t('ui-play-studios-bloom-label'), key: 5, scale: 'LYDIAN', bpm: 116, tip: S88L10n.t('ui-play-studios-f-lydian-floating-shimmer-at-116-tip') },
];

const STORY_THEMES = ['DAWN', 'CITY', 'STORM', 'STARS'];
const STORY_TITLES = ['OPENING', 'THE RISE', 'THE TURN', 'HOME'];
const STORY_CAPS = [
  S88L10n.t('ui-play-studios-quiet-pulse-as-the-curtain-lifts-tip'),
  S88L10n.t('ui-play-studios-warm-chords-lean-into-the-groove-tip'),
  'A sudden lift in color and sky',
  S88L10n.t('ui-play-studios-everything-settles-back-on-the-root-tip'),
];

const POCKET_VOICES = [
  { id: 'PIANO', label: S88L10n.t('ui-play-studios-piano-label'), gm: 0 },
  { id: 'MARIMBA', label: S88L10n.t('ui-play-studios-marimba-label'), gm: 12 },
  { id: 'GUITAR', label: S88L10n.t('ui-play-studios-guitar-label'), gm: 24 },
  { id: 'STRINGS', label: S88L10n.t('ui-play-studios-strings-label'), gm: 48 },
  { id: 'BRASS', label: S88L10n.t('ui-play-studios-brass-label'), gm: 61 },
  { id: 'FLUTE', label: S88L10n.t('ui-play-studios-flute-label'), gm: 73 },
];

const ENERGY_NAMES = ['REST', 'SPARSE', 'POCKET', 'SOLO'];

const SUBWAY_STATIONS = [
  { id: 0, x: 0.20, y: 0.50, name: 'CENTRAL', ch: { deg: 'I', q: 'MAJ7', inv: 0, beats: 4 } },
  { id: 1, x: 0.38, y: 0.26, name: 'VELVET', ch: { deg: 'VI', q: 'M7', inv: 0, beats: 4 } },
  { id: 2, x: 0.56, y: 0.26, name: 'MEADOW', ch: { deg: 'IV', q: 'MAJ7', inv: 0, beats: 4 } },
  { id: 3, x: 0.78, y: 0.50, name: 'GRAND', ch: { deg: 'V', q: '7', inv: 0, beats: 4 } },
  { id: 4, x: 0.38, y: 0.74, name: 'BLUE NOTE', ch: { deg: 'II', q: 'M7', inv: 0, beats: 4 } },
  { id: 5, x: 0.56, y: 0.74, name: 'LANTERN', ch: { deg: 'III', q: 'M7', inv: 0, beats: 4 } },
  { id: 6, x: 0.20, y: 0.20, name: 'STARLIGHT', ch: { deg: 'bVI', q: 'MAJ7', inv: 0, beats: 4 } },
  { id: 7, x: 0.78, y: 0.20, name: 'HORIZON', ch: { deg: 'bVII', q: '9', inv: 0, beats: 4 } },
  { id: 8, x: 0.20, y: 0.80, name: 'MIDNIGHT', ch: { deg: 'IV', q: 'M7', inv: 0, beats: 4 } },
  { id: 9, x: 0.78, y: 0.80, name: 'SKYLINE', ch: { deg: 'I', q: 'ADD9', inv: 0, beats: 4 } },
];
const SUBWAY_LINES = [
  { id: 'GOLD', label: S88L10n.t('ui-play-studios-gold-pop-label'), col: /** @type {Colour} */ ('amber'), stops: [0, 3, 1, 2] },
  { id: 'BLUE', label: S88L10n.t('ui-play-studios-blue-jazz-label'), col: /** @type {Colour} */ ('mB'), stops: [4, 3, 0, 1] },
  { id: 'CORAL', label: S88L10n.t('ui-play-studios-coral-film-label'), col: /** @type {Colour} */ ('mO'), stops: [0, 6, 7, 9] },
  { id: 'GREEN', label: S88L10n.t('ui-play-studios-green-lift-label'), col: /** @type {Colour} */ ('mG'), stops: [1, 2, 0, 5] },
];

const DUET_STYLES = ['ECHO', 'ANSWER', 'HARMONY', 'JAZZ'];

const PS = {
  // a studio that makes its own notes (the orbits, the garden) playing alone: the song's patterns stay silent
  run: false,
  shown: 0, // (when one of them was last on screen: the space bar and the top bar's PLAY are its own while it is)
  solar: {
    chordIdx: 0,
    spin: true,
    lastTick: 0,
    sunPulse: 0,
    /** @type {{ t: number, radius: number, angle: number, steps: number, rate: number, flash: number, spoke: number }[]} */
    planets: [],
  },
  band: {
    cue: 'POCKET',
    cueAt: 0,
    /** @type {Record<number, number>} */
    energy: {},
    /** @type {Record<number, number>} */
    savedLevel: {},
  },
  garden: {
    tool: 'STONE',
    weather: 'DAWN',
    lastTick: 0,
    nextId: 1,
    /** @type {{ id: number, x: number, y: number, kind: 'STONE' | 'REED', flash: number }[]} */
    plants: [],
    /** @type {{ x: number, y: number, vx: number, vy: number, cool: number }[]} */
    flies: [],
    /** @type {{ x: number, y: number, at: number, col: Colour }[]} */
    ripples: [],
    /** @type {{ midi: number, vel: number, len: number }[]} */
    recent: [],
  },
  story: {
    sel: 0,
    cards: [0, 1, 2, 3].map(k => ({
      title: STORY_TITLES[k],
      theme: STORY_THEMES[k],
      caption: STORY_CAPS[k],
      mood: 'STEADY',
      flash: 0,
    })),
  },
  pocket: {
    mode: 'HARP',
    voice: 'PIANO',
    oct: 0,
    activeIdx: -1,
    activeAt: 0,
    lastMidi: 60,
    lastY: 0.5,
  },
  subway: {
    line: 'GOLD',
    route: [0, 3, 1, 2],
    activeStop: 0,
    flashAt: 0,
  },
  duet: {
    style: 'ANSWER',
    /** @type {{ deg: number, midi: number, s: number }[]} */
    call: [
      { deg: 0, midi: 60, s: 0 },
      { deg: 2, midi: 64, s: 2 },
      { deg: 4, midi: 67, s: 4 },
      { deg: 3, midi: 65, s: 6 },
    ],
    /** @type {{ deg: number, midi: number, s: number }[]} */
    answer: [
      { deg: 4, midi: 67, s: 8 },
      { deg: 2, midi: 64, s: 10 },
      { deg: 1, midi: 62, s: 12 },
      { deg: 0, midi: 60, s: 14 },
    ],
    answeringAt: 0,
  },
};

function syncSolarPlanets() {
  const n = Math.min(6, Math.max(1, M.song.tracks.length));
  if (PS.solar.planets.length === n) return;
  const defs = [
    { radius: 0.28, steps: 4, rate: 1.0 },
    { radius: 0.42, steps: 5, rate: 0.75 },
    { radius: 0.56, steps: 3, rate: 0.5 },
    { radius: 0.70, steps: 7, rate: 1.25 },
    { radius: 0.82, steps: 6, rate: 0.625 },
    { radius: 0.92, steps: 2, rate: 0.375 },
  ];
  PS.solar.planets = Array.from({ length: n }, (_, t) => {
    const prev = PS.solar.planets[t], d = defs[t % defs.length];
    return prev || { t, radius: d.radius, angle: (t * 1.15) % (Math.PI * 2), steps: d.steps, rate: d.rate, flash: 0, spoke: -1 };
  });
}

function seedGarden() {
  if (PS.garden.plants.length) return;
  const init = [
    { x: 0.22, y: 0.62, kind: /** @type {'STONE'} */ ('STONE') },
    { x: 0.38, y: 0.34, kind: /** @type {'REED'} */ ('REED') },
    { x: 0.54, y: 0.52, kind: /** @type {'STONE'} */ ('STONE') },
    { x: 0.70, y: 0.28, kind: /** @type {'REED'} */ ('REED') },
    { x: 0.80, y: 0.66, kind: /** @type {'STONE'} */ ('STONE') },
  ];
  PS.garden.plants = init.map(p => ({ id: PS.garden.nextId++, x: p.x, y: p.y, kind: p.kind, flash: 0 }));
  PS.garden.flies = [
    { x: 0.30, y: 0.45, vx: 0.14, vy: -0.09, cool: 0 },
    { x: 0.66, y: 0.48, vx: -0.11, vy: 0.12, cool: 0 },
  ];
}

/** @param {string} id */
function ensurePlayReady(id) {
  syncSolarPlanets();
  seedGarden();
  if (id === 'storyboard' || id === 'solar') {
    const progs = M.song.progs || [];
    if (!progs.length || !(progs[0].chords || []).length) {
      const chs = ensureChords();
      const next = progs.length ? O.clone(progs) : [{ name: 'STORY', chords: [] }];
      next[0].chords = chs;
      Doc.dispatch([O.set(['progs'], next)], { label: S88L10n.t('ui-play-studios-play-studio-chords-label') });
    }
  }
}

/** One of the studios that play themselves is being drawn. Coming back to one finds it stopped. */
function onScreen() {
  const t = Date.now();
  if (t - PS.shown > 1000) PS.run = false;
  PS.shown = t;
}
/** @returns {boolean} whether PLAY belongs to the studio on screen, not to the song */
AA.studioPlays = () => Date.now() - PS.shown < 600;
/** The song's own PLAY, pressed while such a studio is up: the studio starts or stops, the song stays silent */
AA.studioPlay = () => { C.exec('play.run', {}); };
AA.studioStop = () => { PS.run = false; };

/** Advance live planetary motion and trigger real notes on beam crossings @param {number} now */
function tickSolar(now) {
  onScreen();
  syncSolarPlanets();
  const st = PS.solar;
  if (!st.lastTick) { st.lastTick = now; return; }
  const dt = clamp((now - st.lastTick) / 1000, 0, 0.08);
  st.lastTick = now;
  const active = st.spin || PS.run || A.playing();
  if (!active || dt <= 0) return;
  const bpm = M.song.bpm || 120;
  const chs = ensureChords(), ch = chs[st.chordIdx % chs.length];
  const notes = chordMidis(ch, 3);
  for (const pl of st.planets) {
    const tr = M.song.tracks[pl.t];
    if (!tr) continue;
    const speed = (bpm / 120) * pl.rate * 0.85;
    pl.angle = (pl.angle + dt * speed) % (Math.PI * 2);
    const spoke = Math.floor((pl.angle / (Math.PI * 2)) * pl.steps) % pl.steps;
    if (spoke !== pl.spoke) {
      pl.spoke = spoke;
      if (!tr.mute && (PS.run || A.playing())) {
        pl.flash = now;
        const octShift = orbitShift(pl.radius);
        const midi = tr.mode === 3 ? (spoke % 4) : clamp(notes[(pl.t + spoke) % notes.length] + octShift, 30, 96);
        playNote(pl.t, midi, Math.round(78 + (1 - pl.radius) * 40), 210);
      }
    }
  }
}

/** Advance Sound Garden fireflies and trigger plants on contact @param {number} now */
function tickGarden(now) {
  onScreen();
  seedGarden();
  const gd = PS.garden;
  if (!gd.lastTick) { gd.lastTick = now; return; }
  const dt = clamp((now - gd.lastTick) / 1000, 0, 0.06);
  gd.lastTick = now;
  if (dt <= 0) return;
  const speedScale = (M.song.bpm || 120) / 110;
  for (const f of gd.flies) {
    f.x += f.vx * dt * speedScale;
    f.y += f.vy * dt * speedScale;
    if (f.x < 0.04) { f.x = 0.04; f.vx = Math.abs(f.vx); }
    if (f.x > 0.96) { f.x = 0.96; f.vx = -Math.abs(f.vx); }
    if (f.y < 0.06) { f.y = 0.06; f.vy = Math.abs(f.vy); }
    if (f.y > 0.94) { f.y = 0.94; f.vy = -Math.abs(f.vy); }
    if (now < f.cool) continue;
    for (const p of gd.plants) {
      const dx = f.x - p.x, dy = f.y - p.y;
      if (dx * dx + dy * dy < 0.0028) {
        // gentle elastic bounce with slight angle drift so loops evolve organically
        const ang = Math.atan2(dy, dx) + (Math.sin(now * 0.003 + p.id) * 0.35);
        const spd = Math.hypot(f.vx, f.vy) || 0.16;
        f.vx = Math.cos(ang) * spd;
        f.vy = Math.sin(ang) * spd;
        f.cool = now + 220;
        p.flash = now;
        const deg = Math.round((1 - p.y) * 13);
        const midi = scaleMidi(deg, p.kind === 'REED' ? 3 : 4);
        const vel = p.kind === 'REED' ? 84 : 108;
        const len = p.kind === 'REED' ? 4 : 2;
        gd.ripples.push({ x: p.x, y: p.y, at: now, col: p.kind === 'REED' ? 'mG' : 'amber' });
        if (gd.ripples.length > 16) gd.ripples.shift();
        gd.recent.push({ midi, vel, len });
        if (gd.recent.length > 16) gd.recent.shift();
        if (PS.run || A.playing()) playNote(U.track, midi, vel, p.kind === 'REED' ? 520 : 180);
        break;
      }
    }
  }
  gd.ripples = gd.ripples.filter(r => now - r.at < 750);
}

/** place or remove a garden element at normalized coordinates @param {number} x @param {number} y */
function gardenTap(x, y) {
  seedGarden();
  const gd = PS.garden, nx = clamp(x, 0.05, 0.95), ny = clamp(y, 0.06, 0.94), now = Date.now();
  if (gd.tool === 'ERASE') {
    const idx = gd.plants.findIndex(p => (p.x - nx) ** 2 + (p.y - ny) ** 2 < 0.004);
    if (idx >= 0) { gd.plants.splice(idx, 1); Host.say(S88L10n.t('ui-play-studios-removed-plant-notice')); }
    else if (gd.flies.length > 1) { gd.flies.pop(); Host.say(S88L10n.t('ui-play-studios-released-a-firefly-notice')); }
    return;
  }
  if (gd.tool === 'FIREFLY') {
    if (gd.flies.length >= 6) gd.flies.shift();
    const ang = (gd.flies.length * 1.7 + 0.5);
    gd.flies.push({ x: nx, y: ny, vx: Math.cos(ang) * 0.16, vy: Math.sin(ang) * 0.16, cool: 0 });
    Host.say(S88L10n.t('ui-play-studios-released-firefly-length-active-notice', { length: String(gd.flies.length) }));
    return;
  }
  if (gd.plants.length >= 24) gd.plants.shift();
  const kind = gd.tool === 'REED' ? 'REED' : 'STONE';
  gd.plants.push({ id: gd.nextId++, x: nx, y: ny, kind, flash: now });
  const deg = Math.round((1 - ny) * 13), midi = scaleMidi(deg, kind === 'REED' ? 3 : 4);
  gd.ripples.push({ x: nx, y: ny, at: now, col: kind === 'REED' ? 'mG' : 'amber' });
  gd.recent.push({ midi, vel: kind === 'REED' ? 86 : 108, len: kind === 'REED' ? 4 : 2 });
  if (gd.recent.length > 16) gd.recent.shift();
  playNote(U.track, midi, kind === 'REED' ? 86 : 108, kind === 'REED' ? 480 : 200);
}

/** stage coordinates of a track from real mix params @param {number} t */
function stageCoord(t) {
  const tr = M.song.tracks[t];
  if (!tr) return { x: 0, y: 0.5, pan: 0, level: 80, send: 20 };
  const pan = clamp(tr.pan || 0, -100, 100);
  const level = clamp(tr.level == null ? 80 : tr.level, 0, 100);
  const send = clamp((tr.sends && tr.sends[0]) || 0, 0, 100);
  return { x: pan / 100, y: clamp(1 - level / 100, 0.06, 0.94), pan, level, send };
}

/** harmonize a Storyboard chord brighter, darker, or twisted @param {Chord} ch @param {string} mood @returns {Chord} */
function mutateChord(ch, mood) {
  const c = Object.assign({ deg: 'I', q: 'MAJ', inv: 0, beats: 4 }, ch);
  const DEGS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const idx = Math.max(0, DEGS.indexOf(String(c.deg || 'I').replace(/^[b#]/, '').toUpperCase()));
  if (mood === 'BRIGHTER') {
    const nextQ = c.q === 'MIN' || c.q === 'M7' ? 'MAJ7' : c.q === 'MAJ' ? 'MAJ7' : c.q === 'MAJ7' ? 'ADD9' : c.q === 'ADD9' ? '9' : 'MAJ7';
    return Object.assign({}, c, { q: nextQ });
  }
  if (mood === 'DARKER') {
    const nextQ = c.q === 'MAJ' || c.q === 'MAJ7' || c.q === 'ADD9' ? 'M7' : c.q === 'M7' ? 'MIN9' : c.q === 'MIN9' ? 'M7B5' : 'M7';
    return Object.assign({}, c, { q: nextQ });
  }
  // TWIST: modal borrow or Neo-Riemannian shift
  const twistDegs = ['bVI', 'bVII', 'III', 'II', 'bIII', 'IV', 'VI'];
  const twistQs = ['MAJ7', '9', 'M7', 'SUS4', 'MAJ7', 'MIN9', '7'];
  const pick = (idx + 2) % twistDegs.length;
  return Object.assign({}, c, { deg: twistDegs[pick], root: undefined, q: twistQs[pick] });
}

/** Pocket surface pitches for HARP / RIBBON / PADS */
function pocketPitches() {
  const octShift = PS.pocket.oct * (M.octave(M.song)?.per || 12);
  if (PS.pocket.mode === 'HARP') {
    const chs = ensureChords(), ch = chs[PS.solar.chordIdx % chs.length];
    /** @type {number[]} */ const out = [];
    for (let oct = 3; oct <= 5; ++oct) {
      for (const m of chordMidis(ch, oct + PS.pocket.oct)) {
        if (!out.includes(m)) out.push(m);
      }
    }
    return out.sort((a, b) => a - b).slice(0, 12);
  }
  if (PS.pocket.mode === 'RIBBON') {
    return Array.from({ length: 15 }, (_, i) => clamp(scaleMidi(i, 3) + octShift, 24, 108));
  }
  // PADS: 8 slots (drums 0..7 or 8 scale chord roots)
  const tr = M.song.tracks[U.track];
  if (tr && tr.mode === 3) return [0, 1, 2, 3, 4, 5, 6, 7];
  return Array.from({ length: 8 }, (_, i) => clamp(scaleMidi(i, 3) + octShift, 24, 96));
}

/** trigger a pocket play gesture @param {number} idx @param {number} ny 0 (top) to 1 (bottom) */
function pocketPlay(idx, ny) {
  const tr = M.song.tracks[U.track];
  if (!tr) return;
  const list = pocketPitches();
  const i = clamp(idx | 0, 0, Math.max(0, list.length - 1));
  const val = list[i];
  const expr = clamp(1 - ny, 0, 1);
  const vel = clamp(Math.round(52 + expr * 75), 30, 127);
  PS.pocket.activeIdx = i;
  PS.pocket.activeAt = Date.now();
  PS.pocket.lastY = ny;
  PS.pocket.lastMidi = val;
  if (M) M.modWheel = expr;
  if (PS.pocket.mode === 'PADS' && tr.mode !== 3) {
    // play a lush triad on each chord pad
    const st = scaleSteps();
    const triad = [scaleMidi(i, 3 + PS.pocket.oct), scaleMidi(i + 2, 3 + PS.pocket.oct), scaleMidi(i + 4, 3 + PS.pocket.oct)];
    if (st.length >= 7) triad.push(scaleMidi(i + 6, 3 + PS.pocket.oct));
    triad.forEach((n, k) => setTimeout(() => playNote(U.track, n, Math.max(40, vel - k * 6), 420), k * 14));
  } else {
    playNote(U.track, val, vel, PS.pocket.mode === 'HARP' ? 420 : 280);
  }
}

/** Compose a stylized musical response to the player's Call phrase */
function buildDuetAnswer() {
  const call = PS.duet.call.length ? PS.duet.call : [{ deg: 0, midi: scaleMidi(0, 4), s: 0 }, { deg: 2, midi: scaleMidi(2, 4), s: 2 }, { deg: 4, midi: scaleMidi(4, 4), s: 4 }];
  const st = PS.duet.style;
  /** @type {{ deg: number, midi: number, s: number }[]} */
  const ans = call.map((n, i) => {
    const last = i === call.length - 1;
    let deg = n.deg;
    if (st === 'ECHO') deg = last ? 0 : n.deg + (i % 2 ? 1 : 0);
    else if (st === 'ANSWER') deg = last ? 0 : clamp(6 - n.deg, 0, 7);
    else if (st === 'HARMONY') deg = clamp(n.deg + 2, 0, 9);
    else deg = last ? (call[0].deg === 0 ? 4 : 0) : clamp(call[call.length - 1 - i].deg + (i % 2 ? 1 : -1), 0, 8);
    return { deg, midi: scaleMidi(deg, 4), s: 8 + Math.min(7, n.s) };
  });
  PS.duet.answer = ans;
  PS.duet.answeringAt = Date.now();
  return ans;
}

AA.playState = {
  data: PS,
  WEATHERS,
  POCKET_VOICES,
  ENERGY_NAMES,
  SUBWAY_STATIONS,
  SUBWAY_LINES,
  DUET_STYLES,
  buildDuetAnswer,
  ensurePlayReady,
  ensureChords,
  chordMidis,
  scaleMidi,
  tickSolar,
  tickGarden,
  gardenTap,
  stageCoord,
  pocketPitches,
  pocketPlay,
  playNote,
  playChord,
};

// ======================================================================= S88C commands
C.defs('studios', [
  { id: 'play.run', args: { on: 'int?' }, label: () => (PS.run ? S88L10n.t('command-play-run-label') : S88L10n.t('command-play-run-label-2')), icon: () => (PS.run ? 'stop' : 'play'),
    on: () => PS.run,
    copyKeys: 't',
    when: () => true, gen: () => ({}),
    run: (c, a) => {
      PS.run = a.on != null ? !!a.on : !PS.run;
      if (PS.run) {
        if (A.playing()) A.transport('STOP'); // (the song is not what this plays)
        try { if (M.start) M.start(); } catch (e) { /* the audio starts at the first note */ }
      }
    } },
  { id: 'play.solarChord', args: { dir: 'int?' }, copyKeys: 'lt', icon: 'chord',

    when: () => true, gen: () => ({ dir: 1 }),
    run: (c, a) => {
      ensurePlayReady('solar');
      const chs = ensureChords(), d = a.dir == null ? 1 : (a.dir >= 0 ? 1 : -1);
      PS.solar.chordIdx = (PS.solar.chordIdx + d + chs.length) % chs.length;
      PS.solar.sunPulse = Date.now();
      const ch = chs[PS.solar.chordIdx];
      playChord(ch);
      Host.say(S88L10n.t('ui-play-studios-sun-chord-value-notice', { value: String(H.name(ch, M.song)) }));
    } },
  { id: 'play.solarOrbit', args: { t: 'int', radius: 'num?', steps: 'int?' }, copyKeys: 'lt', icon: 'noteOrbit',

    when: (c, a) => !!c.s.tracks[a.t | 0], gen: () => ({ t: 0, radius: 0.5, steps: 5 }),
    run: (c, a) => {
      syncSolarPlanets();
      const t = a.t | 0, pl = PS.solar.planets.find(p => p.t === t);
      if (!pl) return [];
      if (a.radius != null) pl.radius = clamp(+a.radius, 0.22, 0.94);
      if (a.steps != null) pl.steps = clamp(Math.round(+a.steps), 1, 12);
      else pl.steps = clamp(Math.round(2 + (1 - pl.radius) * 8), 2, 10);
      pl.rate = clamp(1.4 - pl.radius * 0.9, 0.35, 1.5);
      pl.flash = Date.now();
      const sendVal = clamp(Math.round(pl.radius * 68), 0, 90);
      const chs = ensureChords(), notes = chordMidis(chs[PS.solar.chordIdx % chs.length], 3);
      const octShift = orbitShift(pl.radius);
      playNote(t, c.s.tracks[t].mode === 3 ? (pl.steps % 6) : clamp(notes[t % notes.length] + octShift, 30, 96), 96, 200);
      return [O.set(['tracks', t, 'sends', 0], sendVal)];
    } },
  { id: 'play.solarCommit', args: {}, copyKeys: 'lt', icon: 'check',

    when: () => M.song.tracks.length > 0, gen: () => ({}),
    run: c => {
      syncSolarPlanets();
      const chs = ensureChords(), ch = chs[PS.solar.chordIdx % chs.length], notes = chordMidis(ch, 3);
      /** @type {Op[]} */ const ops = [];
      for (const pl of PS.solar.planets) {
        const tr = c.s.tracks[pl.t];
        if (!tr || tr.mode === 4 || tr.mute) continue;
        const pi = A.patternIndex(pl.t), pat = tr.patterns && tr.patterns[pi];
        if (!pat) continue;
        const len = pat.len || 16, steps = euclid(pl.steps, len, pl.t);
        const octShift = orbitShift(pl.radius);
        const written = steps.map((s, k) => ({
          s,
          n: tr.mode === 3 ? ((pl.t + k) % 4) : clamp(notes[(pl.t + k) % notes.length] + octShift, 30, 96),
          l: tr.mode === 3 ? 1 : Math.max(1, Math.min(4, Math.floor(len / Math.max(2, pl.steps)))),
          v: clamp(Math.round(80 + (1 - pl.radius) * 40), 50, 124),
        }));
        ops.push(O.set(['tracks', pl.t, 'patterns', pi, 'notes'], written));
      }
      Host.say(S88L10n.t('ui-play-studios-stamped-orbital-patterns-into-length-track-notice', { length: String(ops.length), value: (ops.length === 1) ? 'yes' : 'no' }));
      return ops;
    } },
  { id: 'play.stagePos', args: { t: 'int', x: 'num', y: 'num' }, copyKeys: 'lt', icon: 'hand',

    when: (c, a) => !!c.s.tracks[a.t | 0], gen: () => ({ t: 0, x: 0, y: 0.35 }),
    run: (c, a) => {
      const t = a.t | 0, x = clamp(+a.x, -1, 1), y = clamp(+a.y, 0.04, 0.96);
      const pan = Math.round(x * 100);
      const level = clamp(Math.round((1 - y) * 100), 10, 100);
      const send = clamp(Math.round(y * 78), 0, 90);
      return [
        O.set(['tracks', t, 'pan'], pan),
        O.set(['tracks', t, 'level'], level),
        O.set(['tracks', t, 'sends', 0], send),
      ];
    } },
  { id: 'play.stageEnergy', args: { t: 'int' }, copyKeys: 'lt', icon: 'mixSolo',

    when: (c, a) => !!c.s.tracks[a.t | 0], gen: () => ({ t: 0 }),
    run: (c, a) => {
      const t = a.t | 0, tr = c.s.tracks[t];
      const cur = tr.mute ? 0 : (PS.band.energy[t] != null ? PS.band.energy[t] : 2);
      const next = (cur + 1) % 4;
      PS.band.energy[t] = next;
      const lvl = next === 0 ? (tr.level || 80) : next === 1 ? 58 : next === 2 ? 82 : 100;
      Host.say(tr.name + ': ' + ENERGY_NAMES[next]);
      return [
        O.set(['tracks', t, 'mute'], next === 0 ? 1 : 0),
        O.set(['tracks', t, 'level'], lvl),
      ];
    } },
  { id: 'play.stageCue', args: { cue: 'str' }, label: (c, a) => String(a.cue || 'POCKET').toUpperCase(), icon: 'vidStadium',
    copyKeys: 't',
    when: (c, a) => ['POCKET', 'BREAK', 'SWELL', 'SOLO', 'FILL'].includes(String(a.cue || '').toUpperCase()),
    on: (c, a) => PS.band.cue === String(a.cue || '').toUpperCase(),
    gen: () => ({ cue: 'POCKET' }),
    run: (c, a) => {
      const cue = String(a.cue || 'POCKET').toUpperCase();
      PS.band.cue = cue; PS.band.cueAt = Date.now();
      /** @type {Op[]} */ const ops = [];
      if (cue === 'FILL') {
        M.fill = !M.fill;
        Host.say(M.fill ? S88L10n.t('ui-play-studios-band-cue-turnaround-fill-notice') : S88L10n.t('ui-play-studios-band-cue-fill-off-notice'));
        return [];
      }
      c.s.tracks.forEach((tr, i) => {
        if (cue === 'POCKET') {
          PS.band.energy[i] = 2;
          ops.push(O.set(['tracks', i, 'mute'], 0), O.set(['tracks', i, 'level'], 82), O.set(['tracks', i, 'sends', 0], 22));
        } else if (cue === 'BREAK') {
          const keep = tr.mode === 3 || i === 0;
          PS.band.energy[i] = keep ? 3 : 0;
          ops.push(O.set(['tracks', i, 'mute'], keep ? 0 : 1), O.set(['tracks', i, 'level'], keep ? 96 : tr.level || 80));
        } else if (cue === 'SWELL') {
          PS.band.energy[i] = 3;
          ops.push(O.set(['tracks', i, 'mute'], 0), O.set(['tracks', i, 'level'], 96), O.set(['tracks', i, 'sends', 0], 54));
        } else if (cue === 'SOLO') {
          const focus = i === U.track;
          PS.band.energy[i] = focus ? 3 : 1;
          ops.push(O.set(['tracks', i, 'mute'], 0), O.set(['tracks', i, 'level'], focus ? 100 : 48));
        }
      });
      Host.say(S88L10n.t('ui-play-studios-band-cue-cue-notice', { cue: String(cue) }));
      return ops;
    } },
  { id: 'play.gardenTool', args: { tool: 'str' }, label: (c, a) => String(a.tool || 'STONE').toUpperCase(), icon: 'vidFlower',
    copyKeys: 't',
    when: (c, a) => ['STONE', 'REED', 'FIREFLY', 'ERASE'].includes(String(a.tool || '').toUpperCase()),
    on: (c, a) => PS.garden.tool === String(a.tool || '').toUpperCase(),
    gen: () => ({ tool: 'STONE' }),
    run: (c, a) => { PS.garden.tool = String(a.tool || 'STONE').toUpperCase(); } },
  { id: 'play.gardenWeather', args: { preset: 'str' }, label: (c, a) => String(a.preset || 'DAWN').toUpperCase(), icon: 'vidSunrise',
    copyKeys: 't',
    when: (c, a) => WEATHERS.some(w => w.id === String(a.preset || '').toUpperCase()),
    on: (c, a) => PS.garden.weather === String(a.preset || '').toUpperCase(),
    gen: () => ({ preset: 'DAWN' }),
    run: (c, a) => {
      const w = WEATHERS.find(q => q.id === String(a.preset || '').toUpperCase()) || WEATHERS[0];
      PS.garden.weather = w.id;
      Host.say(S88L10n.t('ui-play-studios-weather-label-value-scale-bpm-bpm-notice', { label: String(w.label), value: String(M.NOTE_NAMES[w.key]), scale: String(w.scale), bpm: String(w.bpm) }));
      return [O.set(['key'], w.key), O.set(['scale'], w.scale), O.set(['bpm'], w.bpm)];
    } },
  { id: 'play.gardenClear', args: {}, copyKeys: 'lt', icon: 'newdoc',

    when: () => true, gen: () => ({}),
    run: () => {
      PS.garden.plants = [];
      PS.garden.flies = [];
      PS.garden.ripples = [];
      PS.garden.recent = [];
      seedGarden();
      Host.say(S88L10n.t('ui-play-studios-replanted-a-fresh-sound-garden-notice'));
    } },
  { id: 'play.gardenCapture', args: {}, copyKeys: 'lt', icon: 'rec',

    when: () => { const tr = M.song.tracks[U.track]; return !!tr && tr.mode !== 4; },
    gen: () => ({}),
    run: c => {
      seedGarden();
      const t = c.t, tr = c.s.tracks[t], pi = A.patternIndex(t), pat = tr && tr.patterns && tr.patterns[pi];
      if (!pat) return [];
      const len = pat.len || 16;
      const sorted = PS.garden.plants.slice().sort((a, b) => a.x - b.x);
      const written = sorted.map(p => ({
        s: clamp(Math.floor(p.x * len), 0, len - 1),
        n: tr.mode === 3 ? clamp(Math.floor((1 - p.y) * M.padsOf(tr)), 0, M.padsOf(tr) - 1) : scaleMidi(Math.round((1 - p.y) * 13), p.kind === 'REED' ? 3 : 4),
        l: p.kind === 'REED' ? 4 : 2,
        v: p.kind === 'REED' ? 88 : 108,
      }));
      Host.say(S88L10n.t('ui-play-studios-captured-length-garden-notes-to-name-notice', { length: String(written.length), name: String(tr.name) }));
      return [O.set(['tracks', t, 'patterns', pi, 'notes'], written)];
    } },
  { id: 'play.storySelect', args: { k: 'int' }, label: (c, a) => S88L10n.t('command-play-story-select-label', { value: String(((a.k | 0) + 1)) }), icon: 'vidInMix',
    copyKeys: 't',
    when: (c, a) => (a.k | 0) >= 0 && (a.k | 0) < 4,
    on: (c, a) => PS.story.sel === (a.k | 0),
    gen: () => ({ k: 0 }),
    run: (c, a) => {
      const k = clamp(a.k | 0, 0, 3);
      PS.story.sel = k;
      PS.story.cards[k].flash = Date.now();
      const chs = ensureChords(), ch = chs[k % chs.length];
      playChord(ch);
      if (c.s.sections[k]) U.arrange.at = k;
      Host.say(S88L10n.t('ui-play-studios-scene-value-title-value2-notice', { value: String((k + 1)), title: String(PS.story.cards[k].title), value2: String(H.name(ch, M.song)) }));
    } },
  { id: 'play.storyMood', args: { k: 'int', mood: 'str' }, label: (c, a) => String(a.mood || 'BRIGHTER').toUpperCase(), icon: 'chord',
    copyKeys: 't',
    when: (c, a) => (a.k | 0) >= 0 && (a.k | 0) < 4 && ['BRIGHTER', 'DARKER', 'TWIST'].includes(String(a.mood || '').toUpperCase()),
    gen: () => ({ k: 0, mood: 'BRIGHTER' }),
    run: (c, a) => {
      const k = clamp(a.k | 0, 0, 3), mood = String(a.mood || 'BRIGHTER').toUpperCase();
      PS.story.sel = k;
      PS.story.cards[k].mood = mood;
      PS.story.cards[k].flash = Date.now();
      const progs = c.s.progs && c.s.progs.length ? O.clone(c.s.progs) : [{ name: 'STORY', chords: ensureChords() }];
      const chs = progs[0].chords && progs[0].chords.length ? progs[0].chords : ensureChords();
      while (chs.length <= k) chs.push(fillChord(chs.length));
      chs[k] = mutateChord(chs[k], mood);
      progs[0].chords = chs;
      playChord(chs[k]);
      Host.say(S88L10n.t('ui-play-studios-scene-value-mood-value2-notice', { value: String((k + 1)), mood: String(mood), value2: String(H.name(chs[k], M.song)) }));
      return [O.set(['progs'], progs)];
    } },
  { id: 'play.storyCaption', args: { k: 'int', text: 'str?' }, copyKeys: 'lt', icon: 'pencil',

    when: (c, a) => (a.k | 0) >= 0 && (a.k | 0) < 4,
    gen: () => ({ k: 0, text: 'Warm light over the drums' }),
    run: (c, a) => {
      const k = clamp(a.k | 0, 0, 3);
      if (a.text != null) { PS.story.cards[k].caption = String(a.text).slice(0, 64); return; }
      if (Host.prompt) {
        Host.prompt({ title: S88L10n.t('ui-play-studios-scene-value-caption-title', { value: String((k + 1)) }), text: S88L10n.t('ui-play-studios-lyric-or-mood-line-for-title-text', { title: String(PS.story.cards[k].title) }), value: PS.story.cards[k].caption, max: 64 },
          val => { if (val != null && String(val).trim()) PS.story.cards[k].caption = String(val).trim().slice(0, 64); });
      }
    } },
  { id: 'play.storyKeep', args: {}, copyKeys: 'lt', icon: 'check',

    when: () => true, gen: () => ({}),
    run: c => {
      const progs = c.s.progs && c.s.progs.length ? O.clone(c.s.progs) : [{ name: 'STORY', chords: ensureChords() }];
      while (progs[0].chords.length < 4) progs[0].chords.push(fillChord(progs[0].chords.length));
      /** @type {Op[]} */ const ops = [O.set(['progs'], progs)];
      const scenes = O.clone(c.s.scenes || []);
      const sections = O.clone(c.s.sections || []);
      for (let k = 0; k < 4; ++k) {
        const name = PS.story.cards[k].title.slice(0, 24);
        if (scenes[k]) scenes[k].name = name;
        else if (scenes[0]) scenes.push(Object.assign(O.clone(scenes[0]), { id: 's' + (scenes.length + 1), name }));
        const sc = scenes[Math.min(k, Math.max(0, scenes.length - 1))];
        if (!sections[k] && sc) sections.push({ scene: String(sc.id || 's1'), bars: 4, repeat: 1 });
      }
      if (scenes.length) ops.push(O.set(['scenes'], scenes));
      if (sections.length) ops.push(O.set(['sections'], sections));
      Host.say(S88L10n.t('ui-play-studios-wrote-4-scene-storyboard-into-song-notice'));
      return ops;
    } },
  { id: 'play.pocketMode', args: { mode: 'str' }, label: (c, a) => String(a.mode || 'HARP').toUpperCase(), icon: 'piano',
    copyKeys: 't',
    when: (c, a) => ['HARP', 'RIBBON', 'PADS'].includes(String(a.mode || '').toUpperCase()),
    on: (c, a) => PS.pocket.mode === String(a.mode || '').toUpperCase(),
    gen: () => ({ mode: 'HARP' }),
    run: (c, a) => { PS.pocket.mode = String(a.mode || 'HARP').toUpperCase(); PS.pocket.activeIdx = -1; } },
  { id: 'play.pocketVoice', args: { preset: 'str' }, label: (c, a) => String(a.preset || 'PIANO').toUpperCase(), icon: 'pSound',
    copyKeys: 't',
    when: (c, a) => POCKET_VOICES.some(v => v.id === String(a.preset || '').toUpperCase()) && !!c.tr && c.tr.mode !== 4,
    on: (c, a) => PS.pocket.voice === String(a.preset || '').toUpperCase(),
    gen: () => ({ preset: 'PIANO' }),
    run: async (c, a) => {
      const v = POCKET_VOICES.find(q => q.id === String(a.preset || '').toUpperCase()) || POCKET_VOICES[0];
      PS.pocket.voice = v.id;
      if (c.tr.mode === 3) C.exec('track.mode', { v: 0 });
      if (C.can('sound.builtGm', { value: v.gm })) await C.exec('sound.builtGm', { value: v.gm });
      Host.say(S88L10n.t('ui-play-studios-voice-label-notice', { label: String(v.label) }));
      return null;
    } },
  { id: 'play.pocketOct', args: { d: 'int' }, label: (c, a) => (a.d < 0 ? S88L10n.t('command-play-pocket-oct-label') : S88L10n.t('command-play-pocket-oct-label-2')), icon: (c, a) => (a.d < 0 ? 'left' : 'right'),
    copyKeys: 't',
    when: (c, a) => Math.abs(a.d | 0) === 1,
    gen: () => ({ d: 1 }),
    run: (c, a) => { PS.pocket.oct = clamp(PS.pocket.oct + (a.d < 0 ? -1 : 1), -2, 2); Host.say(S88L10n.t('ui-play-studios-octave-value-yes-no-oct-notice', { value: (PS.pocket.oct >= 0) ? 'yes' : 'no', oct: String(PS.pocket.oct) })); } },
  { id: 'play.subwayStop', args: { i: 'int' }, label: (c, a) => (SUBWAY_STATIONS[a.i | 0] || SUBWAY_STATIONS[0]).name, icon: 'chord',
    copyKeys: 't',
    when: (c, a) => !!SUBWAY_STATIONS[a.i | 0], gen: () => ({ i: 0 }),
    run: (c, a) => {
      const i = clamp(a.i | 0, 0, SUBWAY_STATIONS.length - 1), st = SUBWAY_STATIONS[i];
      if (PS.subway.route.length >= 8) PS.subway.route.shift();
      PS.subway.route.push(i);
      PS.subway.activeStop = PS.subway.route.length - 1;
      PS.subway.flashAt = Date.now();
      playChord(st.ch);
      Host.say(S88L10n.t('ui-play-studios-stop-length-name-value-notice', { length: String(PS.subway.route.length), name: String(st.name), value: String(H.name(st.ch, M.song)) }));
    } },
  { id: 'play.subwayLine', args: { line: 'str' }, label: (c, a) => String(a.line || 'GOLD').toUpperCase(), icon: 'chord',
    copyKeys: 't',
    when: (c, a) => SUBWAY_LINES.some(l => l.id === String(a.line || '').toUpperCase()),
    on: (c, a) => PS.subway.line === String(a.line || '').toUpperCase(),
    gen: () => ({ line: 'GOLD' }),
    run: (c, a) => {
      const ln = SUBWAY_LINES.find(l => l.id === String(a.line || '').toUpperCase()) || SUBWAY_LINES[0];
      PS.subway.line = ln.id;
      PS.subway.route = ln.stops.slice();
      PS.subway.activeStop = 0;
      PS.subway.flashAt = Date.now();
      playChord(SUBWAY_STATIONS[ln.stops[0]].ch);
      Host.say(ln.label + ': ' + ln.stops.map(s => H.name(SUBWAY_STATIONS[s].ch, M.song)).join(' → '));
    } },
  { id: 'play.subwayClear', args: {}, copyKeys: 'lt', icon: 'del',

    when: () => true, gen: () => ({}),
    run: () => { PS.subway.route = []; PS.subway.activeStop = 0; Host.say(S88L10n.t('ui-play-studios-cleared-subway-route-notice')); } },
  { id: 'play.subwayCommit', args: {}, copyKeys: 'lt', icon: 'check',

    when: () => PS.subway.route.length > 0, gen: () => ({}),
    run: c => {
      const chs = PS.subway.route.map(i => Object.assign({}, (SUBWAY_STATIONS[i] || SUBWAY_STATIONS[0]).ch));
      const progs = c.s.progs && c.s.progs.length ? O.clone(c.s.progs) : [{ name: 'SUBWAY', chords: [] }];
      progs[0].chords = chs;
      Host.say(S88L10n.t('ui-play-studios-committed-length-stop-subway-route-to-notice', { length: String(chs.length) }));
      return [O.set(['progs'], progs)];
    } },
  { id: 'play.duetNote', args: { deg: 'int' }, label: (c, a) => S88L10n.t('command-play-duet-note-label', { value: String(((a.deg | 0) + 1)) }), icon: 'piano',
    copyKeys: 't',
    when: (c, a) => (a.deg | 0) >= 0 && (a.deg | 0) <= 12, gen: () => ({ deg: 0 }),
    run: (c, a) => {
      const deg = clamp(a.deg | 0, 0, 12), midi = scaleMidi(deg, 4);
      if (PS.duet.call.length >= 6) PS.duet.call = [];
      PS.duet.call.push({ deg, midi, s: PS.duet.call.length * 1 });
      playNote(U.track, midi, 102, 260);
    } },
  { id: 'play.duetStyle', args: { style: 'str' }, label: (c, a) => String(a.style || 'ANSWER').toUpperCase(), icon: 'mPOLY',
    copyKeys: 't',
    when: (c, a) => DUET_STYLES.includes(String(a.style || '').toUpperCase()),
    on: (c, a) => PS.duet.style === String(a.style || '').toUpperCase(),
    gen: () => ({ style: 'ANSWER' }),
    run: (c, a) => { PS.duet.style = String(a.style || 'ANSWER').toUpperCase(); buildDuetAnswer(); Host.say(S88L10n.t('ui-play-studios-duet-style-style-notice', { style: String(PS.duet.style) })); } },
  { id: 'play.duetAnswer', args: {}, copyKeys: 'lt', icon: 'play',

    when: () => true, gen: () => ({}),
    run: () => {
      const ans = buildDuetAnswer();
      const stepMs = Math.round(15000 / (M.song.bpm || 120));
      ans.forEach((n, i) => setTimeout(() => playNote(U.track, n.midi, 94, Math.max(180, stepMs * 2)), i * stepMs * 2));
      Host.say(S88L10n.t('ui-play-studios-stellate-answered-in-style-style-length-notice', { style: String(PS.duet.style), length: String(ans.length) }));
    } },
  { id: 'play.duetClear', args: {}, copyKeys: 'lt', icon: 'newdoc',

    when: () => true, gen: () => ({}),
    run: () => { PS.duet.call = []; PS.duet.answer = []; Host.say(S88L10n.t('ui-play-studios-ready-for-a-new-call-phrase-notice')); } },
  { id: 'play.duetKeep', args: {}, copyKeys: 'lt', icon: 'check',

    when: () => { const tr = M.song.tracks[U.track]; return !!tr && tr.mode !== 4; }, gen: () => ({}),
    run: c => {
      const t = c.t, tr = c.s.tracks[t], pi = A.patternIndex(t), pat = tr && tr.patterns && tr.patterns[pi];
      if (!pat) return [];
      const ans = PS.duet.answer.length ? PS.duet.answer : buildDuetAnswer();
      const len = pat.len || 16;
      const notes = PS.duet.call.map((n, i) => ({ s: Math.min(len - 1, i * 2), n: tr.mode === 3 ? (n.deg % 8) : n.midi, l: 2, v: 104 }))
        .concat(ans.map((n, i) => ({ s: Math.min(len - 1, 8 + i * 2), n: tr.mode === 3 ? (n.deg % 8) : n.midi, l: 2, v: 92 })));
      Host.say(S88L10n.t('ui-play-studios-stamped-length-note-call-response-duet-notice', { length: String(notes.length), name: String(tr.name) }));
      return [O.set(['tracks', t, 'patterns', pi, 'notes'], notes)];
    } },
]);
})();
