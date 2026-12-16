// STELLATE 88 Studio UI SDK core (ui/os/app/sdk.js): pure logic & schema, zero drawing.
// Registers A.roomKinds.sdk (surface: "sdk") so SPL studio scripts and LLMs can compose
// real musical UI components (note_editor, fifths, chord_editor, chord_lane, chord_voices,
// rack, knobs, mixer, keyboard, xy_pad, video, actions, text) inside declarative layouts
// (split_h, split_v, panel, tabs) across desktop PIXEL/MODERN and mobile LO-RES.
(function () {
'use strict';
const A = window.S88App, C = window.S88C, M = window.S88, U = window.S88State.U, L = window.S88L, Host = window.S88Host;
const AA = /** @type {any} */ (A);
const clamp = Host.clamp;

/** Declarative SDK catalog for LLM and SPL introspection */
const COMPONENTS = [
  { kind: 'note_editor', about: 'Live Piano Roll, Drum Grid, Step Sequencer, or ABC Staff', props: { track: 'int?', view: '"auto"|"roll"|"steps"|"staff"', toolbar: 'bool?', trackPick: 'bool?' } },
  { kind: 'fifths', about: 'Interactive Circle of Fifths with progression arrows and key modulation', props: { prog: 'int?', compact: 'bool?' } },
  { kind: 'chord_editor', about: 'Interactive chord degree, quality, inversion, and bass editor', props: { prog: 'int?' } },
  { kind: 'chord_lane', about: 'Clickable chord progression strip with add and audition controls', props: { prog: 'int?' } },
  { kind: 'chord_voices', about: '4-voice chord voicing matrix with live drag and playback', props: { prog: 'int?' } },
  { kind: 'song_form', about: 'Live OST section/arrangement launcher with scene triggers', props: {} },
  { kind: 'auto_lane', about: 'Arrangement-spanning breakpoint automation curve bound to any ParamTarget', props: { target: 'ParamTarget', mode: '"override"|"offset"?' } },
  { kind: 'auto_lanes', about: 'Stacked arrangement-spanning automation lanes aligned to song sections', props: { targets: 'ParamTarget[]?' } },
  { kind: 'synth_face', about: 'Track voice mode (POLY/MONO/DRUMS/AUDIO), filter, and sound chip controls', props: { track: 'int?' } },
  { kind: 'chip_macros', about: '1988 chip table arpeggiator and macro pattern controller', props: { track: 'int?' } },
  { kind: 'rack', about: 'Interactive modular synth rack with draggable patch cables and faceplates', props: { track: 'int?' } },
  { kind: 'knobs', about: 'Macro knob/slider strip wired to synth rack or track/song parameters', props: { items: '[{ label, module?, knob?, track?, param?, lo?, hi? }]' } },
  { kind: 'mixer', about: 'Multi-track mixer with level faders, pan, and mute toggles', props: { tracks: 'int[]?' } },
  { kind: 'sound_stage', about: '2D spatial stage for stereo pan, hall depth, and live Jam peer presence', props: {} },
  { kind: 'jam_bar', about: 'Multiuser OST Jam Room bar: Start/Leave, Sync Song, Sync Play, P2P, and Relay', props: {} },
  { kind: 'keyboard', about: 'Scale-locked playable touch/mouse keys with live Jam Room broadcast', props: { track: 'int?', oct: 'int?', keys: 'int?' } },
  { kind: 'xy_pad', about: 'Expressive 2D XY performance surface mapped to any two parameters', props: { label: 'str?', x: 'ParamTarget', y: 'ParamTarget' } },
  { kind: 'video', about: 'Live VSE-88 video chip preview monitor with social crop and title card', props: {} },
  { kind: 'solar_orbits', about: 'Orbital Euclidean rhythm planets generating live multi-track grooves', props: {} },
  { kind: 'subway_map', about: 'Harmonic Subway transit map for building chord progressions across lines', props: {} },
  { kind: 'call_response', about: 'Interactive melodic duet composer with live call-and-response replies', props: {} },
  { kind: 'rhythm_garden', about: 'Living step garden where planted seeds grow evolving melodic phrases', props: {} },
  { kind: 'storyboard', about: 'Visual mood & story scene cards that steer chords, energy, and timbre', props: {} },
  { kind: 'pocket_play', about: 'Expressive touch harp, ribbon, and chord pad instrument surface', props: {} },
  { kind: 'actions', about: 'Uniform row of buttons wired to any S88C command', props: { items: '[{ cmd, args?, label, icon?, primary? }]' } },
  { kind: 'text', about: 'Styled text/status block with live {song}, {bpm}, {key}, {scale}, {track}, {chord} tokens', props: { lines: 'str[]' } },
];

/** Canonical typed ParamTarget catalog bridging track, patch, chip, song, and VSE-88 video params */
const PARAM_CATALOG = [
  { param: 'cutoff', scope: 'track', label: 'FILTER', min: 0, max: 100, unit: '%' },
  { param: 'res', scope: 'track', label: 'RES', min: 0, max: 100, unit: '%' },
  { param: 'drive', scope: 'track', label: 'DRIVE', min: 0, max: 100, unit: '%' },
  { param: 'fenv', scope: 'track', label: 'FILT ENV', min: -100, max: 100, unit: '%' },
  { param: 'glide', scope: 'track', label: 'GLIDE', min: 0, max: 100, unit: '%' },
  { param: 'width', scope: 'track', label: 'WIDTH', min: 0, max: 100, unit: '%' },
  { param: 'level', scope: 'track', label: 'LEVEL', min: 0, max: 100, unit: '%' },
  { param: 'pan', scope: 'track', label: 'PAN', min: -100, max: 100, unit: '' },
  { param: 'send', scope: 'track', label: 'SPACE', min: 0, max: 100, unit: '%' },
  { param: 'bpm', scope: 'song', label: 'BPM', min: 60, max: 180, unit: ' BPM' },
  { param: 'swing', scope: 'song', label: 'SWING', min: 50, max: 75, unit: '%' },
  { param: 'master', scope: 'song', label: 'MASTER', min: 0, max: 100, unit: '%' },
  { param: 'vid.hue', scope: 'video', label: 'VID HUE', min: 0, max: 360, unit: '°' },
  { param: 'vid.bright', scope: 'video', label: 'VID BRIGHT', min: 0, max: 100, unit: '%' },
];

const LAYOUTS = [
  { kind: 'split_h', about: 'Horizontal split across children with optional weights', props: { items: 'Node[]', weights: 'num[]?' } },
  { kind: 'split_v', about: 'Vertical split across children with optional weights', props: { items: 'Node[]', weights: 'num[]?' } },
  { kind: 'panel', about: 'Titled frame around any child component or nested layout', props: { title: 'str', color: 'Colour?', icon: 'str?', body: 'Node' } },
  { kind: 'tabs', about: 'Tabbed container switching between named child views', props: { id: 'str?', items: '[{ label, body }]' } },
];

/** Per-studio interactive runtime state */
const state = {
  /** @type {Record<string, number>} */
  tabs: {},
  /** @type {Record<string, { x: number, y: number, trail: [number, number][] }>} */
  xy: {},
  lastKey: -1,
  lastKeyAt: 0,
};

/** Stable string key for a ParamTarget @param {any} target */
function targetKey(target) {
  if (!target || typeof target !== 'object') return 'track:0:cutoff:0';
  if (target.module && target.knob) return 'rack:' + target.module + ':' + target.knob;
  const p = String(target.param || 'cutoff').toLowerCase();
  if (p === 'bpm' || p === 'swing' || p === 'master' || p.startsWith('vid.')) return 'song:' + p;
  return 'track:' + (target.track | 0) + ':' + p + ':' + (target.k | 0);
}

/** Resolve live song template tokens inside SDK text strings @param {unknown} raw */
function resolveText(raw) {
  const s = /** @type {any} */ (M.song || {});
  const tr = (s.tracks && s.tracks[U.track]) || { name: 'TRACK 1' };
  const pr = s.progs && s.progs[0];
  const ci = U.chords && U.chords.sel >= 0 ? U.chords.sel : 0;
  const ch = pr && pr.chords && pr.chords[ci];
  const chName = ch && window.S88Chords ? window.S88Chords.name(ch, s) : 'I';
  const keyName = (M.NOTE_NAMES && M.NOTE_NAMES[(s.key | 0) % 12]) || 'C';
  return String(raw == null ? '' : raw)
    .replace(/\{song\}/g, String(s.name || 'UNTITLED'))
    .replace(/\{bpm\}/g, String(Math.round(s.bpm || 120)))
    .replace(/\{key\}/g, keyName)
    .replace(/\{scale\}/g, String(s.scale || 'MAJOR'))
    .replace(/\{track\}/g, String(tr.name || 'TRACK'))
    .replace(/\{chord\}/g, chName);
}

/** Read a normalized 0..1 parameter value for SDK knobs, XY pads, and arrangement automation
 * @param {any} target @returns {{ value: number, display: string, label: string }} */
function paramGet(target) {
  if (!target || typeof target !== 'object') return { value: 0.5, display: '50%', label: 'PARAM' };
  if (target.module && target.knob && A.roomKnob) {
    const k = A.roomKnob(String(target.module), String(target.knob));
    if (k) {
      const tr = A.roomTravel ? A.roomTravel(target, k) : { at: (/** @type {number} */ v) => (v - k.min) / Math.max(1e-6, k.max - k.min) };
      const t = clamp(tr.at(k.value), 0, 1);
      return { value: t, display: Math.round(t * 100) + '%', label: String(target.label || target.knob).toUpperCase() };
    }
  }
  const p = String(target.param || 'level').toLowerCase();
  const ti = target.track != null ? clamp(target.track | 0, 0, Math.max(0, (M.song.tracks || []).length - 1)) : (U.track | 0);
  const tr = M.song.tracks && M.song.tracks[ti];
  if (p === 'bpm') {
    const lo = Number(target.lo ?? 60), hi = Number(target.hi ?? 180), v = M.song.bpm || 120;
    return { value: clamp((v - lo) / Math.max(1, hi - lo), 0, 1), display: Math.round(v) + ' BPM', label: String(target.label || 'BPM').toUpperCase() };
  }
  if (p === 'swing') {
    const v = +(M.song.swing || 50);
    return { value: clamp((v - 50) / 25, 0, 1), display: Math.round(v) + '%', label: String(target.label || 'SWING').toUpperCase() };
  }
  if (p === 'master') {
    const v = +(M.song.master == null ? 85 : M.song.master);
    return { value: clamp(v / 100, 0, 1), display: Math.round(v) + '%', label: String(target.label || 'MASTER').toUpperCase() };
  }
  if (p === 'vid.hue' || p === 'vid.bright') {
    const ch = /** @type {any} */ (M.song.video && M.song.video.channels && M.song.video.channels[0]);
    const raw = p === 'vid.hue' ? +((ch && ch.hue) || 0) : +((ch && ch.bright) ?? 50);
    const maxV = p === 'vid.hue' ? 360 : 100;
    return { value: clamp(raw / maxV, 0, 1), display: Math.round(raw) + (p === 'vid.hue' ? '°' : '%'), label: String(target.label || p.toUpperCase()) };
  }
  if (!tr) return { value: 0.5, display: '—', label: String(target.label || p).toUpperCase() };
  if (p === 'pan') {
    const v = +(tr.pan || 0);
    return { value: clamp((v + 100) / 200, 0, 1), display: v === 0 ? 'C' : (v < 0 ? 'L' + Math.abs(Math.round(v)) : 'R' + Math.round(v)), label: String(target.label || 'PAN').toUpperCase() };
  }
  if (p === 'send') {
    const k = target.k | 0, v = +((tr.sends && tr.sends[k]) || 0);
    return { value: clamp(v / 100, 0, 1), display: Math.round(v) + '%', label: String(target.label || 'SPACE').toUpperCase() };
  }
  if (p === 'fenv' || p === 'glide' || p === 'width') {
    const pa = /** @type {any} */ (tr.patch || {});
    const v = +(pa[p] ?? (p === 'width' ? 50 : 0));
    const norm = p === 'fenv' ? (v + 100) / 200 : v / 100;
    return { value: clamp(norm, 0, 1), display: Math.round(v) + '%', label: String(target.label || p).toUpperCase() };
  }
  if (p === 'cutoff' || p === 'res' || p === 'drive') {
    const pa = /** @type {any} */ (tr.patch || {});
    const key = p === 'cutoff' ? 'cut' : p;
    const v = +(pa[key] ?? (pa.filter && pa.filter[p]) ?? (p === 'cutoff' ? 80 : 0));
    return { value: clamp(v / 100, 0, 1), display: Math.round(v) + '%', label: String(target.label || p).toUpperCase() };
  }
  const v = +(tr.level == null ? 80 : tr.level);
  return { value: clamp(v / 100, 0, 1), display: Math.round(v) + '%', label: String(target.label || tr.name || 'LEVEL').toUpperCase() };
}

/** Silently apply a normalized 0..1 parameter directly to song + live engine (no undo history spam: used by arrangement automation playback)
 * @param {any} target @param {number} norm */
function paramApply(target, norm) {
  if (!target || typeof target !== 'object' || !M.song) return;
  const u = clamp(Number(norm) || 0, 0, 1);
  const p = String(target.param || 'level').toLowerCase();
  const ti = target.track != null ? clamp(target.track | 0, 0, Math.max(0, (M.song.tracks || []).length - 1)) : (U.track | 0);
  const tr = M.song.tracks && M.song.tracks[ti];
  const sync = () => { try { if (M.resendSong) M.resendSong(); } catch (e) { /* headless */ } };
  if (p === 'bpm') {
    const lo = Number(target.lo ?? 60), hi = Number(target.hi ?? 180), v = Math.round(lo + u * (hi - lo));
    if (M.song.bpm !== v) { M.song.bpm = v; sync(); }
    return;
  }
  if (p === 'swing') {
    const v = Math.round(50 + u * 25);
    if (M.song.swing !== v) { M.song.swing = v; sync(); }
    return;
  }
  if (p === 'master') {
    const v = Math.round(u * 100);
    if (M.song.master !== v) { M.song.master = v; sync(); }
    return;
  }
  if (p === 'vid.hue' || p === 'vid.bright') {
    const ch = /** @type {any} */ (M.song.video && M.song.video.channels && M.song.video.channels[0]);
    if (ch) {
      const k = p === 'vid.hue' ? 'hue' : 'bright';
      ch[k] = Math.round(u * (k === 'hue' ? 360 : 100));
    }
    return;
  }
  if (!tr) return;
  if (p === 'pan') { const v = Math.round(u * 200 - 100); if (tr.pan !== v) { tr.pan = v; sync(); } return; }
  if (p === 'send') { const k = target.k | 0, v = Math.round(u * 100); tr.sends = tr.sends || [0, 0, 0]; if (tr.sends[k] !== v) { tr.sends[k] = v; sync(); } return; }
  if (p === 'cutoff' || p === 'res' || p === 'drive' || p === 'fenv' || p === 'glide' || p === 'width') {
    const pa = /** @type {any} */ (tr.patch);
    if (pa) {
      const k = p === 'cutoff' ? 'cut' : p;
      const v = p === 'fenv' ? Math.round(u * 200 - 100) : Math.round(u * 100);
      if (pa[k] !== v) { pa[k] = v; if (pa.filter && typeof pa.filter === 'object' && p in pa.filter) pa.filter[p] = v; sync(); }
    }
    return;
  }
  const v = Math.round(u * 100);
  if (tr.level !== v) { tr.level = v; sync(); }
}

/** Write a normalized 0..1 parameter value via S88C commands (undo-safe + Jam-synced + live automation record)
 * @param {any} target @param {number} norm @param {string} [merge] */
function paramSet(target, norm, merge) {
  if (!target || typeof target !== 'object') return;
  const u = clamp(Number(norm) || 0, 0, 1);
  if (AA.auto && AA.auto.state.rec && A.playing && A.playing()) AA.auto.recordPoint(target, u);
  const opt = merge ? { merge } : undefined;
  if (target.module && target.knob && A.roomKnob) {
    const k = A.roomKnob(String(target.module), String(target.knob));
    if (k) {
      const tr = A.roomTravel ? A.roomTravel(target, k) : { to: (/** @type {number} */ t) => k.min + t * (k.max - k.min), lo: k.min, hi: k.max };
      C.exec('design.param', { id: k.node, name: k.param, value: clamp(tr.to(u), tr.lo, tr.hi) }, opt);
      return;
    }
  }
  const p = String(target.param || 'level').toLowerCase();
  const ti = target.track != null ? clamp(target.track | 0, 0, Math.max(0, (M.song.tracks || []).length - 1)) : (U.track | 0);
  if (p === 'bpm') {
    const lo = Number(target.lo ?? 60), hi = Number(target.hi ?? 180);
    C.exec('song.bpm', { value: Math.round(lo + u * (hi - lo)) }, opt);
  } else if (p === 'swing') {
    C.exec('song.swing', { value: Math.round(50 + u * 25) }, opt);
  } else if (p === 'master') {
    if (C.get('mix.master')) C.exec('mix.master', { value: Math.round(u * 100) }, opt);
    else paramApply(target, u);
  } else if (p === 'vid.hue' || p === 'vid.bright' || p === 'fenv' || p === 'glide' || p === 'width') {
    paramApply(target, u);
  } else if (p === 'pan') {
    C.exec('track.pan', { t: ti, value: Math.round(u * 200 - 100) }, opt);
  } else if (p === 'send') {
    C.exec('track.send', { t: ti, k: target.k | 0, value: Math.round(u * 100) }, opt);
  } else if (p === 'cutoff' || p === 'res' || p === 'drive') {
    if (U.track !== ti && A.selectTrack) A.selectTrack(ti);
    const cmd = p === 'cutoff' ? 'filter.cutoff' : p === 'res' ? 'filter.res' : 'filter.drive';
    if (C.get(cmd)) C.exec(cmd, { value: Math.round(u * 100) }, opt);
    else paramApply(target, u);
  } else {
    C.exec('track.level', { t: ti, value: Math.round(u * 100) }, opt);
  }
}

/** Audition a live note from SDK keyboard and broadcast to Jam peers if connected
 * @param {number} track @param {number} midi @param {number} [vel] @param {number} [ms] */
function playNote(track, midi, vel = 100, ms = 260) {
  const t = clamp(track | 0, 0, Math.max(0, (M.song.tracks || []).length - 1));
  state.lastKey = midi;
  state.lastKeyAt = Host.now();
  try {
    if (M.start) M.start();
    if (M.noteOn) M.noteOn(t, midi, vel);
    if (AA.jam && AA.jam.state.connected) AA.jam.sendNote(t, midi, vel, true);
    setTimeout(() => {
      try { if (M.noteOff) M.noteOff(t, midi); if (AA.jam && AA.jam.state.connected) AA.jam.sendNote(t, midi, 0, false); } catch (e) { /* headless */ }
    }, ms);
  } catch (e) { /* headless */ }
}

/** Scale-locked MIDI pitch helper for SDK keyboards @param {number} degree @param {number} oct */
function scaleMidi(degree, oct = 4) {
  const key = (M.song && M.song.key ? M.song.key : 0) | 0;
  const scName = String((M.song && M.song.scale) || 'MAJOR').toUpperCase();
  const defs = (/** @type {any} */ (window.S88D) && /** @type {any} */ (window.S88D).SCALES) || (/** @type {any} */ (window.S88Chords) && /** @type {any} */ (window.S88Chords).SCALES) || {};
  const sc = Array.isArray(defs[scName]) ? defs[scName] : [0, 2, 4, 5, 7, 9, 11];
  const d = degree | 0;
  const oShift = Math.floor(d / sc.length);
  const idx = ((d % sc.length) + sc.length) % sc.length;
  return clamp((oct + 1 + oShift) * 12 + key + sc[idx], 24, 108);
}

/** Register surface: "sdk" in A.roomKinds so rooms.js opens any SPL SDK studio cleanly */
A.roomKinds = A.roomKinds || {};
A.roomKinds.sdk = {
  async open(room) {
    state.tabs = {};
    state.xy = {};
    if (!room.keep_song) {
      if (room.setup) {
        const setup = await L.fetchText('spl/' + room.setup + '.spl');
        await C.exec('song.init', {}, { confirmed: true });
        if (setup) {
          const r = await A.splRun(setup);
          if (!r.ok) throw Error(room.setup + ', line ' + r.line + ': ' + r.error);
        }
      } else if (room.genre && A.bandMake) {
        const song = await A.bandMake(String(room.genre), U.band.seed || 1, true);
        A.setSong(JSON.stringify(song), null, { label: room.title || 'SDK STUDIO' });
      } else if (AA.playState) {
        AA.playState.ensurePlayReady('sdk');
      }
    }
    if (room.tempo) C.exec('song.bpm', { value: +room.tempo || 120 });
    if (room.tuning && window.S88D && window.S88D.TUNINGS) {
      const k = window.S88D.TUNINGS.findIndex((/** @type {{ name: string }} */ t) => t.name === String(room.tuning).toUpperCase());
      if (k >= 0) C.exec('song.tuning', { value: k });
    }
    if (room.kit) { A.selectTrack(0); await C.exec('preset.load', { for: 'kit', name: String(room.kit) }); }
    if (room.automation && Array.isArray(room.automation) && AA.auto) {
      for (const def of room.automation) {
        if (def && def.target && Array.isArray(def.points)) AA.auto.seedLane(def);
      }
    }
    const trk = room.track != null ? clamp(room.track | 0, 0, Math.max(0, M.song.tracks.length - 1)) : 0;
    U.room.track = trk;
    U.room.prog = (M.song.micro || []).length - 1;
    if (A.selectTrack) A.selectTrack(trk);
  },
  met() { return undefined; },
};

AA.sdk = {
  COMPONENTS,
  PARAM_CATALOG,
  LAYOUTS,
  state,
  targetKey,
  resolveText,
  paramGet,
  paramSet,
  paramApply,
  playNote,
  scaleMidi,
  manifest: () => ({ version: 2, surface: 'sdk', layouts: LAYOUTS, params: PARAM_CATALOG, components: COMPONENTS }),
};

C.defs('studios', [
  { id: 'sdk.list', args: {}, label: 'SDK COMPONENTS', icon: 'studyCode',
    tip: 'List all composable Stellate Studio SDK layout and musical UI components',
    when: () => true, gen: () => ({}),
    run: () => {
      const names = COMPONENTS.map(c => c.kind).join(', ');
      Host.say('SDK (' + COMPONENTS.length + '): ' + names);
    } },
]);
})();
