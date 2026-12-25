// MODEL D — Pure state, DSP math, presets & Web Audio monophonic 3-oscillator
// 24 dB/oct ladder synthesizer engine (Node-testable without AudioContext).
// Exports window.S88ModelDDsp.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;

const RANGES = ['LO', "32'", "16'", "8'", "4'", "2'"];
const RANGE_MULT = [0.03125, 0.25, 0.5, 1.0, 2.0, 4.0];
const WAVES = ['TRI', 'SHARK', 'SAW', 'SQR', 'WPULSE', 'NPULSE'];

// Classic Model D color palette for live marker-ink signal flow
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

// Demo riff patterns (F2..C5) — expressive classic mono bass/lead phrases
const DEMO_RIFFS = {
  lucky: [
    { midi: 60, len: 0.42 }, { midi: 67, len: 0.36 }, { midi: 65, len: 0.24 }, { midi: 63, len: 0.24 },
    { midi: 60, len: 0.44 }, { midi: 55, len: 0.32 }, { midi: 58, len: 0.26 }, { midi: 60, len: 0.58 },
  ],
  funk: [
    { midi: 41, len: 0.19 }, { midi: 41, len: 0.14 }, { midi: 53, len: 0.18 }, { midi: 48, len: 0.18 },
    { midi: 44, len: 0.20 }, { midi: 46, len: 0.20 }, { midi: 48, len: 0.16 }, { midi: 51, len: 0.24 },
    { midi: 41, len: 0.26 }, { midi: 44, len: 0.16 }, { midi: 46, len: 0.16 }, { midi: 41, len: 0.34 },
  ],
  brass: [
    { midi: 48, len: 0.62 }, { midi: 52, len: 0.42 }, { midi: 55, len: 0.48 }, { midi: 60, len: 0.72 },
  ],
  sub: [
    { midi: 41, len: 0.54 }, { midi: 41, len: 0.28 }, { midi: 44, len: 0.42 }, { midi: 46, len: 0.48 },
    { midi: 48, len: 0.46 }, { midi: 41, len: 0.62 },
  ],
  space: [
    { midi: 55, len: 0.78 }, { midi: 62, len: 0.66 }, { midi: 58, len: 0.74 }, { midi: 53, len: 0.82 },
  ],
  zap: [
    { midi: 43, len: 0.18 }, { midi: 55, len: 0.16 }, { midi: 46, len: 0.16 }, { midi: 50, len: 0.18 },
    { midi: 43, len: 0.16 }, { midi: 58, len: 0.20 }, { midi: 55, len: 0.16 }, { midi: 50, len: 0.26 },
  ],
};

const PRESETS = {
  lucky: {
    id: 'lucky',
    get label() { return msg('model-d-patch-lucky'); },
    get about() { return msg('model-d-about-lucky'); },
    patch: {
      tune: 0.5, glide: 0.26, glideOn: true, decayOn: true, modMix: 0.18, oscMod: false, filterMod: false, modWheel: 0.14,
      osc: [
        { range: 3, freq: 0.5,  wave: 2 },
        { range: 3, freq: 0.515, wave: 2 },
        { range: 2, freq: 0.49, wave: 3 },
      ],
      osc3Ctrl: true,
      mix: { osc1: 0.86, osc1On: true, osc2: 0.78, osc2On: true, osc3: 0.64, osc3On: true, ext: 0.28, extOn: true, noise: 0.0, noiseOn: false, noisePink: false },
      cutoff: 0.56, emphasis: 0.34, contourAmt: 0.58, kbd1: true, kbd2: true,
      fAtk: 0.03, fDec: 0.44, fSus: 0.36,
      aAtk: 0.015, aDec: 0.40, aSus: 0.82,
      volume: 0.76, a440: false,
    },
  },
  funk: {
    id: 'funk',
    get label() { return msg('model-d-patch-funk'); },
    get about() { return msg('model-d-about-funk'); },
    patch: {
      tune: 0.5, glide: 0.08, glideOn: false, decayOn: false, modMix: 0.08, oscMod: false, filterMod: false, modWheel: 0.0,
      osc: [
        { range: 2, freq: 0.5,  wave: 2 },
        { range: 2, freq: 0.506, wave: 1 },
        { range: 1, freq: 0.498, wave: 3 },
      ],
      osc3Ctrl: true,
      mix: { osc1: 0.92, osc1On: true, osc2: 0.84, osc2On: true, osc3: 0.70, osc3On: true, ext: 0.62, extOn: true, noise: 0.06, noiseOn: false, noisePink: false },
      cutoff: 0.28, emphasis: 0.56, contourAmt: 0.84, kbd1: true, kbd2: false,
      fAtk: 0.005, fDec: 0.24, fSus: 0.12,
      aAtk: 0.004, aDec: 0.22, aSus: 0.72,
      volume: 0.80, a440: false,
    },
  },
  brass: {
    id: 'brass',
    get label() { return msg('model-d-patch-brass'); },
    get about() { return msg('model-d-about-brass'); },
    patch: {
      tune: 0.5, glide: 0.12, glideOn: false, decayOn: true, modMix: 0.14, oscMod: true, filterMod: false, modWheel: 0.08,
      osc: [
        { range: 3, freq: 0.5,  wave: 2 },
        { range: 3, freq: 0.512, wave: 2 },
        { range: 2, freq: 0.492, wave: 2 },
      ],
      osc3Ctrl: true,
      mix: { osc1: 0.84, osc1On: true, osc2: 0.80, osc2On: true, osc3: 0.54, osc3On: true, ext: 0.18, extOn: false, noise: 0.08, noiseOn: true, noisePink: true },
      cutoff: 0.36, emphasis: 0.22, contourAmt: 0.68, kbd1: true, kbd2: false,
      fAtk: 0.28, fDec: 0.56, fSus: 0.44,
      aAtk: 0.18, aDec: 0.52, aSus: 0.80,
      volume: 0.74, a440: false,
    },
  },
  sub: {
    id: 'sub',
    get label() { return msg('model-d-patch-sub'); },
    get about() { return msg('model-d-about-sub'); },
    patch: {
      tune: 0.5, glide: 0.15, glideOn: true, decayOn: true, modMix: 0.05, oscMod: false, filterMod: false, modWheel: 0.0,
      osc: [
        { range: 1, freq: 0.5, wave: 0 },
        { range: 2, freq: 0.502, wave: 5 },
        { range: 1, freq: 0.5, wave: 3 },
      ],
      osc3Ctrl: true,
      mix: { osc1: 0.96, osc1On: true, osc2: 0.46, osc2On: true, osc3: 0.82, osc3On: true, ext: 0.84, extOn: true, noise: 0.0, noiseOn: false, noisePink: true },
      cutoff: 0.22, emphasis: 0.26, contourAmt: 0.46, kbd1: false, kbd2: false,
      fAtk: 0.01, fDec: 0.38, fSus: 0.22,
      aAtk: 0.01, aDec: 0.46, aSus: 0.86,
      volume: 0.84, a440: false,
    },
  },
  space: {
    id: 'space',
    get label() { return msg('model-d-patch-space'); },
    get about() { return msg('model-d-about-space'); },
    patch: {
      tune: 0.5, glide: 0.48, glideOn: true, decayOn: true, modMix: 0.32, oscMod: true, filterMod: true, modWheel: 0.56,
      osc: [
        { range: 3, freq: 0.5, wave: 0 },
        { range: 4, freq: 0.72, wave: 4 },
        { range: 0, freq: 0.42, wave: 0 },
      ],
      osc3Ctrl: false,
      mix: { osc1: 0.74, osc1On: true, osc2: 0.62, osc2On: true, osc3: 0.0, osc3On: false, ext: 0.30, extOn: true, noise: 0.28, noiseOn: true, noisePink: true },
      cutoff: 0.48, emphasis: 0.72, contourAmt: 0.52, kbd1: true, kbd2: true,
      fAtk: 0.14, fDec: 0.72, fSus: 0.46,
      aAtk: 0.10, aDec: 0.78, aSus: 0.78,
      volume: 0.70, a440: false,
    },
  },
  zap: {
    id: 'zap',
    get label() { return msg('model-d-patch-acid'); },
    get about() { return msg('model-d-about-acid'); },
    patch: {
      tune: 0.5, glide: 0.22, glideOn: true, decayOn: false, modMix: 0.42, oscMod: false, filterMod: true, modWheel: 0.28,
      osc: [
        { range: 2, freq: 0.5, wave: 1 },
        { range: 2, freq: 0.504, wave: 5 },
        { range: 0, freq: 0.64, wave: 2 },
      ],
      osc3Ctrl: false,
      mix: { osc1: 0.90, osc1On: true, osc2: 0.68, osc2On: true, osc3: 0.0, osc3On: false, ext: 0.78, extOn: true, noise: 0.14, noiseOn: true, noisePink: false },
      cutoff: 0.20, emphasis: 0.88, contourAmt: 0.94, kbd1: true, kbd2: true,
      fAtk: 0.004, fDec: 0.22, fSus: 0.06,
      aAtk: 0.004, aDec: 0.26, aSus: 0.58,
      volume: 0.76, a440: false,
    },
  },
};

function clamp01(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return n < 0 ? 0 : (n > 1 ? 1 : n);
}

function cloneObj(o) {
  return JSON.parse(JSON.stringify(o));
}

function createState(presetId) {
  const pid = PRESETS[presetId] ? presetId : 'lucky';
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

function applyPreset(state, presetId) {
  const def = PRESETS[presetId];
  if (!def || !state) return false;
  const p = cloneObj(def.patch);
  state.preset = def.id;
  for (const k of Object.keys(p)) {
    state[k] = p[k];
  }
  state.pitchWheel = 0.5;
  return true;
}

// ---------------------------------------------------------------- Pure Synth Math
function midiToHz(midi, tuneNorm, pitchWheelNorm) {
  const tuneSemi = ((tuneNorm != null ? tuneNorm : 0.5) - 0.5) * 4.0;      // ±2 st
  const bendSemi = ((pitchWheelNorm != null ? pitchWheelNorm : 0.5) - 0.5) * 14.0; // ±7 st
  const m = (Number.isFinite(midi) ? midi : 60) + tuneSemi + bendSemi;
  return 440 * Math.pow(2, (m - 69) / 12);
}

function oscFreqHz(state, oscIdx, midi) {
  const osc = state.osc[oscIdx] || state.osc[0];
  const rIdx = Math.max(0, Math.min(RANGES.length - 1, Math.round(osc.range || 0)));
  const mult = RANGE_MULT[rIdx];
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

function kbdTrackRatio(state) {
  return (state.kbd1 ? 1 / 3 : 0) + (state.kbd2 ? 2 / 3 : 0);
}

function cutoffToHz(cutoffNorm, midi, trackRatio, envVal, contourAmt) {
  const baseOct = clamp01(cutoffNorm) * 8.64; // 35 Hz -> ~14 kHz
  const trackOct = ((midi != null ? midi : 60) - 60) / 12 * (trackRatio || 0);
  const envOct = (envVal || 0) * clamp01(contourAmt) * 5.2;
  const hz = 35 * Math.pow(2, Math.max(-0.5, Math.min(9.2, baseOct + trackOct + envOct)));
  return Math.max(30, Math.min(18500, hz));
}

// Normalized 24 dB/oct ladder filter magnitude curve (0..1) for live SVG plot
function filterResponseCurve(cutoffNorm, emphasisNorm, envVal, contourAmt, nPts) {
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
    time: 0,
    lfoPhase: 0,
    riffIdx: 0,
    riffTimer: 0,
    gate: false,
    envTime: 0,
    releaseTime: 0,
    activeMidi: 60,
    manualKeys: [], // held MIDI notes from mouse / keyboard
    filterEnv: 0,
    ampEnv: 0,
    oscLevels: [0, 0, 0],
    extLevel: 0,
    noiseLevel: 0,
    modLevel: 0,
    vu: 0,
    pendingNoteOn: null,
    pendingNoteOff: null,
    scope: new Float32Array(64),
  };
}

function stepTick(state, rt, dt) {
  const d = Math.max(0, Math.min(0.1, Number.isFinite(dt) ? dt : 0.016));
  rt.time += d;
  rt.pendingNoteOn = null;
  rt.pendingNoteOff = null;

  if (!state.power) {
    rt.gate = false;
    rt.filterEnv *= Math.exp(-d * 10);
    rt.ampEnv *= Math.exp(-d * 10);
    rt.oscLevels[0] *= Math.exp(-d * 10);
    rt.oscLevels[1] *= Math.exp(-d * 10);
    rt.oscLevels[2] *= Math.exp(-d * 10);
    rt.extLevel *= Math.exp(-d * 10);
    rt.noiseLevel *= Math.exp(-d * 10);
    rt.modLevel *= Math.exp(-d * 10);
    rt.vu *= Math.exp(-d * 10);
    for (let i = 0; i < rt.scope.length; i++) rt.scope[i] *= Math.exp(-d * 12);
    return rt;
  }

  // Advance LFO phase (Osc 3 rate when LO, else ~4.5 Hz gentle vibrato fallback)
  const osc3Hz = state.osc[2].range === 0 ? oscFreqHz(state, 2, rt.activeMidi) : 4.6;
  rt.lfoPhase = (rt.lfoPhase + d * Math.min(18, Math.max(0.25, osc3Hz))) % 1;
  const lfoWave = Math.sin(rt.lfoPhase * Math.PI * 2);

  // Automatic demo riff when RIFF is on and no manual keys are held
  if (state.riff && !rt.manualKeys.length && !state.hold) {
    const seq = DEMO_RIFFS[state.preset] || DEMO_RIFFS.lucky;
    rt.riffTimer -= d;
    if (rt.riffTimer <= 0) {
      const step = seq[rt.riffIdx % seq.length];
      rt.riffIdx = (rt.riffIdx + 1) % seq.length;
      const midi = Math.max(41, Math.min(72, step.midi + state.octave * 12));
      rt.activeMidi = midi;
      rt.gate = true;
      rt.envTime = 0;
      rt.riffTimer = step.len;
      rt.pendingNoteOn = midi;
    } else if (rt.gate && rt.riffTimer < 0.065) {
      rt.gate = false;
      rt.releaseTime = 0;
      rt.pendingNoteOff = rt.activeMidi;
    }
  } else if (state.hold || rt.manualKeys.length > 0) {
    rt.gate = true;
  } else if (rt.gate && !state.riff) {
    rt.gate = false;
    rt.pendingNoteOff = rt.activeMidi;
  }

  // Advance visual filter & loudness ADS contours
  const fA = 0.008 + clamp01(state.fAtk) * 0.9;
  const fD = 0.04 + clamp01(state.fDec) * 1.4;
  const aA = 0.006 + clamp01(state.aAtk) * 0.8;
  const aD = 0.04 + clamp01(state.aDec) * 1.6;

  if (rt.gate) {
    rt.envTime += d;
    if (rt.envTime < fA) rt.filterEnv += (1 - rt.filterEnv) * Math.min(1, d / (fA * 0.35 + 0.01));
    else rt.filterEnv += (clamp01(state.fSus) - rt.filterEnv) * Math.min(1, d / (fD * 0.55 + 0.02));

    if (rt.envTime < aA) rt.ampEnv += (1 - rt.ampEnv) * Math.min(1, d / (aA * 0.35 + 0.01));
    else rt.ampEnv += (clamp01(state.aSus) - rt.ampEnv) * Math.min(1, d / (aD * 0.55 + 0.02));
  } else {
    rt.releaseTime += d;
    const fRel = state.decayOn ? Math.max(0.08, fD * 0.55) : 0.035;
    const aRel = state.decayOn ? Math.max(0.09, aD * 0.65) : 0.035;
    rt.filterEnv *= Math.exp(-d / fRel);
    rt.ampEnv *= Math.exp(-d / aRel);
  }

  // Bus telemetry for live marker-ink glow
  const m = state.mix;
  const eAmp = Math.max(0.18, rt.ampEnv);
  rt.oscLevels[0] = m.osc1On ? clamp01(m.osc1) * eAmp : 0;
  rt.oscLevels[1] = m.osc2On ? clamp01(m.osc2) * eAmp : 0;
  rt.oscLevels[2] = m.osc3On ? clamp01(m.osc3) * eAmp : 0;
  rt.noiseLevel = m.noiseOn ? clamp01(m.noise) * eAmp : 0;
  rt.modLevel = clamp01(state.modWheel * (0.45 + 0.55 * Math.abs(lfoWave)) * (state.oscMod || state.filterMod ? 1 : 0.35));

  const mixSum = (rt.oscLevels[0] + rt.oscLevels[1] + rt.oscLevels[2] + rt.noiseLevel) * 0.42;
  const outLvl = Math.min(1, mixSum * clamp01(state.volume) * (0.35 + 0.65 * rt.ampEnv) + (state.a440 ? 0.32 : 0));
  rt.extLevel = m.extOn ? clamp01(m.ext * (0.28 + outLvl * 0.95)) : 0;
  rt.vu += (Math.min(1, outLvl * (1 + rt.extLevel * 0.35)) - rt.vu) * Math.min(1, d * 14);

  // Synthetic scope fallback when audio isn't running or muted
  const phBase = rt.time * 18;
  for (let i = 0; i < rt.scope.length; i++) {
    const t = i / (rt.scope.length - 1);
    const s1 = Math.sin(t * Math.PI * 4 + phBase) * rt.oscLevels[0];
    const s2 = Math.sin(t * Math.PI * 6 + phBase * 1.03) * rt.oscLevels[1] * 0.7;
    const s3 = (Math.sin(t * Math.PI * 2 + phBase * 0.5) >= 0 ? 1 : -1) * rt.oscLevels[2] * 0.45;
    const drive = 1 + rt.extLevel * 1.6;
    rt.scope[i] = Math.tanh((s1 + s2 + s3) * 0.55 * drive) * clamp01(state.volume) * (0.25 + 0.75 * rt.ampEnv);
  }
  return rt;
}

// ---------------------------------------------------------------- Web Audio Engine
function createPeriodicWaves(ctx) {
  const n = 32;
  // Sharktooth: triangle + saw hybrid
  const shR = new Float32Array(n), shI = new Float32Array(n);
  for (let k = 1; k < n; k++) shI[k] = (1 / k) * (k % 2 ? 0.85 : 0.42);
  // Wide pulse (30%)
  const wpR = new Float32Array(n), wpI = new Float32Array(n);
  for (let k = 1; k < n; k++) wpI[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * 0.30);
  // Narrow pulse (15%)
  const npR = new Float32Array(n), npI = new Float32Array(n);
  for (let k = 1; k < n; k++) npI[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * 0.15);
  return {
    shark: ctx.createPeriodicWave(shR, shI),
    wpulse: ctx.createPeriodicWave(wpR, wpI),
    npulse: ctx.createPeriodicWave(npR, npI),
  };
}

function makeDriveCurve(amount) {
  const samples = 256;
  const curve = new Float32Array(samples);
  const k = 1 + clamp01(amount) * 6.5;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = Math.tanh(x * k) / Math.tanh(k);
  }
  return curve;
}

function makeNoiseBuffer(ctx, pink) {
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  if (!pink) {
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  } else {
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.950 * b2 + w * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.18) * 1.4));
    }
  }
  return buf;
}

function createWebAudioEngine() {
  let ctx = null;
  let nodes = null;
  let activeMidi = 60;
  let lastDriveAmt = -1;
  let lastWaveIdx = [-1, -1, -1];
  let lastPink = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return nodes;
    }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();

    const pWaves = createPeriodicWaves(ctx);
    const oscs = [0, 1, 2].map(() => ctx.createOscillator());
    const oscGains = [0, 1, 2].map(() => ctx.createGain());
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.loop = true;
    const whiteBuf = makeNoiseBuffer(ctx, false);
    const pinkBuf = makeNoiseBuffer(ctx, true);
    noiseSrc.buffer = whiteBuf;
    const noiseGain = ctx.createGain();

    const mixBus = ctx.createGain();
    mixBus.gain.value = 0.38;

    const shaper = ctx.createWaveShaper();
    shaper.curve = makeDriveCurve(0.2);

    // Cascaded dual lowpass Biquad = authentic 24 dB/oct ladder slope
    const lp1 = ctx.createBiquadFilter();
    lp1.type = 'lowpass';
    const lp2 = ctx.createBiquadFilter();
    lp2.type = 'lowpass';

    const modGainOsc = ctx.createGain();
    const modGainFilt = ctx.createGain();
    const modMixGain = ctx.createGain();

    const vca = ctx.createGain();
    vca.gain.value = 0;

    const a440Osc = ctx.createOscillator();
    a440Osc.type = 'sine';
    a440Osc.frequency.value = 440;
    const a440Gain = ctx.createGain();
    a440Gain.gain.value = 0;

    const master = ctx.createGain();
    master.gain.value = 0;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;

    oscs.forEach((o, i) => {
      o.connect(oscGains[i]);
      oscGains[i].connect(mixBus);
    });
    // Modulation path from Osc 3 (and noise) into Osc 1/2 freq and Ladder cutoff
    oscs[2].connect(modMixGain);
    modMixGain.connect(modGainOsc);
    modMixGain.connect(modGainFilt);
    modGainOsc.connect(oscs[0].frequency);
    modGainOsc.connect(oscs[1].frequency);
    modGainFilt.connect(lp1.frequency);
    modGainFilt.connect(lp2.frequency);

    noiseSrc.connect(noiseGain);
    noiseGain.connect(mixBus);

    mixBus.connect(shaper);
    shaper.connect(lp1);
    lp1.connect(lp2);
    lp2.connect(vca);

    a440Osc.connect(a440Gain);
    a440Gain.connect(master);

    vca.connect(master);
    master.connect(analyser);
    analyser.connect(ctx.destination);

    oscs.forEach((o) => o.start());
    noiseSrc.start();
    a440Osc.start();

    nodes = {
      pWaves, oscs, oscGains, noiseSrc, whiteBuf, pinkBuf, noiseGain,
      mixBus, shaper, lp1, lp2, modMixGain, modGainOsc, modGainFilt,
      vca, a440Gain, master, analyser,
      timeBuf: new Float32Array(analyser.fftSize),
    };
    return nodes;
  }

  function applyWave(n, i, waveIdx) {
    if (lastWaveIdx[i] === waveIdx) return;
    lastWaveIdx[i] = waveIdx;
    const o = n.oscs[i];
    if (waveIdx === 0) o.type = 'triangle';
    else if (waveIdx === 1) o.setPeriodicWave(n.pWaves.shark);
    else if (waveIdx === 2) o.type = 'sawtooth';
    else if (waveIdx === 3) o.type = 'square';
    else if (waveIdx === 4) o.setPeriodicWave(n.pWaves.wpulse);
    else o.setPeriodicWave(n.pWaves.npulse);
  }

  function sync(state) {
    if (!nodes || !ctx) return;
    const t = ctx.currentTime;
    const glideTc = state.glideOn ? (0.01 + clamp01(state.glide) * 0.28) : 0.008;
    for (let i = 0; i < 3; i++) {
      applyWave(nodes, i, state.osc[i].wave);
      const hz = oscFreqHz(state, i, activeMidi);
      nodes.oscs[i].frequency.setTargetAtTime(Math.max(0.2, Math.min(12000, hz)), t, i === 2 && !state.osc3Ctrl ? 0.015 : glideTc);
    }

    const m = state.mix;
    nodes.oscGains[0].gain.setTargetAtTime(m.osc1On ? clamp01(m.osc1) * 0.42 : 0, t, 0.012);
    nodes.oscGains[1].gain.setTargetAtTime(m.osc2On ? clamp01(m.osc2) * 0.36 : 0, t, 0.012);
    nodes.oscGains[2].gain.setTargetAtTime(m.osc3On ? clamp01(m.osc3) * 0.36 : 0, t, 0.012);
    nodes.noiseGain.gain.setTargetAtTime(m.noiseOn ? clamp01(m.noise) * 0.32 : 0, t, 0.012);
    if (lastPink !== !!m.noisePink) {
      lastPink = !!m.noisePink;
      // Can't reassign AudioBufferSourceNode.buffer after start; keep noise gain active
    }

    // Drive Curve via red EXT IN overload loop
    const driveAmt = m.extOn ? clamp01(m.ext) : 0;
    if (Math.abs(driveAmt - lastDriveAmt) > 0.03) {
      lastDriveAmt = driveAmt;
      nodes.shaper.curve = makeDriveCurve(driveAmt);
    }

    const modDepth = clamp01(state.modWheel) * (0.25 + clamp01(state.modMix) * 0.75);
    nodes.modMixGain.gain.setTargetAtTime(modDepth, t, 0.015);
    nodes.modGainOsc.gain.setTargetAtTime(state.oscMod ? modDepth * 65 : 0, t, 0.015);
    nodes.modGainFilt.gain.setTargetAtTime(state.filterMod ? modDepth * 1400 : 0, t, 0.015);

    const q = 0.7 + clamp01(state.emphasis) * 11.5;
    nodes.lp1.Q.setTargetAtTime(q * 0.7, t, 0.015);
    nodes.lp2.Q.setTargetAtTime(q, t, 0.015);

    nodes.a440Gain.gain.setTargetAtTime(state.power && state.a440 ? 0.14 : 0, t, 0.02);
    nodes.master.gain.setTargetAtTime(state.power ? clamp01(state.volume) * 0.42 : 0, t, 0.02);
  }

  function noteOn(midi, state) {
    const n = ensure();
    if (!n || !ctx || !state.power) return;
    activeMidi = midi;
    sync(state);
    const t = ctx.currentTime;

    const trk = kbdTrackRatio(state);
    const baseHz = cutoffToHz(state.cutoff, midi, trk, 0, state.contourAmt);
    const peakHz = cutoffToHz(state.cutoff, midi, trk, 1, state.contourAmt);
    const susHz = cutoffToHz(state.cutoff, midi, trk, clamp01(state.fSus), state.contourAmt);
    const fA = 0.004 + clamp01(state.fAtk) * 0.9;
    const fD = 0.03 + clamp01(state.fDec) * 1.4;

    const aA = 0.004 + clamp01(state.aAtk) * 0.7;
    const aD = 0.03 + clamp01(state.aDec) * 1.5;
    const aS = Math.max(0.05, clamp01(state.aSus));

    for (const lp of [n.lp1, n.lp2]) {
      lp.frequency.cancelScheduledValues(t);
      lp.frequency.setValueAtTime(Math.max(40, Math.min(18000, lp.frequency.value || baseHz)), t);
      lp.frequency.linearRampToValueAtTime(peakHz, t + fA);
      lp.frequency.exponentialRampToValueAtTime(Math.max(40, susHz), t + fA + fD);
    }

    n.vca.gain.cancelScheduledValues(t);
    n.vca.gain.setValueAtTime(Math.max(0.0001, n.vca.gain.value), t);
    n.vca.gain.linearRampToValueAtTime(0.92, t + aA);
    n.vca.gain.exponentialRampToValueAtTime(Math.max(0.01, aS * 0.85), t + aA + aD);
  }

  function noteOff(midi, state) {
    if (!nodes || !ctx) return;
    if (midi != null && midi !== activeMidi) return;
    const t = ctx.currentTime;
    const fRel = state.decayOn ? (0.06 + clamp01(state.fDec) * 0.85) : 0.025;
    const aRel = state.decayOn ? (0.06 + clamp01(state.aDec) * 0.95) : 0.025;
    const baseHz = cutoffToHz(state.cutoff, activeMidi, kbdTrackRatio(state), 0, state.contourAmt);
    for (const lp of [nodes.lp1, nodes.lp2]) {
      lp.frequency.cancelScheduledValues(t);
      lp.frequency.setTargetAtTime(Math.max(40, baseHz), t, fRel * 0.35);
    }
    nodes.vca.gain.cancelScheduledValues(t);
    nodes.vca.gain.setTargetAtTime(0.0001, t, aRel * 0.35);
  }

  function readScope(outArr) {
    if (!nodes || !outArr) return false;
    nodes.analyser.getFloatTimeDomainData(nodes.timeBuf);
    const step = nodes.timeBuf.length / outArr.length;
    let energy = 0;
    for (let i = 0; i < outArr.length; i++) {
      const v = nodes.timeBuf[Math.floor(i * step)] || 0;
      outArr[i] = v;
      energy += v * v;
    }
    return energy > 1e-6;
  }

  function stop() {
    if (!ctx) return;
    try { ctx.close(); } catch {}
    ctx = null;
    nodes = null;
    lastDriveAmt = -1;
    lastWaveIdx = [-1, -1, -1];
  }

  return { ensure, sync, noteOn, noteOff, readScope, stop };
}

root.S88ModelDDsp = {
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
  createWebAudioEngine,
};
})(typeof window !== 'undefined' ? window : globalThis);
