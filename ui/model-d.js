// MODEL D SKETCH — Hand-Drawn Stained-Paper 1970 Moog Model D Mono Synth UI
// Zero SVG <text> elements: every label uses thick, scribbly felt-tip vector
// pen strokes (double-pass curved quadratic Beziers + bleed + cursive tails).
// Exports window.S88ModelD = { mount, stop, runtime }.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;

const DSP = () => root.S88ModelDDsp;
const SK = () => root.S88Sketch;
const NS = 'http://www.w3.org/2000/svg';

const runtime = {
  state: null,
  rt: null,
  audio: null,
  spl: null,
  splReady: false,
  box: null,
  host: null,
  raf: 0,
  lastTs: 0,
  pace: null, // when to draw, the needle, and the two measurements they follow (ui/kit/true-lamps.js)
  needle: null,
  level: null,
  wave: null,
  dom: null,
  statusMsg: 'Press Power to hear it.',
  keyHandler: null,
  keyUpHandler: null,
  activePointerKey: null,
};

const esc = s => SK().esc(s);
const f1 = n => SK().f1(n);
const freehandLineD = (...a) => SK().freehandLineD(...a);
const crookedBoxPaths = (...a) => SK().crookedBoxPaths(...a);
const sketchCircleD = (...a) => SK().sketchCircleD(...a);
const handWrite = (str, x, y, opts) => SK().handWrite(str, x, y, { ...(opts || {}), classPrefix: 'md' });
const woodCheek = (...a) => SK().woodCheek(...a);

// Map Model D UI state -> native C++ UnitWalnut SPL parameters
function walnutParamEntries(s) {
  const cutHz = 27.5 * Math.pow(1024, Math.max(0, Math.min(1, s.cutoff)));
  return [
    ['i_tune', 'v', (s.tune - 0.5) * 4],
    ['i_glide', 'v', s.glideOn ? s.glide : 0],
    ['i_mod_mix', 'v', s.modMix],
    ['i_wheel', 'v', s.modWheel],
    ['i_bend', 'v', (s.pitchWheel - 0.5) * 14],
    ['i_osc_mod', 'v', s.oscMod ? 1 : 0],
    ['i_filter_mod', 'v', s.filterMod ? 1 : 0],
    ['i_range1', 'v', s.osc[0].range],
    ['i_wave1', 'v', s.osc[0].wave],
    ['i_range2', 'v', s.osc[1].range],
    ['i_freq2', 'v', (s.osc[1].freq - 0.5) * 15],
    ['i_wave2', 'v', s.osc[1].wave],
    ['i_range3', 'v', s.osc[2].range],
    ['i_freq3', 'v', (s.osc[2].freq - 0.5) * 15],
    ['i_wave3', 'v', s.osc[2].wave],
    ['i_free3', 'v', s.osc3Ctrl ? 0 : 1],
    ['i_vol1', 'v', s.mix.osc1],
    ['i_on1', 'v', s.mix.osc1On ? 1 : 0],
    ['i_vol2', 'v', s.mix.osc2],
    ['i_on2', 'v', s.mix.osc2On ? 1 : 0],
    ['i_vol3', 'v', s.mix.osc3],
    ['i_on3', 'v', s.mix.osc3On ? 1 : 0],
    ['i_noise', 'v', s.mix.noise],
    ['i_noise_on', 'v', s.mix.noiseOn ? 1 : 0],
    ['i_pink', 'v', s.mix.noisePink ? 1 : 0],
    ['i_external', 'v', s.mix.ext],
    ['i_feedback', 'v', s.mix.ext],
    ['i_feedback_on', 'v', s.mix.extOn ? 1 : 0],
    ['i_cutoff', 'v', cutHz],
    ['i_emphasis', 'v', s.emphasis],
    ['i_contour', 'v', s.contourAmt],
    ['i_keys', 'v', (s.kbd1 ? 1 : 0) + (s.kbd2 ? 2 : 0)],
    ['i_attack', 'v', 0.001 * Math.pow(9000, Math.max(0, Math.min(1, s.fAtk)))],
    ['i_decay', 'v', 0.004 * Math.pow(7500, Math.max(0, Math.min(1, s.fDec)))],
    ['i_sustain', 'v', s.fSus],
    ['i_loud_attack', 'v', 0.001 * Math.pow(14000, Math.max(0, Math.min(1, s.aAtk)))],
    ['i_loud_decay', 'v', 0.004 * Math.pow(7500, Math.max(0, Math.min(1, s.aDec)))],
    ['i_loud_sustain', 'v', s.aSus],
    ['i_let_go', 'v', s.decayOn ? 1 : 0],
    ['i_volume', 'v', s.volume],
  ];
}

function setting(id, s) {
  const map = {
    tune: ['i_tune', (s.tune - 0.5) * 4],
    glide: ['i_glide', s.glideOn ? s.glide : 0],
    glideOn: ['i_glide', s.glideOn ? s.glide : 0],
    modMix: ['i_mod_mix', s.modMix],
    mod: ['i_wheel', s.modWheel],
    pitch: ['i_bend', (s.pitchWheel - 0.5) * 14],
    oscMod: ['i_osc_mod', s.oscMod ? 1 : 0],
    filterMod: ['i_filter_mod', s.filterMod ? 1 : 0],
    'osc.0.range': ['i_range1', s.osc[0].range],
    'osc.0.wave': ['i_wave1', s.osc[0].wave],
    'osc.1.range': ['i_range2', s.osc[1].range],
    'osc.1.freq': ['i_freq2', (s.osc[1].freq - 0.5) * 15],
    'osc.1.wave': ['i_wave2', s.osc[1].wave],
    'osc.2.range': ['i_range3', s.osc[2].range],
    'osc.2.freq': ['i_freq3', (s.osc[2].freq - 0.5) * 15],
    'osc.2.wave': ['i_wave3', s.osc[2].wave],
    osc3Ctrl: ['i_free3', s.osc3Ctrl ? 0 : 1],
    'mix.osc1': ['i_vol1', s.mix.osc1],
    'mix.osc1On': ['i_on1', s.mix.osc1On ? 1 : 0],
    'mix.osc2': ['i_vol2', s.mix.osc2],
    'mix.osc2On': ['i_on2', s.mix.osc2On ? 1 : 0],
    'mix.osc3': ['i_vol3', s.mix.osc3],
    'mix.osc3On': ['i_on3', s.mix.osc3On ? 1 : 0],
    'mix.noise': ['i_noise', s.mix.noise],
    'mix.noiseOn': ['i_noise_on', s.mix.noiseOn ? 1 : 0],
    'mix.noisePink': ['i_pink', s.mix.noisePink ? 1 : 0],
    'mix.ext': ['i_feedback', s.mix.ext],
    'mix.extOn': ['i_feedback_on', s.mix.extOn ? 1 : 0],
    cutoff: ['i_cutoff', 27.5 * Math.pow(1024, Math.max(0, Math.min(1, s.cutoff)))],
    emphasis: ['i_emphasis', s.emphasis],
    contourAmt: ['i_contour', s.contourAmt],
    kbd1: ['i_keys', (s.kbd1 ? 1 : 0) + (s.kbd2 ? 2 : 0)],
    kbd2: ['i_keys', (s.kbd1 ? 1 : 0) + (s.kbd2 ? 2 : 0)],
    fAtk: ['i_attack', 0.001 * Math.pow(9000, Math.max(0, Math.min(1, s.fAtk)))],
    fDec: ['i_decay', 0.004 * Math.pow(7500, Math.max(0, Math.min(1, s.fDec)))],
    fSus: ['i_sustain', s.fSus],
    aAtk: ['i_loud_attack', 0.001 * Math.pow(14000, Math.max(0, Math.min(1, s.aAtk)))],
    aDec: ['i_loud_decay', 0.004 * Math.pow(7500, Math.max(0, Math.min(1, s.aDec)))],
    aSus: ['i_loud_sustain', s.aSus],
    decayOn: ['i_let_go', s.decayOn ? 1 : 0],
    volume: ['i_volume', s.volume],
  };
  return map[id];
}

function syncSingleWalnutParam(id, s) {
  if (!runtime.spl || !runtime.splReady) return;
  const pair = setting(id, s);
  if (pair) runtime.spl.setParam(pair[0], 'v', pair[1]);
}

async function ensureSplMounted() {
  if (!runtime.spl || !runtime.spl.available()) return false;
  if (runtime.splReady) return true;
  runtime.statusMsg = 'Building the sound…';
  updateSplBadge();
  const res = await runtime.spl.load();
  if (res.ok) {
    runtime.splReady = true;
    runtime.spl.setParamsBatch(walnutParamEntries(runtime.state));
    runtime.statusMsg = 'Play the keys, or A to K.';
    updateSplBadge();
    return true;
  }
  runtime.splReady = false;
  runtime.statusMsg = `${res.error}. A simpler sound plays instead.`;
  updateSplBadge();
  return false;
}

function updateSplBadge() {
  if (!runtime.box) return;
  const st = runtime.box.querySelector('[data-md-status]');
  if (st) st.textContent = runtime.statusMsg;
}

// Tiny hand-inked waveform glyph for Oscillator Bank
function waveGlyph(waveIdx, cx, cy, w, h) {
  const x0 = cx - w * 0.5, x1 = cx + w * 0.5, yT = cy - h * 0.45, yB = cy + h * 0.45;
  let d = '';
  if (waveIdx === 0) d = `M ${f1(x0)} ${f1(cy)} L ${f1(cx - w * 0.25)} ${f1(yT)} L ${f1(cx + w * 0.25)} ${f1(yB)} L ${f1(x1)} ${f1(cy)}`;
  else if (waveIdx === 1) d = `M ${f1(x0)} ${f1(yB)} L ${f1(cx - w * 0.1)} ${f1(yT)} L ${f1(cx + w * 0.25)} ${f1(yB * 0.99)} L ${f1(x1)} ${f1(yT)}`;
  else if (waveIdx === 2) d = `M ${f1(x0)} ${f1(yB)} L ${f1(x1 - 2)} ${f1(yT)} L ${f1(x1 - 2)} ${f1(yB)}`;
  else if (waveIdx === 3) d = `M ${f1(x0)} ${f1(yB)} L ${f1(x0)} ${f1(yT)} L ${f1(cx)} ${f1(yT)} L ${f1(cx)} ${f1(yB)} L ${f1(x1)} ${f1(yB)}`;
  else if (waveIdx === 4) d = `M ${f1(x0)} ${f1(yB)} L ${f1(x0)} ${f1(yT)} L ${f1(cx - w * 0.12)} ${f1(yT)} L ${f1(cx - w * 0.12)} ${f1(yB)} L ${f1(x1)} ${f1(yB)}`;
  else d = `M ${f1(x0)} ${f1(yB)} L ${f1(x0)} ${f1(yT)} L ${f1(cx - w * 0.28)} ${f1(yT)} L ${f1(cx - w * 0.28)} ${f1(yB)} L ${f1(x1)} ${f1(yB)}`;
  return d;
}

function normToAngle(v) {
  return -135 + Math.max(0, Math.min(1, v)) * 270;
}

function knobPtrCoords(cx, cy, r, norm) {
  const rad = (normToAngle(norm) - 90) * Math.PI / 180;
  return { x1: cx + Math.cos(rad) * (r * 0.24), y1: cy + Math.sin(rad) * (r * 0.24), x2: cx + Math.cos(rad) * (r * 0.88), y2: cy + Math.sin(rad) * (r * 0.88) };
}

function knobSvg(id, cx, cy, r, norm, label, color, seed, opts) {
  const o = opts || {};
  const p = knobPtrCoords(cx, cy, r, norm);
  const ticks = o.ticks ? o.ticks.map((t, i) => {
    const tn = i / Math.max(1, o.ticks.length - 1);
    const rad = (normToAngle(tn) - 90) * Math.PI / 180;
    const tx = cx + Math.cos(rad) * (r + 5);
    const ty = cy + Math.sin(rad) * (r + 5);
    return `<circle cx="${f1(tx)}" cy="${f1(ty)}" r="1.35" fill="#201b14" opacity="0.72"/>`;
  }).join('') : '';
  return `<g class="md-knob" role="slider" tabindex="0" aria-label="${esc(label)}"
    aria-valuemin="0" aria-valuemax="1" data-knob="${esc(id)}" data-cx="${f1(cx)}" data-cy="${f1(cy)}" data-r="${f1(r)}" data-color="${esc(color)}" ${o.steps ? `data-steps="${o.steps}"` : ''}>
    ${ticks}
    <circle class="md-knob-hit" cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r + 8)}"/>
    <path class="md-knob-glow" data-glow="${esc(id)}" d="${sketchCircleD(cx, cy, r + 3.5, seed + 5, 0.12, 0.55)}" stroke="${esc(color)}"/>
    <path class="md-knob-ring" d="${sketchCircleD(cx, cy, r, seed, 0.10, 0.55)}"/>
    <path class="md-knob-ghost" d="${sketchCircleD(cx + 0.8, cy - 0.8, r * 0.96, seed + 17, 0.14, 0.45)}"/>
    <line class="md-knob-ptr" data-ptr="${esc(id)}" x1="${f1(p.x1)}" y1="${f1(p.y1)}" x2="${f1(p.x2)}" y2="${f1(p.y2)}"/>
    ${label ? handWrite(label, cx, cy + r + (o.labelOffset || 14), { size: o.labelSize || 9.0, align: 'middle', strokeWidth: 0.95, opacity: 0.88, seed: seed + 40 }) : ''}
  </g>`;
}

function rockerSvg(id, cx, cy, label, on, tintColor, seed) {
  const w = 17, h = 24;
  const x0 = cx - w * 0.5, y0 = cy - h * 0.5;
  const barY = on ? y0 + 7 : y0 + h - 7;
  const pts = [[x0, y0], [x0 + w, y0 - 0.8], [x0 + w - 0.6, y0 + h], [x0 + 0.6, y0 + h + 0.8]];
  return `<g class="md-rocker ${on ? 'is-on' : ''}" data-rocker="${esc(id)}" role="switch" aria-checked="${on ? 'true' : 'false'}">
    <polygon class="md-rocker-body" points="${pts.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ')}"/>
    <polygon class="md-rocker-wash" points="${pts.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ')}" fill="${esc(tintColor)}"/>
    <line class="md-rocker-bar" data-rbar="${esc(id)}" x1="${f1(x0 + 3)}" y1="${f1(barY)}" x2="${f1(x0 + w - 3)}" y2="${f1(barY)}"/>
    ${label ? handWrite(label, cx, y0 + h + 12, { size: 8.1, align: 'middle', strokeWidth: 0.90, opacity: 0.88, seed: seed + 7 }) : ''}
  </g>`;
}

// Get/Set parameter helpers
function getParam(s, id) {
  if (id === 'tune') return s.tune;
  if (id === 'glide') return s.glide;
  if (id === 'modMix') return s.modMix;
  if (id === 'cutoff') return s.cutoff;
  if (id === 'emphasis') return s.emphasis;
  if (id === 'contourAmt') return s.contourAmt;
  if (id === 'fAtk') return s.fAtk;
  if (id === 'fDec') return s.fDec;
  if (id === 'fSus') return s.fSus;
  if (id === 'aAtk') return s.aAtk;
  if (id === 'aDec') return s.aDec;
  if (id === 'aSus') return s.aSus;
  if (id === 'volume') return s.volume;
  if (id.startsWith('mix.')) return s.mix[id.slice(4)];
  const m = /^osc\.(\d+)\.(\w+)$/.exec(id);
  if (m) {
    const o = s.osc[Number(m[1])];
    if (m[2] === 'range') return o.range / 5;
    if (m[2] === 'wave') return o.wave / 5;
    return o.freq;
  }
  return 0.5;
}

function setParam(s, id, norm) {
  const v = Math.max(0, Math.min(1, Number(norm)));
  if (id === 'tune') s.tune = v;
  else if (id === 'glide') s.glide = v;
  else if (id === 'modMix') s.modMix = v;
  else if (id === 'cutoff') s.cutoff = v;
  else if (id === 'emphasis') s.emphasis = v;
  else if (id === 'contourAmt') s.contourAmt = v;
  else if (id === 'fAtk') s.fAtk = v;
  else if (id === 'fDec') s.fDec = v;
  else if (id === 'fSus') s.fSus = v;
  else if (id === 'aAtk') s.aAtk = v;
  else if (id === 'aDec') s.aDec = v;
  else if (id === 'aSus') s.aSus = v;
  else if (id === 'volume') s.volume = v;
  else if (id.startsWith('mix.')) s.mix[id.slice(4)] = v;
  else {
    const m = /^osc\.(\d+)\.(\w+)$/.exec(id);
    if (m) {
      const o = s.osc[Number(m[1])];
      if (m[2] === 'range') o.range = Math.round(v * 5);
      else if (m[2] === 'wave') o.wave = Math.round(v * 5);
      else o.freq = v;
    }
  }
}

function toggleRocker(s, id) {
  if (id === 'oscMod') s.oscMod = !s.oscMod;
  else if (id === 'filterMod') s.filterMod = !s.filterMod;
  else if (id === 'osc3Ctrl') s.osc3Ctrl = !s.osc3Ctrl;
  else if (id === 'kbd1') s.kbd1 = !s.kbd1;
  else if (id === 'kbd2') s.kbd2 = !s.kbd2;
  else if (id === 'glideOn') s.glideOn = !s.glideOn;
  else if (id === 'decayOn') s.decayOn = !s.decayOn;
  else if (id.startsWith('mix.')) s.mix[id.slice(4)] = !s.mix[id.slice(4)];
}

function getRocker(s, id) {
  if (id.startsWith('mix.')) return !!s.mix[id.slice(4)];
  return !!s[id];
}

// ---------------------------------------------------------------- Full SVG Schematic
function buildKeyboardSvg() {
  // 32 keys: F2 (41) .. C5 (72), 19 white keys
  const xStart = 290, yTop = 492, kbW = 782, whiteH = 200, KB = root.S88Keybed, { keys } = KB.lay(41, 72);
  const one = (k, cls, h) => `<rect class="${cls}" data-midi="${k.n}" x="${f1(xStart + k.x * kbW)}" y="${yTop}" width="${f1(k.w * kbW)}" height="${f1(h)}"/>`;
  const whiteEls = keys.filter((k) => !k.black).map((k) => one(k, 'md-key-white', whiteH)).join('');
  const blackEls = keys.filter((k) => k.black).map((k) => one(k, 'md-key-black', whiteH * KB.LONG)).join('');
  // (the case first, under the keys, or it takes the presses meant for them)
  return `<g class="md-keyboard">`
    + crookedBoxPaths([[xStart, yTop], [xStart + kbW, yTop - 1], [xStart + kbW + 1, yTop + whiteH], [xStart - 1, yTop + whiteH + 1]], 990, 'md-chassis', 'md-chassis-ghost')
    + `${whiteEls}${blackEls}</g>`;
}

function buildSchematicSvg(s) {
  const dsp = DSP();
  const C = dsp.COLORS;

  // Panel X boundaries: 92 | 264 | 534 | 694 | 948 | 1088
  const upperChassis = crookedBoxPaths([[92, 84], [1088, 82], [1090, 432], [90, 434]], 100, 'md-chassis', 'md-chassis-ghost');
  const lowerChassis = crookedBoxPaths([[92, 470], [1088, 468], [1090, 712], [90, 714]], 200, 'md-chassis', 'md-chassis-ghost');

  const dividers = [264, 534, 694, 948].map((dx, i) =>
    `<path class="md-divider" d="${freehandLineD(dx, 86, dx + (i % 2 ? -2 : 2), 432, 2.8, 300 + i, 2)}"/>`
  ).join('');

  // Signal flow buses drawn subtly in pencil + live colored marker ink
  const busLines = [
    { id: 'osc1', color: C.osc1, d: freehandLineD(498, 174, 560, 166, 2.5, 401, 0) },
    { id: 'osc2', color: C.osc2, d: freehandLineD(498, 264, 560, 222, 2.5, 402, 0) },
    { id: 'osc3', color: C.osc3, d: freehandLineD(498, 354, 560, 334, 2.5, 403, 0) },
    { id: 'mixToFilt', color: C.filter, d: freehandLineD(662, 268, 716, 162, 4.0, 404, 0) },
    { id: 'modToOsc', color: C.mod, d: freehandLineD(222, 360, 310, 264, 4.0, 405, 0) },
    { id: 'modToFilt', color: C.mod, d: `M 222 360 Q 480 426, 728 206` },
    { id: 'filtToOut', color: C.out, d: freehandLineD(928, 206, 964, 168, 3.0, 406, 0) },
  ];
  const busSvg = busLines.map((b) =>
    `<path class="md-bus-base" d="${b.d}"/><path class="md-bus-live" data-bus="${b.id}" d="${b.d}" stroke="${b.color}"/>`
  ).join('');

  // Iconic sweeping red EXT OVERLOAD feedback cable (PHONES/OUT -> over top -> EXT IN)
  // Jacks sit cleanly above the cabinet rail so MIXER & OUTPUT titles are never obscured
  const overloadD = `M 1054 74 C 1054 6, 560 4, 560 74`;
  const overloadSvg = `<path class="md-overload-base" d="${overloadD}"/>`
    + `<path class="md-overload-live" data-bus="ext" d="${overloadD}"/>`
    + `<circle cx="560" cy="78" r="6" fill="rgba(240,235,222,0.8)" stroke="#1a1611" stroke-width="1.6"/>`
    + `<circle cx="560" cy="78" r="2.5" fill="#d9381e"/>`
    + `<circle cx="1054" cy="78" r="6" fill="rgba(240,235,222,0.8)" stroke="#1a1611" stroke-width="1.6"/>`
    + `<circle cx="1054" cy="78" r="2.5" fill="#d9381e"/>`;

  // Oscillator Bank rows
  const oscRows = [0, 1, 2].map((i) => {
    const oy = 172 + i * 86;
    const col = [C.osc1, C.osc2, C.osc3][i];
    return `${handWrite('OSC ' + (i + 1), 274, oy - 31, { size: 8.8, stroke: col, strokeWidth: 0.95, opacity: 0.92, seed: 500 + i })}
      ${knobSvg(`osc.${i}.range`, 316, oy, 20, s.osc[i].range / 5, S88L10n.t('ui-model-d-range-label'), col, 510 + i * 10, { ticks: dsp.RANGES, steps: 6, labelSize: 8.4, labelOffset: 13 })}
      ${/* (the first oscillator is what the others are tuned against: it has no knob of its own) */ i ? knobSvg(`osc.${i}.freq`, 396, oy, 20, s.osc[i].freq, S88L10n.t('ui-model-d-freq-label'), col, 515 + i * 10, { labelSize: 8.4, labelOffset: 13 }) : ''}
      ${knobSvg(`osc.${i}.wave`,  478, oy, 20, s.osc[i].wave / 5,  S88L10n.t('ui-model-d-wave-label'), col, 520 + i * 10, { ticks: dsp.WAVES, steps: 6, labelSize: 8.4, labelOffset: 13 })}
      <path data-md-wave="${i}" d="${waveGlyph(s.osc[i].wave, 478, oy - 35, 22, 10)}"
        fill="none" stroke="#1a1611" stroke-width="1.3" stroke-linejoin="round" opacity="0.82"/>`;
  }).join('');

  // Mixer 5 rows (compact radius + crisp vertical pitch)
  const mixDefs = [
    { key: 'osc1', sw: 'osc1On', label: msg('model-d-osc-1'), col: C.osc1, y: 158 },
    { key: 'osc2', sw: 'osc2On', label: msg('model-d-osc-2'), col: C.osc2, y: 214 },
    { key: 'ext',  sw: 'extOn',  label: msg('model-d-ext-in'), col: C.ext, y: 270 },
    { key: 'osc3', sw: 'osc3On', label: msg('model-d-osc-3'), col: C.osc3, y: 326 },
    { key: 'noise', sw: 'noiseOn', label: msg('model-d-noise'), col: C.noise, y: 382 },
  ];
  const mixEls = mixDefs.map((m, idx) =>
    `${knobSvg(`mix.${m.key}`, 580, m.y, 14.5, s.mix[m.key], m.label, m.col, 610 + idx * 10, { labelSize: 7.9, labelOffset: 11.5 })}
     ${rockerSvg(`mix.${m.sw}`, 640, m.y, '', s.mix[m.sw], '#1d6bff', 660 + idx * 5)}`
  ).join('') + rockerSvg('mix.noisePink', 673, 382, S88L10n.t('ui-model-d-mix-noise-pink-label'), s.mix.noisePink, '#e07a00', 690);

  // Wheels
  const wheelSvg = (id, cx, label, norm, col, seed) => {
    const h = 112, w = 34, y0 = 566;
    const ribY = y0 + (1 - norm) * (h - 14) + 7;
    return `<g class="md-wheel" data-wheel="${id}" data-y0="${y0}" data-h="${h}">
      <rect class="md-wheel-slot" x="${cx - w * 0.5}" y="${y0}" width="${w}" height="${h}" rx="3"/>
      <rect class="md-wheel-glow" data-wglow="${id}" x="${cx - w * 0.5 - 3}" y="${y0 - 3}" width="${w + 6}" height="${h + 6}" stroke="${col}"/>
      <line class="md-wheel-rib" data-wrib="${id}" x1="${cx - w * 0.5 + 3}" y1="${f1(ribY)}" x2="${cx + w * 0.5 - 3}" y2="${f1(ribY)}"/>
      ${handWrite(label, cx, y0 + h + 18, { size: 9.8, align: 'middle', strokeWidth: 1.05, seed })}
    </g>`;
  };

  return `<svg class="md-svg" viewBox="0 -26 1180 780" role="group" aria-label="Hand-drawn Moog Model D synthesizer">
    <!-- Faint stains & coffee ring -->
    <circle class="md-coffee-stain" cx="210" cy="36" r="46"/>
    <ellipse class="md-smudge" cx="1038" cy="442" rx="48" ry="22"/>
    <ellipse class="md-smudge" cx="152" cy="702" rx="42" ry="18"/>

    <!-- Handwritten marginalia -->
    ${handWrite('MOOG MODEL D — 3-osc ladder mono (1970)', 64, 16, { size: 13.6, italic: true, rotate: -1.8, seed: 11 })}
    ${handWrite('ext overload loop (phones -> ext in)', 796, 12, { size: 11.4, italic: true, stroke: '#9e2411', rotate: -1.2, seed: 18 })}
    <path class="md-ink-arrow" d="M 786 14 Q 764 16, 756 26 M 756 26 L 762 20 M 756 26 L 765 26" stroke="#9e2411"/>

    <!-- Upper & lower crooked wooden cabinets -->
    ${woodCheek(58, 82, 34, 354, 71)}
    ${woodCheek(1088, 80, 34, 354, 81)}
    ${upperChassis}
    ${dividers}

    ${woodCheek(58, 468, 34, 248, 91)}
    ${woodCheek(1088, 466, 34, 248, 95)}
    ${lowerChassis}

    <!-- Section titles (thick felt-tip) -->
    ${handWrite('CONTROLLERS', 178, 114, { size: 12.2, align: 'middle', wide: true, strokeWidth: 1.35, rotate: -1.5, seed: 121 })}
    ${handWrite('OSCILLATOR BANK', 398, 114, { size: 12.2, align: 'middle', wide: true, strokeWidth: 1.35, rotate: 1.1, seed: 122 })}
    ${handWrite('MIXER', 614, 114, { size: 12.2, align: 'middle', wide: true, strokeWidth: 1.35, rotate: -1.2, seed: 123 })}
    ${handWrite('MODIFIERS', 822, 114, { size: 12.2, align: 'middle', wide: true, strokeWidth: 1.35, rotate: 1.0, seed: 124 })}
    ${handWrite('OUTPUT', 1018, 114, { size: 12.2, align: 'middle', wide: true, strokeWidth: 1.35, rotate: -1.4, seed: 125 })}

    <!-- Live signal buses & red overload feedback cable -->
    ${busSvg}
    ${overloadSvg}

    <!-- 1. CONTROLLERS -->
    ${knobSvg('tune', 142, 186, 23, s.tune, S88L10n.t('ui-model-d-tune-label'), C.out, 420)}
    ${knobSvg('glide', 216, 186, 23, s.glide, S88L10n.t('ui-model-d-glide-label'), C.mod, 430)}
    ${knobSvg('modMix', 179, 286, 23, s.modMix, S88L10n.t('ui-model-d-mod-mix-label'), C.mod, 440)}
    ${rockerSvg('oscMod', 140, 368, S88L10n.t('ui-model-d-osc-mod-label'), s.oscMod, '#e07a00', 450)}
    ${rockerSvg('filterMod', 218, 368, S88L10n.t('ui-model-d-flt-mod-label'), s.filterMod, '#e07a00', 455)}

    <!-- 2. OSCILLATOR BANK -->
    ${oscRows}
    ${rockerSvg('osc3Ctrl', 396, 404, S88L10n.t('ui-model-d-osc3-ctrl-label'), s.osc3Ctrl, '#e07a00', 590)}

    <!-- 3. MIXER -->
    ${mixEls}

    <!-- 4. MODIFIERS (Filter 24dB Ladder + Loudness ADS) -->
    <g class="md-filter-plot">
      <polygon fill="rgba(248,244,234,0.58)" points="714,124 928,123 929,165 713,166"/>
      <path class="md-thin" d="${freehandLineD(714, 124, 928, 123, 2.0, 710, 1)} ${freehandLineD(928, 123, 929, 165, 1.8, 711, 1)} ${freehandLineD(929, 165, 713, 166, 2.0, 712, 1)} ${freehandLineD(713, 166, 714, 124, 1.8, 713, 1)}"/>
      <path class="md-curve-live" data-curve="filter" d="M 714 160 L 928 160" stroke="${C.filter}"/>
    </g>
    ${knobSvg('cutoff', 742, 196, 18.5, s.cutoff, S88L10n.t('ui-model-d-cutoff-label'), C.filter, 720, { labelSize: 8.3, labelOffset: 12 })}
    ${knobSvg('emphasis', 822, 196, 18.5, s.emphasis, S88L10n.t('ui-model-d-emph-label'), C.filter, 730, { labelSize: 8.3, labelOffset: 12 })}
    ${knobSvg('contourAmt', 902, 196, 18.5, s.contourAmt, S88L10n.t('ui-model-d-cont-label'), C.filter, 740, { labelSize: 8.3, labelOffset: 12 })}
    ${rockerSvg('kbd1', 762, 244, S88L10n.t('ui-model-d-kbd-1-3-label'), s.kbd1, '#e07a00', 745)}
    ${rockerSvg('kbd2', 880, 244, S88L10n.t('ui-model-d-kbd-2-3-label'), s.kbd2, '#e07a00', 750)}
    <path class="md-curve-live" data-curve="filter-env" stroke="${C.filter}"/>
    ${knobSvg('fAtk', 742, 312, 14, s.fAtk, S88L10n.t('ui-model-d-f-atk-label'), C.filter, 755, { labelSize: 7.8, labelOffset: 11 })}
    ${knobSvg('fDec', 822, 312, 14, s.fDec, S88L10n.t('ui-model-d-f-dec-label'), C.filter, 765, { labelSize: 7.8, labelOffset: 11 })}
    ${knobSvg('fSus', 902, 312, 14, s.fSus, S88L10n.t('ui-model-d-f-sus-label'), C.filter, 775, { labelSize: 7.8, labelOffset: 11 })}

    <!-- Loudness contour live trace -->
    <g class="md-env-plot">
      <line class="md-thin" x1="716" y1="372" x2="926" y2="372" stroke-dasharray="3 3"/>
      <path class="md-curve-live" data-curve="env" d="M 716 372 L 740 348 L 830 360 L 926 372" stroke="${C.env}"/>
    </g>
    ${knobSvg('aAtk', 742, 398, 14, s.aAtk, S88L10n.t('ui-model-d-a-atk-label'), C.env, 785, { labelSize: 7.8, labelOffset: 11 })}
    ${knobSvg('aDec', 822, 398, 14, s.aDec, S88L10n.t('ui-model-d-a-dec-label'), C.env, 795, { labelSize: 7.8, labelOffset: 11 })}
    ${knobSvg('aSus', 902, 398, 14, s.aSus, S88L10n.t('ui-model-d-a-sus-label'), C.env, 805, { labelSize: 7.8, labelOffset: 11 })}

    <!-- 5. OUTPUT (Scope + VU + Volume + A-440) -->
    <g class="md-scope-win">
      <polygon fill="rgba(248,244,234,0.62)" points="964,132 1072,131 1073,192 963,193"/>
      <path class="md-thin" d="${freehandLineD(964, 132, 1072, 131, 1.8, 820, 1)} ${freehandLineD(1072, 131, 1073, 192, 1.8, 821, 1)} ${freehandLineD(1073, 192, 963, 193, 1.8, 822, 1)} ${freehandLineD(963, 193, 964, 132, 1.8, 823, 1)}"/>
      <line class="md-thin" x1="965" y1="162" x2="1071" y2="162" stroke-dasharray="2 3"/>
      <path class="md-curve-live" data-curve="scope" d="M 966 162 L 1070 162" stroke="${C.out}"/>
    </g>
    <g class="md-vu-win">
      <polygon fill="rgba(248,244,234,0.62)" points="964,208 1072,207 1073,262 963,263"/>
      <path class="md-thin" d="${freehandLineD(964, 208, 1072, 207, 1.8, 830, 1)} ${freehandLineD(1072, 207, 1073, 262, 1.8, 831, 1)} ${freehandLineD(1073, 262, 963, 263, 1.8, 832, 1)} ${freehandLineD(963, 263, 964, 208, 1.8, 833, 1)}"/>
      <path class="md-thin" d="M 976 244 Q 1018 220, 1060 244"/>
      <line data-vu-needle x1="1018" y1="258" x2="990" y2="224" stroke="#1a1611" stroke-width="2.1" stroke-linecap="round"/>
      ${handWrite('VU', 1018, 232, { size: 8.8, align: 'middle', strokeWidth: 0.9, opacity: 0.65, seed: 839 })}
    </g>
    ${knobSvg('volume', 1018, 314, 24, s.volume, S88L10n.t('ui-model-d-volume-label'), C.out, 850)}

    <!-- LOWER LEFT: GLIDE/DECAY + PITCH/MOD WHEELS -->
    ${rockerSvg('glideOn', 140, 516, S88L10n.t('ui-model-d-glide-label'), s.glideOn, '#1d6bff', 910)}
    ${rockerSvg('decayOn', 220, 516, S88L10n.t('ui-model-d-decay-label'), s.decayOn, '#1d6bff', 920)}
    ${wheelSvg('pitch', 140, S88L10n.t('ui-model-d-pitch-label'), s.pitchWheel, C.ext, 930)}
    ${wheelSvg('mod', 220, S88L10n.t('ui-model-d-mod-label'), s.modWheel, C.mod, 940)}

    <!-- LOWER RIGHT: 32-KEY PLAYABLE KEYBOARD -->
    ${buildKeyboardSvg()}
  </svg>`;
}

function renderControlsHtml(s) {
  const { PRESETS, COLORS } = DSP();
  const b = (act, name, on) => `<button type="button" class="p-btn${on ? ' active' : ''}" data-md-action="${act}">${name}</button>`;
  const presets = Object.values(PRESETS).map((p) =>
    `<option value="${esc(p.id)}"${s.preset === p.id ? ' selected' : ''}>${esc(p.label)}</option>`).join('');
  const inks = [['osc1', 'Osc 1'], ['osc2', 'Osc 2'], ['osc3', 'Osc 3'], ['ext', 'Overload'], ['filter', 'Ladder'], ['env', 'Envelopes'], ['mod', 'Mod']]
    .map(([k, name]) => `<span class="paper-dot"><i style="background:${COLORS[k]}"></i>${name}</span>`).join('');
  return `<div class="paper-bar">
      ${b('power', s.power ? msg('instrument-power-on') : msg('instrument-power-off'), s.power)}
      ${b('riff', s.riff ? msg('instrument-riff-on') : msg('instrument-riff'), s.riff)}
      ${b('hold', 'Hold', s.hold)}${b('oct-down', 'Octave −')}${b('oct-up', 'Octave +')}
      <select class="p-field" data-md-presets aria-label="Patch">${presets}</select>
      ${b('edit-spl', 'Script')}
    </div>
    <p class="paper-say"><span data-md-status>${esc(runtime.statusMsg)}</span></p>
    <div>${inks}</div>`;
}

function updateDomFromState() {
  if (!runtime.dom || !runtime.state) return;
  const s = runtime.state;
  const svg = runtime.dom.svg;
  svg.querySelectorAll('.md-knob').forEach((el) => {
    const id = el.dataset.knob;
    const cx = Number(el.dataset.cx), cy = Number(el.dataset.cy), r = Number(el.dataset.r);
    root.S88HwControls.updateKnobElement(el, getParam(s, id), word(id));
    const p = knobPtrCoords(cx, cy, r, getParam(s, id));
    const line = el.querySelector('[data-ptr]');
    if (line) {
      line.setAttribute('x1', f1(p.x1)); line.setAttribute('y1', f1(p.y1));
      line.setAttribute('x2', f1(p.x2)); line.setAttribute('y2', f1(p.y2));
    }
  });
  svg.querySelectorAll('[data-md-wave]').forEach(el => {
    const i = +el.dataset.mdWave;
    el.setAttribute('d', waveGlyph(s.osc[i].wave, 478, 137 + i * 86, 22, 10));
  });
  svg.querySelectorAll('.md-rocker').forEach((el) => {
    const id = el.dataset.rocker;
    const on = getRocker(s, id);
    el.classList.toggle('is-on', on);
    el.setAttribute('aria-checked', on ? 'true' : 'false');
    const bar = el.querySelector('[data-rbar]');
    if (bar) {
      const cy = Number(bar.getAttribute('y1'));
      const box = el.querySelector('.md-rocker-body').getBBox();
      const ny = on ? box.y + 7 : box.y + box.height - 7;
      if (Math.abs(cy - ny) > 0.5) {
        bar.setAttribute('y1', f1(ny)); bar.setAttribute('y2', f1(ny));
      }
    }
  });
  svg.querySelectorAll('.md-wheel').forEach((el) => {
    const id = el.dataset.wheel;
    const y0 = Number(el.dataset.y0), h = Number(el.dataset.h);
    const norm = id === 'pitch' ? s.pitchWheel : s.modWheel;
    const ribY = y0 + (1 - norm) * (h - 14) + 7;
    const rib = el.querySelector('[data-wrib]');
    if (rib) { rib.setAttribute('y1', f1(ribY)); rib.setAttribute('y2', f1(ribY)); }
  });
  const st = runtime.box && runtime.box.querySelector('[data-md-status]');
  if (st) st.textContent = runtime.statusMsg;
  runtime.dom.draw?.();
  if (runtime.audio) runtime.audio.sync(s);
}

function renderLiveFrame() {
  if (!runtime.dom || !runtime.state || !runtime.rt) return;
  const s = runtime.state;
  const rt = runtime.rt;
  const svg = runtime.dom.svg;
  const pwr = s.power ? 1 : 0;

  // Live buses
  const busMap = {
    osc1: rt.oscLevels[0],
    osc2: rt.oscLevels[1],
    osc3: rt.oscLevels[2],
    ext: rt.extLevel,
    mixToFilt: Math.min(1, (rt.oscLevels[0] + rt.oscLevels[1] + rt.oscLevels[2]) * 0.45),
    modToOsc: s.oscMod ? rt.modLevel : 0,
    modToFilt: s.filterMod ? rt.modLevel : 0,
    filtToOut: rt.vu,
  };
  svg.querySelectorAll('[data-bus]').forEach((el) => {
    const v = busMap[el.dataset.bus] || 0;
    el.style.opacity = (pwr * Math.min(0.95, v * 1.15)).toFixed(2);
  });

  // Knob halos
  svg.querySelectorAll('[data-glow]').forEach((el) => {
    const id = el.dataset.glow;
    let lvl = 0;
    if (id.startsWith('osc.0')) lvl = rt.oscLevels[0];
    else if (id.startsWith('osc.1')) lvl = rt.oscLevels[1];
    else if (id.startsWith('osc.2')) lvl = rt.oscLevels[2];
    else if (id === 'mix.ext') lvl = rt.extLevel;
    else if (id === 'volume') lvl = rt.vu;
    else if (id === 'cutoff' || id === 'emphasis' || id === 'contourAmt') lvl = rt.on ? 0.6 : 0;
    else if (id.startsWith('a')) lvl = rt.on ? 0.6 : 0;
    else if (id === 'modMix') lvl = rt.modLevel;
    el.style.opacity = (pwr * Math.min(0.85, lvl * 0.9)).toFixed(2);
  });

  // Live output scope
  const scEl = svg.querySelector('[data-curve="scope"]');
  if (scEl) {
    const buf = rt.scope;
    const d = Array.from(buf, (v, i) => `${i === 0 ? 'M' : 'L'} ${f1(966 + (i / (buf.length - 1)) * 104)} ${f1(162 - Math.max(-1, Math.min(1, v)) * 24)}`).join(' ');
    scEl.setAttribute('d', d);
    scEl.style.opacity = (0.35 + pwr * 0.65).toFixed(2);
  }

  // Pivoting VU needle
  const needle = svg.querySelector('[data-vu-needle]');
  if (needle) {
    const angDeg = -42 + Math.min(1.05, rt.vu) * 84;
    const rad = (angDeg - 90) * Math.PI / 180;
    needle.setAttribute('x2', f1(1018 + Math.cos(rad) * 44));
    needle.setAttribute('y2', f1(258 + Math.sin(rad) * 44));
    needle.setAttribute('stroke', s.power ? '#c82e18' : '#1a1611');
  }

  // Wheel glows
  const pGlow = svg.querySelector('[data-wglow="pitch"]');
  if (pGlow) pGlow.style.opacity = (pwr * Math.abs(s.pitchWheel - 0.5) * 1.8).toFixed(2);
  const mGlow = svg.querySelector('[data-wglow="mod"]');
  if (mGlow) mGlow.style.opacity = (pwr * rt.modLevel * 1.1).toFixed(2);

  // Active keyboard wash
  svg.querySelectorAll('[data-midi]').forEach((el) => {
    const m = Number(el.dataset.midi);
    const down = s.power && ((rt.gate && rt.activeMidi === m) || rt.manualKeys.includes(m));
    el.classList.toggle('is-down', down);
  });
}

function notePress(midi) {
  const s = runtime.state, rt = runtime.rt;
  if (!s) return;
  if (!s.power) {
    s.power = true;
    updateControlButtons();
    ensureSplMounted();
  }
  if (!rt.manualKeys.includes(midi)) rt.manualKeys.push(midi);
  rt.activeMidi = midi;
  rt.gate = true;
  if (runtime.splReady && runtime.spl) runtime.spl.noteOn(midi, 108);
  else if (runtime.audio) runtime.audio.noteOn(midi, s);
}

function noteRelease(midi) {
  const s = runtime.state, rt = runtime.rt;
  if (!s) return;
  rt.manualKeys = rt.manualKeys.filter((m) => m !== midi);
  if (rt.manualKeys.length > 0) {
    const top = rt.manualKeys[rt.manualKeys.length - 1];
    rt.activeMidi = top;
    if (runtime.splReady && runtime.spl) runtime.spl.noteOn(top, 108);
    else if (runtime.audio) runtime.audio.noteOn(top, s);
  } else if (!s.hold) {
    rt.gate = false;
    if (runtime.splReady && runtime.spl) runtime.spl.noteOff(midi);
    else if (runtime.audio) runtime.audio.noteOff(midi, s);
  }
}

function updateControlButtons() {
  if (!runtime.box || !runtime.state) return;
  const s = runtime.state;
  const pwr = runtime.box.querySelector('[data-md-action="power"]');
  if (pwr) { pwr.classList.toggle('active', s.power); pwr.textContent = s.power ? msg('instrument-power-on') : msg('instrument-power-off'); }
  const riff = runtime.box.querySelector('[data-md-action="riff"]');
  if (riff) { riff.classList.toggle('active', s.riff); riff.textContent = s.riff ? msg('instrument-riff-on') : msg('instrument-riff'); }
  const hold = runtime.box.querySelector('[data-md-action="hold"]');
  if (hold) hold.classList.toggle('active', s.hold);
  const patches = runtime.box.querySelector('[data-md-presets]');
  if (patches) patches.value = s.preset;
}

function rerenderSvg() {
  if (!runtime.box || !runtime.state) return;
  const sheet = runtime.box.querySelector('.md-sheet');
  if (!sheet) return;
  sheet.innerHTML = buildSchematicSvg(runtime.state);
  runtime.dom = { svg: sheet.querySelector('.md-svg') };
  bindSvgEvents(runtime.dom.svg);
  renderLiveFrame();
}

// Keep the drawing's settings even before Power has put a rack on a track.
// Record the knob and the sounding parameter together, including on undo.
function turn(values) {
  const s = runtime.state;
  const changed = Object.keys(values).filter(k => values[k] !== getParam(s, k));
  if (!changed.length) return;
  for (const id of changed) setParam(s, id, values[id]);
  const song = root.S88?.song;
  if (song && root.S88App?.editBy) {
    const knobs = { ...song.labs?.modelD };
    for (const id of changed) knobs[id] = getParam(s, id);
    const ops = root.S88LabStore.opsTo('modelD', knobs);
    const t = onTrack();
    if (t >= 0) {
      const H = root.S88Hosts, params = H.panelParams(song, t);
      let next = song;
      for (const id of changed) {
        const [node, value] = setting(id, s);
        const p = params.find(q => q.node.endsWith('.' + node));
        if (!p) continue;
        const edit = H.setOps(next, t, p.key, value * p.scale);
        ops.push(...edit.ops);
        next = root.S88Ops.applyAll(next, edit.ops);
      }
    }
    root.S88App.editBy(ops, msg('plot-model-d'), 'model-d ' + changed.join());
  }
  updateDomFromState();
}

function word(id) {
  const [node, v] = setting(id, runtime.state);
  if (id === 'cutoff') return root.S88HwControls.formatValue(v, { unit: 'Hz' });
  if (/Atk|Dec/.test(id)) return root.S88HwControls.formatValue(v * 1000, { unit: 'ms' });
  if (node.startsWith('i_wave')) return DSP().WAVES[v];
  if (node.startsWith('i_range')) return DSP().RANGES[v];
  return Math.round(getParam(runtime.state, id) * 100) + '%';
}

function bindKnobs(svg) {
  const HW = root.S88HwControls;
  runtime.dom.draw = HW.curves(svg, [
    { path: svg.querySelector('[data-curve="filter"]'), box: [716, 129, 210, 33], keys: ['cutoff', 'emphasis'] },
    { path: svg.querySelector('[data-curve="filter-env"]'), box: [716, 272, 210, 20], keys: ['fAtk', 'fDec', 'fSus'] },
    { path: svg.querySelector('[data-curve="env"]'), box: [716, 348, 210, 24], keys: ['aAtk', 'aDec', 'aSus'] },
  ], id => getParam(runtime.state, id), turn, word);
  for (const el of svg.querySelectorAll('.md-knob')) {
    const id = el.dataset.knob, steps = Number(el.dataset.steps);
    if (id.startsWith('osc.')) {
      el.setAttribute('aria-label', msg('plot-oscillator', {
        n: +id.split('.')[1] + 1, control: el.getAttribute('aria-label'),
      }));
    }
    if (steps) el.dataset.hwCycle = '1';
    Object.assign(el.dataset, { hwMin: 0, hwMax: 1, hwStep: steps ? .2 : .001,
      hwNotches: steps || 0, hwDef: getParam(runtime.state, id) });
    HW.updateKnobElement(el, getParam(runtime.state, id), word(id));
    HW.bindControl(el, (_, value) => {
      turn({ [id]: value });
      return word(id);
    });
  }
}

function bindSvgEvents(svg) {
  if (!svg) return;

  bindKnobs(svg);

  // Rocker switches
  svg.querySelectorAll('.md-rocker').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const id = el.dataset.rocker;
      toggleRocker(runtime.state, id);
      syncSingleWalnutParam(id, runtime.state);
      runtime.statusMsg = `Toggled ${id} -> ${getRocker(runtime.state, id) ? 'ON' : 'OFF'}`;
      updateDomFromState();
    });
  });

  // Pitch & Mod wheels
  svg.querySelectorAll('.md-wheel').forEach((el) => {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const id = el.dataset.wheel;
      const startY = e.clientY;
      const startVal = id === 'pitch' ? runtime.state.pitchWheel : runtime.state.modWheel;
      el.setPointerCapture(e.pointerId);
      const onMove = (ev) => {
        const next = Math.max(0, Math.min(1, startVal + (startY - ev.clientY) / 100));
        if (id === 'pitch') runtime.state.pitchWheel = next;
        else runtime.state.modWheel = next;
        syncSingleWalnutParam(id, runtime.state);
        updateDomFromState();
      };
      const onUp = () => {
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerup', onUp);
        if (id === 'pitch') {
          runtime.state.pitchWheel = 0.5; // classic spring return
          syncSingleWalnutParam('pitch', runtime.state);
          updateDomFromState();
        }
      };
      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerup', onUp);
    });
  });

  // Playable 32-key keyboard (press + drag glissando)
  svg.querySelectorAll('[data-midi]').forEach((el) => {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const midi = Number(el.dataset.midi);
      runtime.activePointerKey = midi;
      notePress(midi);
      runtime.statusMsg = `Note ${midi}. Drag across the keys, or use A to K.`;
      const st = runtime.box && runtime.box.querySelector('[data-md-status]');
      if (st) st.textContent = runtime.statusMsg;
    });
    el.addEventListener('pointerenter', () => {
      if (runtime.activePointerKey == null) return;
      const midi = Number(el.dataset.midi);
      if (midi !== runtime.activePointerKey) {
        noteRelease(runtime.activePointerKey);
        runtime.activePointerKey = midi;
        notePress(midi);
      }
    });
    el.addEventListener('pointerup', () => {
      if (runtime.activePointerKey != null) {
        noteRelease(runtime.activePointerKey);
        runtime.activePointerKey = null;
      }
    });
  });
}

function bindControlEvents(box) {
  box.addEventListener('click', (e) => {
    const act = e.target.closest('[data-md-action]');
    if (act) {
      const id = act.dataset.mdAction;
      if (id === 'power') {
        runtime.state.power = !runtime.state.power;
        if (runtime.state.power) {
          ensureSplMounted().then((ok) => {
            if (!ok && runtime.audio) { runtime.audio.ensure(); runtime.audio.sync(runtime.state); }
          });
        } else {
          runtime.statusMsg = 'Off.';
          if (runtime.spl) runtime.spl.allOff();
          if (runtime.audio) runtime.audio.stop();
        }
      } else if (id === 'edit-spl') {
        if (runtime.spl) runtime.spl.openSource();
        return;
      } else if (id === 'riff') {
        runtime.state.riff = !runtime.state.riff;
        runtime.rt.riffTimer = 0;
        runtime.statusMsg = runtime.state.riff ? 'The riff is playing.' : 'The riff has stopped. Play the keys.';
      } else if (id === 'hold') {
        runtime.state.hold = !runtime.state.hold;
        runtime.statusMsg = runtime.state.hold ? 'The note is held.' : 'The note is let go.';
        if (!runtime.state.hold && !runtime.rt.manualKeys.length && runtime.audio) {
          runtime.audio.noteOff(runtime.rt.activeMidi, runtime.state);
        }
      } else if (id === 'oct-down') {
        runtime.state.octave = Math.max(-1, runtime.state.octave - 1);
        runtime.statusMsg = `Octave ${runtime.state.octave >= 0 ? '+' : ''}${runtime.state.octave}`;
      } else if (id === 'oct-up') {
        runtime.state.octave = Math.min(1, runtime.state.octave + 1);
        runtime.statusMsg = `Octave ${runtime.state.octave >= 0 ? '+' : ''}${runtime.state.octave}`;
      }
      updateControlButtons();
      updateDomFromState();
    }
  });
  box.addEventListener('change', (e) => {
    if (e.target.matches('[data-md-presets]')) {
      const pid = e.target.value;
      const mark = root.S88Doc?.mark?.();
      DSP().applyPreset(runtime.state, pid);
      if (root.S88App?.editBy) {
        const knobs = {};
        for (const el of runtime.dom.svg.querySelectorAll('.md-knob')) {
          knobs[el.dataset.knob] = getParam(runtime.state, el.dataset.knob);
        }
        root.S88App.editBy(root.S88LabStore.opsTo('modelD', knobs), msg('plot-model-d'));
      }
      runtime.rt.riffIdx = 0;
      runtime.rt.riffTimer = 0;
      runtime.statusMsg = DSP().PRESETS[pid].about;
      if (runtime.splReady && runtime.spl) runtime.spl.setParamsBatch(walnutParamEntries(runtime.state));
      root.S88Doc?.gather?.(mark);
      updateControlButtons();
      rerenderSvg();
      updateDomFromState();
    }
  });
}

const onTrack = () => { const at = runtime.splReady && runtime.spl && runtime.spl.info(); return at ? at.track : -1; };
/** what is heard of it, for its lights: its track's level, voices and wave from the engine, or its own small sound where there is none */
function listen(secs) {
  const T = root.S88True, t = onTrack(); let on, wave = null, level;
  if (t >= 0) { on = !!T.sounds(t); level = T.loud(runtime.level.rms()); wave = on ? runtime.wave.samples() : null; }
  else { wave = runtime.audio ? runtime.audio.readScope() : null; const loud = T.rms(wave); on = loud > 0.0005; level = T.loud(loud); }
  DSP().readings(runtime.state, runtime.rt, on, T.still() ? runtime.needle.at(level) : runtime.needle.to(level, secs), wave);
}

function tick(ts) {
  if (!runtime.box || !runtime.state) return;
  runtime.raf = root.requestAnimationFrame(tick);
  const dt = runtime.lastTs ? Math.min(0.08, (ts - runtime.lastTs) / 1000) : 0.016;
  runtime.lastTs = ts;
  DSP().stepTick(runtime.state, runtime.rt, dt);
  if (runtime.state.power) {
    if (runtime.splReady && runtime.spl) {
      if (runtime.rt.pendingNoteOn != null) runtime.spl.noteOn(runtime.rt.pendingNoteOn, 108);
      if (runtime.rt.pendingNoteOff != null) runtime.spl.noteOff(runtime.rt.pendingNoteOff);
    } else if (runtime.audio) {
      if (runtime.rt.pendingNoteOn != null) runtime.audio.noteOn(runtime.rt.pendingNoteOn, runtime.state);
      if (runtime.rt.pendingNoteOff != null) runtime.audio.noteOff(runtime.rt.pendingNoteOff, runtime.state);
    }
  }
  const secs = runtime.pace.due(ts);
  if (secs) { listen(secs); renderLiveFrame(); }
}

const KEY_MAP = { a: 48, w: 49, s: 50, e: 51, d: 52, f: 53, t: 54, g: 55, y: 56, h: 57, u: 58, j: 59, k: 60, o: 61, l: 62, p: 63 };

function mount(container, host) {
  stop();
  runtime.box = container;
  runtime.host = host || null;
  if (!runtime.state) runtime.state = DSP().createState('lucky');
  const defaults = DSP().createState('lucky');
  const restore = () => {
    const values = root.S88?.song?.labs?.modelD;
    for (const el of runtime.dom.svg.querySelectorAll('.md-knob')) {
      const k = el.dataset.knob;
      setParam(runtime.state, k, values?.[k] ?? getParam(defaults, k));
    }
    updateDomFromState();
  };
  runtime.follow = (why, ops = []) => {
    if (why !== 'undo' && why !== 'redo') return;
    if (ops.some(op => op.path?.[0] === 'labs' && (!op.path[1] || op.path[1] === 'modelD'))) restore();
  };
  root.S88Doc?.listeners.push(runtime.follow);
  runtime.rt = DSP().createRuntime();
  runtime.audio = DSP().createWebAudioEngine();
  runtime.splReady = false;
  runtime.spl = SK() && SK().createSplHost
    ? SK().createSplHost({ rackPath: 'spl/racks/model-d.spl', track: 1, title: S88L10n.t('ui-model-d-model-d-title'), host: runtime.host })
    : null;

  container.innerHTML = `<div class="paper">${renderControlsHtml(runtime.state)}<div class="md-sheet">${buildSchematicSvg(runtime.state)}</div></div>`;
  runtime.dom = { svg: container.querySelector('.md-svg') };
  if (root.S88?.song?.labs?.modelD) restore();
  bindSvgEvents(runtime.dom.svg);
  bindControlEvents(container);

  const onWinUp = () => {
    if (runtime.activePointerKey != null) {
      noteRelease(runtime.activePointerKey);
      runtime.activePointerKey = null;
    }
  };
  root.addEventListener('pointerup', onWinUp);
  runtime.pointerUpHandler = onWinUp;

  runtime.keyHandler = (e) => {
    if (e.metaKey || e.ctrlKey || e.repeat || /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) return;
    const k = e.key.toLowerCase();
    if (k === 'z') { runtime.state.octave = Math.max(-1, runtime.state.octave - 1); return; }
    if (k === 'x') { runtime.state.octave = Math.min(1, runtime.state.octave + 1); return; }
    if (KEY_MAP[k] != null) notePress(KEY_MAP[k] + runtime.state.octave * 12);
  };
  runtime.keyUpHandler = (e) => {
    const k = e.key.toLowerCase();
    if (KEY_MAP[k] != null) noteRelease(KEY_MAP[k] + runtime.state.octave * 12);
  };
  root.addEventListener('keydown', runtime.keyHandler);
  root.addEventListener('keyup', runtime.keyUpHandler);

  runtime.lastTs = 0; const T = root.S88True;
  runtime.pace = T.pace(container); runtime.needle = T.needle(); { const own = () => { const t = onTrack(); return t >= 0 && T.sounds(t) ? { t } : null; }; runtime.level = T.level(own); runtime.wave = T.wave(own); }
  runtime.raf = root.requestAnimationFrame(tick);
  updateDomFromState();
}

function stop() {
  const list = root.S88Doc?.listeners;
  const i = list?.indexOf(runtime.follow);
  if (i >= 0) list.splice(i, 1);
  if (runtime.raf) { root.cancelAnimationFrame(runtime.raf); runtime.raf = 0; }
  if (runtime.keyHandler) { root.removeEventListener('keydown', runtime.keyHandler); runtime.keyHandler = null; }
  if (runtime.keyUpHandler) { root.removeEventListener('keyup', runtime.keyUpHandler); runtime.keyUpHandler = null; }
  if (runtime.pointerUpHandler) { root.removeEventListener('pointerup', runtime.pointerUpHandler); runtime.pointerUpHandler = null; }
  if (runtime.audio) { runtime.audio.stop(); runtime.audio = null; }
  if (runtime.level) { runtime.level.stop(); runtime.wave.stop(); runtime.level = runtime.wave = null; }
  if (runtime.spl) { runtime.spl.dispose(); runtime.spl = null; runtime.splReady = false; }
  runtime.box = null;
  runtime.dom = null;
}

root.S88ModelD = { mount, stop, runtime, setParam, toggleRocker, draw: buildSchematicSvg, sync: syncSingleWalnutParam, entries: walnutParamEntries };
})(typeof window !== 'undefined' ? window : globalThis);
