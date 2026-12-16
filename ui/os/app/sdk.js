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
  { kind: 'actions', about: 'Uniform row of buttons wired to any S88C command', props: { items: '[{ cmd, args?, label, icon?, primary? }]' } },
  { kind: 'text', about: 'Styled text/status block with live {song}, {bpm}, {key}, {scale}, {track}, {chord} tokens', props: { lines: 'str[]' } },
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

/** Read a normalized 0..1 parameter value for SDK knobs and XY pads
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
  if (!tr) return { value: 0.5, display: '—', label: String(target.label || p).toUpperCase() };
  if (p === 'pan') {
    const v = +(tr.pan || 0);
    return { value: clamp((v + 100) / 200, 0, 1), display: v === 0 ? 'C' : (v < 0 ? 'L' + Math.abs(Math.round(v)) : 'R' + Math.round(v)), label: String(target.label || 'PAN').toUpperCase() };
  }
  if (p === 'send') {
    const k = target.k | 0, v = +((tr.sends && tr.sends[k]) || 0);
    return { value: clamp(v / 100, 0, 1), display: Math.round(v) + '%', label: String(target.label || 'SPACE').toUpperCase() };
  }
  if (p === 'cutoff' || p === 'res' || p === 'drive') {
    const f = (tr.patch && tr.patch.filter) || { cutoff: 80, res: 20, drive: 0 };
    const v = +(/** @type {any} */ (f)[p] ?? (p === 'cutoff' ? 80 : 0));
    return { value: clamp(v / 100, 0, 1), display: Math.round(v) + '%', label: String(target.label || p).toUpperCase() };
  }
  const v = +(tr.level == null ? 80 : tr.level);
  return { value: clamp(v / 100, 0, 1), display: Math.round(v) + '%', label: String(target.label || tr.name || 'LEVEL').toUpperCase() };
}

/** Write a normalized 0..1 parameter value via S88C commands (undo-safe + Jam-synced)
 * @param {any} target @param {number} norm @param {string} [merge] */
function paramSet(target, norm, merge) {
  if (!target || typeof target !== 'object') return;
  const u = clamp(Number(norm) || 0, 0, 1);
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
  } else if (p === 'pan') {
    C.exec('track.pan', { t: ti, value: Math.round(u * 200 - 100) }, opt);
  } else if (p === 'send') {
    C.exec('track.send', { t: ti, k: target.k | 0, value: Math.round(u * 100) }, opt);
  } else if (p === 'cutoff' || p === 'res' || p === 'drive') {
    if (U.track !== ti && A.selectTrack) A.selectTrack(ti);
    const cmd = p === 'cutoff' ? 'filter.cutoff' : p === 'res' ? 'filter.res' : 'filter.drive';
    if (C.get(cmd)) C.exec(cmd, { value: Math.round(u * 100) }, opt);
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
    const trk = room.track != null ? clamp(room.track | 0, 0, Math.max(0, M.song.tracks.length - 1)) : 0;
    U.room.track = trk;
    U.room.prog = (M.song.micro || []).length - 1;
    if (A.selectTrack) A.selectTrack(trk);
  },
  met() { return undefined; },
};

AA.sdk = {
  COMPONENTS,
  LAYOUTS,
  state,
  resolveText,
  paramGet,
  paramSet,
  playNote,
  scaleMidi,
  manifest: () => ({ version: 1, surface: 'sdk', layouts: LAYOUTS, components: COMPONENTS }),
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
