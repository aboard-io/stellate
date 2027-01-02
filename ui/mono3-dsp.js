// THE MONO SYNTH — Pure state, DSP math, presets & Web Audio monophonic 3-oscillator
// 24 dB/oct ladder synthesizer engine (Node-testable without AudioContext).
// Exports window.S88Mono3Dsp.
(function (/** @type {typeof globalThis & {S88Mono3Dsp?: object}} */ root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;

const RANGES = ['LO', "32'", "16'", "8'", "4'", "2'"];
const RANGE_MULT = [0.03125, 0.25, 0.5, 1.0, 2.0, 4.0];
const WAVES = ['TRI', 'SHARK', 'SAW', 'SQR', 'WPULSE', 'NPULSE'];

// Classic mono synth color palette for live marker-ink signal flow
const COLORS = {
  osc1: '#1d6bff',     // cobalt ink
  osc2: '#0b9e68',     // green marker
  osc3: '#e07a00',     // amber marker
  noise: '#78716c',    // graphite
  ext: '#d9381e',      // red overload loop
  filter: '#c81d4e',   // crimson ladder curve
  env: '#7b2cbf',      // violet ADS contour
  mod: '#b8338a',      // magenta mod wheel / LFO
  out: '#141311',      // heavy charcoal scope
};

// <spl mono3> made by tools/content.mjs from ui/spl/rooms/mono3.spl: change it there
const DEMO_RIFFS = {
  lucky: [{ midi: 60, len: 0.42 }, { midi: 67, len: 0.36 }, { midi: 65, len: 0.24 }, { midi: 63, len: 0.24 }, { midi: 60, len: 0.44 }, { midi: 55, len: 0.32 }, { midi: 58, len: 0.26 }, { midi: 60, len: 0.58 }],
  funk: [{ midi: 41, len: 0.19 }, { midi: 41, len: 0.14 }, { midi: 53, len: 0.18 }, { midi: 48, len: 0.18 }, { midi: 44, len: 0.2 }, { midi: 46, len: 0.2 }, { midi: 48, len: 0.16 }, { midi: 51, len: 0.24 }, { midi: 41, len: 0.26 }, { midi: 44, len: 0.16 }, { midi: 46, len: 0.16 }, { midi: 41, len: 0.34 }],
  brass: [{ midi: 48, len: 0.62 }, { midi: 52, len: 0.42 }, { midi: 55, len: 0.48 }, { midi: 60, len: 0.72 }],
  sub: [{ midi: 41, len: 0.54 }, { midi: 41, len: 0.28 }, { midi: 44, len: 0.42 }, { midi: 46, len: 0.48 }, { midi: 48, len: 0.46 }, { midi: 41, len: 0.62 }],
  space: [{ midi: 55, len: 0.78 }, { midi: 62, len: 0.66 }, { midi: 58, len: 0.74 }, { midi: 53, len: 0.82 }],
  zap: [{ midi: 43, len: 0.18 }, { midi: 55, len: 0.16 }, { midi: 46, len: 0.16 }, { midi: 50, len: 0.18 }, { midi: 43, len: 0.16 }, { midi: 58, len: 0.2 }, { midi: 55, len: 0.16 }, { midi: 50, len: 0.26 }],
};
const PRESETS = {
  lucky: { id: 'lucky', get label() { return msg('mono3-patch-lucky'); }, get about() { return msg('mono3-about-lucky'); }, patch: { tune: 0.5, glide: 0.26, glideOn: true, decayOn: true, modMix: 0.18, oscMod: false, filterMod: false, modWheel: 0.14, osc: [{ range: 3, freq: 0.5, wave: 2 }, { range: 3, freq: 0.515, wave: 2 }, { range: 2, freq: 0.49, wave: 3 }], osc3Ctrl: true, mix: { osc1: 0.86, osc1On: true, osc2: 0.78, osc2On: true, osc3: 0.64, osc3On: true, ext: 0.28, extOn: true, noise: 0, noiseOn: false, noisePink: false }, cutoff: 0.56, emphasis: 0.34, contourAmt: 0.58, kbd1: true, kbd2: true, fAtk: 0.03, fDec: 0.44, fSus: 0.36, aAtk: 0.015, aDec: 0.4, aSus: 0.82, volume: 0.76, a440: false } },
  funk: { id: 'funk', get label() { return msg('mono3-patch-funk'); }, get about() { return msg('mono3-about-funk'); }, patch: { tune: 0.5, glide: 0.08, glideOn: false, decayOn: false, modMix: 0.08, oscMod: false, filterMod: false, modWheel: 0, osc: [{ range: 2, freq: 0.5, wave: 2 }, { range: 2, freq: 0.506, wave: 1 }, { range: 1, freq: 0.498, wave: 3 }], osc3Ctrl: true, mix: { osc1: 0.92, osc1On: true, osc2: 0.84, osc2On: true, osc3: 0.7, osc3On: true, ext: 0.62, extOn: true, noise: 0.06, noiseOn: false, noisePink: false }, cutoff: 0.28, emphasis: 0.56, contourAmt: 0.84, kbd1: true, kbd2: false, fAtk: 0.005, fDec: 0.24, fSus: 0.12, aAtk: 0.004, aDec: 0.22, aSus: 0.72, volume: 0.8, a440: false } },
  brass: { id: 'brass', get label() { return msg('mono3-patch-brass'); }, get about() { return msg('mono3-about-brass'); }, patch: { tune: 0.5, glide: 0.12, glideOn: false, decayOn: true, modMix: 0.14, oscMod: true, filterMod: false, modWheel: 0.08, osc: [{ range: 3, freq: 0.5, wave: 2 }, { range: 3, freq: 0.512, wave: 2 }, { range: 2, freq: 0.492, wave: 2 }], osc3Ctrl: true, mix: { osc1: 0.84, osc1On: true, osc2: 0.8, osc2On: true, osc3: 0.54, osc3On: true, ext: 0.18, extOn: false, noise: 0.08, noiseOn: true, noisePink: true }, cutoff: 0.36, emphasis: 0.22, contourAmt: 0.68, kbd1: true, kbd2: false, fAtk: 0.28, fDec: 0.56, fSus: 0.44, aAtk: 0.18, aDec: 0.52, aSus: 0.8, volume: 0.74, a440: false } },
  sub: { id: 'sub', get label() { return msg('mono3-patch-sub'); }, get about() { return msg('mono3-about-sub'); }, patch: { tune: 0.5, glide: 0.15, glideOn: true, decayOn: true, modMix: 0.05, oscMod: false, filterMod: false, modWheel: 0, osc: [{ range: 1, freq: 0.5, wave: 0 }, { range: 2, freq: 0.502, wave: 5 }, { range: 1, freq: 0.5, wave: 3 }], osc3Ctrl: true, mix: { osc1: 0.96, osc1On: true, osc2: 0.46, osc2On: true, osc3: 0.82, osc3On: true, ext: 0.84, extOn: true, noise: 0, noiseOn: false, noisePink: true }, cutoff: 0.22, emphasis: 0.26, contourAmt: 0.46, kbd1: false, kbd2: false, fAtk: 0.01, fDec: 0.38, fSus: 0.22, aAtk: 0.01, aDec: 0.46, aSus: 0.86, volume: 0.84, a440: false } },
  space: { id: 'space', get label() { return msg('mono3-patch-space'); }, get about() { return msg('mono3-about-space'); }, patch: { tune: 0.5, glide: 0.48, glideOn: true, decayOn: true, modMix: 0.32, oscMod: true, filterMod: true, modWheel: 0.56, osc: [{ range: 3, freq: 0.5, wave: 0 }, { range: 4, freq: 0.72, wave: 4 }, { range: 0, freq: 0.42, wave: 0 }], osc3Ctrl: false, mix: { osc1: 0.74, osc1On: true, osc2: 0.62, osc2On: true, osc3: 0, osc3On: false, ext: 0.3, extOn: true, noise: 0.28, noiseOn: true, noisePink: true }, cutoff: 0.48, emphasis: 0.72, contourAmt: 0.52, kbd1: true, kbd2: true, fAtk: 0.14, fDec: 0.72, fSus: 0.46, aAtk: 0.1, aDec: 0.78, aSus: 0.78, volume: 0.7, a440: false } },
  zap: { id: 'zap', get label() { return msg('mono3-patch-zap'); }, get about() { return msg('mono3-about-zap'); }, patch: { tune: 0.5, glide: 0.22, glideOn: true, decayOn: false, modMix: 0.42, oscMod: false, filterMod: true, modWheel: 0.28, osc: [{ range: 2, freq: 0.5, wave: 1 }, { range: 2, freq: 0.504, wave: 5 }, { range: 0, freq: 0.64, wave: 2 }], osc3Ctrl: false, mix: { osc1: 0.9, osc1On: true, osc2: 0.68, osc2On: true, osc3: 0, osc3On: false, ext: 0.78, extOn: true, noise: 0.14, noiseOn: true, noisePink: false }, cutoff: 0.2, emphasis: 0.88, contourAmt: 0.94, kbd1: true, kbd2: true, fAtk: 0.004, fDec: 0.22, fSus: 0.06, aAtk: 0.004, aDec: 0.26, aSus: 0.58, volume: 0.76, a440: false } },
};
// </spl>

function clamp01(/** @type {number} */ v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return n < 0 ? 0 : (n > 1 ? 1 : n);
}

/** @template T @returns {T} */
function cloneObj(/** @type {T} */ o) {
  return JSON.parse(JSON.stringify(o));
}

/** @param {string} id @returns {id is keyof typeof PRESETS} */
function isPreset(id) { return Object.hasOwn(PRESETS, id); }
/** @typedef {ReturnType<typeof createState>} MonoState */
/** @typedef {ReturnType<typeof createRuntime>} MonoRuntime */
function createState(/** @type {string} */ presetId) {
  const pid = isPreset(presetId) ? presetId : 'lucky';
  const base = cloneObj(PRESETS[pid].patch);
  return {
    power: false,
    riff: true,
    hold: false,
    octave: 0,
    preset: pid,
    pitchWheel: 0.5,
    ...base,
  };
}

function applyPreset(/** @type {MonoState} */ state, /** @type {string} */ presetId) {
  if (!isPreset(presetId)) return false;
  const def = PRESETS[presetId];
  if (!def || !state) return false;
  const p = cloneObj(def.patch);
  state.preset = presetId;
  Object.assign(state, p);
  state.pitchWheel = 0.5;
  return true;
}

// ---------------------------------------------------------------- Pure Synth Math
function midiToHz(/** @type {number} */ midi, /** @type {number} */ tuneNorm, /** @type {number} */ pitchWheelNorm) {
  const tuneSemi = ((tuneNorm != null ? tuneNorm : 0.5) - 0.5) * 4.0;      // ±2 st
  const bendSemi = ((pitchWheelNorm != null ? pitchWheelNorm : 0.5) - 0.5) * 14.0; // ±7 st
  const m = (Number.isFinite(midi) ? midi : 60) + tuneSemi + bendSemi;
  return 440 * Math.pow(2, (m - 69) / 12);
}

function oscFreqHz(/** @type {MonoState} */ state, /** @type {number} */ oscIdx, /** @type {number} */ midi) {
  const osc = state.osc[oscIdx] || state.osc[0];
  if (!osc) throw new Error("Missing oscillator");
  const rIdx = Math.max(0, Math.min(RANGES.length - 1, Math.round(osc.range || 0)));
  const mult = RANGE_MULT[rIdx] ?? 1;
  const detuneSemi = oscIdx === 0 ? 0 : ((osc.freq != null ? osc.freq : 0.5) - 0.5) * 14.0;

  // Authentic Osc 3 free-run / LO modulation mode
  if (oscIdx === 2 && !state.osc3Ctrl) {
    if (rIdx === 0) return 0.25 * Math.pow(80, clamp01(osc.freq)); // 0.25 .. 20 Hz LFO
    return 110 * mult * Math.pow(2, detuneSemi / 12);
  }
  if (rIdx === 0 && oscIdx !== 2) {
    return 0.4 * Math.pow(40, clamp01(osc.freq));
  }
  const baseHz = midiToHz(midi, state.tune, state.pitchWheel);
  return baseHz * mult * Math.pow(2, detuneSemi / 12);
}

function kbdTrackRatio(/** @type {MonoState} */ state) {
  return (state.kbd1 ? 1 / 3 : 0) + (state.kbd2 ? 2 / 3 : 0);
}

function cutoffToHz(/** @type {number} */ cutoffNorm, /** @type {number} */ midi, /** @type {number} */ trackRatio, /** @type {number} */ envVal, /** @type {number} */ contourAmt) {
  const baseOct = clamp01(cutoffNorm) * 8.64; // 35 Hz -> ~14 kHz
  const trackOct = ((midi != null ? midi : 60) - 60) / 12 * (trackRatio || 0);
  const envOct = (envVal || 0) * clamp01(contourAmt) * 5.2;
  const hz = 35 * Math.pow(2, Math.max(-0.5, Math.min(9.2, baseOct + trackOct + envOct)));
  return Math.max(30, Math.min(18500, hz));
}

// Normalized 24 dB/oct ladder filter magnitude curve (0..1) for live SVG plot
function filterResponseCurve(/** @type {number} */ cutoffNorm, /** @type {number} */ emphasisNorm, /** @type {number} */ envVal, /** @type {number} */ contourAmt, /** @type {number} */ nPts) {
  const n = Math.max(12, nPts || 40);
  const fc = cutoffToHz(cutoffNorm, 60, 0, envVal || 0, contourAmt || 0);
  const emp = clamp01(emphasisNorm);
  const qPeak = 0.55 + emp * emp * 3.1; // strong ladder self-oscillation hump
  const pts = [];
  for (let i = 0; i < n; i++) {
    const f = 30 * Math.pow(16000 / 30, i / (n - 1));
    const ratio = f / fc;
    const r2 = ratio * ratio;
    const r4 = r2 * r2;
    // 4-pole ladder approximation with resonance bump near fc
    const lp = 1 / Math.sqrt(1 + r4 * r4);
    const bump = Math.exp(-Math.pow(Math.log2(Math.max(0.05, ratio)) / 0.34, 2)) * emp * qPeak * 0.38;
    pts.push(Math.max(0.03, Math.min(1.0, lp * 0.72 + bump)));
  }
  return pts;
}

// ---------------------------------------------------------------- Visual / Control Runtime
function createRuntime() {
  return {
    riffIdx: 0,
    riffTimer: 0,
    gate: false,
    activeMidi: 60,
    /** @type {number[]} */
    manualKeys: [], // held MIDI notes from mouse / keyboard
    on: false, // it sounds, as whatever plays it says
    oscLevels: [0, 0, 0],
    extLevel: 0,
    noiseLevel: 0,
    modLevel: 0,
    vu: 0,
    /** @type {number|null} */
    pendingNoteOn: null,
    /** @type {number|null} */
    pendingNoteOff: null,
    scope: new Float32Array(64),
  };
}

/** the demo riff and the held keys: which note is to start or end now. It draws nothing and guesses nothing about the sound */
function stepTick(/** @type {MonoState} */ state, /** @type {MonoRuntime} */ rt, /** @type {number} */ dt) {
  const d = Math.max(0, Math.min(0.1, Number.isFinite(dt) ? dt : 0.016));
  rt.pendingNoteOn = null;
  rt.pendingNoteOff = null;

  if (!state.power) { rt.gate = false; return rt; }

  // Automatic demo riff when RIFF is on and no manual keys are held
  if (state.riff && !rt.manualKeys.length && !state.hold) {
    const seq = DEMO_RIFFS[state.preset] || DEMO_RIFFS.lucky;
    rt.riffTimer -= d;
    if (rt.riffTimer <= 0) {
      const step = seq[rt.riffIdx % seq.length];
      if (!step) throw new Error("Empty mono riff");
      rt.riffIdx = (rt.riffIdx + 1) % seq.length;
      const midi = Math.max(41, Math.min(72, step.midi + state.octave * 12));
      rt.activeMidi = midi;
      rt.gate = true;
      rt.riffTimer = step.len;
      rt.pendingNoteOn = midi;
    } else if (rt.gate && rt.riffTimer < 0.065) {
      rt.gate = false;
      rt.pendingNoteOff = rt.activeMidi;
    }
  } else if (state.hold || rt.manualKeys.length > 0) {
    rt.gate = true;
  } else if (rt.gate && !state.riff) {
    rt.gate = false;
    rt.pendingNoteOff = rt.activeMidi;
  }

  return rt;
}

/** what its lights show: ON, it sounds, VU, where its needle has come to, WAVE, what comes out of it or null where nobody says.
 * While it sounds each part is as bright as its own knob is turned up; how loud the whole is, the needle says */
function readings(/** @type {MonoState} */ state, /** @type {MonoRuntime} */ rt, /** @type {boolean} */ on, /** @type {number} */ vu, /** @type {Float32Array|null} */ wave) {
  const m = state.mix, at = (/** @type {boolean} */ yes, /** @type {number} */ v) => (on && yes ? clamp01(v) : 0);
  rt.on = !!on; rt.vu = vu;
  rt.oscLevels[0] = at(m.osc1On, m.osc1); rt.oscLevels[1] = at(m.osc2On, m.osc2); rt.oscLevels[2] = at(m.osc3On, m.osc3);
  rt.noiseLevel = at(m.noiseOn, m.noise); rt.extLevel = at(m.extOn, m.ext); rt.modLevel = at(true, state.modWheel);
  // (from where the wave next climbs through nothing, so a held note stands still)
  let from = 0; if (wave) for (let i = 1; i < wave.length / 2; i++) if (Number(wave[i - 1]) <= 0 && Number(wave[i]) > 0) { from = i; break; }
  for (let i = 0; i < rt.scope.length; i++) rt.scope[i] = on && wave ? wave[from + Math.round(i / (rt.scope.length - 1) * (wave.length / 2 - 1))] || 0 : 0;
  return rt;
}

const api = {
  RANGES,
  RANGE_MULT,
  WAVES,
  COLORS,
  PRESETS,
  DEMO_RIFFS,
  createState,
  applyPreset,
  midiToHz,
  oscFreqHz,
  kbdTrackRatio,
  cutoffToHz,
  filterResponseCurve,
  createRuntime,
  stepTick,
  readings,
};
root.S88Mono3Dsp = api;
})(typeof window !== 'undefined' ? window : globalThis);
