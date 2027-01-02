// VOICE LAB VISUAL WIDGETS (ui/kit/tract-box.js, styled by ui/kit/voice-lab.css):
//   S88TractBox.tract(o)    Interactive sagittal vocal tract + Vowel Square & morph path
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
}

/** Both pictures are squares of this many units, drawn at one scale across and down: a circle stays round at any width. */
const SIDE = 240;

/** Persist active view (tract vs square) per track across repaints. */
const viewMode = new Map();
let dragSeq = 0;

/** Interactive sagittal vocal tract + Vowel Square & morph path.
 * @param {TractBoxOptions} o */
function tract(o) {
  const t = o.track;
  const msg = root.S88L10n.t;
  const mode = () => viewMode.get(t) || 'tract';
  let aimMode = false, dragging = false;

  // (the box is measured, and what is in it is laid out by its width: both squares side by side, or one and its tabs)
  const box = document.createElement('div'), rig = document.createElement('div');
  box.className = 'vl-tract';
  rig.className = 'vl-rig';
  box.append(rig);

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

  if (o.engine) head.append(o.engine);
  head.append(liveRead);

  // Stage container holding both the tract and the Vowel Square
  const stage = document.createElement('div');
  stage.className = 'vl-stage';

  // One coordinate system for the tract, the controls and pointer input.
  const tractPane = document.createElement('div');
  tractPane.className = 'vl-pane vl-pane-tract';
  const svg = svgEl('svg', { viewBox: `0 0 ${SIDE} ${SIDE}`, class: 'vl-svg', 'aria-hidden': 'true' });
  const leads = svgEl('path', { class: 'vl-leads', fill: 'none' });
  const gAir = svgEl('path', { class: 'vl-air' });
  const gNose = svgEl('path', { class: 'vl-nose' });
  const gRoof = svgEl('path', { class: 'vl-roof' });
  const gFloor = svgEl('path', { class: 'vl-floor' });
  const gLipTop = svgEl('rect', { class: 'vl-lip', rx: 2 });
  const gLipBot = svgEl('rect', { class: 'vl-lip', rx: 2 });
  const gGlottis = svgEl('circle', { class: 'vl-glottis', r: 7 });
  const gGlotWave = svgEl('path', { class: 'vl-glot-wave' });
  svg.append(leads, gAir, gNose, gRoof, gFloor, gLipTop, gLipBot, gGlottis, gGlotWave);

  const R = 2.4, OX = 100, OY = 110, U = 11;

  /** @param {{ x: number; y: number; nx: number; ny: number }} q @param {number} off @param {number} lenScale */
  const pt = (q, off, lenScale) => {
    const sy = q.y > 0 ? q.y * lenScale * 0.74 : q.y;
    return [OX + (q.x + q.nx * off) * U, OY + (sy + q.ny * off) * U];
  };
  /** @param {number} a */
  const diam = a => Math.min(2 * R - 0.18, Math.max(0.1, 1.08 * Math.sqrt(Math.max(0, a))));
  /** @param {number[][]} pts @param {boolean} [close] */
  const pathOf = (pts, close = false) => pts.map((p, i) => (i ? 'L' : 'M') + (p[0] ?? 0).toFixed(1) + ' ' + (p[1] ?? 0).toFixed(1)).join('') + (close ? 'Z' : '');

  /** @param {HTMLElement} el @param {number} x @param {number} y */
  function position(el, x, y) {
    el.style.left = x / SIDE * 100 + '%';
    el.style.top = y / SIDE * 100 + '%';
  }
  /** @param {string} name @param {number} x @param {number} y */
  function anatomy(name, x, y) {
    const label = document.createElement('span');
    label.className = 'vl-anat';
    label.textContent = name;
    position(label, x, y);
    tractPane.append(label);
    return label;
  }
  anatomy(msg('voicelab-lips'), 213, 34);
  const glottisLabel = anatomy(msg('voicelab-glottis'), 98, 0);

  /** how long the throat is drawn, and how far down the glottis is then @param {number} len */
  const lengthOf = len => clamp(len / 16.5, 0.78, 1.18), glottisY = (/** @type {number} */ len) => OY + 7.4 * U * lengthOf(len);
  const MOUTH_X0 = 116, MOUTH_X1 = 172, MOUTH_Y0 = 112, MOUTH_Y1 = 149;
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
  // Keep vowel landmarks as points. Their names are on the square.
  for (const v of VOWELS.filter(v => CARDINAL.includes(v.k))) {
    const [cx, cy] = sqToMouth(v.x, v.y);
    svg.append(svgEl('circle', { cx, cy, r: 2, class: 'vl-sq-dot' }));
  }

  // Interactive draggable handles over the SVG
  const handles = document.createElement('div');
  handles.className = 'vl-handles';

  const prefix = `tracks.${t}.patch.ops.${o.operator ?? 0}.`;
  /** @param {string} cls @param {string} k @param {string} label @param {string} help
   * @param {string} caption @param {string} x @param {string} [y] */
  const makeHandle = (cls, k, label, help, caption, x, y) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'vl-handle fs-grip ' + cls;
    b.setAttribute('role', 'slider');
    b.dataset.k = k;
    b.dataset.song = prefix + x;
    if (y) b.dataset.songY = prefix + y;
    if (caption) {
      const name = document.createElement('span');
      name.className = 'vl-caption';
      name.textContent = caption;
      b.append(name);
    }
    wireHint(b, label, help);
    return b;
  };

  const tongueH = makeHandle('vl-h-tongue', `vocal.tract.tongue.${t}`, msg('voicelab-tongue-handle'), msg('voicelab-tongue-help'), msg('voicelab-tongue'), 'posY', 'pos');
  const velumH = makeHandle('vl-h-velum', `vocal.tract.velum.${t}`, msg('voicelab-velum-handle'), msg('voicelab-velum-help'), msg('voicelab-nose'), 'nasal');
  const larynxH = makeHandle('vl-h-larynx', `vocal.tract.larynx.${t}`, msg('voicelab-larynx-handle'), msg('voicelab-larynx-help'), msg('voicelab-throat'), o.singer ? 'breath' : 'rd', 'len');
  tongueH.setAttribute('aria-valuemax', '127');
  velumH.setAttribute('aria-orientation', 'vertical');
  larynxH.setAttribute('aria-valuemin', '13');
  larynxH.setAttribute('aria-valuemax', '19');
  larynxH.setAttribute('aria-orientation', 'vertical');
  handles.append(tongueH, velumH, larynxH);

  /** @param {HTMLElement} pane @param {PointerEvent} ev @returns {[number, number]} */
  const unitsIn = (pane, ev) => {
    const r = pane.getBoundingClientRect();
    return [(ev.clientX - r.left) / Math.max(1, r.width) * SIDE, (ev.clientY - r.top) / Math.max(1, r.height) * SIDE];
  };
  const svgXY = (/** @type {PointerEvent} */ ev) => unitsIn(tractPane, ev);

  // Drag relative to the saved setting. Picking up the edge of a touch
  // target (or a moving handle) must not jump to a different vowel.
  /** @param {HTMLButtonElement} handle @param {(s: TractBoxState) => [number, number]} at
   * @param {(x: number, y: number, id: string) => void} set
   * @param {(s: TractBoxState, id: string) => void} restore */
  function drag(handle, at, set, restore) {
    handle.addEventListener('pointerdown', ev => {
      if (ev.button) return;
      ev.stopPropagation();
      const id = 'vl-drag-' + (++dragSeq), start = o.read();
      const [x, y] = at(start), [px, py] = svgXY(ev);
      root.S88Hold?.start(ev, {
        move(q) {
          dragging = true;
          const [mx, my] = svgXY(q);
          set(x + mx - px, y + my - py, id);
          sync();
        },
        cancel() { dragging = false; restore(start, id); sync(); },
        end() { dragging = false; o.done(); }
      });
    });
  }
  /** @param {TractBoxState} s @returns {[number, number]} */
  const tongueAt = s => sqToMouth(s.pos, s.posY);
  /** @param {TractBoxState} s @returns {[number, number]} */
  const noseAt = s => [56, 48 - clamp(s.nasal / 100, 0, 1) * 26];
  // (the throat's handle stands at the height of the glottis, and the glottis goes with it)
  /** @param {TractBoxState} s @returns {[number, number]} */
  const throatAt = s => [24 + clamp(s.larynxX, 0, 1) * 28, glottisY(clamp(s.len, 13, 19))];

  // Tongue drag: 2D inside oral cavity -> voice.square (pos, posY, vsq=100)
  drag(tongueH, tongueAt, (x, y, id) => {
    const sq = mouthToSq(x, y);
    o.setSquare(sq.x, sq.y, id);
  }, (s, id) => o.setSquare(s.pos, s.posY, id, s.pull));
  tongueH.addEventListener('dblclick', () => { o.onResetShape(); sync(); });
  tongueH.addEventListener('keydown', (/** @type {KeyboardEvent} */ ev) => {
    const s = o.read(), step = ev.shiftKey ? 1 : 4;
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
  drag(velumH, noseAt, (_, y, id) => o.setNasal(clamp(Math.round((48 - y) / 26 * 100), 0, 100), id),
    (s, id) => o.setNasal(s.nasal, id));
  velumH.addEventListener('dblclick', () => { o.setNasal(0, 'vl-vreset'); o.done(); sync(); });
  velumH.addEventListener('keydown', (/** @type {KeyboardEvent} */ ev) => {
    const s = o.read().nasal, step = ev.shiftKey ? 1 : 5;
    const d = ev.key === 'ArrowUp' || ev.key === 'ArrowRight' ? step : ev.key === 'ArrowDown' || ev.key === 'ArrowLeft' ? -step : 0;
    if (!d) return;
    ev.preventDefault(); ev.stopPropagation();
    o.setNasal(clamp(s + d, 0, 100), 'vl-vkey');
    o.done();
    sync();
  });

  // Larynx / Throat handle: Y = throat length (13..19 cm), X = glottis Rd (Tract) or Breath (Singer)
  drag(larynxH, throatAt, (x, y, id) => {
    o.setLarynx(clamp(+((y - OY) / (7.4 * U) * 16.5).toFixed(1), 13, 19), clamp((x - 24) / 28, 0, 1), id);
  }, (s, id) => o.setLarynx(s.len, s.larynxX, id));
  larynxH.addEventListener('dblclick', () => { o.resetLarynx(); sync(); });
  larynxH.addEventListener('keydown', (/** @type {KeyboardEvent} */ ev) => {
    const s = o.read();
    const by = ev.shiftKey ? 0.1 : 0.3, across = ev.shiftKey ? 0.01 : 0.06;
    const dy = ev.key === 'ArrowDown' ? by : ev.key === 'ArrowUp' ? -by : 0;
    const dx = ev.key === 'ArrowRight' ? across : ev.key === 'ArrowLeft' ? -across : 0;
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

  const sqSvg = svgEl('svg', { viewBox: `0 0 ${SIDE} ${SIDE}`, class: 'vl-svg', 'aria-hidden': 'true' });
  // Grid lines
  for (let i = 1; i < 4; ++i) {
    sqSvg.append(svgEl('line', { x1: i * SIDE / 4, y1: 6, x2: i * SIDE / 4, y2: SIDE - 6, class: 'vl-grid' }));
    sqSvg.append(svgEl('line', { x1: 6, y1: i * SIDE / 4, x2: SIDE - 6, y2: i * SIDE / 4, class: 'vl-grid' }));
  }
  const sqPathG = svgEl('g', { class: 'vl-path' });
  const sqLiveDot = svgEl('circle', { class: 'vl-live-dot', r: 4 });
  sqSvg.append(sqPathG, sqLiveDot);
  const EDGE = 28, ROOM = SIDE - 2 * EDGE;
  /** @param {number} x @param {number} y @returns {[number, number]} */
  const square = (x, y) => [EDGE + clamp(x / 127, 0, 1) * ROOM, SIDE - EDGE - clamp(y / 127, 0, 1) * ROOM];
  // A few vowels share almost the same point. Label them on opposite sides.
  /** @type {{label: SVGElement, x: number, y: number}[]} */
  const hints = [];
  for (const v of VOWELS) {
    const [vx, vy] = square(v.x, v.y);
    sqSvg.append(svgEl('circle', { cx: vx, cy: vy, r: 2, class: 'vl-sq-dot' }));
    const x = vx + (['IY','IH','UW','UH','ER'].includes(v.k) ? -14 : 14);
    const y = vy + (v.k === 'E' ? -9 : 0);
    const tx = svgEl('text', { x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central', class: 'vl-sq-lbl' });
    hints.push({ label: tx, x, y });
    tx.textContent = v.k;
    sqSvg.append(tx);
  }

  const sqHandles = document.createElement('div');
  sqHandles.className = 'vl-handles';
  const sqDot = makeHandle('vl-h-sq', `vocal.square.${t}`, msg('voicelab-vowel-square'), msg('voicelab-square-help'), '', 'pos', 'posY');
  sqDot.setAttribute('aria-valuemax', '127');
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
    const [x, y] = unitsIn(sqPane, ev);
    return {
      x: clamp(Math.round((x - EDGE) * 127 / ROOM), 0, 127),
      y: clamp(Math.round((SIDE - EDGE - y) * 127 / ROOM), 0, 127)
    };
  };
  sqPane.addEventListener('pointerdown', (/** @type {PointerEvent} */ ev) => {
    if (ev.button) return;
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
    const s = o.read(), step = ev.shiftKey ? 1 : 4;
    const d = ev.key === 'ArrowRight' ? [step, 0] : ev.key === 'ArrowLeft' ? [-step, 0]
      : ev.key === 'ArrowUp' ? [0, step] : ev.key === 'ArrowDown' ? [0, -step] : null;
    if (!d) return;
    ev.preventDefault(); ev.stopPropagation();
    o.setSquare(clamp(s.pos + (d[0] ?? 0), 0, 127), clamp(s.posY + (d[1] ?? 0), 0, 127), 'vl-sqkey');
    o.done();
    sync();
  });

  sqPane.append(sqSvg, sqHandles);

  stage.append(tractPane, sqPane);
  const tools = document.createElement('div');
  tools.className = 'vl-tools';
  tools.append(head, resetBtn, sqTools);
  rig.append(tabs, stage, tools);

  function syncView() {
    rig.dataset.view = mode();
    tabs.show();
    sync();
  }

  const velum0 = pt(LINE[VELUM_AT] || { x: 0, y: 0, nx: -1, ny: 0 }, R, 1);
  /** @type {[number, number]} */
  const velumAt = [+(velum0[0] ?? 0).toFixed(1), +(velum0[1] ?? 0).toFixed(1)];
  // Subscribe only to routes on this operator. The modulation clock already
  // knows when the panel is visible and when reduced motion is requested.
  const mod = root.S88Frames?.modLive;
  const source = o.singer ? 'breath' : 'rd';
  const routes = ['pos', 'posY', 'nasal', 'len', source].map(k => mod?.moved(prefix + k));
  const moving = routes.some(Boolean);
  const reach = svgEl('path', { class: 'vl-reach', fill: 'none' });
  const homes = svgEl('g', { class: 'vl-home' });
  svg.append(reach, homes);
  const sqReach = svgEl('path', { class: 'vl-reach', fill: 'none' });
  const sqHome = svgEl('g', { class: 'vl-home' });
  sqSvg.append(sqReach, sqHome);
  /** the tongue and the floor of the mouth, as drawn last: where the tongue's line goes @type {number[][]} */
  let floor = [];
  /** @param {TractBoxState} s @param {number | null} time */
  function drawHandles(s, time) {
    // Length 0 in the song means this singer's default. Apply the route's
    // change to that length, keeping the user's setting and ARIA values intact.
    const [x, y, nose, len, quality] = routes;
    /** @param {typeof x} route @param {number} base @param {number} [scale] */
    const value = (route, base, scale = 1) => {
      const now = time == null || dragging ? null : route?.now(time);
      return route && now != null ? base + (now - route.read()) / scale : base;
    };
    const current = { ...s, pos: value(x, s.pos), posY: value(y, s.posY), nasal: value(nose, s.nasal),
      len: value(len, s.len), larynxX: value(quality, s.larynxX, o.singer ? 100 : 2.4) };
    const [tx, ty] = tongueAt(current);
    position(tongueH, tx, ty);
    const top = floor.reduce((best, q) => Math.abs((q[0] ?? 0) - tx) < Math.abs((best[0] ?? 0) - tx) ? q : best, floor[0] || [tx, ty]);
    const [nx, ny] = noseAt(current), [lx, ly] = throatAt(current);
    position(velumH, nx, ny);
    position(larynxH, lx, ly);
    leads.setAttribute('d', `M${nx} ${ny}L${velumAt[0]} ${velumAt[1]}M${lx} ${ly}L${(OX - R * U).toFixed(1)} ${ly}M${tx} ${ty}L${tx} ${top[1]}`);
    const [sx, sy] = square(current.pos, current.posY);
    position(sqDot, sx, sy);
    for (const h of hints) {
      h.label.setAttribute('visibility', Math.abs(h.x - sx) < 38 && Math.abs(h.y - sy) < 29 ? 'hidden' : 'visible');
    }
    if (!moving || time != null) return;
    homes.replaceChildren();
    sqHome.replaceChildren();
    let path = '', sqPath = '';
    /** @param {typeof tongueAt} at @param {typeof x} a @param {typeof x} b
     * @param {'pos'|'nasal'|'larynxX'} keyA
     * @param {'posY'|'len'|'nasal'} keyB @param {number} [scale] */
    function band(at, a, b, keyA, keyB, scale = 1) {
      if (!a && !b) return;
      const [cx, cy] = at(s);
      homes.append(svgEl('circle', { cx, cy, r: 4 }));
      for (const [route, key, unit] of /** @type {const} */ ([[a, keyA, scale], [b, keyB, 1]])) {
        if (!route) continue;
        const ends = route.far().map(v => ({ ...s, [key]: s[key] + (v - route.read()) / unit }));
        path += pathOf(ends.map(at));
        if (at === tongueAt) sqPath += pathOf(ends.map(q => square(q.pos, q.posY)));
      }
    }
    band(tongueAt, x, y, 'pos', 'posY');
    band(noseAt, nose, null, 'nasal', 'nasal');
    band(throatAt, quality, len, 'larynxX', 'len', o.singer ? 100 : 2.4);
    if (sqPath) {
      const [cx, cy] = square(s.pos, s.posY);
      sqHome.append(svgEl('circle', { cx, cy, r: 4 }));
    }
    reach.setAttribute('d', path);
    sqReach.setAttribute('d', sqPath);
  }

  /** @param {number | null} [time] */
  function sync(time = null) {
    const s = o.read();
    const live = o.speech?.();
    const playing = !!o.playing?.() || (live && live.t === t && (live.voice || 0) > 0.05);
    const liveArea = playing && live && live.t === t && Array.isArray(live.area) && live.area.length === 44 && live.area.some(v => v > 0.05) ? live.area : null;
    const area = liveArea || staticArea(s.pos, s.posY, s.pull);
    const velum = clamp((liveArea ? (live?.velum || 0) : 0) + s.nasal / 100 * 1.1, 0, 1.4);
    const voiced = liveArea ? clamp(live?.voice || 0, 0, 1) : 0;
    const lenScale = lengthOf(s.len);

    // Draw sagittal airway polygon
    const roofPts = LINE.map(q => pt(q, R, lenScale));
    const floorPts = LINE.map((q, j) => pt(q, R - diam(area[j] ?? 1.5), lenScale));
    floor = floorPts.slice(27);
    gAir.setAttribute('d', pathOf(roofPts.concat(floorPts.slice().reverse()), true));
    gRoof.setAttribute('d', pathOf(roofPts));
    gFloor.setAttribute('d', pathOf(floorPts));

    // Nose cavity from velum to nostrils
    const fallbackPt = { x: 0, y: 0, nx: -1, ny: 0 };
    const [vx, vy] = velumAt;
    gNose.setAttribute('d', pathOf([[vx, vy], [vx + 10, vy - 16], [176, vy - 16], [186, vy - 6]]));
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
    const gx = 99, gy = +((gl[1] ?? 140) + 5).toFixed(1), press = 1 - s.larynxX;
    gGlotWave.setAttribute('d', `M${gx} ${gy} C${gx + 5} ${gy - 8 * (0.5 + press * 0.5)} ${gx + 11} ${gy - 7 * (0.5 + press * 0.5)} ${gx + 14 + s.larynxX * 4} ${gy + 4 * (0.4 + press * 0.6)} L${gx + 21} ${gy}`);
    position(glottisLabel, 98, gy + 17);

    // Position the 3 sagittal handles
    tongueH.classList.toggle('is-active', s.pull > 0);
    tongueH.setAttribute('aria-valuenow', String(Math.round(s.pos)));
    tongueH.setAttribute('aria-valuetext', s.pull > 0 ? msg('voicelab-tongue-at', { x: Math.round(s.pos), y: Math.round(s.posY), pull: Math.round(s.pull) }) : msg('voicelab-following-words'));

    velumH.classList.toggle('is-active', s.nasal > 0);
    velumH.setAttribute('aria-valuenow', String(Math.round(s.nasal)));
    velumH.setAttribute('aria-valuetext', Math.round(s.nasal) + '%');

    larynxH.setAttribute('aria-valuenow', String(clamp(s.len, 13, 19)));
    larynxH.setAttribute('aria-valuetext', msg('voicelab-length-detail', { length: s.len.toFixed(1), source: s.larynxLabel }));

    // Readout
    const phone = playing && live && live.t === t && live.k ? live.k : '';
    const word = playing && live && live.t === t && live.word ? live.word : '';
    phoneEl.textContent = phone || (s.pull > 0 ? msg('voicelab-shaped') : msg('voicelab-ready'));
    wordEl.textContent = word ? msg('voicelab-word', { word }) : msg('voicelab-length', { length: s.len.toFixed(1) });
    wordEl.title = word || msg('voicelab-length-help');
    const f1 = playing && live && live.t === t && live.f1 ? Math.round(live.f1) : 0;
    const f2 = playing && live && live.t === t && live.f2 ? Math.round(live.f2) : 0;
    formantEl.textContent = f1 && f2 ? msg('voicelab-formants', { f1, f2 }) : (s.nasal > 0 ? msg('voicelab-nasal-level', { amount: Math.round(s.nasal) }) : '');

    // Show reset button whenever shaping is active
    resetBtn.hidden = !(s.pull > 0 || s.nasal > 0 || s.customLen);

    // Vowel Square position & morph path
    drawHandles(s, time);
    sqDot.classList.toggle('is-active', s.pull > 0);
    sqDot.setAttribute('aria-valuenow', String(Math.round(s.pos)));
    sqDot.setAttribute('aria-valuetext', `${Math.round(s.pos)}, ${Math.round(s.posY)}`);

    sqPathG.replaceChildren();
    const stages = s.path?.stages || [];
    if (stages.length) {
      let [ax, ay] = square(s.path?.from?.x ?? s.pos, s.path?.from?.y ?? s.posY);
      for (const st of stages) {
        const [bx, by] = square(st.x || 0, st.y || 0);
        sqPathG.append(svgEl('line', { x1: ax.toFixed(1), y1: ay.toFixed(1), x2: bx.toFixed(1), y2: by.toFixed(1), class: s.path?.on ? 'vl-pline on' : 'vl-pline' }));
        sqPathG.append(svgEl('circle', { cx: bx.toFixed(1), cy: by.toFixed(1), r: 3.5, class: 'vl-pnode' }));
        ax = bx; ay = by;
      }
    }
    sqLiveDot.setAttribute('visibility', playing && f1 && f2 ? 'visible' : 'hidden');
    if (playing && f1 && f2) {
      const fx = clamp((Math.log2(f1 / 200) / 2.2), 0, 1) * ROOM + EDGE;
      const fy = SIDE - EDGE - clamp((1 - Math.log2(f2 / 700) / 2.0), 0, 1) * ROOM;
      sqLiveDot.setAttribute('cx', fx.toFixed(1));
      sqLiveDot.setAttribute('cy', fy.toFixed(1));
    }
    aimBtn.setAttribute('aria-pressed', String(aimMode));
    pathToggle.hidden = !stages.length;
    pathToggle.setAttribute('aria-pressed', String(!!s.path?.on));
    pathClear.hidden = !stages.length;
  }

  const active = () => {
    const live = o.speech?.();
    return !!o.playing?.() || !!(live && live.t === t && (live.voice || 0) > 0.05);
  };
  if (moving) mod?.each(box, time => {
    if (time != null && active()) sync(time);
    else drawHandles(o.read(), time);
  });
  else root.S88Frames?.on?.(box, () => {
    if (mod?.still || !active()) return false;
    sync();
    return true;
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
        label: o.delay.getAttribute('aria-label') || root.S88L10n.t('vocal-delay'),
        at: (/** @type {Record<string, number>} */ f) => [0.08 + (f.delay ?? 0.25) * 0.42, 0.5],
        x: ['delay', 0.42]
      }] : []),
      {
        label: o.depth.getAttribute('aria-label') || root.S88L10n.t('vocal-vibrato'),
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
