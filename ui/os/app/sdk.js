// STELLATE 88 Studio UI SDK core (ui/os/app/sdk.js): pure logic & schema, zero drawing.
// Registers A.roomKinds.sdk (surface: "sdk") so SPL studio scripts and LLMs can compose
// real musical UI components (note_editor, fifths, chord_editor, chord_lane, chord_voices,
// rack, knobs, mixer, keyboard, xy_pad, video, actions, text) inside declarative layouts
// (split_h, split_v, panel, tabs) on a desktop or a phone.
(function () {
'use strict';
const Doc = window.S88Doc, O = window.S88Ops;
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
  { kind: 'chip_macros', about: 'Chip-music arpeggio and macro patterns', props: { track: 'int?' } },
  { kind: 'rack', about: 'Interactive modular synth rack with draggable patch cables and faceplates', props: { track: 'int?' } },
  { kind: 'knobs', about: 'Macro knob/slider strip wired to synth rack or track/song parameters', props: { items: '[{ label, module?, knob?, track?, param?, lo?, hi? }]' } },
  { kind: 'mixer', about: 'Multi-track mixer with level faders, pan, and mute toggles', props: { tracks: 'int[]?' } },
  { kind: 'sound_stage', about: '2D spatial stage for stereo pan, hall depth, and live Jam peer presence', props: {} },
  { kind: 'jam_bar', about: 'Multiuser OST Jam Room bar: Start/Leave, Sync Song, Sync Play, P2P, and Relay', props: {} },
  { kind: 'keyboard', about: 'Scale-locked playable touch/mouse keys with live Jam Room broadcast', props: { track: 'int?', oct: 'int?', keys: 'int?' } },
  { kind: 'xy_pad', about: 'Expressive 2D XY performance surface mapped to any two parameters', props: { label: 'str?', x: 'ParamTarget', y: 'ParamTarget' } },
  { kind: 'video', about: 'Live VideoLab preview monitor with social crop and title card', props: {} },
  { kind: 'solar_orbits', about: 'Orbital Euclidean rhythm planets generating live multi-track grooves', props: {} },
  { kind: 'subway_map', about: 'Harmonic Subway transit map for building chord progressions across lines', props: {} },
  { kind: 'call_response', about: 'Interactive melodic duet composer with live call-and-response replies', props: {} },
  { kind: 'rhythm_garden', about: 'Living step garden where planted seeds grow evolving melodic phrases', props: {} },
  { kind: 'storyboard', about: 'Visual mood & story scene cards that steer chords, energy, and timbre', props: {} },
  { kind: 'pocket_play', about: 'Expressive touch harp, ribbon, and chord pad instrument surface', props: {} },
  { kind: 'canvas', about: 'Invent-anything interactive 2D surface (normalized 0..1 circles, rects, tris, lines, rings, draggable XY orbs, swinging pendulums & orbits)', props: { title: 'str?', shapes: 'Shape[]' } },
  { kind: 'actions', about: 'Uniform row of buttons wired to any S88C command', props: { items: '[{ cmd, args?, label, icon?, primary? }]' } },
  { kind: 'text', about: 'Styled text/status block with live {song}, {bpm}, {key}, {scale}, {track}, {chord} tokens', props: { lines: 'str[]' } },
];

/** Canonical typed ParamTarget catalog bridging track, patch, chip, song, and VideoLab params */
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
  { param: 'master', scope: 'song', label: 'MAIN', min: 0, max: 100, unit: '%' },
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
  /** @type {Record<string, number>} */
  canvasFlashes: {},
  /** @type {Record<string, number>} */
  canvasCycles: {},
  /** @type {any} */
  canvasDrag: null,
  /** @type {Record<string, any>} */
  vars: {},
  /** @type {Record<string, { x: number, y: number, vx: number, vy: number, t: number, trail: [number, number][] }>} */
  physics: {},
  /** @type {{ key: string, action: any }[]} */
  keyBindings: [],
  /** @type {{ cc: number, target: any }[]} */
  ccBindings: [],
  lastKey: -1,
  lastKeyAt: 0,
  playedCount: 0,
  /** @type {{ ok: boolean, errors: { path: string, message: string, fix?: string }[] } | null} */
  lastValidation: null,
  lastSpecText: '',
  lastShareUrl: '',
};

/** Live normalized audio energy 0..1 from audio meter or musical clock pulse */
function audioLevel() {
  const m = /** @type {any} */ (M);
  if (m && typeof m.peak === 'function') {
    const p = Number(m.peak());
    if (Number.isFinite(p) && p > 0) return clamp(p, 0, 1);
  }
  if (m && m.meter && typeof m.meter.l === 'number') {
    const lv = Math.max(Math.abs(m.meter.l), Math.abs(m.meter.r || 0));
    if (lv > 0.001) return clamp(lv, 0, 1);
  }
  const age = Date.now() - (state.lastKeyAt || 0);
  const noteHit = age >= 0 && age < 450 ? (1 - age / 450) * 0.85 : 0;
  if (m && m.playing && M.heardSteps) {
    const ph = (M.heardSteps() % 4) / 4;
    return clamp(Math.max(noteHit, 0.25 + 0.55 * Math.exp(-ph * 4.5)), 0, 1);
  }
  return clamp(noteHit, 0, 1);
}

/** Read/write declarative studio local state @param {string} key @param {any} [def] */
function getVar(key, def) {
  const k = String(key || '');
  return Object.prototype.hasOwnProperty.call(state.vars, k) ? state.vars[k] : def;
}
/** @param {string} key @param {any} val */
function setVar(key, val) {
  const k = String(key || '');
  if (!k) return;
  state.vars[k] = val;
  if (U.room && U.room.id && !U.room.busy) U.room.touches = (U.room.touches | 0) + 1;
}
/** Initialize studio local state from room.state @param {any} obj */
function initVars(obj) {
  state.vars = {};
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj)) state.vars[k] = JSON.parse(JSON.stringify(v));
  }
}

/** Stable string key for a ParamTarget @param {any} target */
function targetKey(target) {
  if (!target || typeof target !== 'object') return 'track:0:cutoff:0';
  if (target.module && target.knob) return 'rack:' + target.module + ':' + target.knob;
  if (AA.sheets?.knob(target)) return 'sheet:' + target.module + ':' + target.param;
  const p = String(target.param || 'cutoff').toLowerCase();
  if (p.startsWith('grid:') && target.module === 'master') return 'master:' + p;
  if (p.startsWith('grid:') && target.module === 'bus') return 'bus:' + (target.k | 0) + ':' + p;
  if (p === 'bpm' || p === 'swing' || p === 'master' || p.startsWith('vid.')) return 'song:' + p;
  return 'track:' + (target.track | 0) + (target.pad >= 0 ? '.' + target.pad : '') + ':' + p + ':' + (target.k | 0);
}

/** Resolve live song, audio telemetry, and studio state tokens inside SDK text strings @param {unknown} raw */
function resolveText(raw) {
  const s = /** @type {any} */ (M.song || {});
  const tr = (s.tracks && s.tracks[U.track]) || { name: 'TRACK 1' };
  const pr = s.progs && s.progs[0];
  const ci = U.chords && U.chords.sel >= 0 ? U.chords.sel : 0;
  const ch = pr && pr.chords && pr.chords[ci];
  const chName = ch && window.S88Chords ? window.S88Chords.name(ch, s) : 'I';
  const keyName = (M.NOTE_NAMES && M.NOTE_NAMES[(s.key | 0) % 12]) || 'C';
  const steps = M.heardSteps ? M.heardSteps() : 0;
  const beatNum = (Math.floor(steps / 4) % 4) + 1;
  const barNum = Math.floor(steps / 16) + 1;
  const rmsPct = Math.round(audioLevel() * 100);
  const midiStr = state.lastKey >= 0 && M.noteName ? M.noteName(state.lastKey) : '--';
  return String(raw == null ? '' : raw)
    .replace(/\{song\}/g, String(s.name || 'UNTITLED'))
    .replace(/\{bpm\}/g, String(Math.round(s.bpm || 120)))
    .replace(/\{key\}/g, keyName)
    .replace(/\{scale\}/g, String(s.scale || 'MAJOR'))
    .replace(/\{track\}/g, String(tr.name || 'TRACK'))
    .replace(/\{chord\}/g, chName)
    .replace(/\{beat\}/g, String(beatNum))
    .replace(/\{bar\}/g, String(barNum))
    .replace(/\{rms\}/g, rmsPct + '%')
    .replace(/\{midi\}/g, midiStr)
    .replace(/\{state\.([a-zA-Z0-9_]+)\}/g, (_, k) => {
      const v = getVar(k, '');
      return v == null ? '' : String(v);
    });
}

 /** @param {string} param */
function videoControl(param) {
  if (!String(param).startsWith('vid.lab.')) return null;
  return window.S88VideoLab.setting(M.song,param);
}
/** Read a normalized 0..1 parameter value for SDK knobs, XY pads, and arrangement automation
 * @param {any} target @returns {{ value: number, display: string, label: string }} */
function paramGet(target) {
  if (!target || typeof target !== 'object') return { value: 0.5, display: '50%', label: 'PARAM' };
  const control=videoControl(target.param);
  if (control) {
    return {value:control.norm,display:String(control.value),label:control.label};
  }
  const glitch = /^vid\.glitch\.(\w+)$/i.exec(target.param);
  if (glitch) {
    const r = /** @type {any} */ (window).S88PictureBus, key = glitch[1].toUpperCase();
    const v = r.read(M.song).set?.[key] ?? r.defaults[key] ?? 0;
    return { value:v/100, display:Math.round(v)+'%', label:target.label || key };
  }
  const video = /^vid\.synth\.(\d+)\.(\w+)$/i.exec(target.param);
  if (video) {
    const patch = /** @type {any} */ (window).S88VideoPatch, desk = patch.find(M.song, +video[1]);
    const v = desk ? patch.patch(desk).set[video[2].toUpperCase()] ?? 0 : 0;
    return { value: v / 100, display: Math.round(v) + '%', label: target.label || video[2] };
  }
  if (/^vid[ .]/i.test(target.param)) return {value:0,display:'–',label:target.label || target.param};
  const printed = AA.sheets?.knob(target);
  if (printed) return printed;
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
    return { value: clamp(v / 100, 0, 1), display: Math.round(v) + '%', label: String(target.label || 'MAIN').toUpperCase() };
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

/** what plays itself (a lane's playback, a reaction): in the song, and no step of undo */
const PLAYED = { label: 'AUTOMATION', history: false, played: true };
/** Put a normalised 0..1 value in the song, as an edit of the document: said nothing about HOW, it is no step of undo
 * (arrangement automation playback).
 * @param {any} target @param {number} norm @param {DispatchOpts} [how] */
function paramApply(target, norm, how = PLAYED) {
  if (!target || typeof target !== 'object' || !M.song) return;
  if (AA.sheets?.knob(target)) return; // (read when a sheet is printed: ui/os/app/sheets.js)
  if (/^vid[ .]/i.test(target.param)) return;
  const u = clamp(Number(norm) || 0, 0, 1);
  const p = String(target.param || 'level').toLowerCase();
  const ti = target.track != null ? clamp(target.track | 0, 0, Math.max(0, (M.song.tracks || []).length - 1)) : (U.track | 0);
  const tr = M.song.tracks && M.song.tracks[ti];
  /** @param {Path} path @param {number} v */
  const put = (path, v) => {
    if (O.get(M.song, path) === v) return;
    if (how.played) Doc.dispatch([O.set(path, v)], how);
    else A.editBy([O.set(path, v)], how.label || 'EDIT', how.merge || undefined);
  };
  if (p === 'bpm') {
    const lo = Number(target.lo ?? 60), hi = Number(target.hi ?? 180), v = Math.round(lo + u * (hi - lo));
    return put(['bpm'], v);
  }
  if (p === 'swing') {
    return put(['swing'], Math.round(50 + u * 25));
  }
  if (p === 'master') {
    return put(['master'], Math.round(u * 100));
  }
  if (!tr) return;
  if (p === 'pan') return put(['tracks', ti, 'pan'], Math.round(u * 200 - 100));
  if (p === 'send') {
    if (!tr.sends) Doc.dispatch([O.set(['tracks', ti, 'sends'], [0, 0, 0])], how);
    return put(['tracks', ti, 'sends', target.k | 0], Math.round(u * 100));
  }
  if (p === 'cutoff' || p === 'res' || p === 'drive' || p === 'fenv' || p === 'glide' || p === 'width') {
    const pa = /** @type {any} */ (tr.patch);
    if (pa) {
      const k = p === 'cutoff' ? 'cut' : p;
      const v = p === 'fenv' ? Math.round(u * 200 - 100) : Math.round(u * 100);
      put(['tracks', ti, 'patch', k], v);
    }
    return;
  }
  put(['tracks', ti, 'level'], Math.round(u * 100));
}

/** Write a normalized 0..1 parameter value via S88C commands (undo-safe + Jam-synced + live automation record)
 * @param {any} target @param {number} norm @param {string} [merge] */
function paramSet(target, norm, merge) {
  if (!target || typeof target !== 'object') return;
  const control=videoControl(target.param);
  if (!control && /^vid[ .]/i.test(target.param)) return;
  if (U.room && U.room.id && !U.room.busy) U.room.touches = (U.room.touches | 0) + 1;
  const u = clamp(Number(norm) || 0, 0, 1);
  if (AA.auto && AA.auto.state.rec && A.playing && A.playing()) C.exec('auto.point', { target, val: u }, { label: 'RECORD AUTOMATION', merge: 'auto.rec:' + targetKey(target) });
  if (control) {
    return C.exec('video.set',{address:target.param,value:control.read(u)},{merge:merge||null});
  }
  const opt = merge ? { merge } : undefined, byHand = { label: 'EDIT', merge: merge || null };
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
    else paramApply(target, u, byHand);
  } else if (p === 'fenv' || p === 'glide' || p === 'width') {
    paramApply(target, u, byHand);
  } else if (p === 'pan') {
    C.exec('track.pan', { t: ti, value: Math.round(u * 200 - 100) }, opt);
  } else if (p === 'send') {
    C.exec('track.send', { t: ti, k: target.k | 0, value: Math.round(u * 100) }, opt);
  } else if (p === 'cutoff' || p === 'res' || p === 'drive') {
    if (U.track !== ti && A.selectTrack) A.selectTrack(ti);
    const cmd = p === 'cutoff' ? 'filter.cutoff' : p === 'res' ? 'filter.res' : 'filter.drive';
    if (C.get(cmd)) C.exec(cmd, { value: Math.round(u * 100) }, opt);
    else paramApply(target, u, byHand);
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
  state.playedCount = (state.playedCount | 0) + 1;
  if (U.room && U.room.id && !U.room.busy) U.room.keys = (U.room.keys | 0) + 1;
  fireNoteReactions(t, midi);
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

// ======================================================================= STRICT SDK VALIDATOR (SELF-REPAIR FOR LLMs)
const VALID_COLORS = ['amber', 'mB', 'mO', 'play', 'rec', 'mP', 'mG', 'g8', 'plus', 'select', 'white', 'g11'];
const WIDGET_KINDS = COMPONENTS.map(c => c.kind);
const LAYOUT_KINDS = LAYOUTS.map(l => l.kind);
const ALL_KINDS = LAYOUT_KINDS.concat(WIDGET_KINDS);
const PARAM_NAMES = PARAM_CATALOG.map(p => p.param);

/** Edit distance for fuzzy "did you mean?" diagnostics @param {string} a @param {string} b */
function levenshtein(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; ++i) {
    const cur = [i];
    for (let j = 1; j <= n; ++j) {
      cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] : 1 + Math.min(prev[j], cur[j - 1], prev[j - 1]);
    }
    prev = cur;
  }
  return prev[n];
}

/** Common musical synonyms LLMs reach for so self-repair gives exact SDK replacements @type {Record<string, string>} */
const SEMANTIC_ALIASES = {
  piano_roll: 'note_editor', pianoroll: 'note_editor', sequencer: 'note_editor', step_sequencer: 'note_editor',
  drum_grid: 'note_editor', staff: 'note_editor', score: 'note_editor', notation: 'note_editor',
  circle_of_fifths: 'fifths', circle: 'fifths',
  automation: 'auto_lane', automation_lane: 'auto_lane', curve: 'auto_lane',
  automation_lanes: 'auto_lanes', curves: 'auto_lanes',
  xy: 'xy_pad', pad: 'xy_pad', touch_pad: 'xy_pad',
  keys: 'keyboard', piano: 'keyboard', play_keys: 'keyboard',
  synth: 'synth_face', voice: 'synth_face', chip: 'chip_macros', arp: 'chip_macros',
  jam: 'jam_bar', multiplayer: 'jam_bar', ost: 'jam_bar',
  chords: 'chord_editor', progression: 'chord_lane', voicings: 'chord_voices',
  arranger: 'song_form', arrangement: 'song_form', sections: 'song_form',
  stage: 'sound_stage', spatial: 'sound_stage',
  canvas_view: 'canvas', custom: 'canvas', svg: 'canvas', draw: 'canvas', tonnetz: 'canvas', pendulum: 'canvas',
  filter: 'cutoff', filter_cutoff: 'cutoff', resonance: 'res', volume: 'level', reverb: 'send', delay: 'send', tempo: 'bpm',
};

const VALID_SHAPES = ['line', 'ring', 'text', 'circle', 'rect', 'tri', 'dot', 'orbit', 'pendulum', 'toggle', 'grid', 'scope', 'poly', 'bounce'];

/** Find closest matching valid identifier @param {string} raw @param {string[]} list */
function closestMatch(raw, list) {
  const s = String(raw || '').toLowerCase();
  if (!s || !list.length) return '';
  if (SEMANTIC_ALIASES[s] && list.includes(SEMANTIC_ALIASES[s])) return SEMANTIC_ALIASES[s];
  let best = '', bd = 999;
  for (const cand of list) {
    const cl = cand.toLowerCase();
    if (cl.includes(s) || s.includes(cl)) return cand;
    const d = levenshtein(s, cl);
    if (d < bd) { bd = d; best = cand; }
  }
  return bd <= Math.max(3, Math.floor(s.length * 0.6)) ? best : '';
}

/** @typedef {{ path: string, message: string, fix?: string, bad?: string }} SdkIssue */

/** Validate a ParamTarget object @param {any} t @param {string} path @param {SdkIssue[]} out */
function validateTarget(t, path, out) {
  if (!t || typeof t !== 'object') {
    out.push({ path, message: 'expected ParamTarget object (e.g. track_knob(1, "cutoff", "FILTER"))', fix: 'track_knob(1, "cutoff", "FILTER")' });
    return;
  }
  if (t.module && t.knob) return;
  const p = String(t.param || '').toLowerCase();
  if (!p) {
    out.push({ path, message: 'missing param name on ParamTarget', fix: 'cutoff' });
  } else if (!PARAM_NAMES.includes(p)) {
    const hint = closestMatch(p, PARAM_NAMES);
    out.push({ path, message: 'unknown param "' + p + '"' + (hint ? ' — did you mean "' + hint + '"?' : ''), fix: hint || PARAM_NAMES[0], bad: p });
  }
  if (t.track != null && (typeof t.track !== 'number' || t.track < 0 || t.track > 15)) {
    out.push({ path: path + '.track', message: 'track must be an integer 0..15 (got ' + String(t.track) + ')', fix: '0' });
  }
}

/** Recursively validate any SDK layout/widget node @param {any} node @param {string} path @param {SdkIssue[]} out */
function validateNode(node, path, out) {
  if (!node || typeof node !== 'object') {
    out.push({ path, message: 'node must be a layout or widget map', fix: 'note_editor(1)' });
    return;
  }
  const kind = String(node.kind || '');
  if (!kind || !ALL_KINDS.includes(kind)) {
    const hint = closestMatch(kind, ALL_KINDS);
    out.push({ path, message: 'unknown widget "' + (kind || '(empty)') + '"' + (hint ? ' — did you mean "' + hint + '"?' : ''), fix: hint || 'note_editor', bad: kind });
    return;
  }
  if (kind === 'split_h' || kind === 'split_v') {
    if (!Array.isArray(node.items) || !node.items.length) {
      out.push({ path: path + '.items', message: kind + ' requires a non-empty items list' });
    } else {
      node.items.forEach((/** @type {any} */ c, /** @type {number} */ i) => validateNode(c, path + '.items[' + i + ']', out));
    }
    return;
  }
  if (kind === 'panel') {
    if (node.color && !VALID_COLORS.includes(String(node.color))) {
      const hint = closestMatch(String(node.color), VALID_COLORS);
      out.push({ path: path + '.color', message: 'unknown panel color "' + node.color + '"' + (hint ? ' — did you mean "' + hint + '"?' : ''), fix: hint || 'amber', bad: String(node.color) });
    }
    if (!node.body) out.push({ path: path + '.body', message: 'panel requires a body widget or layout' });
    else validateNode(node.body, path + '.body', out);
    return;
  }
  if (kind === 'tabs') {
    if (!Array.isArray(node.items) || !node.items.length) {
      out.push({ path: path + '.items', message: 'tabs requires at least one tab(label, body)' });
    } else {
      node.items.forEach((/** @type {any} */ it, /** @type {number} */ i) => {
        if (!it || !it.body) out.push({ path: path + '.items[' + i + ']', message: 'tab entry missing body' });
        else validateNode(it.body, path + '.items[' + i + '].body', out);
      });
    }
    return;
  }
  if (kind === 'xy_pad') {
    validateTarget(node.x, path + '.x', out);
    validateTarget(node.y, path + '.y', out);
  } else if (kind === 'auto_lane' && node.target) {
    validateTarget(node.target, path + '.target', out);
  } else if (kind === 'auto_lanes' && Array.isArray(node.targets)) {
    node.targets.forEach((/** @type {any} */ t, /** @type {number} */ i) => validateTarget(t, path + '.targets[' + i + ']', out));
  } else if (kind === 'knobs' && Array.isArray(node.items)) {
    node.items.forEach((/** @type {any} */ t, /** @type {number} */ i) => validateTarget(t, path + '.items[' + i + ']', out));
  } else if (kind === 'canvas') {
    if (node.shapes != null && !Array.isArray(node.shapes)) {
      out.push({ path: path + '.shapes', message: 'canvas.shapes must be a list of normalized 0..1 shapes' });
    } else if (Array.isArray(node.shapes)) {
      node.shapes.forEach((/** @type {any} */ sh, /** @type {number} */ i) => {
        const sk = String((sh && sh.shape) || '');
        if (!VALID_SHAPES.includes(sk)) {
          const hint = closestMatch(sk, VALID_SHAPES);
          out.push({ path: path + '.shapes[' + i + ']', message: 'unknown canvas shape "' + sk + '"' + (hint ? ' — did you mean "' + hint + '"?' : ''), fix: hint || 'circle', bad: sk });
        }
        if (sk === 'dot') {
          if (sh.x_target) validateTarget(sh.x_target, path + '.shapes[' + i + '].x_target', out);
          if (sh.y_target) validateTarget(sh.y_target, path + '.shapes[' + i + '].y_target', out);
        }
      });
    }
  } else if (kind === 'actions' && Array.isArray(node.items)) {
    const allCmds = C.all ? C.all().map((/** @type {any} */ d) => d.id) : [];
    node.items.forEach((/** @type {any} */ it, /** @type {number} */ i) => {
      const cid = String((it && it.cmd) || '');
      if (cid && allCmds.length && !C.get(cid)) {
        const hint = closestMatch(cid, allCmds);
        out.push({ path: path + '.items[' + i + '].cmd', message: 'unknown command "' + cid + '"' + (hint ? ' — did you mean "' + hint + '"?' : ''), fix: hint, bad: cid });
      }
    });
  }
}

/** Validate a full surface: "sdk" room spec @param {any} spec @returns {{ ok: boolean, errors: SdkIssue[] }} */
function validateSpec(spec) {
  /** @type {SdkIssue[]} */
  const errors = [];
  if (!spec || typeof spec !== 'object') {
    return { ok: false, errors: [{ path: 'room', message: 'room spec must be a map' }] };
  }
  if (!spec.layout) errors.push({ path: 'layout', message: 'SDK studio requires a layout tree (e.g. split_h([...]) or panel(...))' });
  else validateNode(spec.layout, 'layout', errors);
  if (Array.isArray(spec.automation)) {
    spec.automation.forEach((/** @type {any} */ a, /** @type {number} */ i) => {
      if (!a || typeof a !== 'object') errors.push({ path: 'automation[' + i + ']', message: 'automation entry must be auto_curve(target, points)' });
      else validateTarget(a.target, 'automation[' + i + '].target', errors);
    });
  }
  if (Array.isArray(spec.reactions)) {
    spec.reactions.forEach((/** @type {any} */ r, /** @type {number} */ i) => {
      if (!r || !['chord', 'section', 'beat', 'note'].includes(String(r.on || ''))) {
        errors.push({ path: 'reactions[' + i + ']', message: 'reaction.on must be "chord", "section", "beat", or "note"' });
      } else if (r.target) {
        validateTarget(r.target, 'reactions[' + i + '].target', errors);
      } else if (!r.do && !r.action && !r.cmd) {
        errors.push({ path: 'reactions[' + i + ']', message: 'reaction requires a target, generative do ("scale_cycle"|"euclid"|"chord_cycle"), or action' });
      }
    });
  }
  const voices = [].concat(spec.voice ? [spec.voice] : [], Array.isArray(spec.voices) ? spec.voices : []);
  voices.forEach((/** @type {any} */ v, /** @type {number} */ i) => {
    if (!v || (typeof v !== 'object' && typeof v !== 'string')) {
      errors.push({ path: 'voice[' + i + ']', message: 'voice must be voice_patch(...) or voice_spl(...)' });
    }
  });
  const inserts = (window.S88D && Array.isArray(window.S88D.INSERTS)) ? window.S88D.INSERTS.filter((/** @type {string} */ n) => n && n !== 'OFF') : [];
  const effects = [].concat(spec.effect ? [spec.effect] : [], Array.isArray(spec.effects) ? spec.effects : []);
  effects.forEach((/** @type {any} */ ef, /** @type {number} */ i) => {
    if (!ef || typeof ef !== 'object') {
      errors.push({ path: 'effect[' + i + ']', message: 'effect must be effect_insert(...) or effect_spl(...)' });
    } else if (ef.type && inserts.length && !inserts.includes(String(ef.type).toUpperCase())) {
      const raw = String(ef.type);
      const hint = closestMatch(raw, inserts);
      errors.push({ path: 'effect[' + i + '].type', message: 'unknown insert effect "' + raw + '"' + (hint ? ' — did you mean "' + hint + '"?' : ''), fix: hint || 'TAPE', bad: raw });
    }
  });
  if (Array.isArray(spec.keys)) {
    spec.keys.forEach((/** @type {any} */ kb, /** @type {number} */ i) => {
      if (!kb || !kb.key || !kb.action) errors.push({ path: 'keys[' + i + ']', message: 'key binding must be on_key(key, action)' });
    });
  }
  if (Array.isArray(spec.midi_cc)) {
    spec.midi_cc.forEach((/** @type {any} */ cb, /** @type {number} */ i) => {
      if (!cb || cb.cc == null || !cb.target) errors.push({ path: 'midi_cc[' + i + ']', message: 'MIDI CC binding must be on_cc(cc_0_127, target)' });
      else validateTarget(cb.target, 'midi_cc[' + i + '].target', errors);
    });
  }
  return { ok: errors.length === 0, errors };
}

/** Apply automatic safe source-code repairs for validator issues (1-click AUTO-FIX in Prototyping Playground)
 * @param {string} src @param {SdkIssue[]} errors @returns {{ src: string, fixed: number }} */
function autoFixSource(src, errors) {
  let out = String(src || '');
  let fixed = 0;
  for (const e of errors || []) {
    if (!e || !e.bad || !e.fix || e.bad === e.fix) continue;
    const esc = e.bad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const reQuoted = new RegExp('"' + esc + '"', 'g');
    const next = out.replace(reQuoted, '"' + e.fix + '"');
    if (next !== out) { out = next; fixed++; continue; }
    const reCall = new RegExp('\\b' + esc + '\\s*\\(', 'g');
    const next2 = out.replace(reCall, e.fix + '(');
    if (next2 !== out) { out = next2; fixed++; }
  }
  return { src: out, fixed };
}

// ======================================================================= STATEFUL STEP GRID & UNDO-SAFE SONG-WRITING ACTIONS
/** Read or initialize a rows*cols boolean grid stored under state.vars[key]
 * @param {string} key @param {number} rows @param {number} cols @returns {number[]} */
function getGrid(key, rows, cols) {
  const k = String(key || 'grid');
  const n = Math.max(1, (rows | 0) * (cols | 0));
  const cur = state.vars[k];
  if (Array.isArray(cur) && cur.length === n) return cur;
  const arr = new Array(n).fill(0);
  // Seed a musical glider/pattern on first access when empty
  if (Array.isArray(cur)) {
    for (let i = 0; i < Math.min(cur.length, n); ++i) arr[i] = cur[i] ? 1 : 0;
  } else if (rows >= 3 && cols >= 4) {
    arr[0 * cols + 1] = 1; arr[1 * cols + 2] = 1;
    arr[2 * cols + 0] = 1; arr[2 * cols + 1] = 1; arr[2 * cols + 2] = 1;
  }
  state.vars[k] = arr;
  return arr;
}

/** Toggle a single cell in a stateful step_grid @param {string} key @param {number} r @param {number} c @param {number} rows @param {number} cols */
function toggleGridCell(key, r, c, rows, cols) {
  const g = getGrid(key, rows, cols);
  const idx = clamp(r | 0, 0, rows - 1) * cols + clamp(c | 0, 0, cols - 1);
  g[idx] = g[idx] ? 0 : 1;
  if (U.room && U.room.id && !U.room.busy) U.room.touches = (U.room.touches | 0) + 1;
  return !!g[idx];
}

/** Evolve a toroidal musical Game of Life step_grid by one generation
 * @param {string} key @param {number} rows @param {number} cols */
function evolveGrid(key, rows, cols) {
  const R = Math.max(2, rows | 0), CC = Math.max(2, cols | 0);
  const g = getGrid(key, R, CC);
  const next = new Array(R * CC).fill(0);
  let alive = 0;
  for (let r = 0; r < R; ++r) {
    for (let c = 0; c < CC; ++c) {
      let nb = 0;
      for (let dr = -1; dr <= 1; ++dr) {
        for (let dc = -1; dc <= 1; ++dc) {
          if (!dr && !dc) continue;
          const nr = (r + dr + R) % R, nc = (c + dc + CC) % CC;
          if (g[nr * CC + nc]) nb++;
        }
      }
      const on = g[r * CC + c] ? (nb === 2 || nb === 3 ? 1 : 0) : (nb === 3 ? 1 : 0);
      next[r * CC + c] = on;
      alive += on;
    }
  }
  // Keep music alive: if extinct or stagnant, re-seed a classic glider shifted by generation
  const same = next.every((v, i) => v === g[i]);
  if (alive === 0 || same) {
    const gen = ((getVar(key + '_gen', 0) | 0) + 1);
    next.fill(0);
    const ox = gen % CC;
    next[0 * CC + ((ox + 1) % CC)] = 1;
    next[1 * CC + ((ox + 2) % CC)] = 1;
    next[(Math.min(2, R - 1)) * CC + (ox % CC)] = 1;
    next[(Math.min(2, R - 1)) * CC + ((ox + 1) % CC)] = 1;
    next[(Math.min(2, R - 1)) * CC + ((ox + 2) % CC)] = 1;
  }
  state.vars[String(key || 'grid')] = next;
  setVar(key + '_gen', (getVar(key + '_gen', 0) | 0) + 1);
  return next;
}

/** Undo-safe commit of a stateful step_grid into a track's active pattern
 * @param {string} key @param {number} track @param {number[]} notes @param {number} [rows] @param {number} [cols] */
function commitGrid(key, track, notes, rows, cols) {
  const ti = clamp(track | 0, 0, Math.max(0, (M.song.tracks || []).length - 1));
  const tr = M.song.tracks && M.song.tracks[ti];
  if (!tr) return 0;
  const pi = A.patternIndex ? A.patternIndex(ti) : (tr.cur | 0);
  const pat = tr.patterns && tr.patterns[pi];
  if (!pat) return 0;
  const R = rows || (Array.isArray(notes) && notes.length ? notes.length : 4);
  const g = state.vars[String(key || 'grid')];
  const CC = cols || (Array.isArray(g) && R ? Math.max(1, Math.floor(g.length / R)) : 8);
  const grid = getGrid(key, R, CC);
  const patLen = Math.max(1, pat.len || 16);
  const stepSpan = Math.max(1, Math.floor(patLen / CC));
  /** @type {Note[]} */
  const out = [];
  for (let c = 0; c < CC; ++c) {
    for (let r = 0; r < R; ++r) {
      if (!grid[r * CC + c]) continue;
      const midi = Array.isArray(notes) && notes[r] != null ? clamp(notes[r] | 0, 24, 108) : scaleMidi((R - 1 - r) * 2, 4);
      out.push({ s: (c * stepSpan) % patLen, n: midi, l: Math.max(1, Math.min(2, stepSpan)), v: 104 });
    }
  }
  C.exec('notes.put', { notes: out }, { at: { track: ti, pattern: pi }, label: 'COMMIT GRID' });
  if (U.room && U.room.id && !U.room.busy) U.room.touches = (U.room.touches | 0) + 1;
  Host.say('COMMITTED ' + out.length + ' NOTES TO ' + (tr.name || ('TRACK ' + (ti + 1))));
  return out.length;
}

const NOTE_LABELS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
/** @param {number} n */
const mod12 = n => ((n % 12) + 12) % 12;

/** Detect triad root pitch class and quality ("MAJ"|"MIN"|"OTHER") in any inversion @param {number[]} notes */
function detectTriad(notes) {
  /** @type {number[]} */
  const pcs = [];
  for (const n of notes) { const p = mod12(n | 0); if (!pcs.includes(p)) pcs.push(p); }
  for (const r of pcs) {
    if (pcs.includes((r + 4) % 12) && pcs.includes((r + 7) % 12)) return { root: r, kind: 'MAJ' };
    if (pcs.includes((r + 3) % 12) && pcs.includes((r + 7) % 12)) return { root: r, kind: 'MIN' };
  }
  return { root: pcs.length ? pcs[0] : 0, kind: 'OTHER' };
}

/** Readable chord label for a note list @param {number[]} notes */
function chordName(notes) {
  if (!Array.isArray(notes) || !notes.length) return 'C';
  const info = detectTriad(notes);
  return NOTE_LABELS[info.root % 12] + (info.kind === 'MIN' ? 'm' : '');
}

/** Smoothly voice-lead target notes near the centroid of fromNotes @param {number[]} fromNotes @param {number[]} toNotes */
function voiceLead(fromNotes, toNotes) {
  if (!Array.isArray(toNotes) || !toNotes.length) return [];
  const ref = Array.isArray(fromNotes) && fromNotes.length
    ? Math.round(fromNotes.reduce((a, b) => a + (b | 0), 0) / fromNotes.length)
    : 60;
  return toNotes.map(raw => {
    const p = mod12(raw | 0);
    let best = ref - mod12(ref) + p;
    if (best - ref > 6) best -= 12;
    if (ref - best > 6) best += 12;
    return clamp(best, 36, 96);
  }).sort((a, b) => a - b);
}

/** Navigate from a chord by musical move: fifth, fourth, semitone_up, semitone_down, P, R, L, tritone, invert, inv_down
 * @param {number[]} notes @param {string} move @returns {number[]} */
function nextChord(notes, move) {
  const cur = (Array.isArray(notes) && notes.length ? notes : [60, 64, 67]).map(n => n | 0);
  const m = String(move || '').trim().toLowerCase();
  if (m === 'replay' || m === 'same' || !m) return cur.slice();
  if (m === 'fifth' || m === 'cw' || m === 'v') {
    const r = cur[0], p = mod12(r), nr = (r - p) + ((p + 7) % 12);
    return voiceLead(cur, cur.map(n => n + (nr - r)));
  }
  if (m === 'fourth' || m === 'ccw' || m === 'iv') {
    const r = cur[0], p = mod12(r), nr = (r - p) + ((p + 5) % 12);
    return voiceLead(cur, cur.map(n => n + (nr - r)));
  }
  if (m === 'semitone_up' || m === 'half_up' || m === '+1') return cur.map(n => clamp(n + 1, 24, 108));
  if (m === 'semitone_down' || m === 'half_down' || m === '-1') return cur.map(n => clamp(n - 1, 24, 108));
  if (m === 'p' || m === 'parallel') {
    const info = detectTriad(cur);
    if (info.kind === 'MAJ') return voiceLead(cur, [60 + info.root, 63 + info.root, 67 + info.root]);
    if (info.kind === 'MIN') return voiceLead(cur, [60 + info.root, 64 + info.root, 67 + info.root]);
    return cur.slice();
  }
  if (m === 'r' || m === 'relative') {
    const info = detectTriad(cur);
    if (info.kind === 'MAJ') { const nr = (info.root + 9) % 12; return voiceLead(cur, [60 + nr, 63 + nr, 67 + nr]); }
    if (info.kind === 'MIN') { const nr = (info.root + 3) % 12; return voiceLead(cur, [60 + nr, 64 + nr, 67 + nr]); }
    return cur.slice();
  }
  if (m === 'l' || m === 'leading' || m === 'leading_tone') {
    const info = detectTriad(cur);
    if (info.kind === 'MAJ') { const nr = (info.root + 4) % 12; return voiceLead(cur, [60 + nr, 63 + nr, 67 + nr]); }
    if (info.kind === 'MIN') { const nr = (info.root + 8) % 12; return voiceLead(cur, [60 + nr, 64 + nr, 67 + nr]); }
    return cur.slice();
  }
  if (m === 'tritone' || m === 'sub') {
    const r = cur[0], p = mod12(r), nr = (r - p) + ((p + 6) % 12);
    return voiceLead(cur, cur.map(n => n + (nr - r)));
  }
  if (m === 'invert' || m === 'inv_up') {
    const s = cur.slice().sort((a, b) => a - b);
    const lo = s.shift();
    if (lo != null) s.push(clamp(lo + 12, 24, 108));
    return s;
  }
  if (m === 'inv_down') {
    const s = cur.slice().sort((a, b) => a - b);
    const hi = s.pop();
    if (hi != null) s.unshift(clamp(hi - 12, 24, 108));
    return s;
  }
  return cur.slice();
}

/** Execute a musical, stateful, or undo-safe song-writing SDK action @param {any} action @param {string} [flashId] */
/** what a key of a studio can do */
const DOES = ['all', 'set', 'toggle', 'cycle', 'note', 'scale_note', 'chord', 'chord_set', 'chord_move', 'transpose', 'param', 'cmd', 'write_note', 'write_chord', 'write_auto', 'clear_pat', 'commit_grid', 'evolve_grid'];
function runAction(action, flashId) {
  if (!action) return;
  if (Array.isArray(action)) { for (const a of action) runAction(a, flashId); return; }
  if (typeof action !== 'object') return;
  if (flashId) state.canvasFlashes[flashId] = Host.now();
  const kind = String(action.do || '');
  if (kind === 'all' && Array.isArray(action.actions)) {
    for (const sub of action.actions) runAction(sub, flashId);
  } else if (kind === 'set') {
    setVar(String(action.key || ''), action.value);
  } else if (kind === 'toggle') {
    setVar(String(action.key || ''), !getVar(String(action.key || ''), false));
  } else if (kind === 'cycle' && Array.isArray(action.values) && action.values.length) {
    const k = String(action.key || '');
    const cur = getVar(k, action.values[0]);
    const idx = action.values.indexOf(cur);
    setVar(k, action.values[(idx + 1) % action.values.length]);
  } else if (kind === 'note') {
    playNote(action.track | 0, clamp((action.midi | 0) || 60, 24, 108), clamp((action.vel | 0) || 104, 1, 127), (action.ms | 0) || 280);
  } else if (kind === 'scale_note') {
    const midi = scaleMidi(action.degree | 0, action.oct != null ? (action.oct | 0) : 4);
    playNote(action.track | 0, midi, clamp((action.vel | 0) || 104, 1, 127), (action.ms | 0) || 280);
  } else if (kind === 'chord' && Array.isArray(action.notes)) {
    const tr = action.track | 0, vel = clamp((action.vel | 0) || 96, 1, 127), ms = (action.ms | 0) || 420;
    action.notes.forEach((/** @type {number} */ n) => playNote(tr, clamp(n | 0, 24, 108), vel, ms));
  } else if (kind === 'chord_set' && Array.isArray(action.notes)) {
    const ns = action.notes.map((/** @type {number} */ n) => clamp(n | 0, 24, 108));
    setVar('chord_notes', ns);
    setVar('chord_name', chordName(ns));
    const tr = action.track | 0, vel = clamp((action.vel | 0) || 96, 1, 127), ms = (action.ms | 0) || 460;
    ns.forEach((/** @type {number} */ n) => playNote(tr, n, vel, ms));
  } else if (kind === 'chord_move') {
    const cur = Array.isArray(getVar('chord_notes')) ? getVar('chord_notes') : [60, 64, 67];
    const next = nextChord(cur, String(action.move || 'fifth'));
    setVar('chord_notes', next);
    setVar('chord_name', chordName(next));
    const tr = action.track | 0, vel = clamp((action.vel | 0) || 98, 1, 127), ms = (action.ms | 0) || 460;
    next.forEach((/** @type {number} */ n) => playNote(tr, n, vel, ms));
  } else if (kind === 'transpose') {
    const cur = Array.isArray(getVar('chord_notes')) ? getVar('chord_notes') : [60, 64, 67];
    const semis = Number(action.semis) | 0;
    const next = cur.map((/** @type {number} */ n) => clamp((n | 0) + semis, 24, 108));
    setVar('chord_notes', next);
    setVar('chord_name', chordName(next));
    const tr = action.track | 0, vel = clamp((action.vel | 0) || 98, 1, 127), ms = (action.ms | 0) || 460;
    next.forEach((/** @type {number} */ n) => playNote(tr, n, vel, ms));
  } else if (kind === 'param' && action.target) {
    paramSet(action.target, Number(action.value));
  } else if (kind === 'cmd' && action.cmd && C.get(String(action.cmd))) {
    C.exec(String(action.cmd), action.args || {});
  } else if (kind === 'write_note') {
    const ti = clamp(action.track | 0, 0, Math.max(0, (M.song.tracks || []).length - 1));
    const tr = M.song.tracks && M.song.tracks[ti];
    if (!tr) return;
    const pi = A.patternIndex ? A.patternIndex(ti) : (tr.cur | 0);
    const pat = tr.patterns && tr.patterns[pi];
    if (!pat) return;
    const step = clamp(action.step | 0, 0, Math.max(0, (pat.len || 16) - 1));
    const midi = clamp((action.midi | 0) || 60, 24, 108);
    const dur = Math.max(1, (action.len | 0) || 1);
    const vel = clamp((action.vel | 0) || 104, 1, 127);
    const cur = (pat.notes || []).slice();
    const exists = cur.findIndex((/** @type {Note} */ q) => q.s === step && q.n === midi);
    if (exists >= 0) cur.splice(exists, 1);
    else { cur.push({ s: step, n: midi, l: dur, v: vel }); playNote(ti, midi, vel, 220); }
    C.exec('notes.put', { notes: cur }, { at: { track: ti, pattern: pi }, label: 'WRITE NOTE' });
    if (U.room && U.room.id && !U.room.busy) U.room.touches = (U.room.touches | 0) + 1;
  } else if (kind === 'write_chord') {
    const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
    const pi = Math.max(0, action.prog | 0);
    const progs = M.song && Array.isArray(M.song.progs) ? M.song.progs : [];
    const chs = (progs[pi] && Array.isArray(progs[pi].chords)) ? progs[pi].chords : [];
    const deg = typeof action.degree === 'string' ? action.degree.toUpperCase() : ROMAN[((action.degree | 0) % 7 + 7) % 7];
    const q = String(action.quality || 'MAJ').toUpperCase();
    if (C.get('chord.add') && progs[pi]) {
      C.exec('chord.add', { p: pi, i: chs.length - 1, chord: { deg, q, inv: 0, beats: 4 } });
    }
    if (U.room && U.room.id && !U.room.busy) U.room.touches = (U.room.touches | 0) + 1;
  } else if (kind === 'write_auto' && AA.auto && action.target) {
    C.exec('auto.point', { target: action.target, bar: Number(action.bar) || 0, val: clamp(Number(action.value) || 0.5, 0, 1), curve: String(action.curve || 'linear') });
    if (U.room && U.room.id && !U.room.busy) U.room.touches = (U.room.touches | 0) + 1;
  } else if (kind === 'clear_pat') {
    const ti = clamp(action.track | 0, 0, Math.max(0, (M.song.tracks || []).length - 1));
    const tr = M.song.tracks && M.song.tracks[ti];
    if (!tr) return;
    const pi = A.patternIndex ? A.patternIndex(ti) : (tr.cur | 0);
    C.exec('notes.put', { notes: [] }, { at: { track: ti, pattern: pi }, label: 'CLEAR PATTERN' });
    if (U.room && U.room.id && !U.room.busy) U.room.touches = (U.room.touches | 0) + 1;
  } else if (kind === 'commit_grid') {
    commitGrid(String(action.key || 'grid'), action.track | 0, Array.isArray(action.notes) ? action.notes : [], action.rows | 0, action.cols | 0);
  } else if (kind === 'evolve_grid') {
    evolveGrid(String(action.key || 'grid'), (action.rows | 0) || 4, (action.cols | 0) || 8);
  }
}

/** Bjorklund-style Euclidean step check @param {number} step @param {number} hits @param {number} steps */
function euclidAt(step, hits, steps) {
  const n = Math.max(1, steps | 0), k = clamp(hits | 0, 0, n);
  if (!k) return false;
  const s = ((step % n) + n) % n;
  return Math.floor((s * k) / n) !== Math.floor((((s - 1 + n) % n) * k) / n) || (s === 0 && k > 0);
}

const reactState = {
  lastChord: '',
  lastSection: -1,
  lastBeat: -1,
  lastStep: -1,
  fired: 0,
  lastLabel: '',
};

/** Apply a single reactive rule (param modulation OR generative note/chord/Euclid emitter) @param {any} rule @param {number} [stepIdx] */
function applyReaction(rule, stepIdx = 0) {
  if (!rule) return;
  const d = String(rule.do || '');
  if (d === 'scale_cycle' && Array.isArray(rule.degrees) && rule.degrees.length) {
    const deg = rule.degrees[stepIdx % rule.degrees.length] | 0;
    const midi = scaleMidi(deg, rule.oct != null ? (rule.oct | 0) : 4);
    playNote(rule.track | 0, midi, clamp((rule.vel | 0) || 98, 1, 127), 220);
    reactState.fired++;
    reactState.lastLabel = 'GEN NOTE -> DEG ' + (deg + 1);
    return;
  }
  if (d === 'euclid') {
    if (!euclidAt(stepIdx, rule.hits | 0, rule.steps | 0)) return;
    playNote(rule.track | 0, clamp((rule.midi | 0) || 36, 24, 108), clamp((rule.vel | 0) || 108, 1, 127), 160);
    reactState.fired++;
    reactState.lastLabel = 'EUCLID ' + (rule.hits | 0) + '/' + (rule.steps | 0);
    return;
  }
  if (d === 'chord_cycle' && Array.isArray(rule.chords) && rule.chords.length) {
    const ch = rule.chords[stepIdx % rule.chords.length];
    if (Array.isArray(ch)) runAction({ do: 'chord', track: rule.track | 0, notes: ch, vel: rule.vel || 92, ms: 460 });
    reactState.fired++;
    reactState.lastLabel = 'GEN CHORD #' + ((stepIdx % rule.chords.length) + 1);
    return;
  }
  if (rule.action) {
    runAction(rule.action);
    reactState.fired++;
    reactState.lastLabel = String(rule.on || 'rule').toUpperCase() + ' -> ACTION';
    return;
  }
  if (!rule.target) return;
  let val = rule.value;
  if (Array.isArray(rule.values) && rule.values.length) {
    val = rule.values[stepIdx % rule.values.length];
  }
  if (val != null) paramApply(rule.target, clamp(Number(val) || 0, 0, 1));
  if (rule.cmd && C.get(String(rule.cmd))) C.exec(String(rule.cmd), rule.args || {});
  reactState.fired++;
  reactState.lastLabel = String(rule.on || 'rule').toUpperCase() + ' -> ' + String((rule.target && (rule.target.label || rule.target.param)) || 'PARAM').toUpperCase();
}

/** Resolve currently active SDK spec (either running SDK room OR Studio Builder live/code preview) */
function activeSdkSpec() {
  if (AA.sdkBuilder && AA.sdkBuilder.state.active && AA.sdkBuilder.state.mode !== 'design') {
    return { surface: 'sdk', reactions: AA.sdkBuilder.state.reactions || [] };
  }
  const spec = /** @type {any} */ (A.room && A.room());
  return spec && spec.surface === 'sdk' ? spec : null;
}

/** Fire any on_note rules when a note plays @param {number} track @param {number} midi */
function fireNoteReactions(track, midi) {
  const spec = activeSdkSpec();
  if (!spec || !Array.isArray(spec.reactions)) return;
  for (const r of spec.reactions) {
    if (!r || r.on !== 'note') continue;
    if (r.track != null && r.track >= 0 && (r.track | 0) !== track) continue;
    applyReaction(r, midi);
  }
}

/** Evaluate on_chord, on_section, and on_beat declarative reactions each frame */
function tickReactions() {
  const spec = activeSdkSpec();
  if (!spec || !Array.isArray(spec.reactions) || !spec.reactions.length) return;
  const s = M.song;
  if (!s) return;
  // 1. Chord reaction
  const pr = s.progs && s.progs[U.chords ? (U.chords.p | 0) : 0];
  const ci = U.chords && U.chords.sel >= 0 ? U.chords.sel : 0;
  const ch = pr && pr.chords && pr.chords[ci];
  const chName = ch && window.S88Chords ? window.S88Chords.name(ch, s) : '';
  if (chName && chName !== reactState.lastChord) {
    reactState.lastChord = chName;
    const low = chName.toLowerCase();
    for (const r of spec.reactions) {
      if (!r || r.on !== 'chord') continue;
      const m = String(r.match || 'any').toLowerCase();
      const hit = m === 'any' || m === '*'
        || (m === 'minor' && (/m(?!aj)/i.test(chName) || /dim/.test(low)))
        || (m === 'major' && !/m(?!aj)/i.test(chName) && !/dim/.test(low))
        || (m === '7' && /7/.test(chName))
        || low.includes(m);
      if (hit) applyReaction(r, reactState.fired);
    }
  }
  // 2. Section reaction
  const secIdx = U.arrange ? (U.arrange.at | 0) : 0;
  if (secIdx !== reactState.lastSection) {
    reactState.lastSection = secIdx;
    const sec = s.sections && s.sections[secIdx];
    const sc = sec && s.scenes && s.scenes.find(q => q.id === sec.scene);
    const scName = String((sc && sc.name) || '').toUpperCase();
    for (const r of spec.reactions) {
      if (!r || r.on !== 'section') continue;
      const m = String(r.match || 'any').toUpperCase();
      if (m === 'ANY' || m === '*' || scName.includes(m)) applyReaction(r, secIdx);
    }
  }
  // 3. Beat & 16th-step reactions (when transport is playing)
  if (A.playing && A.playing()) {
    const step = Math.floor(M.heardSteps ? M.heardSteps() : 0);
    if (step !== reactState.lastStep) {
      reactState.lastStep = step;
      for (const r of spec.reactions) {
        if (!r || r.on !== 'beat') continue;
        const everySteps = Math.max(1, Math.round((Number(r.every) || 1) * 4));
        if (step % everySteps === 0) applyReaction(r, Math.floor(step / everySteps));
      }
    }
  }
}

// ======================================================================= SDK LESSON CHECKS & COACH
/** Evaluate an SDK lesson step goal check @param {any} check @returns {boolean | undefined} */
function evalSdkCheck(check) {
  if (!check || typeof check !== 'object') return undefined;
  const s = M.song;
  if (check.auto_points != null && AA.auto) {
    const maxPts = AA.auto.lanes().reduce((/** @type {number} */ m, /** @type {any} */ l) => Math.max(m, (l.points || []).length), 0);
    return maxPts >= (check.auto_points | 0);
  }
  if (check.auto_range != null && AA.auto) {
    let best = 0;
    for (const l of AA.auto.lanes()) {
      const vals = (l.points || []).map((/** @type {any} */ p) => Number(p.val) || 0);
      if (vals.length >= 2) best = Math.max(best, Math.max(...vals) - Math.min(...vals));
    }
    return best >= Number(check.auto_range);
  }
  if (typeof check.chords === 'number') { // (a count; a room's list of numerals is the chords surface's to judge)
    const pr = s && s.progs && s.progs[0];
    return !!pr && (pr.chords || []).length >= check.chords;
  }
  if (check.notes != null) {
    const ti = check.track != null ? clamp(check.track | 0, 0, Math.max(0, (s.tracks || []).length - 1)) : (U.track | 0);
    const tr = s && s.tracks && s.tracks[ti];
    const cnt = tr ? (tr.patterns || []).reduce((/** @type {number} */ a, /** @type {any} */ p) => a + ((p && p.notes && p.notes.length) || 0), 0) : 0;
    return cnt >= (check.notes | 0);
  }
  if (check.param) {
    const info = paramGet({ track: check.track != null ? check.track : U.track, param: check.param });
    if (check.min != null && info.value < Number(check.min)) return false;
    if (check.max != null && info.value > Number(check.max)) return false;
    return true;
  }
  if (check.played) return (state.playedCount | 0) > 0;
  if (check.jam) return !!(AA.jam && AA.jam.state.connected);
  if (check.reaction) return reactState.fired > 0;
  return undefined;
}

// ======================================================================= LIVE SINGLE-PAGE LLM SPEC GENERATOR
/** Emit a compact, always-synced LLM prompt contract directly from live SDK registries */
function llmSpec() {
  const layouts = LAYOUTS.map(l => '- ' + l.kind + ': ' + l.about).join('\n');
  const widgets = COMPONENTS.map(c => '- ' + c.kind + ': ' + c.about).join('\n');
  const params = PARAM_CATALOG.map(p => p.param + ' (' + p.scope + ')').join(', ');
  return [
    'STELLATE STUDIO SDK, described for a language model (v2)',
    'Write a complete musical experience in pure SPL using `use "sdk"` and `surface: "sdk"`.',
    'Output ONLY valid SPL code. Never use raw pixel coordinates; compose layouts declaratively.',
    '',
    '## Layouts (4)',
    layouts,
    'Constructors: split_h([a, b]), split_hw([a, b], [2, 3]), split_v([a, b]), split_vw([a, b], [1, 6]), panel(title, body), panel_col(title, color, body), tabs([tab(label, body), ...])',
    'Valid panel colors: ' + VALID_COLORS.join(', '),
    'Live title/text tokens: {song}, {bpm}, {key}, {scale}, {track}, {chord}',
    '',
    '## Typed Widgets (' + COMPONENTS.length + ')',
    widgets,
    '',
    '## ParamTarget Helpers & Valid Params (' + PARAM_CATALOG.length + ')',
    'Constructors: track_knob(track_idx, param, label), song_knob(param, label)',
    'Params: ' + params,
    '',
    '## Arrangement Automation, Generative Emitters & Reactive Hooks',
    '- auto_curve(target, [pt(bar, val_0_to_1, "linear"|"exp"|"log"|"smooth"|"step"), ...])',
    '- on_chord("minor"|"major"|"7"|"any", target, val_0_to_1)',
    '- on_section("INTRO"|"VERSE"|"BUILD"|"CHORUS"|"ANY", target, val_0_to_1)',
    '- on_beat(every_n_beats, target, val_0_to_1) | on_beat_cycle(every, target, [v0, v1, ...])',
    '- on_note(track_or_neg1, target, val_0_to_1)',
    '- Generative note/rhythm emitters: on_beat_note(every, track, [deg0, deg1, ...], oct), on_beat_euclid(hits, steps, track, midi, vel), on_beat_chord(every, track, [[60,64,67], ...])',
    '- lesson: [sdk_step(goal, hint, { auto_points: 3 } | { auto_range: 0.4 } | { param: "cutoff", track: 1, min: 0.7 } | { played: true } | { chords: 4 } | { notes: 4, track: 1 })]',
    '',
    '## Invent-Anything Custom Canvas (normalized 0..1 coordinates)',
    'canvas_view(title, [shapes...]) accepts any mix of:',
    '- pad_circle(cx, cy, r, label, color, on_tap) | pad_rect(x, y, w, h, label, color, on_tap)',
    '- pad_tri(x1, y1, x2, y2, x3, y3, label, color, on_tap)',
    '- pad_toggle(x, y, w, h, label, color, state_key, on_tap) | step_grid(x, y, w, h, rows, cols, track, notes_list, color, state_key)',
    '- draw_line(x1, y1, x2, y2, color) | draw_ring(cx, cy, r, color) | draw_text(x, y, text, color)',
    '- drag_dot(x_target, y_target, label, color)',
    '- orbit_dot(cx, cy, r, period_beats, label, color, on_hit) | pendulum_arm(cx, cy, arm, period_beats, label, color, on_hit)',
    '- Audio-Reactive & Procedural: audio_scope(x, y, w, h, color, label), euclid_poly(cx, cy, r, steps, hits, track, midi, color, label), bounce_ball(x, y, r, vx, vy, label, color, on_hit)',
    '- Live Telemetry Tokens (usable in panel/text labels): {song}, {bpm}, {key}, {scale}, {track}, {chord}, {beat}, {bar}, {rms}, {midi}, {state.key}',
    'Perform Actions: act_note(track, midi, vel), act_scale(track, deg, oct, vel), act_chord(track, [m1, m2, m3], vel), act_param(target, val), act_cmd(cmd, args), act_all([a1, a2])',
    'Live Harmony Navigation Actions (updates {state.chord_name}): act_chord_set(track, [60, 64, 67], vel), act_chord_move(track, "fifth"|"fourth"|"semitone_up"|"semitone_down"|"P"|"R"|"L"|"tritone"|"invert"|"inv_down", vel), act_transpose(track, semis, vel)',
    'Pure SPL Theory Library (use "theory"): transpose(x, s), next_semitone(x), prev_semitone(x), next_fifth(x), prev_fifth(x), fifths_walk(root, n), step_scale(x, root, scale, n), invert(notes, n), voice_lead(from, to), parallel(notes), relative(notes), leading_tone(notes), tritone_sub(notes), chord_name(notes), next_chord(notes, move)',
    'Studio State (declare state: { key: val } on room; interpolate with {state.key}): act_set(key, val), act_toggle(key), act_cycle(key, [v0, v1])',
    'Undo-Safe Song-Writing Actions: act_write_note(track, step, midi, dur, vel), act_write_chord(prog, degree, quality), act_write_auto(target, bar, val, curve), act_clear_pat(track), act_commit_grid(key, track, notes), act_evolve_grid(key, rows, cols)',
    '',
    '## Hardware QWERTY & MIDI CC Bindings (Optional room fields)',
    '- keys: [on_key("a", act_chord(1, [60, 64, 67], 100)), on_key("space", act_toggle("throw"))]',
    '- midi_cc: [on_cc(74, track_knob(1, "cutoff", "FILTER")), on_cc(91, track_knob(1, "send", "SPACE"))]',
    '',
    '## All-in-One Instrument & Effect Cartridges (Optional room fields)',
    '- voice: voice_patch(track, preset_or_empty, cutoff_0_1, res_0_1, drive_0_1, space_0_1) | voice_spl(track, title, dsp_spl_code)',
    '- effect: effect_insert(track, "FUZZLAB"|"FILTERLAB"|"LIMITLAB"|"FREQLAB"|"DELAYLAB"|"VERBLAB"|"MODLAB"|"PITCHLAB"|"BEATLAB"|"LOOPLAB", mix_0_100, [p0, p1, p2, p3]) | effect_spl(track, title, effect_spl_code)',
    '- Multiple tracks: voices: [...], effects: [...]',
    '',
    '## Golden Example (Copy This Structure)',
    '```spl',
    '# @title DUB DROP LAB',
    '# @about Reactive filter drop studio with arrangement automation and live keys.',
    '# @icon pMod',
    'use "sdk"',
    'let room = {',
    '  title: "DUB DROP LAB",',
    '  surface: "sdk",',
    '  keep_song: true,',
    '  track: 1,',
    '  layout: split_vw([',
    '    jam_bar(),',
    '    split_hw([',
    '      panel_col("AUTOMATION · {track}", "amber", split_vw([song_form(), auto_lane(track_knob(1, "cutoff", "FILTER"))], [1, 4])),',
    '      panel_col("PLAY & XY", "play", split_vw([xy_pad(track_knob(1, "cutoff", "FILTER"), track_knob(1, "send", "SPACE")), play_keys(1, 4)], [2, 1]))',
    '    ], [3, 2])',
    '  ], [1, 13]),',
    '  automation: [auto_curve(track_knob(1, "cutoff", "FILTER"), [pt(0, 0.25, "exp"), pt(8, 0.95, "step"), pt(8.5, 0.4, "smooth")])],',
    '  reactions: [on_chord("minor", track_knob(1, "send", "SPACE"), 0.8), on_section("CHORUS", track_knob(1, "cutoff", "FILTER"), 0.95)],',
    '  lesson: [sdk_step("Play a note on the keys", "Tap any key on the bottom-right keyboard", {played: true})]',
    '}',
    '```',
  ].join('\n');
}

// ======================================================================= ALL-IN-ONE INSTRUMENT & EFFECT CARTRIDGE LOADER
/** Apply embedded voice/voices and effect/effects definitions from an SDK studio cartridge
 * @param {any} room @returns {Promise<{ voices: number, effects: number }>} */
async function applyCartridgeSound(room) {
  let appliedVoices = 0, appliedEffects = 0;
  if (!room || typeof room !== 'object' || !M.song || !Array.isArray(M.song.tracks)) return { voices: 0, effects: 0 };
  const voices = [].concat(room.voice ? [room.voice] : [], Array.isArray(room.voices) ? room.voices : []);
  for (const raw of voices) {
    if (!raw) continue;
    const v = typeof raw === 'string' ? { track: room.track | 0, preset: raw } : raw;
    const ti = clamp((v.track != null ? v.track : (room.track | 0)) | 0, 0, Math.max(0, M.song.tracks.length - 1));
    if (A.selectTrack) A.selectTrack(ti);
    if (v.preset && C.can('preset.load', { for: 'voice', name: String(v.preset), t: ti })) {
      await C.exec('preset.load', { for: 'voice', name: String(v.preset), t: ti });
    }
    if (v.spl && typeof v.spl === 'string' && A.splRun) {
      try { await A.splRun(v.spl); } catch (e) { /* keep studio open */ }
    }
    /** @type {[string, string][]} */
    const map = [['cutoff', 'cutoff'], ['res', 'res'], ['drive', 'drive'], ['fenv', 'fenv'], ['glide', 'glide'], ['width', 'width'], ['space', 'send'], ['send', 'send'], ['level', 'level'], ['pan', 'pan']];
    for (const [k, p] of map) {
      if (v[k] != null) paramApply({ track: ti, param: p }, clamp(Number(v[k]), 0, 1), { label: 'SOUND' });
    }
    appliedVoices++;
  }
  const effects = [].concat(room.effect ? [room.effect] : [], Array.isArray(room.effects) ? room.effects : []);
  const D = window.S88D;
  for (const ef of effects) {
    if (!ef || typeof ef !== 'object') continue;
    const ti = clamp((ef.track != null ? ef.track : (room.track | 0)) | 0, 0, Math.max(0, M.song.tracks.length - 1));
    if (A.selectTrack) A.selectTrack(ti);
    if (ef.spl && typeof ef.spl === 'string' && A.splRun) {
      try { await A.splRun(ef.spl); appliedEffects++; } catch (e) { /* keep studio open */ }
      continue;
    }
    const typeName = String(ef.type || '').toUpperCase();
    if (!typeName || !D || !Array.isArray(D.INSERTS) || !D.INSERTS.includes(typeName)) continue;
    const tr = M.song.tracks[ti];
    const list = A.inserts ? A.inserts(tr) : (tr && Array.isArray(tr.inserts) ? tr.inserts : []);
    let slot = list.findIndex((/** @type {any} */ x) => x && String(x.type || '').toUpperCase() === typeName);
    if (slot < 0 && C.can('insert.add', { t: ti, type: typeName })) {
      C.exec('insert.add', { t: ti, type: typeName });
      const list2 = A.inserts ? A.inserts(M.song.tracks[ti]) : [];
      slot = Math.max(0, list2.length - 1);
    }
    if (slot >= 0) {
      if (ef.mix != null && C.can('insert.mix', { t: ti, slot, value: clamp(Math.round(Number(ef.mix)), 0, 100) })) {
        C.exec('insert.mix', { t: ti, slot, value: clamp(Math.round(Number(ef.mix)), 0, 100) });
      }
      if (Array.isArray(ef.params)) {
        ef.params.forEach((/** @type {number} */ pv, /** @type {number} */ k) => {
          if (pv == null) return;
          const val = Math.round(Number(pv)); // insert.param applies each setting’s range
          if (C.can('insert.param', { t: ti, slot, k, value: val })) C.exec('insert.param', { t: ti, slot, k, value: val });
        });
      }
      appliedEffects++;
    }
  }
  return { voices: appliedVoices, effects: appliedEffects };
}

// ======================================================================= SHAREABLE URL & STUDIO FLOPPY PNG CARTRIDGE
/** Base64url encode a UTF-8 SPL studio script for #studios/code/<b64> sharing @param {string} src */
function encodeStudioUrl(src) {
  const bytes = new TextEncoder().encode(String(src || ''));
  let bin = '';
  for (let i = 0; i < bytes.length; ++i) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Decode a #studios/code/<b64> payload back into SPL source @param {string} code */
function decodeStudioUrl(code) {
  try {
    const std = String(code || '').replace(/-/g, '+').replace(/_/g, '/');
    const pad = std + '==='.slice((std.length + 3) % 4);
    const bin = atob(pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; ++i) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch (e) { return ''; }
}

/** Encode a real visual 3.5" Studio Floppy PNG cartridge with embedded st88 JSON chunk
 * @param {string} title @param {string} src @returns {Promise<Uint8Array>} */
async function encodeFloppy(title, src) {
  const PNG = /** @type {any} */ (window).S88PNG;
  const payload = JSON.stringify({ kind: 's88-studio-cartridge', version: 2, title: String(title || 'MY STUDIO'), source: String(src || '') });
  const dataBytes = new TextEncoder().encode(payload);
  if (PNG && typeof PNG.picture === 'function' && typeof PNG.encode === 'function') {
    const fakeSong = { name: String(title || 'STUDIO').slice(0, 20), bpm: (M.song && M.song.bpm) || 120, tracks: (M.song && M.song.tracks) || [] };
    const pic = PNG.picture(fakeSong, M, {});
    return await PNG.encode(pic, dataBytes, { Title: String(title || 'MY STUDIO'), Software: 'STELLATE STUDIO SDK' });
  }
  return dataBytes;
}

/** Decode a Studio Floppy PNG cartridge back to { title, source } (or null if not a studio floppy)
 * @param {Uint8Array} bytes @returns {{ title: string, source: string } | null} */
function decodeFloppy(bytes) {
  try {
    const PNG = /** @type {any} */ (window).S88PNG;
    if (PNG && typeof PNG.chunks === 'function') {
      const chs = PNG.chunks(bytes);
      const hit = Array.isArray(chs) ? chs.find((/** @type {{ type: string, data: Uint8Array }} */ c) => c.type === 'stLa' || c.type === 'st88') : null;
      if (hit && hit.data && hit.data[0] === 0x7b) {
        const obj = JSON.parse(new TextDecoder().decode(hit.data));
        if (obj && obj.kind === 's88-studio-cartridge' && typeof obj.source === 'string') return { title: String(obj.title || 'STUDIO'), source: obj.source };
      }
    }
    const text = new TextDecoder().decode(bytes);
    if (text.startsWith('{') && text.includes('s88-studio-cartridge')) {
      const obj = JSON.parse(text);
      if (obj && obj.kind === 's88-studio-cartridge' && typeof obj.source === 'string') return { title: String(obj.title || 'STUDIO'), source: obj.source };
    }
  } catch (e) { /* not a studio floppy */ }
  return null;
}

/** Load QWERTY key & MIDI CC bindings from an SDK room spec @param {any} room */
function setBindings(room) {
  state.keyBindings = (room && Array.isArray(room.keys))
    ? room.keys.filter((/** @type {any} */ k) => k && k.key && k.action).map((/** @type {any} */ k) => ({ key: String(k.key).toLowerCase(), action: k.action }))
    : [];
  state.ccBindings = (room && Array.isArray(room.midi_cc))
    ? room.midi_cc.filter((/** @type {any} */ c) => c && c.cc != null && c.target).map((/** @type {any} */ c) => ({ cc: clamp(c.cc | 0, 0, 127), target: c.target }))
    : [];
}

/** Dispatch a QWERTY key press to the active SDK studio's on_key bindings @param {string} keyName @returns {boolean} */
function handleKey(keyName) {
  const inRoom = !!(A.room && A.room() && /** @type {any} */ (A.room()).surface === 'sdk');
  const inLiveBuilder = !!(AA.sdkBuilder && AA.sdkBuilder.state.active && AA.sdkBuilder.state.mode === 'live');
  if (!inRoom && !inLiveBuilder) return false;
  if (!state.keyBindings.length) return false;
  const k = String(keyName || '').toLowerCase();
  const hit = state.keyBindings.find(b => b.key === k);
  if (!hit) return false;
  runAction(hit.action, 'key.' + k);
  return true;
}

/** Dispatch a MIDI CC message (0..127) to the active SDK studio's on_cc bindings @param {number} cc @param {number} val0_127 @returns {number} */
function handleMidiCC(cc, val0_127) {
  if (!hasActiveSdk() || !state.ccBindings.length) return 0;
  const norm = clamp(Number(val0_127) / 127, 0, 1);
  let fired = 0;
  for (const b of state.ccBindings) {
    if (b.cc === (cc | 0)) {
      paramApply(b.target, norm, { label: 'EDIT', merge: 'cc:' + b.cc });
      fired++;
    }
  }
  return fired;
}

// Intercept incoming MIDI CC messages cleanly so Web MIDI & host MIDI controllers drive SPL studios live
const mAny = /** @type {any} */ (M);
if (mAny && typeof mAny.midi === 'function' && !mAny.midi._s88SdkWrapped) {
  const origMidi = mAny.midi.bind(mAny);
  const wrapped = (/** @type {number} */ s, /** @type {number} */ d1, /** @type {number} */ d2) => {
    if ((s & 0xF0) === 0xB0) handleMidiCC(d1 | 0, d2 | 0);
    return origMidi(s, d1, d2);
  };
  /** @type {any} */ (wrapped)._s88SdkWrapped = true;
  mAny.midi = wrapped;
}

/** Register surface: "sdk" in A.roomKinds so rooms.js opens any SPL SDK studio cleanly */
A.roomKinds = A.roomKinds || {};
A.roomKinds.sdk = {
  async open(room) {
    state.tabs = {};
    state.xy = {};
    state.canvasFlashes = {};
    state.canvasCycles = {};
    state.physics = {};
    state.canvasDrag = null;
    initVars(room.state);
    setBindings(room);
    state.playedCount = 0;
    state.lastValidation = validateSpec(room);
    reactState.lastChord = '';
    reactState.lastSection = -1;
    reactState.lastBeat = -1;
    reactState.lastStep = -1;
    reactState.fired = 0;
    reactState.lastLabel = '';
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
    await applyCartridgeSound(room);
    if (room.automation && Array.isArray(room.automation) && AA.auto) {
      for (const def of room.automation) {
        if (def && def.target && Array.isArray(def.points)) AA.auto.seedLane(def);
      }
    }
    const trk = room.track != null ? clamp(room.track | 0, 0, Math.max(0, M.song.tracks.length - 1)) : 0;
    U.room.track = trk;
    U.room.prog = (M.song.micro || []).length - 1;
    if (A.selectTrack) A.selectTrack(trk);
    if (!state.lastValidation.ok) {
      const e0 = state.lastValidation.errors[0];
      Host.say('SDK WARNING: ' + e0.path + ': ' + e0.message);
    }
  },
  close() { state.keyBindings = []; state.ccBindings = []; state.physics = {}; },
  met(check) { return evalSdkCheck(check); },
  loop() { /* SDK studios let the user control transport explicitly */ },
};

AA.sdk = {
  COMPONENTS,
  PARAM_CATALOG,
  LAYOUTS,
  VALID_COLORS,
  VALID_SHAPES,
  state,
  reactState,
  audioLevel,
  setBindings,
  handleKey,
  handleMidiCC,
  getVar,
  setVar,
  initVars,
  getGrid,
  toggleGridCell,
  evolveGrid,
  commitGrid,
  applyCartridgeSound,
  targetKey,
  resolveText,
  paramGet,
  paramSet,
  paramApply,
  playNote,
  scaleMidi,
  nextChord,
  chordName,
  voiceLead,
  runAction,
  euclidAt,
  closestMatch,
  validateTarget,
  validateNode,
  validateSpec,
  autoFixSource,
  tickReactions,
  evalSdkCheck,
  llmSpec,
  encodeStudioUrl,
  decodeStudioUrl,
  encodeFloppy,
  decodeFloppy,
  manifest: () => ({ version: 2, surface: 'sdk', layouts: LAYOUTS, params: PARAM_CATALOG, colors: VALID_COLORS, shapes: VALID_SHAPES, components: COMPONENTS }),
};

/** Helper to get current active SDK SPL source (from Studio Builder or open SDK room) */
async function currentSdkSource() {
  if (AA.sdkBuilder && AA.sdkBuilder.state.active) {
    return { title: AA.sdkBuilder.state.title || 'MY STUDIO', src: AA.sdkBuilder.toSPL() };
  }
  const spec = /** @type {any} */ (A.room && A.room());
  if (spec && spec.surface === 'sdk') {
    const id = String(U.room.id || 'sdk');
    const src = (await L.fetchText('spl/studios/' + id + '.spl')) || (AA.sdkBuilder ? AA.sdkBuilder.toSPL({
      title: spec.title, tree: spec.layout,
      automation: spec.automation, reactions: spec.reactions, lesson: spec.lesson,
    }) : '');
    return { title: String(spec.title || id), src };
  }
  return null;
}

const hasActiveSdk = () => !!(AA.sdkBuilder && AA.sdkBuilder.state.active) || !!(A.room && A.room() && /** @type {any} */ (A.room()).surface === 'sdk');

/** what an app is saved as: the file's name, what is in it, and its kind */
const APP_FILES = {
  spl: (/** @type {Record<string, string>} */ files, /** @type {string} */ id) => [id + '.spl', files['app.spl'], 'text/plain;charset=utf-8'],
  json: (/** @type {Record<string, string>} */ files) => ['app.json', files['app.json'], 'application/json;charset=utf-8'],
  bundle: (/** @type {Record<string, string>} */ files, /** @type {string} */ id) => [id + '-bundle.json', JSON.stringify(files, null, 2), 'application/json;charset=utf-8'],
};
/** the kit that the App Builder works with. It is a module (with no page, from beside this file) @returns {Promise<any>} */
const appKit = () => import(window.location?.href ? new URL('kits/spl-kit/builder.mjs', window.location.href).href : '../../../kits/spl-kit/builder.mjs');

C.defs('studios', [
  { id: 'sdk.list', args: {}, label: 'SDK COMPONENTS', icon: 'studyCode',
    tip: 'List all composable Stellate Studio SDK layout and musical UI components', gen: () => ({}),
    run: () => {
      const names = COMPONENTS.map(c => c.kind).join(', ');
      if (!A.consoleList?.(names)) Host.say(COMPONENTS.length + ' parts to build pages of. The console lists them');
    } },
  { id: 'sdk.act', args: { action: 'any' }, label: 'DO WHAT A STUDIO SAYS', noIcon: 'a studio does it', words: ['button', 'pad'], tip: 'Do what a studio\u2019s script gives to one of its keys: { do: \'note\', track, midi }, { do: \'set\', key, value }, { do: \'cmd\', cmd, args }, or a list of them',
    when: (_c, a) => { const l = [a.action].flat(); return l.length > 0 && l.every(x => DOES.includes(x?.do)); }, whyNot: () => 'Give it { do: ... }, one of: ' + DOES.join(', '), examples: [{ say: 'play a note', args: { action: { do: 'note', track: 0, midi: 60 } } }],
    gen: () => ({ action: { do: 'set', key: 'page', value: 1 } }), run: (_c, a) => { runAction(a.action); return { done: [a.action].flat().map(x => String(x?.do || '')) }; } },
  { id: 'sdk.copySpec', args: {}, label: 'LLM SPEC', icon: 'studyCode',
    tip: 'Copy the live single-page Stellate SDK prompt contract to clipboard for any LLM', gen: () => ({}),
    run: async () => {
      const specText = llmSpec();
      state.lastSpecText = specText;
      return A.copyText(specText, 'COPIED LIVE LLM SDK SPEC (' + COMPONENTS.length + ' WIDGETS, ' + PARAM_CATALOG.length + ' PARAMS) TO CLIPBOARD');
    } },
  { id: 'sdk.validate', args: {}, label: 'VALIDATE SDK', icon: 'check',
    tip: 'Check the studio being built and show how to mend what is wrong',
    when: hasActiveSdk,
    whyNot: () => 'No SDK studio or builder open', gen: () => ({}),
    run: () => {
      const spec = AA.sdkBuilder && AA.sdkBuilder.state.active
        ? { title: AA.sdkBuilder.state.title, surface: 'sdk', layout: AA.sdkBuilder.state.tree }
        : A.room();
      const res = validateSpec(spec);
      state.lastValidation = res;
      if (res.ok) Host.say('SDK VALID: 0 ERRORS');
      else Host.say('SDK ' + res.errors.length + ' ISSUE(S): ' + res.errors[0].path + ': ' + res.errors[0].message);
    } },
  { id: 'sdk.shareUrl', args: {}, label: 'COPY LINK', icon: 'link',
    tip: 'Encode this studio into a shareable #studios/code/... URL and copy to clipboard',
    when: hasActiveSdk,
    whyNot: () => 'No SDK studio or builder open', gen: () => ({}),
    run: async () => {
      const cur = await currentSdkSource();
      if (!cur || !cur.src) { Host.say('The studio has no script yet'); return false; }
      const hash = '#studios/code/' + encodeStudioUrl(cur.src);
      const full = (typeof location !== 'undefined' ? location.origin + location.pathname : 'https://stellate.app/') + hash;
      state.lastShareUrl = full;
      return A.copyText(full, 'COPIED SHAREABLE STUDIO LINK (' + cur.title + ')');
    } },
  { id: 'sdk.exportFloppy', args: {}, label: 'FLOPPY PNG', icon: 'save',
    tip: 'Export this studio as a real drag-and-drop Studio Floppy PNG cartridge',
    when: hasActiveSdk,
    whyNot: () => 'No SDK studio or builder open', gen: () => ({}),
    run: async () => {
      const cur = await currentSdkSource();
      if (!cur || !cur.src) return null;
      const bytes = await encodeFloppy(cur.title, cur.src);
      const slug = cur.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'studio';
      if (L && L.exportFile) await L.exportFile(slug + '.studio.s88.png', bytes, 'image/png');
      Host.say('EXPORTED STUDIO FLOPPY PNG: ' + slug + '.studio.s88.png');
      return null;
    } },
  { id: 'sdk.exportApp', args: { text: 'str?', blueprint: 'obj?', format: 'str?' }, label: 'EXPORT APP', icon: 'save',
    tip: 'Save an app of the App Builder as a file: its script (spl), its description (json), or every file of it (bundle)', outside: 'it hands over a file', words: ['app builder', 'download', 'bundle'],
    examples: [{ say: 'this app as its script', args: { text: 'use "app"\n', format: 'spl' } }, { say: 'every file of this app', args: { text: 'use "app"\n', format: 'bundle' } }],
    when: (c, a) => !!(a.text || a.blueprint) && (a.format == null || Object.hasOwn(APP_FILES, a.format)),
    whyNot: (c, a) => a.text || a.blueprint ? 'An app is saved as ' + Object.keys(APP_FILES).join(', ') : 'Say which app: the text of its script, or its blueprint', gen: () => ({ text: 'use "app"\n', format: 'spl' }),
    run: async (c, a) => {
      const kit = await appKit(), got = a.blueprint ? { blueprint: a.blueprint, errors: [] } : kit.parseSplApp(a.text);
      if (!got.blueprint) throw new Error(got.errors.join(' ') || 'That is no app');
      const { files, manifest } = kit.blueprintToAppBundle(got.blueprint), [name, text, mime] = /** @type {any} */ (APP_FILES)[a.format || 'bundle'](files, manifest.id);
      if (!Host.download(name, new TextEncoder().encode(text), mime)) return false; Host.say('Saved ' + name); return { name };
    } },
]);
})();
