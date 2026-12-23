// STELLATE Modeled Instrument VST/AU Faceplate Controller
// Works natively inside JUCE WKWebView (via window.__JUCE__) and standalone in
// a browser (with gentle Web Audio preview fallback for UI inspection/audition).
(function (root) {
'use strict';

const isNative = () => !!(root.__JUCE__ && root.__JUCE__.backend);
const _juceCalls = new Map();
let _juceNextId = 2e9;
let _juceBound = false;
function callNative(cmd, ...args) {
  if (!isNative()) return Promise.resolve(null);
  const backend = root.__JUCE__.backend;
  if (!_juceBound) {
    _juceBound = true;
    backend.addEventListener('__juce__complete', ({ promiseId, result }) => {
      const done = _juceCalls.get(promiseId);
      if (done) { _juceCalls.delete(promiseId); done(result); }
    });
  }
  return new Promise((resolve) => {
    const id = _juceNextId++;
    _juceCalls.set(id, resolve);
    backend.emitEvent('__juce__invoke', { name: 's88', params: [cmd, ...args], resultId: id });
  });
}

const MODEL_META = {
  PIANO:  { code: 'PN', name: 'STELLATE PIANO',   accent: '#D9381E', pLabels: ['TONE', 'DAMP', 'HAMMER', 'SYMPATHY'], desc: 'Coupled inharmonic strings, hammer felt & duplex soundboard' },
  GUITAR: { code: 'GT', name: 'STELLATE GUITAR',  accent: '#0B9E68', pLabels: ['TONE', 'DAMP', 'PLUCK',  'BODY'],     desc: '6-string waveguide body, pluck position & acoustic chamber' },
  PHYS:   { code: 'ST', name: 'STELLATE STRINGS', accent: '#7B2CBF', pLabels: ['TONE', 'DAMP', 'BOW',    'ROSIN'],    desc: 'Stick-slip rosin bow model, string coupling & woody resonance' },
  BRASS:  { code: 'BR', name: 'STELLATE BRASS',   accent: '#D98A00', pLabels: ['TONE', 'MUTE', 'LIP',    'BREATH'],   desc: 'Lip-valve bore waveguide, bell flare & brassy shockwave' },
  WIND:   { code: 'WN', name: 'STELLATE WINDS',   accent: '#008FA8', pLabels: ['TONE', 'DAMP', 'CHIFF',  'BREATH'],   desc: 'Air-jet/reed bore excitation, breath noise & tone holes' },
  STRUCK: { code: 'SK', name: 'STELLATE STRUCK',  accent: '#B8338A', pLabels: ['TONE', 'DAMP', 'MALLET', 'BELL'],     desc: 'Hammer-struck tines, reeds, bars & metallic overtone rings' },
};

const WHITE_NOTES = [48, 50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67, 69, 71, 72];
const BLACK_NOTES = [
  { midi: 49, leftPct: 4.5 }, { midi: 51, leftPct: 11.2 },
  { midi: 54, leftPct: 24.5 }, { midi: 56, leftPct: 31.2 }, { midi: 58, leftPct: 37.9 },
  { midi: 61, leftPct: 51.2 }, { midi: 63, leftPct: 57.9 },
  { midi: 66, leftPct: 71.2 }, { midi: 68, leftPct: 77.9 }, { midi: 70, leftPct: 84.6 },
];

const state = {
  opType: 'PIANO',
  pluginName: 'STELLATE PIANO',
  presets: [],
  presetIdx: 0,
  params: [0.68, 0.42, 0.56, 0.38, 0.04, 0.42, 0.72, 0.34, 0.14, 0.36, 0.52, 0.78],
  octave: 0,
  vu: 0,
};

function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function modelSvg(opType, accent) {
  if (opType === 'PIANO') {
    const strs = Array.from({ length: 14 }, (_, i) =>
      `<line x1="${18 + i * 16}" y1="10" x2="${18 + i * 16}" y2="${56 - i * 2.2}" stroke="${i % 4 === 0 ? accent : '#141311'}" stroke-width="${i % 4 === 0 ? '1.6' : '1'}"/>`
    ).join('');
    return `<svg class="mp-viz-svg" viewBox="0 0 260 66" aria-hidden="true">
      <path d="M 10 10 L 246 10 Q 250 38, 226 48 Q 140 52, 10 60 Z" fill="none" stroke="#141311" stroke-width="1.4"/>
      ${strs}
      <line x1="10" y1="42" x2="220" y2="28" stroke="${accent}" stroke-width="1.8" stroke-dasharray="4 3"/>
    </svg>`;
  }
  if (opType === 'GUITAR') {
    return `<svg class="mp-viz-svg" viewBox="0 0 260 66" aria-hidden="true">
      <circle cx="110" cy="33" r="22" fill="none" stroke="#141311" stroke-width="1.4"/>
      <circle cx="110" cy="33" r="14" fill="none" stroke="${accent}" stroke-width="1.4"/>
      ${[18,24,30,36,42,48].map((y, i) => `<line x1="10" y1="${y}" x2="250" y2="${y}" stroke="${i === 2 ? accent : '#141311'}" stroke-width="${0.7 + i * 0.16}"/>`).join('')}
      <rect x="202" y="14" width="6" height="38" fill="#141311"/>
    </svg>`;
  }
  if (opType === 'PHYS') {
    return `<svg class="mp-viz-svg" viewBox="0 0 260 66" aria-hidden="true">
      <path d="M 16 33 Q 68 8, 128 33 T 244 33" fill="none" stroke="${accent}" stroke-width="2"/>
      <path d="M 16 33 Q 68 58, 128 33 T 244 33" fill="none" stroke="#141311" stroke-width="1" opacity="0.6"/>
      <line x1="88" y1="6" x2="104" y2="60" stroke="#141311" stroke-width="2.2"/>
    </svg>`;
  }
  if (opType === 'BRASS') {
    return `<svg class="mp-viz-svg" viewBox="0 0 260 66" aria-hidden="true">
      <path d="M 14 29 L 178 29 Q 222 28, 244 8 L 244 58 Q 222 38, 178 37 L 14 37 Z" fill="none" stroke="#141311" stroke-width="1.4"/>
      <line x1="82" y1="18" x2="82" y2="48" stroke="${accent}" stroke-width="2"/>
      <line x1="104" y1="18" x2="104" y2="48" stroke="${accent}" stroke-width="2"/>
      <line x1="126" y1="18" x2="126" y2="48" stroke="${accent}" stroke-width="2"/>
    </svg>`;
  }
  if (opType === 'WIND') {
    return `<svg class="mp-viz-svg" viewBox="0 0 260 66" aria-hidden="true">
      <rect x="16" y="25" width="228" height="16" fill="none" stroke="#141311" stroke-width="1.4"/>
      ${[76,104,132,160,188,216].map((x, i) => `<circle cx="${x}" cy="33" r="4" fill="${i < 3 ? accent : 'none'}" stroke="#141311" stroke-width="1.2"/>`).join('')}
      <line x1="42" y1="20" x2="42" y2="46" stroke="${accent}" stroke-width="2"/>
    </svg>`;
  }
  return `<svg class="mp-viz-svg" viewBox="0 0 260 66" aria-hidden="true">
    ${Array.from({ length: 10 }, (_, i) => `<rect x="${18 + i * 23}" y="${10 + i * 2}" width="15" height="${46 - i * 3}" fill="${i % 3 === 0 ? accent : 'none'}" stroke="#141311" stroke-width="1.3"/>`).join('')}
  </svg>`;
}

function renderKnob(idx, label, accent) {
  const val = state.params[idx] ?? 0.5;
  const pct = Math.round(val * 100) + '%';
  if (root.S88HwControls && root.S88HwControls.renderKnobHtml) {
    return root.S88HwControls.renderKnobHtml({
      skin: 'master',
      size: 'md',
      min: 0,
      max: 100,
      step: 1,
      value: Math.round(val * 100),
      def: 50,
      label,
      valueText: pct,
      accent,
      attrs: { 'data-mp-param': String(idx) },
    });
  }
  return `<div>${esc(label)}: ${pct}</div>`;
}

// Lightweight Web Audio fallback for standalone browser audition
let webCtx = null;
function playBrowserNote(midi) {
  const AC = root.AudioContext || root.webkitAudioContext;
  if (!AC) return;
  if (!webCtx) webCtx = new AC();
  if (webCtx.state === 'suspended') webCtx.resume().catch(() => {});
  const t = webCtx.currentTime;
  const hz = 440 * Math.pow(2, (midi - 69) / 12);
  const osc = webCtx.createOscillator();
  const filt = webCtx.createBiquadFilter();
  const g = webCtx.createGain();
  osc.type = state.opType === 'BRASS' ? 'sawtooth' : (state.opType === 'GUITAR' ? 'triangle' : 'sine');
  osc.frequency.setValueAtTime(hz, t);
  filt.type = 'lowpass';
  filt.frequency.setValueAtTime(300 + state.params[0] * 4800, t);
  g.gain.setValueAtTime(0.001, t);
  g.gain.linearRampToValueAtTime(0.18 * state.params[11], t + 0.008 + state.params[4] * 0.25);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.35 + state.params[5] * 1.4);
  osc.connect(filt); filt.connect(g); g.connect(webCtx.destination);
  osc.start(t); osc.stop(t + 1.9);
  state.vu = 0.72;
}

function render() {
  const meta = MODEL_META[state.opType] || MODEL_META.PIANO;
  root.document.documentElement.style.setProperty('--mp-accent', meta.accent);
  const presetOpts = (state.presets.length ? state.presets : [{ name: 'Default Model' }]).map((p, i) =>
    `<option value="${i}"${i === state.presetIdx ? ' selected' : ''}>${esc(p.name)}</option>`
  ).join('');
  const curName = (state.presets[state.presetIdx] && state.presets[state.presetIdx].name) || 'Default Model';

  const el = root.document.getElementById('mp-root');
  if (!el) return;
  el.innerHTML = `
    <div class="mp-hdr">
      <div class="mp-brand">
        <div class="mp-mark">${esc(meta.code)}</div>
        <span class="mp-title">${esc(state.pluginName || meta.name)}</span>
        <span class="mp-badge">PHYSICAL MODEL</span>
      </div>
      <div class="mp-presets">
        <button type="button" class="mp-btn" data-mp-act="prev" title="Previous preset">◀</button>
        <select class="mp-sel" data-mp-preset="1" aria-label="Preset">${presetOpts}</select>
        <button type="button" class="mp-btn" data-mp-act="next" title="Next preset">▶</button>
      </div>
    </div>
    <div class="mp-viz-row">
      <div class="mp-viz-card">
        <div class="mp-viz-meta">
          <span class="mp-viz-k">ACTIVE PATCH · ${esc(state.opType)}</span>
          <span class="mp-viz-name">${esc(curName)}</span>
          <span class="mp-viz-k">${esc(meta.desc)}</span>
        </div>
        ${modelSvg(state.opType, meta.accent)}
      </div>
      <div class="mp-vu-card">
        <span class="mp-viz-k">OUTPUT</span>
        <div class="mp-vu-bar-wrap"><div class="mp-vu-bar" data-mp-vu="1"></div></div>
        <span class="mp-vu-val" data-mp-vu-txt="1">-∞ dB</span>
      </div>
    </div>
    <div class="mp-deck">
      <section class="mp-mod">
        <div class="mp-mod-hdr"><span>1 · EXCITER &amp; BODY</span><span>${esc(state.opType)}</span></div>
        <div class="mp-knobs">
          ${renderKnob(0, meta.pLabels[0], meta.accent)}
          ${renderKnob(1, meta.pLabels[1], meta.accent)}
          ${renderKnob(2, meta.pLabels[2], meta.accent)}
          ${renderKnob(3, meta.pLabels[3], meta.accent)}
        </div>
      </section>
      <section class="mp-mod">
        <div class="mp-mod-hdr"><span>2 · ENVELOPE</span><span>ADSR</span></div>
        <div class="mp-knobs">
          ${renderKnob(4, 'ATTACK', meta.accent)}
          ${renderKnob(5, 'DECAY', meta.accent)}
          ${renderKnob(6, 'SUSTAIN', meta.accent)}
          ${renderKnob(7, 'RELEASE', meta.accent)}
        </div>
      </section>
      <section class="mp-mod">
        <div class="mp-mod-hdr"><span>3 · SPACE &amp; OUTPUT</span><span>STEREO</span></div>
        <div class="mp-knobs">
          ${renderKnob(8, 'DRIVE', meta.accent)}
          ${renderKnob(9, 'SPACE', meta.accent)}
          ${renderKnob(10, 'WIDTH', meta.accent)}
          ${renderKnob(11, 'LEVEL', meta.accent)}
        </div>
      </section>
    </div>
    <div class="mp-kbd-wrap">
      <div class="mp-kbd-bar">
        <span>KEYBOARD (C${3 + state.octave}–C${5 + state.octave}) · KEYS A–K</span>
        <div>
          <button type="button" class="mp-btn" data-mp-act="oct-dn">OCT −</button>
          <button type="button" class="mp-btn" data-mp-act="oct-up">OCT +</button>
        </div>
      </div>
      <div class="mp-kbd" data-mp-kbd="1">
        ${WHITE_NOTES.map(m => `<button type="button" class="mp-key-w" data-mp-midi="${m + state.octave * 12}" aria-label="Note ${m + state.octave * 12}"></button>`).join('')}
        ${BLACK_NOTES.map(k => `<button type="button" class="mp-key-b" style="left:${k.leftPct}%" data-mp-midi="${k.midi + state.octave * 12}" aria-label="Note ${k.midi + state.octave * 12}"></button>`).join('')}
      </div>
    </div>`;

  if (root.S88HwControls && root.S88HwControls.bindControls) {
    root.S88HwControls.bindControls(el, (knobEl, val) => {
      const idx = Number(knobEl.getAttribute('data-mp-param'));
      const norm = Math.max(0, Math.min(1, val / 100));
      state.params[idx] = norm;
      callNative('setParam', idx, norm);
      return Math.round(norm * 100) + '%';
    });
  }

  el.querySelectorAll('[data-mp-act]').forEach(btn => btn.addEventListener('click', () => {
    const a = btn.getAttribute('data-mp-act');
    if (a === 'prev' && state.presets.length) {
      state.presetIdx = (state.presetIdx - 1 + state.presets.length) % state.presets.length;
      loadSelectedPreset();
    } else if (a === 'next' && state.presets.length) {
      state.presetIdx = (state.presetIdx + 1) % state.presets.length;
      loadSelectedPreset();
    } else if (a === 'oct-dn') { state.octave = Math.max(-2, state.octave - 1); render(); }
    else if (a === 'oct-up') { state.octave = Math.min(2, state.octave + 1); render(); }
  }));

  const sel = el.querySelector('[data-mp-preset]');
  if (sel) sel.addEventListener('change', () => {
    state.presetIdx = Number(sel.value) | 0;
    loadSelectedPreset();
  });

  el.querySelectorAll('[data-mp-midi]').forEach(k => {
    const midi = Number(k.getAttribute('data-mp-midi'));
    k.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      k.classList.add('is-down');
      if (isNative()) callNative('noteOn', midi, 102);
      else playBrowserNote(midi);
    });
    const up = () => {
      if (!k.classList.contains('is-down')) return;
      k.classList.remove('is-down');
      if (isNative()) callNative('noteOff', midi);
    };
    k.addEventListener('pointerup', up);
    k.addEventListener('pointerleave', up);
  });
}

function loadSelectedPreset() {
  const p = state.presets[state.presetIdx];
  if (p) callNative('loadPreset', p.name);
  render();
}

function pollVu() {
  const bar = root.document.querySelector('[data-mp-vu]');
  const txt = root.document.querySelector('[data-mp-vu-txt]');
  if (isNative()) {
    callNative('getVu').then(v => {
      const lv = Math.max(0, Math.min(1, Number(v || 0)));
      if (bar) bar.style.width = Math.round(lv * 100) + '%';
      if (txt) txt.textContent = lv > 0.005 ? (20 * Math.log10(lv)).toFixed(1) + ' dB' : '-∞ dB';
    });
  } else {
    state.vu *= 0.88;
    if (bar) bar.style.width = Math.round(state.vu * 100) + '%';
    if (txt) txt.textContent = state.vu > 0.01 ? (20 * Math.log10(state.vu)).toFixed(1) + ' dB' : '-∞ dB';
  }
  root.requestAnimationFrame(pollVu);
}

async function boot() {
  const params = new URLSearchParams(root.location.search);
  if (params.get('model')) state.opType = params.get('model').toUpperCase();
  if (params.get('name')) state.pluginName = params.get('name');

  const meta = await callNative('getMeta');
  if (meta && typeof meta === 'object') {
    if (meta.opType) state.opType = meta.opType;
    if (meta.name) state.pluginName = meta.name;
    if (Array.isArray(meta.params)) state.params = meta.params;
  }

  try {
    const resp = await fetch('presets/patches.json');
    if (resp.ok) {
      const data = await resp.json();
      const list = Array.isArray(data) ? data : (data.patches || Object.values(data).flat());
      state.presets = list.filter(x => x && x.patch && x.patch.ops && x.patch.ops[0] && x.patch.ops[0].type === state.opType);
    }
  } catch (_) {}

  render();
  pollVu();
}

root.addEventListener('DOMContentLoaded', boot);
})(typeof window !== 'undefined' ? window : globalThis);
