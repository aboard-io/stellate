// WEST DISTRIBUTOR — Pure West Coast Quadraphonic DSP, Routing & Audio Engine
// Models a 1960s 12-input dual mixer, 4x5 spatial matrix distributor, quad
// voltage source (4x5 quincunx pots + 4 circular compass dials + 4 rate clocks),
// and power/VU supply. Exports window.S88WestDistributorDsp.
// Pure state, routing, compass, wavefolder & SPL functions are Node-testable.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;

const CHANNELS = [
  { id: 0, code: '1', name: '259 COMPLEX', short: '259', color: '#1D6BFF', rgb: [29, 107, 255], inputs: ['SINE', 'FOLD', 'FM MOD'], baseOct: 0 },
  { id: 1, code: '2', name: '258 DUAL',    short: '258', color: '#0B9E68', rgb: [11, 158, 104], inputs: ['OSC A', 'OSC B', 'RING'], baseOct: 0 },
  { id: 2, code: '3', name: '292 MALLET',  short: '292', color: '#E07A00', rgb: [224, 122, 0],  inputs: ['STRIKE', 'PING', 'RESON'], baseOct: 1 },
  { id: 3, code: '4', name: '266 UNCERT',  short: '266', color: '#B8338A', rgb: [184, 51, 138], inputs: ['NOISE', 'FLUCT', 'STORED'], baseOct: -1 },
];

const OUTPUTS = [
  { id: 0, code: 'A', get label() { return msg('west-speaker-left-front'); },        pan: -0.88, rear: false, wet: 0.14 },
  { id: 1, code: 'B', get label() { return msg('west-speaker-right-front'); },       pan:  0.88, rear: false, wet: 0.14 },
  { id: 2, code: 'C', get label() { return msg('west-speaker-right-rear'); },        pan:  0.62, rear: true,  wet: 0.62 },
  { id: 3, code: 'D', get label() { return msg('west-speaker-left-rear'); },         pan: -0.62, rear: true,  wet: 0.62 },
  { id: 4, code: 'E', get label() { return msg('west-speaker-center'); },  pan:  0.00, rear: false, wet: 0.28 },
];

// Quincunx knob positions inside each circular compass dial:
// A (top-left), B (top-right), C (bottom-right), D (bottom-left), E (center)
const QUINCUNX_LABELS = ['A', 'B', 'C', 'D', 'E'];
const QUINCUNX_POS = [
  [-0.78, -0.78], // A
  [ 0.78, -0.78], // B
  [ 0.78,  0.78], // C
  [-0.78,  0.78], // D
  [ 0.00,  0.00], // E
];

const SCALES = {
  PENT: [0, 3, 5, 7, 10, 12, 15, 19],
  JUST: [0, 2, 4, 7, 9, 12, 14, 19],
  DOR:  [0, 2, 3, 5, 7, 9, 10, 12],
  LYD:  [0, 2, 4, 6, 7, 9, 11, 14],
  CHR:  [0, 1, 3, 6, 7, 9, 10, 13],
};

const PRESETS = {
  sf1966: {
    id: 'sf1966',
    name: '1966 ORBIT',
    scale: 'PENT',
    rootMidi: 48,
    master: 0.72,
    spring: 0.42,
    mixer: [
      [0.72, 0.58, 0.34],
      [0.54, 0.42, 0.48],
      [0.64, 0.36, 0.30],
      [0.24, 0.44, 0.46],
    ],
    distLevel: [0.82, 0.74, 0.76, 0.62],
    vsKnobs: [
      [0.92, 0.85, 0.82, 0.88, 0.45],
      [0.80, 0.90, 0.74, 0.86, 0.38],
      [0.88, 0.76, 0.92, 0.78, 0.55],
      [0.66, 0.72, 0.80, 0.68, 0.84],
    ],
    rates: [0.22, 0.16, 0.34, 0.11],
    matrixBias: [
      [0.10, 0.00, 0.00, 0.00, 0.15],
      [0.00, 0.10, 0.00, 0.00, 0.00],
      [0.00, 0.00, 0.12, 0.00, 0.20],
      [0.00, 0.00, 0.00, 0.10, 0.18],
    ],
  },
  tides: {
    id: 'tides',
    name: 'SLOW TIDES',
    scale: 'LYD',
    rootMidi: 45,
    master: 0.68,
    spring: 0.68,
    mixer: [
      [0.82, 0.36, 0.24],
      [0.66, 0.58, 0.22],
      [0.34, 0.22, 0.48],
      [0.18, 0.68, 0.52],
    ],
    distLevel: [0.80, 0.78, 0.54, 0.72],
    vsKnobs: [
      [0.85, 0.85, 0.90, 0.90, 0.65],
      [0.90, 0.80, 0.88, 0.82, 0.55],
      [0.60, 0.60, 0.85, 0.85, 0.45],
      [0.75, 0.75, 0.75, 0.75, 0.92],
    ],
    rates: [0.09, 0.07, 0.14, 0.05],
    matrixBias: [
      [0.16, 0.16, 0.00, 0.00, 0.28],
      [0.00, 0.00, 0.20, 0.20, 0.12],
      [0.00, 0.00, 0.00, 0.00, 0.16],
      [0.08, 0.08, 0.18, 0.18, 0.30],
    ],
  },
  bongos: {
    id: 'bongos',
    name: 'MALLET ROOM',
    scale: 'JUST',
    rootMidi: 50,
    master: 0.76,
    spring: 0.34,
    mixer: [
      [0.52, 0.84, 0.62],
      [0.42, 0.64, 0.70],
      [0.92, 0.76, 0.58],
      [0.48, 0.28, 0.68],
    ],
    distLevel: [0.76, 0.72, 0.92, 0.68],
    vsKnobs: [
      [0.94, 0.72, 0.90, 0.68, 0.30],
      [0.76, 0.95, 0.72, 0.92, 0.35],
      [0.98, 0.92, 0.94, 0.96, 0.75],
      [0.82, 0.84, 0.78, 0.80, 0.42],
    ],
    rates: [0.46, 0.38, 0.64, 0.29],
    matrixBias: [
      [0.14, 0.00, 0.00, 0.10, 0.00],
      [0.00, 0.14, 0.10, 0.00, 0.00],
      [0.08, 0.08, 0.08, 0.08, 0.34],
      [0.00, 0.06, 0.06, 0.00, 0.10],
    ],
  },
  uncertain: {
    id: 'uncertain',
    name: 'UNCERTAINTY',
    scale: 'CHR',
    rootMidi: 46,
    master: 0.70,
    spring: 0.56,
    mixer: [
      [0.48, 0.92, 0.78],
      [0.36, 0.48, 0.88],
      [0.58, 0.82, 0.64],
      [0.72, 0.80, 0.90],
    ],
    distLevel: [0.74, 0.70, 0.78, 0.88],
    vsKnobs: [
      [0.95, 0.60, 0.92, 0.50, 0.72],
      [0.62, 0.94, 0.55, 0.90, 0.66],
      [0.88, 0.92, 0.64, 0.86, 0.78],
      [0.95, 0.90, 0.96, 0.88, 0.95],
    ],
    rates: [0.31, 0.43, 0.51, 0.27],
    matrixBias: [
      [0.00, 0.12, 0.00, 0.18, 0.08],
      [0.14, 0.00, 0.16, 0.00, 0.06],
      [0.00, 0.10, 0.14, 0.00, 0.12],
      [0.18, 0.12, 0.16, 0.18, 0.24],
    ],
  },
  manual: {
    id: 'manual',
    name: 'MANUAL XY',
    scale: 'DOR',
    rootMidi: 48,
    master: 0.72,
    spring: 0.36,
    mixer: [
      [0.76, 0.52, 0.32],
      [0.62, 0.46, 0.40],
      [0.70, 0.44, 0.36],
      [0.32, 0.50, 0.48],
    ],
    distLevel: [0.82, 0.76, 0.76, 0.66],
    vsKnobs: [
      [0.92, 0.92, 0.92, 0.92, 0.82],
      [0.92, 0.92, 0.92, 0.92, 0.82],
      [0.92, 0.92, 0.92, 0.92, 0.82],
      [0.92, 0.92, 0.92, 0.92, 0.82],
    ],
    rates: [0, 0, 0, 0],
    matrixBias: [
      [0.24, 0.00, 0.00, 0.00, 0.12],
      [0.00, 0.24, 0.00, 0.00, 0.00],
      [0.00, 0.00, 0.24, 0.00, 0.16],
      [0.00, 0.00, 0.00, 0.24, 0.12],
    ],
  },
};

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, Number.isFinite(Number(v)) ? Number(v) : lo));
}

function clone2d(a) {
  return a.map(row => row.slice());
}

function defaultLeads() {
  const leads = [];
  for (let ch = 0; ch < 4; ch++) {
    for (let o = 0; o < 5; o++) {
      leads.push({ fromCh: ch, fromOut: o, toKind: 'dist', toCh: ch, toIdx: o });
    }
  }
  return leads;
}

function createState(presetId) {
  const p = PRESETS[presetId] || PRESETS.sf1966;
  return {
    power: false,
    running: true,
    preset: p.id,
    scale: p.scale,
    rootMidi: p.rootMidi,
    master: p.master,
    spring: p.spring,
    mixer: clone2d(p.mixer),
    inputMute: [[false, false, false], [false, false, false], [false, false, false], [false, false, false]],
    distLevel: p.distLevel.slice(),
    vsKnobs: clone2d(p.vsKnobs),
    compass: [
      { x: -0.62, y: -0.44 },
      { x:  0.60, y: -0.48 },
      { x:  0.48, y:  0.56 },
      { x: -0.44, y:  0.48 },
    ],
    rates: p.rates.slice(),
    leads: defaultLeads(),
    matrixBias: clone2d(p.matrixBias),
  };
}

function applyPreset(state, presetId) {
  const p = PRESETS[presetId];
  if (!state || !p) return state;
  state.preset = p.id;
  state.scale = p.scale;
  state.rootMidi = p.rootMidi;
  state.master = p.master;
  state.spring = p.spring;
  state.mixer = clone2d(p.mixer);
  state.distLevel = p.distLevel.slice();
  state.vsKnobs = clone2d(p.vsKnobs);
  state.rates = p.rates.slice();
  state.matrixBias = clone2d(p.matrixBias);
  return state;
}

function createRuntime() {
  return {
    angle: [0.6, 2.1, 3.8, 5.1],
    quadrant: [0, 1, 2, 3],
    lpg: [0.35, 0.25, 0.45, 0.20],
    pitch: [48, 55, 63, 43],
    driftPhase: 0,
    pulseFlash: [0, 0, 0, 0],
    leadVolt: new Array(20).fill(0),
    distGain: [[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0]],
    chLevel: [0, 0, 0, 0],
    outLevel: [0, 0, 0, 0, 0],
    outColor: ['#555555', '#555555', '#555555', '#555555', '#555555'],
    trails: [[], [], [], []],
    hand: [null, null, null, null], // where each dial's hand is, once something has said: { x, y }
    volts: [[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0]],
    turns: [0, 0, 0, 0],
    fast: [false, false, false, false], // a dial that goes round too fast to be seen: a ring, and what it comes to on the whole
    vu: 0,
    simTime: 0,
  };
}

function computeCompassWeights(x, y, weights5) {
  const cx = clamp(x, -1, 1);
  const cy = clamp(y, -1, 1);
  const w = Array.isArray(weights5) ? weights5 : [1, 1, 1, 1, 1];
  const out = new Array(5);
  for (let i = 0; i < 5; i++) {
    const px = QUINCUNX_POS[i][0];
    const py = QUINCUNX_POS[i][1];
    const dx = cx - px;
    const dy = cy - py;
    const d = Math.sqrt(dx * dx + dy * dy);
    const radius = i === 4 ? 0.92 : 1.48;
    const proximity = clamp(1 - d / radius, 0, 1);
    const smooth = proximity * proximity * (3 - 2 * proximity);
    out[i] = clamp(smooth * clamp(w[i], 0, 1), 0, 1);
  }
  return out;
}

function blendOutputColor(levels4) {
  let r = 0, g = 0, b = 0, sum = 0;
  for (let ch = 0; ch < 4; ch++) {
    const lv = Math.max(0, levels4[ch] || 0);
    if (lv <= 0.002) continue;
    const rgb = CHANNELS[ch].rgb;
    r += rgb[0] * lv;
    g += rgb[1] * lv;
    b += rgb[2] * lv;
    sum += lv;
  }
  if (sum <= 0.002) return '#4A463E';
  const ri = clamp(Math.round(r / sum), 0, 255);
  const gi = clamp(Math.round(g / sum), 0, 255);
  const bi = clamp(Math.round(b / sum), 0, 255);
  return '#' + ri.toString(16).padStart(2, '0') + gi.toString(16).padStart(2, '0') + bi.toString(16).padStart(2, '0');
}

function pickScaleMidi(state, ch, seed) {
  const sc = SCALES[state.scale] || SCALES.PENT;
  const idx = Math.abs(Math.floor(seed)) % sc.length;
  return clamp(state.rootMidi + CHANNELS[ch].baseOct * 12 + sc[idx], 28, 92);
}

/** what comes of the dials' voltages (rt.volts) and the four gates (rt.lpg): the leads, the pins, each channel and each output.
 * RACK: as the rack adds them up, a lead in full and the mixer opened by it, not as the page's own small sound does */
function through(state, rt, rack) {
  // Evaluate all control leads (source voltage -> distributor matrix / mixer mod)
  for (let ch = 0; ch < 4; ch++) {
    for (let o = 0; o < 5; o++) {
      rt.distGain[ch][o] = clamp((state.matrixBias[ch] && state.matrixBias[ch][o]) || 0, 0, 1);
    }
  }
  const leads = state.leads || [];
  rt.leadVolt = new Array(leads.length).fill(0);
  const chMod = [0, 0, 0, 0];
  for (let i = 0; i < leads.length; i++) {
    const ld = leads[i];
    const v = clamp((rt.volts[ld.fromCh] && rt.volts[ld.fromCh][ld.fromOut]) || 0, 0, 1);
    rt.leadVolt[i] = v;
    if (ld.toKind === 'dist' && ld.toCh >= 0 && ld.toCh < 4 && ld.toIdx >= 0 && ld.toIdx < 5) {
      rt.distGain[ld.toCh][ld.toIdx] = clamp(rt.distGain[ld.toCh][ld.toIdx] + v * (rack ? 1 : 0.95), 0, 1);
    } else if (ld.toKind === 'mix' && ld.toCh >= 0 && ld.toCh < 4) {
      chMod[ld.toCh] += rack ? v : v * 0.35;
    }
  }

  // Channel levels (mixer sum * distributor knob * vactrol envelope)
  for (let ch = 0; ch < 4; ch++) {
    let mixSum = 0;
    for (let k = 0; k < 3; k++) {
      if (!state.inputMute[ch][k]) mixSum += clamp(state.mixer[ch][k] || 0, 0, 1);
    }
    const normMix = clamp(rack ? mixSum / 2 * (1 + chMod[ch]) : mixSum / 2.0 + chMod[ch], 0, 1);
    rt.chLevel[ch] = clamp(normMix * clamp(state.distLevel[ch] || 0, 0, 1) * rt.lpg[ch], 0, 1);
  }

  // Spatial output levels & blended RGB ink color
  let totalOut = 0;
  for (let o = 0; o < 5; o++) {
    const contrib = [0, 0, 0, 0];
    let sum = 0;
    for (let ch = 0; ch < 4; ch++) {
      const c = rt.chLevel[ch] * rt.distGain[ch][o];
      contrib[ch] = c;
      sum += c;
    }
    rt.outLevel[o] = clamp(sum * clamp(state.master || 0, 0, 1), 0, 1);
    rt.outColor[o] = blendOutputColor(contrib);
    totalOut += rt.outLevel[o];
  }
  return totalOut;
}

/** nothing sounds: every lamp is out, and each hand stands where it was put, to start from there */
function rest(state, rt) {
  for (let ch = 0; ch < 4; ch++) {
    rt.turns[ch] = rt.lpg[ch] = rt.pulseFlash[ch] = rt.chLevel[ch] = 0; rt.fast[ch] = false; rt.trails[ch] = []; rt.hand[ch] = { ...state.compass[ch] };
    rt.volts[ch] = [0, 0, 0, 0, 0]; rt.distGain[ch] = [0, 0, 0, 0, 0];
  }
  rt.leadVolt = (state.leads || []).map(() => 0); rt.outLevel = [0, 0, 0, 0, 0]; rt.outColor = rt.outColor.map(() => '#4A463E');
  return rt;
}

/** SECS on in the note that sounds, as the rack plays it (ui/spl/racks/west-distributor.spl, set by ui/os/core/lab-west.js): each dial
 * goes round from where its hand was put, its five voltages follow its place, and its gate falls over each quarter turn. The same
 * sums as the rack's own control side, which tests/true-lamps.test.mjs holds it to. PER: how many turns a second a rate of 1 is. Over
 * three turns a second no picture can follow a dial (it would seem to stand or to go backwards): it is shown as what it comes to on
 * the whole, as a lamp or an eye would take it */
function rackTick(state, rt, secs, per = 1) {
  const TURN = Math.PI * 2;
  for (let ch = 0; ch < 4; ch++) {
    const { x, y } = state.compass[ch], rate = state.running && state.rates[ch] > 0.005 ? state.rates[ch] : 0, far = Math.min(1, Math.hypot(x, y)), knobs = state.vsKnobs[ch], low = !rate ? 0.65 : ch === 2 ? 0.08 : 0.22;
    rt.turns[ch] += Math.max(0, secs) * rate * per; const fast = rt.fast[ch] = rate * per > 3;
    const from = (Math.atan2(y, x) / TURN + 1) % 1, at = rate ? (from + rt.turns[ch]) % 1 : from, a = far * Math.sin(TURN * (at + 0.125)), b = far * Math.sin(TURN * (at + 0.375)), near = v => (fast ? 0.25 + 0.125 * far * far : (0.5 + 0.5 * v) ** 2);
    rt.volts[ch] = [near(-a) * knobs[0], near(b) * knobs[1], near(a) * knobs[2], near(-b) * knobs[3], knobs[4] * Math.max(0, 1 - 1.18 * (x * x + y * y))];
    const left = 1 - at * 4 % 1, deep = fast ? (ch === 2 ? 0.2 : 1 / 3) : ch === 2 ? left ** 4 : left ** 2;
    rt.pulseFlash[ch] = rate ? deep : 0; rt.lpg[ch] = low + (rate ? deep * (1 - low) : 0);
    rt.hand[ch] = { x: far * Math.cos(TURN * at), y: far * Math.sin(TURN * at) };
    // (behind it the way it has come, up to half a turn; round too fast to be seen, a ring)
    const back = fast ? 1 : Math.min(0.5, rt.turns[ch]);
    rt.trails[ch] = rate && back ? Array.from({ length: 25 }, (_, i) => { const q = TURN * (at - back * (1 - i / 24)); return [far * Math.cos(q), far * Math.sin(q)]; }) : [];
  }
  through(state, rt, true);
  return rt;
}

/** what the plug-in's own engine says of itself (WestDistributor.h, telemetryJson) */
function telemetry(state, rt, t) {
  for (let ch = 0; ch < 4; ch++) {
    const c = t.compass && t.compass[ch]; if (c) { rt.hand[ch] = { x: c.x, y: c.y }; rt.volts[ch] = computeCompassWeights(c.x, c.y, state.vsKnobs[ch]); const tr = rt.trails[ch], last = tr[tr.length - 1]; if (!last || Math.hypot(c.x - last[0], c.y - last[1]) > 0.04) { tr.push([c.x, c.y]); if (tr.length > 18) tr.shift(); } }
    if (Array.isArray(t.lpg)) rt.lpg[ch] = t.lpg[ch]; if (Array.isArray(t.pulseFlash)) rt.pulseFlash[ch] = t.pulseFlash[ch];
  }
  through(state, rt);
  if (Array.isArray(t.leadVolt)) rt.leadVolt = t.leadVolt; if (Array.isArray(t.outLevel)) rt.outLevel = t.outLevel;
  return rt;
}

/** the dials of the page's own sound, where it has no engine (createAudioEngine plays what this says) */
function stepControlTick(state, rt, dtRaw, rngFn) {
  const dt = clamp(dtRaw, 0, 0.1);
  const rand = rngFn || Math.random;
  rt.simTime += dt;
  rt.driftPhase += dt * 0.45;

  // When powered off, settle voltages gracefully to zero
  if (!state.power) {
    for (let ch = 0; ch < 4; ch++) {
      rt.lpg[ch] *= Math.exp(-dt * 7);
      rt.pulseFlash[ch] *= Math.exp(-dt * 8);
      rt.chLevel[ch] *= Math.exp(-dt * 7);
      for (let o = 0; o < 5; o++) rt.distGain[ch][o] = 0;
    }
    for (let i = 0; i < rt.leadVolt.length; i++) rt.leadVolt[i] = 0;
    for (let o = 0; o < 5; o++) {
      rt.outLevel[o] *= Math.exp(-dt * 7);
      rt.outColor[o] = '#4A463E';
    }
    rt.vu *= Math.exp(-dt * 6);
    return rt;
  }

  // 1. Advance 4 quadrature orbits & detect quadrant crossings
  const vsMatrix = [[], [], [], []];
  for (let ch = 0; ch < 4; ch++) {
    const rate = clamp(state.rates[ch] || 0, 0, 2);
    if (state.running && rate > 0.005) {
      rt.angle[ch] = (rt.angle[ch] + dt * rate * Math.PI * 2) % (Math.PI * 2);
      const rMod = 0.72 + 0.18 * Math.sin(rt.driftPhase * (0.7 + ch * 0.37) + ch);
      const nx = Math.cos(rt.angle[ch]) * rMod;
      const ny = Math.sin(rt.angle[ch]) * rMod;
      state.compass[ch].x = nx;
      state.compass[ch].y = ny;

      const quad = Math.floor(((rt.angle[ch] + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 0.5)) % 4;
      if (quad !== rt.quadrant[ch]) {
        rt.quadrant[ch] = quad;
        rt.lpg[ch] = clamp(0.68 + 0.32 * state.distLevel[ch], 0.35, 1);
        rt.pulseFlash[ch] = 1;
        // 266 quantized pitch step on crossing
        const pick = ch === 3 ? Math.floor(rand() * 8) : (quad + ch * 2);
        rt.pitch[ch] = pickScaleMidi(state, ch, pick);
      }
    }
    // Vactrol natural exponential fall (faster on mallet ch 2, slower on drone/uncertain)
    const decayRate = ch === 2 ? 4.4 : (ch === 3 ? 1.8 : 2.5);
    const floor = state.running && rate > 0.005 ? (ch === 2 ? 0.08 : 0.22) : 0.65;
    rt.lpg[ch] = floor + (rt.lpg[ch] - floor) * Math.exp(-dt * decayRate);
    rt.pulseFlash[ch] *= Math.exp(-dt * 5.2);

    // Record short trail for glowing comet arc inside compass
    const tr = rt.trails[ch];
    const cx = state.compass[ch].x;
    const cy = state.compass[ch].y;
    const last = tr[tr.length - 1];
    if (!last || Math.hypot(cx - last[0], cy - last[1]) > 0.04) {
      tr.push([cx, cy]);
      if (tr.length > 18) tr.shift();
    }

    vsMatrix[ch] = computeCompassWeights(cx, cy, state.vsKnobs[ch]);
  }

  for (let ch = 0; ch < 4; ch++) { rt.volts[ch] = vsMatrix[ch]; rt.hand[ch] = { ...state.compass[ch] }; }
  const totalOut = through(state, rt);
  // (this page's own sound, where it has no engine, is made from this: the needle is that sound's level, ui/west-distributor.js)
  const targetVu = clamp(totalOut * 0.38, 0, 1);
  rt.vu += (targetVu - rt.vu) * clamp(dt * 12, 0, 1);
  return rt;
}

function repatchLead(state, fromCh, fromOut, toKind, toCh, toIdx) {
  if (!state || !Array.isArray(state.leads)) return state;
  const hit = state.leads.find(ld => ld.fromCh === fromCh && ld.fromOut === fromOut);
  const patch = { fromCh, fromOut, toKind: toKind || 'dist', toCh, toIdx };
  if (hit) Object.assign(hit, patch);
  else state.leads.push(patch);
  return state;
}

function resetLeads(state) {
  if (!state) return state;
  state.leads = defaultLeads();
  return state;
}

function toggleMatrixPin(state, ch, out) {
  if (!state || !state.matrixBias || !state.matrixBias[ch]) return 0;
  const cur = state.matrixBias[ch][out] || 0;
  const next = cur < 0.05 ? 0.55 : (cur < 0.85 ? 0.95 : 0);
  state.matrixBias[ch][out] = next;
  return next;
}

function makeWavefolderCurve(amount, samples) {
  const n = Math.max(64, Math.floor(samples || 512));
  const fold = clamp(Number(amount || 0.4), 0.05, 1.5);
  const drive = 1 + fold * 4.5;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    // Smooth multi-stage sine folder (classic West Coast waveshaper response)
    curve[i] = Math.sin(x * drive * Math.PI * 0.65) * 0.85;
  }
  return curve;
}

function buildWestSplScript(state) {
  const s = state || createState('sf1966');
  const f = v => (Math.round(clamp(v, 0, 1) * 100) / 100).toFixed(2);
  return [
    '# WEST DISTRIBUTOR — exported to native Stellate WEST 200 rack',
    'use "west200"',
    'track.select track=2',
    'let r = rack("WEST DISTRIBUTOR")',
    'style(r, "west")',
    'let fn = functions281(r, "281 FUNCTIONS")',
    'let cx = complex259(r, "259 COMPLEX")',
    'let duo = osc258(r, "258 DUAL OSC")',
    'let dice = uncertainty266(r, "266 UNCERTAINTY")',
    'let gates = gates292(r, "292 GATES")',
    'let mix = mixer207(r, "207 MIXER")',
    `set("259complex.timbre", "b", ${f(s.mixer[0][1])})`,
    `set("259complex.fm", "b", ${f(s.mixer[0][2])})`,
    `set("258dualosc.shapea", "b", ${f(s.mixer[1][0])})`,
    `set("258dualosc.shapeb", "b", ${f(s.mixer[1][1])})`,
    `set("266uncertainty.spread", "x", ${f(s.mixer[3][2])})`,
    `set("281functions.f1", "mode", 1)`,
    `set("281functions.f1", "fall", ${f(Math.max(0.08, 0.9 - s.rates[0]))})`,
    `set("281functions.f2", "mode", 1)`,
    `set("281functions.f2", "fall", ${f(Math.max(0.08, 0.9 - s.rates[1]))})`,
    `set("207mixer.g1", "amt", ${f(s.distLevel[0])})`,
    `set("207mixer.g2", "amt", ${f(s.distLevel[1])})`,
    `set("207mixer.g3", "amt", ${f(s.distLevel[2])})`,
    `set("207mixer.g4", "amt", ${f(s.distLevel[3])})`,
    'patch(cx.out, gates.in1)',
    'patch(fn.out1, gates.cv1)',
    'patch(duo.outa, gates.in2)',
    'patch(fn.out2, gates.cv2)',
    'patch(dice.fluct1, cx.fm)',
    'patch(dice.stored, gates.cv3)',
    'patch(gates.out1, mix.in1)',
    'patch(gates.out2, mix.in2)',
    'patch(gates.out3, mix.in3)',
    'patch(gates.out4, mix.in4)',
    'patch(mix.out, r.out)',
    'play(r, 900)',
  ].join('\n');
}

function midiToHz(m) {
  return 440 * Math.pow(2, (Number(m || 60) - 69) / 12);
}

// ============================================================================
// REAL-TIME WEB AUDIO QUADRAPHONIC WEST COAST ENGINE
// ============================================================================
function makeSpringImpulse(ctx, seconds) {
  const len = Math.max(1024, Math.floor(ctx.sampleRate * (seconds || 1.9)));
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const t = i / ctx.sampleRate;
      const env = Math.exp(-t * 2.4) * (1 - Math.exp(-t * 60));
      const chirp = Math.sin(t * (280 + 1900 * Math.exp(-t * 4.5)) + ch * 1.1);
      d[i] = ((Math.random() * 2 - 1) * 0.65 + chirp * 0.35) * env;
    }
  }
  return buf;
}

function makeNoiseBuffer(ctx) {
  const len = Math.floor(ctx.sampleRate * 2);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function createAudioEngine() {
  let ctx = null;
  let nodes = null;
  let running = false;

  function ensureGraph() {
    if (nodes) return nodes;
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0;
    const clipper = ctx.createWaveShaper();
    const clipCurve = new Float32Array(256);
    for (let i = 0; i < 256; i++) clipCurve[i] = Math.tanh(((i / 255) * 2 - 1) * 1.4);
    clipper.curve = clipCurve;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    const rmsBuf = new Float32Array(analyser.fftSize);

    // Procedural Spring Reverb return
    const springIn = ctx.createGain();
    springIn.gain.value = 0.4;
    const convolver = ctx.createConvolver();
    convolver.buffer = makeSpringImpulse(ctx, 1.9);
    const springOut = ctx.createGain();
    springOut.gain.value = 0.42;
    springIn.connect(convolver);
    convolver.connect(springOut);
    springOut.connect(clipper);

    clipper.connect(masterGain);
    masterGain.connect(analyser);
    analyser.connect(ctx.destination);

    // 5 spatial output buses (A..E) folded to stereo + rear LP + spring send
    const outBuses = OUTPUTS.map(o => {
      const sum = ctx.createGain();
      sum.gain.value = 0.6;
      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      const dry = ctx.createGain();
      dry.gain.value = 1 - o.wet * 0.4;
      const send = ctx.createGain();
      send.gain.value = o.wet;
      if (o.rear) {
        const rearLp = ctx.createBiquadFilter();
        rearLp.type = 'lowpass';
        rearLp.frequency.value = 2600;
        sum.connect(rearLp);
        rearLp.connect(dry);
        rearLp.connect(send);
      } else {
        sum.connect(dry);
        sum.connect(send);
      }
      if (panner) {
        panner.pan.value = o.pan;
        dry.connect(panner);
        panner.connect(clipper);
      } else {
        dry.connect(clipper);
      }
      send.connect(springIn);
      return { sum, send };
    });

    // CH 0: 259 Complex Oscillator (sine + FM mod + multi-stage wavefolder)
    const c0Osc = ctx.createOscillator();
    c0Osc.type = 'sine';
    c0Osc.frequency.value = midiToHz(48);
    const c0Mod = ctx.createOscillator();
    c0Mod.type = 'triangle';
    c0Mod.frequency.value = midiToHz(60);
    const c0FmGain = ctx.createGain();
    c0FmGain.gain.value = 40;
    c0Mod.connect(c0FmGain);
    c0FmGain.connect(c0Osc.frequency);
    const c0Fold = ctx.createWaveShaper();
    c0Fold.curve = makeWavefolderCurve(0.6, 512);
    const c0G0 = ctx.createGain(); // pure sine
    const c0G1 = ctx.createGain(); // folded
    const c0G2 = ctx.createGain(); // fm mod tap
    c0Osc.connect(c0G0);
    c0Osc.connect(c0Fold);
    c0Fold.connect(c0G1);
    c0Mod.connect(c0G2);

    // CH 1: 258 Dual Oscillator + Ring Mod
    const c1A = ctx.createOscillator();
    c1A.type = 'sawtooth';
    c1A.frequency.value = midiToHz(55);
    const c1B = ctx.createOscillator();
    c1B.type = 'square';
    c1B.frequency.value = midiToHz(62);
    const c1RingCarrier = ctx.createGain();
    c1RingCarrier.gain.value = 0;
    const c1RingModAmt = ctx.createGain();
    c1RingModAmt.gain.value = 0.55;
    c1A.connect(c1RingCarrier);
    c1B.connect(c1RingModAmt);
    c1RingModAmt.connect(c1RingCarrier.gain);
    const c1G0 = ctx.createGain();
    const c1G1 = ctx.createGain();
    const c1G2 = ctx.createGain();
    c1A.connect(c1G0);
    c1B.connect(c1G1);
    c1RingCarrier.connect(c1G2);

    // CH 2: 292 Mallet / Resonant Bandpass
    const c2Strike = ctx.createOscillator();
    c2Strike.type = 'triangle';
    c2Strike.frequency.value = midiToHz(63);
    const c2Ping = ctx.createOscillator();
    c2Ping.type = 'sine';
    c2Ping.frequency.value = midiToHz(75) * 1.414;
    const c2Bp = ctx.createBiquadFilter();
    c2Bp.type = 'bandpass';
    c2Bp.frequency.value = 920;
    c2Bp.Q.value = 7.5;
    c2Strike.connect(c2Bp);
    const c2G0 = ctx.createGain();
    const c2G1 = ctx.createGain();
    const c2G2 = ctx.createGain();
    c2Strike.connect(c2G0);
    c2Ping.connect(c2G1);
    c2Bp.connect(c2G2);

    // CH 3: 266 Source of Uncertainty (Noise + Fluct Drone + Quantized Chime)
    const c3Noise = ctx.createBufferSource();
    c3Noise.buffer = makeNoiseBuffer(ctx);
    c3Noise.loop = true;
    const c3Nlp = ctx.createBiquadFilter();
    c3Nlp.type = 'bandpass';
    c3Nlp.frequency.value = 1400;
    c3Nlp.Q.value = 1.6;
    c3Noise.connect(c3Nlp);
    const c3Fluct = ctx.createOscillator();
    c3Fluct.type = 'sine';
    c3Fluct.frequency.value = midiToHz(36);
    const c3Stored = ctx.createOscillator();
    c3Stored.type = 'triangle';
    c3Stored.frequency.value = midiToHz(67);
    const c3G0 = ctx.createGain();
    const c3G1 = ctx.createGain();
    const c3G2 = ctx.createGain();
    c3Nlp.connect(c3G0);
    c3Fluct.connect(c3G1);
    c3Stored.connect(c3G2);

    const chMixGains = [
      [c0G0, c0G1, c0G2],
      [c1G0, c1G1, c1G2],
      [c2G0, c2G1, c2G2],
      [c3G0, c3G1, c3G2],
    ];

    // Each channel feeds its own coupled Vactrol LPG (lowpass + VCA) -> 5 matrix gains -> A..E
    const chLpgs = [];
    const matrix = [];
    for (let ch = 0; ch < 4; ch++) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 800;
      lp.Q.value = ch === 2 ? 2.4 : 0.9;
      const vca = ctx.createGain();
      vca.gain.value = 0;
      chMixGains[ch].forEach(g => { g.gain.value = 0.16; g.connect(lp); });
      lp.connect(vca);
      chLpgs.push({ lp, vca });
      const row = [];
      for (let o = 0; o < 5; o++) {
        const mg = ctx.createGain();
        mg.gain.value = 0;
        vca.connect(mg);
        mg.connect(outBuses[o].sum);
        row.push(mg);
      }
      matrix.push(row);
    }

    c0Osc.start(); c0Mod.start();
    c1A.start(); c1B.start();
    c2Strike.start(); c2Ping.start();
    c3Noise.start(); c3Fluct.start(); c3Stored.start();

    nodes = {
      masterGain, springOut, analyser, rmsBuf, outBuses, chMixGains, chLpgs, matrix,
      c0Osc, c0Mod, c0FmGain, c0Fold,
      c1A, c1B,
      c2Strike, c2Ping, c2Bp,
      c3Nlp, c3Fluct, c3Stored,
    };
    return nodes;
  }

  function start() {
    const g = ensureGraph();
    if (!g) return false;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    running = true;
    return true;
  }

  function stop() {
    running = false;
    if (nodes && ctx) {
      const now = ctx.currentTime;
      nodes.masterGain.gain.setTargetAtTime(0, now, 0.04);
    }
  }

  function sync(state, rt) {
    if (!nodes || !ctx || !running) return;
    const now = ctx.currentTime;
    const on = !!state.power;
    nodes.masterGain.gain.setTargetAtTime(on ? clamp(state.master, 0, 1) * 0.42 : 0, now, 0.03);
    nodes.springOut.gain.setTargetAtTime(clamp(state.spring, 0, 1) * 0.85, now, 0.05);

    // Mixer input levels (12 inputs across 4 channels)
    for (let ch = 0; ch < 4; ch++) {
      for (let k = 0; k < 3; k++) {
        const val = state.inputMute[ch][k] ? 0 : clamp(state.mixer[ch][k], 0, 1) * 0.28;
        nodes.chMixGains[ch][k].gain.setTargetAtTime(val, now, 0.03);
      }
      // Coupled LPG filter + amplitude
      const lpg = clamp(rt.lpg[ch] || 0, 0, 1);
      const cut = 110 + Math.pow(lpg, 1.7) * (ch === 3 ? 4200 : 5400);
      nodes.chLpgs[ch].lp.frequency.setTargetAtTime(cut, now, 0.025);
      nodes.chLpgs[ch].vca.gain.setTargetAtTime(on ? lpg * clamp(state.distLevel[ch], 0, 1) * 0.9 : 0, now, 0.02);

      // 4x5 Distributor matrix gains
      for (let o = 0; o < 5; o++) {
        nodes.matrix[ch][o].gain.setTargetAtTime(clamp(rt.distGain[ch][o] || 0, 0, 1) * 0.55, now, 0.025);
      }
    }

    // Track living pitch & modulation across the 4 West Coast voices
    const f0 = midiToHz(rt.pitch[0]);
    nodes.c0Osc.frequency.setTargetAtTime(f0, now, 0.035);
    nodes.c0Mod.frequency.setTargetAtTime(f0 * (1.5 + state.compass[0].x * 0.5), now, 0.04);
    nodes.c0FmGain.gain.setTargetAtTime(20 + state.mixer[0][2] * 260 * (0.5 + 0.5 * rt.lpg[0]), now, 0.03);

    const f1 = midiToHz(rt.pitch[1]);
    nodes.c1A.frequency.setTargetAtTime(f1, now, 0.05);
    nodes.c1B.frequency.setTargetAtTime(f1 * (1.498 + state.compass[1].y * 0.25), now, 0.05);

    const f2 = midiToHz(rt.pitch[2]);
    nodes.c2Strike.frequency.setTargetAtTime(f2, now, 0.015);
    nodes.c2Ping.frequency.setTargetAtTime(f2 * 1.414, now, 0.015);
    nodes.c2Bp.frequency.setTargetAtTime(260 + rt.lpg[2] * 2400, now, 0.02);

    const f3 = midiToHz(rt.pitch[3]);
    nodes.c3Fluct.frequency.setTargetAtTime(f3 * (1 + Math.sin(rt.driftPhase) * 0.03), now, 0.08);
    nodes.c3Stored.frequency.setTargetAtTime(midiToHz(rt.pitch[3] + 24), now, 0.03);
    nodes.c3Nlp.frequency.setTargetAtTime(420 + (0.5 + 0.5 * state.compass[3].x) * 3200, now, 0.06);
  }

  function strikeChannel(ch, midi, rt) {
    if (ch < 0 || ch > 3) return;
    if (rt) {
      rt.lpg[ch] = 1;
      rt.pulseFlash[ch] = 1;
      if (Number.isFinite(Number(midi))) rt.pitch[ch] = Number(midi);
    }
    if (nodes && ctx && ch === 2) {
      const now = ctx.currentTime;
      nodes.c2Strike.frequency.setValueAtTime(midiToHz((midi || 64) + 7), now);
      nodes.c2Strike.frequency.exponentialRampToValueAtTime(midiToHz(midi || 64), now + 0.045);
    }
  }

  function triggerNote(midi, rt) {
    for (let ch = 0; ch < 3; ch++) strikeChannel(ch, midi + (ch === 2 ? 12 : 0), rt);
    if (rt) rt.pulseFlash[3] = 0.8;
  }

  function readRms() {
    if (!nodes || !running) return 0;
    nodes.analyser.getFloatTimeDomainData(nodes.rmsBuf);
    let acc = 0;
    for (let i = 0; i < nodes.rmsBuf.length; i++) acc += nodes.rmsBuf[i] * nodes.rmsBuf[i];
    return clamp(Math.sqrt(acc / nodes.rmsBuf.length) * 3.8, 0, 1);
  }

  return { start, stop, sync, strikeChannel, triggerNote, readRms };
}

root.S88WestDistributorDsp = {
  CHANNELS,
  OUTPUTS,
  QUINCUNX_LABELS,
  QUINCUNX_POS,
  SCALES,
  PRESETS,
  createState,
  applyPreset,
  createRuntime,
  computeCompassWeights,
  stepControlTick,
  rackTick,
  rest,
  telemetry,
  repatchLead,
  resetLeads,
  toggleMatrixPin,
  makeWavefolderCurve,
  buildWestSplScript,
  createAudioEngine,
  midiToHz,
};
})(typeof window !== 'undefined' ? window : globalThis);
