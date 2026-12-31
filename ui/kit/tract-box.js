// VOICE LAB VISUAL WIDGETS (ui/kit/tract-box.js, styled by ui/kit/voice-lab.css):
//   S88TractBox.tract(o)    Interactive Pink Trombone sagittal vocal tract + Vowel Square & morph path
//   S88TractBox.vibrato(o)  Movable vibrato onset-to-wave envelope built on S88Plain.strip
//   S88TractBox.stage(o)    Movable stereo ensemble stage (Width x Timing) built on S88Plain.strip
// Lazy-loaded via ui/page.json so startup stays light.
(function () {
'use strict';

const root = window;
const NS = 'http://www.w3.org/2000/svg';
const QL0 = -6.5051, QL1 = 7.1733;
const QY0 = -5.9836, QY1 = 6.7324;
const VELUM_AT = 24;

// Story's modal tract basis (src/stellate88/TractData.h): 44 sections, glottis to lips.
const OMEGA = [
  0.80,0.83,0.86,0.93,1.05,1.16,1.29,1.42,1.53,1.61,1.66,1.70,1.71,1.72,1.73,1.74,
  1.74,1.76,1.78,1.79,1.79,1.79,1.78,1.77,1.75,1.73,1.71,1.71,1.71,1.72,1.73,1.73,
  1.73,1.72,1.71,1.72,1.75,1.76,1.74,1.72,1.70,1.67,1.63,1.58
];
const PHI1 = [
  0,0,0,-0.006,-0.019,-0.030,-0.068,-0.104,-0.133,-0.150,-0.162,-0.174,-0.186,-0.197,-0.201,-0.202,
  -0.199,-0.191,-0.182,-0.164,-0.142,-0.117,-0.086,-0.048,-0.009,0.033,0.075,0.111,0.144,0.166,0.189,0.211,
  0.218,0.219,0.222,0.224,0.213,0.197,0.182,0.167,0.149,0.133,0.118,0.106
];
const PHI2 = [
  0,0,0,0.015,0.045,0.068,0.074,0.079,0.086,0.101,0.123,0.141,0.141,0.142,0.147,0.152,
  0.161,0.156,0.140,0.084,0.028,-0.030,-0.081,-0.121,-0.163,-0.207,-0.238,-0.203,-0.149,-0.063,0.036,0.124,
  0.197,0.255,0.295,0.301,0.275,0.233,0.167,0.098,0.022,-0.058,-0.143,-0.248
];

/** @type {readonly { k: string; label: string; q1: number; q2: number; x: number; y: number }[]} */
const VOWELS = [
  ['IY', 'ee', -4.2253, -0.0362], ['IH', 'ih', -2.2934, -0.4244], ['E', 'ay', -1.8459, -0.4017],
  ['EH', 'eh', -0.2698, -0.5433], ['AE', 'ae', 1.6310, -0.3602], ['AA', 'ah', 4.8936, -0.4700],
  ['AO', 'aw', 3.2914, -3.8643], ['OW', 'oh', 2.2170, 3.6628], ['UH', 'uh', 0.3503, 3.5584],
  ['UW', 'oo', -1.1378, 4.6130], ['AH', 'uh', 2.5120, 1.4058], ['ER', 'er', 0.1465, -2.9216],
  ['AX', 'ə', 0.1047, 1.6667]
].map(([k, label, q1, q2]) => ({
  k: String(k),
  label: String(label),
  q1: Number(q1),
  q2: Number(q2),
  x: (Number(q1) - QL0) / (QL1 - QL0) * 127,
  y: (Number(q2) - QY0) / (QY1 - QY0) * 127
}));

const CARDINAL = ['IY', 'EH', 'AA', 'OW', 'UW'];

/** @param {number} x @param {number} lo @param {number} hi */
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

/** @returns {{ x: number; y: number; nx: number; ny: number }[]} */
function makeLine() {
  const out = [], RB = 3;
  for (let j = 0; j < 44; ++j) {
    let x, y, nx, ny;
    if (j <= 16) { x = 0; y = (16 - j) * 10 / 16; nx = -1; ny = 0; }
    else if (j <= 26) {
      const th = (j - 16) / 10 * Math.PI / 2;
      x = RB - RB * Math.cos(th); y = -RB * Math.sin(th);
      nx = -Math.cos(th); ny = -Math.sin(th);
    } else { x = RB + (j - 26) * 8 / 17; y = -RB; nx = 0; ny = -1; }
    out.push({ x, y, nx, ny });
  }
  return out;
}
const LINE = makeLine();

/** @param {number} posX @param {number} posY @param {number} pull */
function staticArea(posX, posY, pull) {
  const w = clamp(pull / 100, 0, 1);
  const q1 = (QL0 + (QL1 - QL0) * clamp(posX / 127, 0, 1)) * w;
  const q2 = (QY0 + (QY1 - QY0) * clamp(posY / 127, 0, 1)) * w;
  return OMEGA.map((om, i) => {
    const d = Math.max(0.5, om + q1 * (PHI1[i] ?? 0) + q2 * (PHI2[i] ?? 0));
    return 0.78539816 * d * d;
  });
}

/** @param {string} tag @param {Record<string, string | number>} [attrs] */
function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

/** @param {HTMLElement} el @param {string} label @param {string} help */
function wireHint(el, label, help) {
  el.setAttribute('aria-label', label);
  el.setAttribute('aria-description', help);
  el.title = help;
  if (!el.hasAttribute('data-vl-help')) {
    el.setAttribute('data-vl-help', '');
    el.addEventListener('pointerenter', () => { if (el.title) root.S88Hint?.show?.(el); });
  }
}

/** Persist active view (tract vs square) per track across repaints. */
const viewMode = new Map();
let dragSeq = 0;

/** Interactive Pink Trombone sagittal vocal tract + Vowel Square & morph path.
 * @param {TractBoxOptions} o */
function tract(o) {
  const t = o.track;
  const msg = root.S88L10n.t;
  const mode = () => viewMode.get(t) || 'tract';
  let aimMode = false;

  const box = document.createElement('div');
  box.className = 'vl-tract';

  // Top bar: view switcher (Throat | Vowel square) + live readout + Pull toggle/reset
  const head = document.createElement('div');
  head.className = 'vl-tract-head';

  const tabs = root.S88Widgets.choiceGroup({
    label: msg('voicelab-view'),
    className: 'vl-view-tabs',
    buttonClass: 'pl-b pl-q',
    items: [
      { value: 'tract', label: msg('voicelab-throat') },
      { value: 'square', label: msg('voicelab-vowel-square') }
    ],
    read: () => mode(),
    choose: v => {
      viewMode.set(t, v);
      aimMode = false;
      syncView();
    }
  });

  const liveRead = document.createElement('div');
  liveRead.className = 'vl-readout';
  liveRead.setAttribute('aria-live', 'off');
  const phoneEl = document.createElement('strong');
  const wordEl = document.createElement('span');
  const formantEl = document.createElement('small');
  liveRead.append(phoneEl, wordEl, formantEl);

  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'pl-b pl-q vl-free';
  resetBtn.textContent = msg('voicelab-follow-words');
  wireHint(resetBtn, msg('voicelab-follow-words'), msg('voicelab-follow-words-help'));
  resetBtn.onclick = () => {
    o.onResetShape();
    sync();
  };

  head.append(tabs, liveRead, resetBtn);

  // Stage container holding both the Sagittal Pink Trombone and the Vowel Square
  const stage = document.createElement('div');
  stage.className = 'vl-stage';

  // ---- 1. SAGITTAL PINK TROMBONE VIEW (viewBox 0 0 280 180) ----
  const tractPane = document.createElement('div');
  tractPane.className = 'vl-pane vl-pane-tract';

  const svg = svgEl('svg', { viewBox: '0 0 280 180', class: 'vl-svg', 'aria-hidden': 'true' });
  const gBg = svgEl('g', { class: 'vl-bg' });
  const gAir = svgEl('path', { class: 'vl-air' });
  const gNose = svgEl('path', { class: 'vl-nose' });
  const gRoof = svgEl('path', { class: 'vl-roof' });
  const gFloor = svgEl('path', { class: 'vl-floor' });
  const gLipTop = svgEl('rect', { class: 'vl-lip', rx: 2 });
  const gLipBot = svgEl('rect', { class: 'vl-lip', rx: 2 });
  const gGlottis = svgEl('circle', { class: 'vl-glottis', r: 7 });
  const gGlotWave = svgEl('path', { class: 'vl-glot-wave' });
  const gLandmarks = svgEl('g', { class: 'vl-landmarks' });
  const gLabels = svgEl('g', { class: 'vl-labels' });
  svg.append(gBg, gAir, gNose, gRoof, gFloor, gLipTop, gLipBot, gGlottis, gGlotWave, gLandmarks, gLabels);

  // Coordinate mapping from tract units (x: -2.8..11.8, y: -7.1..11.3) into SVG (280 x 180)
  const R = 2.4;
  const OX = 66, OY = 76, U = 10.6;
  /** @param {{ x: number; y: number; nx: number; ny: number }} q @param {number} off @param {number} lenScale */
  const pt = (q, off, lenScale) => {
    const sy = q.y > 0 ? q.y * lenScale : q.y;
    return [OX + (q.x + q.nx * off) * U, OY + (sy + q.ny * off) * U];
  };
  /** @param {number} a */
  const diam = a => Math.min(2 * R - 0.18, Math.max(0.1, 1.08 * Math.sqrt(Math.max(0, a))));
  /** @param {number[][]} pts @param {boolean} [close] */
  const pathOf = (pts, close = false) => pts.map((p, i) => (i ? 'L' : 'M') + (p[0] ?? 0).toFixed(1) + ' ' + (p[1] ?? 0).toFixed(1)).join('') + (close ? 'Z' : '');

  // Faint anatomy silhouette & labels
  const lblNose = svgEl('text', { x: 144, y: 18, class: 'vl-anat' });
  lblNose.textContent = msg('voicelab-nose');
  const lblLips = svgEl('text', { x: 244, y: 54, class: 'vl-anat' });
  lblLips.textContent = msg('voicelab-lips');
  const lblGlot = svgEl('text', { x: 30, y: 170, class: 'vl-anat' });
  lblGlot.textContent = msg('voicelab-glottis');
  gLabels.append(lblNose, lblLips, lblGlot);

  // Subtle vowel guides inside the oral cavity (x: 112..216, y: 52..118)
  const MOUTH_X0 = 112, MOUTH_X1 = 216, MOUTH_Y0 = 52, MOUTH_Y1 = 118;
  /** @param {number} sx @param {number} sy */
  /** @param {number} sx @param {number} sy @returns {[number, number]} */
  const sqToMouth = (sx, sy) => [
    MOUTH_X0 + (1 - clamp(sy / 127, 0, 1)) * (MOUTH_X1 - MOUTH_X0),
    MOUTH_Y0 + clamp(sx / 127, 0, 1) * (MOUTH_Y1 - MOUTH_Y0)
  ];
  /** @param {number} mx @param {number} my */
  const mouthToSq = (mx, my) => ({
    x: clamp(Math.round((my - MOUTH_Y0) / (MOUTH_Y1 - MOUTH_Y0) * 127), 0, 127),
    y: clamp(Math.round((1 - (mx - MOUTH_X0) / (MOUTH_X1 - MOUTH_X0)) * 127), 0, 127)
  });
  for (const code of CARDINAL) {
    const v = VOWELS.find(q => q.k === code);
    if (!v) continue;
    const [vx, vy] = sqToMouth(v.x, v.y);
    const tx = svgEl('text', { x: vx.toFixed(1), y: vy.toFixed(1), class: 'vl-vmark', 'text-anchor': 'middle' });
    tx.textContent = v.label;
    gLandmarks.append(tx);
  }

  // Interactive draggable handles over the SVG
  const handles = document.createElement('div');
  handles.className = 'vl-handles';

  /** @param {string} cls @param {string} k @param {string} label @param {string} help */
  const makeHandle = (cls, k, label, help) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'vl-handle ' + cls;
    b.setAttribute('role', 'slider');
    b.dataset.k = k;
    wireHint(b, label, help);
    return b;
  };

  const tongueH = makeHandle('vl-h-tongue', `vocal.tract.tongue.${t}`, msg('voicelab-tongue-handle'), msg('voicelab-tongue-help'));
  const velumH = makeHandle('vl-h-velum', `vocal.tract.velum.${t}`, msg('voicelab-velum-handle'), msg('voicelab-velum-help'));
  const larynxH = makeHandle('vl-h-larynx', `vocal.tract.larynx.${t}`, msg('voicelab-larynx-handle'), msg('voicelab-larynx-help'));
  handles.append(tongueH, velumH, larynxH);

  // Convert pointer client coords to SVG viewBox (0..280, 0..180)
  /** @param {PointerEvent} ev @returns {[number, number]} */
  const svgXY = ev => {
    const r = tractPane.getBoundingClientRect();
    return [
      clamp((ev.clientX - r.left) / Math.max(1, r.width) * 280, 0, 280),
      clamp((ev.clientY - r.top) / Math.max(1, r.height) * 180, 0, 180)
    ];
  };

  // Tongue drag: 2D inside oral cavity -> voice.square (pos, posY, vsq=100)
  tongueH.addEventListener('pointerdown', (/** @type {PointerEvent} */ ev) => {
    if (ev.button) return;
    ev.stopPropagation();
    const id = 'vl-tongue-' + (++dragSeq);
    const start = o.read();
    const apply = (/** @type {PointerEvent} */ q) => {
      const [mx, my] = svgXY(q);
      const sq = mouthToSq(mx, my);
      o.setSquare(sq.x, sq.y, id);
      sync();
    };
    root.S88Hold?.start(ev, {
      move: apply,
      cancel() { o.setSquare(start.pos, start.posY, id, start.pull); sync(); },
      end() { o.done(); }
    });
    apply(ev);
  });
  tongueH.addEventListener('dblclick', () => { o.onResetShape(); sync(); });
  tongueH.addEventListener('keydown', (/** @type {KeyboardEvent} */ ev) => {
    const s = o.read(), step = ev.shiftKey ? 12 : 4;
    const d = ev.key === 'ArrowLeft' ? [0, step] : ev.key === 'ArrowRight' ? [0, -step]
      : ev.key === 'ArrowUp' ? [-step, 0] : ev.key === 'ArrowDown' ? [step, 0] : null;
    if (!d) return;
    ev.preventDefault(); ev.stopPropagation();
    o.setSquare(clamp(s.pos + (d[0] ?? 0), 0, 127), clamp(s.posY + (d[1] ?? 0), 0, 127), 'vl-tkey');
    o.done();
    sync();
  });

  // Clicking anywhere inside the mouth pulls the tongue directly there!
  tractPane.addEventListener('pointerdown', (/** @type {PointerEvent} */ ev) => {
    if (ev.button || ev.target !== tractPane) return;
    const [mx, my] = svgXY(ev);
    if (mx < MOUTH_X0 - 12 || mx > MOUTH_X1 + 12 || my < MOUTH_Y0 - 10 || my > MOUTH_Y1 + 14) return;
    const id = 'vl-mouth-' + (++dragSeq);
    const start = o.read();
    const apply = (/** @type {PointerEvent} */ q) => {
      const [px, py] = svgXY(q);
      const sq = mouthToSq(px, py);
      o.setSquare(sq.x, sq.y, id);
      sync();
    };
    root.S88Hold?.start(ev, {
      move: apply,
      cancel() { o.setSquare(start.pos, start.posY, id, start.pull); sync(); },
      end() { o.done(); }
    });
    apply(ev);
  });

  // Velum handle: vertical drag opens/closes nasal cavity (voice.nasal 0..100)
  velumH.addEventListener('pointerdown', (/** @type {PointerEvent} */ ev) => {
    if (ev.button) return;
    ev.stopPropagation();
    const id = 'vl-velum-' + (++dragSeq);
    const start = o.read().nasal;
    const apply = (/** @type {PointerEvent} */ q) => {
      const [, my] = svgXY(q);
      const val = clamp(Math.round((44 - my) / 22 * 100), 0, 100);
      o.setNasal(val, id);
      sync();
    };
    root.S88Hold?.start(ev, {
      move: apply,
      cancel() { o.setNasal(start, id); sync(); },
      end() { o.done(); }
    });
    apply(ev);
  });
  velumH.addEventListener('dblclick', () => { o.setNasal(0, 'vl-vreset'); o.done(); sync(); });
  velumH.addEventListener('keydown', (/** @type {KeyboardEvent} */ ev) => {
    const s = o.read().nasal, step = ev.shiftKey ? 15 : 5;
    const d = ev.key === 'ArrowUp' || ev.key === 'ArrowRight' ? step : ev.key === 'ArrowDown' || ev.key === 'ArrowLeft' ? -step : 0;
    if (!d) return;
    ev.preventDefault(); ev.stopPropagation();
    o.setNasal(clamp(s + d, 0, 100), 'vl-vkey');
    o.done();
    sync();
  });

  // Larynx / Throat handle: Y = throat length (13..19 cm), X = glottis Rd (Tract) or Breath (Singer)
  larynxH.addEventListener('pointerdown', (/** @type {PointerEvent} */ ev) => {
    if (ev.button) return;
    ev.stopPropagation();
    const id = 'vl-larynx-' + (++dragSeq);
    const start = o.read();
    const apply = (/** @type {PointerEvent} */ q) => {
      const [mx, my] = svgXY(q);
      const len = clamp(+(13 + (my - 118) / 48 * 6).toFixed(1), 13, 19);
      const xFrac = clamp((mx - 36) / 68, 0, 1);
      o.setLarynx(len, xFrac, id);
      sync();
    };
    root.S88Hold?.start(ev, {
      move: apply,
      cancel() { o.setLarynx(start.len, start.larynxX, id); sync(); },
      end() { o.done(); }
    });
    apply(ev);
  });
  larynxH.addEventListener('dblclick', () => { o.resetLarynx(); sync(); });
  larynxH.addEventListener('keydown', (/** @type {KeyboardEvent} */ ev) => {
    const s = o.read();
    const dy = ev.key === 'ArrowDown' ? 0.3 : ev.key === 'ArrowUp' ? -0.3 : 0;
    const dx = ev.key === 'ArrowRight' ? 0.06 : ev.key === 'ArrowLeft' ? -0.06 : 0;
    if (!dx && !dy) return;
    ev.preventDefault(); ev.stopPropagation();
    o.setLarynx(clamp(+(s.len + dy).toFixed(1), 13, 19), clamp(s.larynxX + dx, 0, 1), 'vl-lkey');
    o.done();
    sync();
  });

  tractPane.append(svg, handles);

  // ---- 2. VOWEL SQUARE + MOVABLE PATH VIEW ----
  const sqPane = document.createElement('div');
  sqPane.className = 'vl-pane vl-pane-square';

  const sqSvg = svgEl('svg', { viewBox: '0 0 280 180', class: 'vl-svg', 'aria-hidden': 'true' });
  // Grid lines
  for (let i = 1; i < 4; ++i) {
    sqSvg.append(svgEl('line', { x1: i * 70, y1: 6, x2: i * 70, y2: 174, class: 'vl-grid' }));
    sqSvg.append(svgEl('line', { x1: 6, y1: i * 45, x2: 274, y2: i * 45, class: 'vl-grid' }));
  }
  const sqPathG = svgEl('g', { class: 'vl-path' });
  const sqLiveDot = svgEl('circle', { class: 'vl-live-dot', r: 4 });
  sqSvg.append(sqPathG, sqLiveDot);
  for (const v of VOWELS) {
    const vx = 14 + v.x / 127 * 252, vy = 166 - v.y / 127 * 152;
    sqSvg.append(svgEl('circle', { cx: vx.toFixed(1), cy: vy.toFixed(1), r: 2, class: 'vl-sq-dot' }));
    const tx = svgEl('text', { x: (vx + 4).toFixed(1), y: (vy + 3).toFixed(1), class: 'vl-sq-lbl' });
    tx.textContent = v.k;
    sqSvg.append(tx);
  }

  const sqHandles = document.createElement('div');
  sqHandles.className = 'vl-handles';
  const sqDot = makeHandle('vl-h-sq', `vocal.square.${t}`, msg('voicelab-vowel-square'), msg('voicelab-square-help'));
  sqHandles.append(sqDot);

  const sqTools = document.createElement('div');
  sqTools.className = 'vl-sq-tools';
  const aimBtn = document.createElement('button');
  aimBtn.type = 'button';
  aimBtn.className = 'pl-b pl-q';
  aimBtn.textContent = msg('voicelab-aim-path');
  wireHint(aimBtn, msg('voicelab-aim-path'), msg('voicelab-aim-help'));
  aimBtn.onclick = () => { aimMode = !aimMode; sync(); };

  const pathToggle = document.createElement('button');
  pathToggle.type = 'button';
  pathToggle.className = 'pl-b pl-q';
  pathToggle.textContent = msg('voicelab-path-on');
  wireHint(pathToggle, msg('voicelab-path-on'), msg('voicelab-path-on-help'));
  pathToggle.onclick = () => { o.onPathToggle(); sync(); };

  const pathClear = document.createElement('button');
  pathClear.type = 'button';
  pathClear.className = 'pl-b pl-q';
  pathClear.textContent = msg('voicelab-path-clear');
  wireHint(pathClear, msg('voicelab-path-clear'), msg('voicelab-path-clear-help'));
  pathClear.onclick = () => { aimMode = false; o.onPathClear(); sync(); };

  sqTools.append(aimBtn, pathToggle, pathClear);

  /** @param {PointerEvent} ev */
  const sqCoords = ev => {
    const r = sqPane.getBoundingClientRect();
    return {
      x: clamp(Math.round((ev.clientX - r.left) / Math.max(1, r.width) * 127), 0, 127),
      y: clamp(Math.round((1 - (ev.clientY - r.top) / Math.max(1, r.height)) * 127), 0, 127)
    };
  };
  sqPane.addEventListener('pointerdown', (/** @type {PointerEvent} */ ev) => {
    if (ev.button || (ev.target instanceof Element && ev.target.closest('.vl-sq-tools'))) return;
    if (aimMode) {
      const ptSq = sqCoords(ev);
      o.onAimPoint(ptSq.x, ptSq.y);
      sync();
      return;
    }
    const id = 'vl-sq-' + (++dragSeq);
    const start = o.read();
    const apply = (/** @type {PointerEvent} */ q) => {
      const ptSq = sqCoords(q);
      o.setSquare(ptSq.x, ptSq.y, id);
      sync();
    };
    root.S88Hold?.start(ev, {
      move: apply,
      cancel() { o.setSquare(start.pos, start.posY, id, start.pull); sync(); },
      end() { o.done(); }
    });
    apply(ev);
  });
  sqDot.addEventListener('keydown', (/** @type {KeyboardEvent} */ ev) => {
    const s = o.read(), step = ev.shiftKey ? 12 : 4;
    const d = ev.key === 'ArrowRight' ? [step, 0] : ev.key === 'ArrowLeft' ? [-step, 0]
      : ev.key === 'ArrowUp' ? [0, step] : ev.key === 'ArrowDown' ? [0, -step] : null;
    if (!d) return;
    ev.preventDefault(); ev.stopPropagation();
    o.setSquare(clamp(s.pos + (d[0] ?? 0), 0, 127), clamp(s.posY + (d[1] ?? 0), 0, 127), 'vl-sqkey');
    o.done();
    sync();
  });

  sqPane.append(sqSvg, sqHandles, sqTools);

  stage.append(tractPane, sqPane);
  box.append(head, stage);

  function syncView() {
    const sq = mode() === 'square';
    tractPane.hidden = sq;
    sqPane.hidden = !sq;
    tabs.show();
    sync();
  }

  function sync() {
    const s = o.read();
    const live = root.S88?.speechNow;
    const playing = !!root.S88App?.playing?.() || (live && live.t === t && (live.voice || 0) > 0.05);
    const hasLiveArea = playing && live && live.t === t && Array.isArray(live.area) && live.area.length === 44 && live.area.some(v => v > 0.05);
    const area = hasLiveArea ? live.area : staticArea(s.pos, s.posY, s.pull);
    const velum = clamp((hasLiveArea ? (live.velum || 0) : 0) + s.nasal / 100 * 1.1, 0, 1.4);
    const voiced = hasLiveArea ? clamp(live.voice || 0, 0, 1) : 0;
    const lenScale = clamp(s.len / 16.5, 0.78, 1.18);

    // Draw sagittal airway polygon
    const roofPts = LINE.map(q => pt(q, R, lenScale));
    const floorPts = LINE.map((q, j) => pt(q, R - diam(area[j] ?? 1.5), lenScale));
    gAir.setAttribute('d', pathOf(roofPts.concat(floorPts.slice().reverse()), true));
    gRoof.setAttribute('d', pathOf(roofPts));
    gFloor.setAttribute('d', pathOf(floorPts));

    // Nose cavity from velum to nostrils
    const fallbackPt = { x: 0, y: 0, nx: -1, ny: 0 };
    const v0 = pt(LINE[VELUM_AT] || LINE[0] || fallbackPt, R, lenScale);
    const nosePts = [
      v0,
      [(v0[0] ?? 0) + 10, (v0[1] ?? 0) - 18],
      [OX + 9.4 * U, (v0[1] ?? 0) - 18],
      [OX + 10.6 * U, (v0[1] ?? 0) - 7]
    ];
    gNose.setAttribute('d', pathOf(nosePts));
    gNose.setAttribute('stroke-width', (1.6 + velum * 3.8).toFixed(1));
    gNose.classList.toggle('is-open', velum > 0.12);

    // Lips
    const lipA = Math.min(area[42] ?? 1.5, area[43] ?? 1.5);
    const lipNode = LINE[43] || LINE[0] || fallbackPt;
    const lp = pt(lipNode, R, lenScale);
    const lf = pt(lipNode, R - diam(lipA), lenScale);
    gLipTop.setAttribute('x', ((lp[0] ?? 0) - 2).toFixed(1));
    gLipTop.setAttribute('y', ((lp[1] ?? 0) - 4).toFixed(1));
    gLipTop.setAttribute('width', '8');
    gLipTop.setAttribute('height', '4');
    gLipBot.setAttribute('x', ((lf[0] ?? 0) - 2).toFixed(1));
    gLipBot.setAttribute('y', (lf[1] ?? 0).toFixed(1));
    gLipBot.setAttribute('width', '8');
    gLipBot.setAttribute('height', '4');

    // Glottis glow & LF pulse indicator
    const gl = pt(LINE[0] || fallbackPt, R * 0.5, lenScale);
    gGlottis.setAttribute('cx', (gl[0] ?? 0).toFixed(1));
    gGlottis.setAttribute('cy', ((gl[1] ?? 0) + 4).toFixed(1));
    gGlottis.classList.toggle('is-voiced', voiced > 0.08);
    // Mini glottal pulse preview beside larynx
    const gx = 10, gy = (gl[1] ?? 140) - 6, press = 1 - s.larynxX;
    gGlotWave.setAttribute('d', `M${gx} ${gy} C${gx + 6} ${gy - 12 * (0.5 + press * 0.6)} ${gx + 14} ${gy - 10 * (0.4 + press * 0.5)} ${gx + 18 + s.larynxX * 6} ${gy + 6 * (0.4 + press * 0.6)} L${gx + 26} ${gy}`);

    // Position the 3 sagittal handles
    const [tx, ty] = sqToMouth(s.pos, s.posY);
    tongueH.style.left = (tx / 280 * 100).toFixed(2) + '%';
    tongueH.style.top = (ty / 180 * 100).toFixed(2) + '%';
    tongueH.classList.toggle('is-active', s.pull > 0);
    tongueH.setAttribute('aria-valuenow', String(Math.round(s.pos)));
    tongueH.setAttribute('aria-valuetext', s.pull > 0 ? msg('voicelab-tongue-at', { x: Math.round(s.pos), y: Math.round(s.posY), pull: Math.round(s.pull) }) : msg('voicelab-following-words'));

    const vx = (v0[0] ?? 110) + 12, vy = 44 - s.nasal / 100 * 22;
    velumH.style.left = (vx / 280 * 100).toFixed(2) + '%';
    velumH.style.top = (vy / 180 * 100).toFixed(2) + '%';
    velumH.classList.toggle('is-active', s.nasal > 0);
    velumH.setAttribute('aria-valuenow', String(Math.round(s.nasal)));
    velumH.setAttribute('aria-valuetext', Math.round(s.nasal) + '%');

    const lx = 36 + s.larynxX * 68, ly = 118 + clamp((s.len - 13) / 6, 0, 1) * 48;
    larynxH.style.left = (lx / 280 * 100).toFixed(2) + '%';
    larynxH.style.top = (ly / 180 * 100).toFixed(2) + '%';
    larynxH.setAttribute('aria-valuenow', String(s.len));
    larynxH.setAttribute('aria-valuetext', msg('voicelab-length-detail', { length: s.len.toFixed(1), source: s.larynxLabel }));

    // Readout
    const phone = playing && live && live.t === t && live.k ? live.k : '';
    const word = playing && live && live.t === t && live.word ? live.word : '';
    phoneEl.textContent = phone || (s.pull > 0 ? msg('voicelab-shaped') : msg('voicelab-ready'));
    wordEl.textContent = word ? msg('voicelab-word', { word }) : msg('voicelab-length', { length: s.len.toFixed(1) });
    const f1 = playing && live && live.t === t && live.f1 ? Math.round(live.f1) : 0;
    const f2 = playing && live && live.t === t && live.f2 ? Math.round(live.f2) : 0;
    formantEl.textContent = f1 && f2 ? msg('voicelab-formants', { f1, f2 }) : (s.nasal > 0 ? msg('voicelab-nasal-level', { amount: Math.round(s.nasal) }) : '');

    // Show reset button whenever Pink Trombone shaping is active
    resetBtn.hidden = !(s.pull > 0 || s.nasal > 0 || s.customLen);

    // Vowel Square position & morph path
    const sx = 14 + s.pos / 127 * 252, sy = 166 - s.posY / 127 * 152;
    sqDot.style.left = (sx / 280 * 100).toFixed(2) + '%';
    sqDot.style.top = (sy / 180 * 100).toFixed(2) + '%';
    sqDot.classList.toggle('is-active', s.pull > 0);
    sqDot.setAttribute('aria-valuenow', String(Math.round(s.pos)));
    sqDot.setAttribute('aria-valuetext', `${Math.round(s.pos)}, ${Math.round(s.posY)}`);

    sqPathG.replaceChildren();
    const stages = s.path?.stages || [];
    if (stages.length) {
      let ax = 14 + (s.path?.from?.x ?? s.pos) / 127 * 252;
      let ay = 166 - (s.path?.from?.y ?? s.posY) / 127 * 152;
      for (const st of stages) {
        const bx = 14 + (st.x || 0) / 127 * 252, by = 166 - (st.y || 0) / 127 * 152;
        sqPathG.append(svgEl('line', { x1: ax.toFixed(1), y1: ay.toFixed(1), x2: bx.toFixed(1), y2: by.toFixed(1), class: s.path?.on ? 'vl-pline on' : 'vl-pline' }));
        sqPathG.append(svgEl('circle', { cx: bx.toFixed(1), cy: by.toFixed(1), r: 3.5, class: 'vl-pnode' }));
        ax = bx; ay = by;
      }
    }
    sqLiveDot.setAttribute('visibility', playing && f1 && f2 ? 'visible' : 'hidden');
    if (playing && f1 && f2) {
      const fx = clamp((Math.log2(f1 / 200) / 2.2), 0, 1) * 252 + 14;
      const fy = 166 - clamp((1 - Math.log2(f2 / 700) / 2.0), 0, 1) * 152;
      sqLiveDot.setAttribute('cx', fx.toFixed(1));
      sqLiveDot.setAttribute('cy', fy.toFixed(1));
    }
    aimBtn.setAttribute('aria-pressed', String(aimMode));
    pathToggle.hidden = !stages.length;
    pathToggle.setAttribute('aria-pressed', String(!!s.path?.on));
    pathClear.hidden = !stages.length;
  }

  root.S88Frames?.on?.(box, () => {
    const live = root.S88?.speechNow;
    const active = !!root.S88App?.playing?.() || !!(live && live.t === t && (live.voice || 0) > 0.05);
    if (active) sync();
    return active;
  });

  syncView();
  return Object.assign(box, { sync });
}

/** Movable Vibrato Envelope (Delay -> Ramp -> Sine oscillation) built on S88Plain.strip.
 * @param {VibratoBoxOptions} o */
function vibrato(o) {
  const parts = { depth: o.depth, ...(o.rate ? { rate: o.rate } : {}), ...(o.delay ? { delay: o.delay } : {}) };
  const strip = root.S88Plain.strip({
    label: o.label,
    color: '#2c7e62',
    parts,
    fill: 0.5,
    open: o.open,
    flip: o.flip,
    path: (/** @type {Record<string, number>} */ f) => {
      const depth = f.depth ?? 0;
      const delay = 0.08 + (f.delay ?? 0.25) * 0.42;
      const cycles = 2.5 + (f.rate ?? 0.4) * 7.5;
      const pts = [];
      for (let i = 0; i <= 80; ++i) {
        const x = i / 80;
        const env = x <= delay ? 0 : Math.min(1, (x - delay) / 0.16);
        const y = 0.5 + env * depth * 0.44 * Math.sin((x - delay) * cycles * Math.PI * 2);
        pts.push([x, clamp(y, 0.04, 0.96)]);
      }
      return pts;
    },
    handles: [
      ...(o.delay ? [{
        label: o.delay.getAttribute('aria-label') || 'Delay',
        at: (/** @type {Record<string, number>} */ f) => [0.08 + (f.delay ?? 0.25) * 0.42, 0.5],
        x: ['delay', 0.42]
      }] : []),
      {
        label: o.depth.getAttribute('aria-label') || 'Vibrato',
        at: (/** @type {Record<string, number>} */ f) => [
          o.rate ? 0.52 + (f.rate ?? 0.4) * 0.42 : 0.72,
          0.5 + (f.depth ?? 0) * 0.44
        ],
        x: o.rate ? ['rate', 0.42] : null,
        y: 'depth'
      }
    ]
  });
  strip.rise?.(2);
  return strip;
}

/** Movable Ensemble Stage (Width x Timing) built on S88Plain.strip.
 * @param {StageBoxOptions} o */
function stage(o) {
  const parts = { width: o.width, timing: o.timing };
  const strip = root.S88Plain.strip({
    label: o.label,
    color: '#b5563d',
    parts,
    fill: 0,
    open: o.open,
    flip: o.flip,
    path: (/** @type {Record<string, number>} */ f) => {
      const w = (f.width ?? 0.5) * 0.44;
      const sc = (f.timing ?? 0.2) * 0.36;
      const n = Math.max(2, o.singers);
      const pts = [];
      for (let i = 0; i < n; ++i) {
        const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
        const x = 0.5 + u * w;
        const y = clamp(0.24 + (1 - Math.abs(u)) * 0.22 + ((i % 2 ? 1 : -1) * 0.5 + 0.5) * sc, 0.08, 0.92);
        pts.push([x, y]);
      }
      return pts;
    },
    handles: [{
      label: o.label,
      at: (/** @type {Record<string, number>} */ f) => [0.5 + (f.width ?? 0.5) * 0.44, clamp(0.22 + (f.timing ?? 0.2) * 0.62, 0.1, 0.9)],
      x: ['width', 0.44],
      y: 'timing'
    }]
  });
  strip.rise?.(2);
  return strip;
}

root.S88TractBox = { tract, vibrato, stage };
})();
