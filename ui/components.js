/* STELLATE 88 — Live Component Library Review Workbench (ui/components.js)
 * Executes real SPL primitives from ui/spl/libraries/ui-prim.spl via ui/os/core/spl.js,
 * styled by ui/raw.css, driven by ui/infoslider.js and ui/drag-lock.js.
 */
(() => {
'use strict';

const SVG_NS = 'http://www.w3.org/2000/svg';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const isEmbed = (() => {
  try { return new URLSearchParams(window.location.search).get('embed') === '1'; } catch (_) { return false; }
})();
let initTheme = 'studio';
let initFxLook = 'color';
if (isEmbed) {
  document.documentElement.classList.add('cl-embed');
  try {
    const pds = window.parent && window.parent.document && window.parent.document.documentElement.dataset;
    if (pds && pds.theme) initTheme = pds.theme;
    if (pds && pds.fxLook) initFxLook = pds.fxLook;
  } catch (_) {}
}

const ICON_NAMES = [
  'play', 'stop', 'rewind', 'loop', 'undo', 'redo',
  'keys', 'drums', 'wave', 'cube', 'voice', 'fx',
  'ops', 'score', 'repl', 'browser', 'compose', 'floppy',
  'cpu', 'plus', 'close', 'back', 'mix', 'arrange',
  'export', 'eq', 'mono', 'phase', 'trash', 'lanes',
  'sndmix', 'energy', 'unknown'
];

const TONES = ['', 'blue', 'green', 'amber', 'red', 'violet', 'cyan', 'orange'];

const SECTIONS = [
  { id: 'tokens', num: '01', title: 'Tokens & Palette', sig: ':root · raw_track_color()' },
  { id: 'icons', num: '02', title: 'Geometric Icons', sig: 'p_icon(name, sz)' },
  { id: 'buttons', num: '03', title: 'Buttons & Segments', sig: 'p_btn(...)' },
  { id: 'sliders', num: '04', title: 'InfoSliders', sig: 'p_slider(...)' },
  { id: 'menus', num: '05', title: 'Deep Menus', sig: 'p_menu(...)' },
  { id: 'cube-adsr', num: '06', title: 'Wavecube & ADSR', sig: 'p_cube(...) · SVG' },
  { id: 'lfo-meters', num: '07', title: 'LFOs & Meters', sig: 'p_wave · p_lfo_wave' },
  { id: 'eq', num: '08', title: '4-Band EQ Curve', sig: '.raw-eq-bay.master' },
  { id: 'fx', num: '09', title: 'Hardware FX Units', sig: 'p_fx_unit · p_fx_vis' },
  { id: 'composite', num: '10', title: 'Composite Strips', sig: 'Header · Desk · Auto' },
  { id: 'fields-repl', num: '11', title: 'Fields, REPL & Grids', sig: 'p_field · p_grid' },
  { id: 'modals', num: '12', title: 'Modals & Dialogs', sig: 'p_modal(...)' },
  { id: 'playground', num: '13', title: 'Live Playground', sig: 'S88Spl Evaluator' },
  { id: 'hardware', num: '14', title: 'Knobs, Sliders & Switches', sig: 'p_knob · p_fader · p_toggle · p_spinner' },
];

const LFO_DIVS = [
  '1/32', '1/16 T', '1/16', '1/16 D', '1/8 T',
  '1/8', '1/8 D', '1/4 T', '1/4', '1/4 D',
  '1/2', '1 BAR', '2 BARS', '4 BARS', '8 BARS'
];
const LFO_SHAPES = ['SINE', 'TRI', 'SAW', 'SQR', 'S&H', 'CUBE'];

const FX_SHOWCASE = [
  { id: 'dly', type: 'PING-PONG', slot: 'FX 1', on: true, sync: true, p: [38, 52, 65, 48], labels: ['TIME', 'FDBK', 'DAMP', 'WIDTH'] },
  { id: 'rev', type: 'SHIMMER', slot: 'FX 2', on: true, sync: false, p: [62, 44, 58, 70], labels: ['DECAY', 'SHIFT', 'TONE', 'MIX'] },
  { id: 'mod', type: 'PHASER', slot: 'FX 3', on: true, sync: true, p: [45, 72, 50, 40], labels: ['RATE', 'DEPTH', 'POLES', 'FDBK'] },
  { id: 'dyn', type: 'COMPRESSOR', slot: 'INS 1', on: true, sync: false, p: [34, 62, 42, 55], labels: ['THRESH', 'RATIO', 'ATK', 'REL'] },
  { id: 'flt', type: 'MULTIMODE', slot: 'INS 2', on: true, sync: false, p: [58, 48, 30, 60], labels: ['CUT', 'RES', 'DRIVE', 'MODE'] },
  { id: 'drv', type: 'TAPE', slot: 'INS 3', on: true, sync: false, p: [66, 54, 48, 78], labels: ['DRIVE', 'BIAS', 'FLUT', 'OUT'] },
  { id: 'byp', type: 'HALL', slot: 'BUS 1', on: false, sync: false, p: [50, 50, 50, 50], labels: ['DECAY', 'SIZE', 'DAMP', 'PREDLY'] },
  { id: 'off', type: 'OFF', slot: 'SLOT 4', on: false, sync: false, p: [50, 50, 50, 50], labels: [] },
];

const MENU_DATA = {
  voices: {
    title: 'VOICE ENGINE',
    cols: [
      { key: 'NEURAL-9', items: ['GLASS CHOIR', 'BRASS ENS', 'WARM EP', 'SUB BASS', 'CELLO BOW'] },
      { key: 'PHYSICAL', items: ['CONCERT PIANO', 'PLUCK HARP', 'PIPE ORGAN', 'STEEL DRUM', 'MARIMBA'] },
      { key: 'ANALOG', items: ['SAW LEAD', 'ACID 303', 'PAD SWEEP', 'PWM STRINGS'] },
      { key: 'VOX-ML', items: ['SOPRANO', 'ALTO', 'TENOR', 'BARITONE'] },
    ],
  },
  fx: {
    title: 'DSP-88 FX',
    cols: [
      { key: 'DELAY', items: ['ECHO', 'PING-PONG', 'TAPE ECHO', 'CLOUD', 'BBD'] },
      { key: 'SPACE', items: ['HALL', 'PLATE', 'ROOM', 'SHIMMER', 'SPRING'] },
      { key: 'MOD', items: ['ENSEMBLE', 'FLANGER', 'PHASER', 'TREMOLO', 'ROTARY'] },
      { key: 'DYN', items: ['COMPRESSOR', 'LIMITER', 'MULTIBAND', 'TRANSIENT'] },
      { key: 'FILTER', items: ['FILTER', 'MULTIMODE', 'FORMANT', 'VOCODER'] },
      { key: 'DRIVE', items: ['DRIVE', 'FUZZ', 'TAPE', 'CRUSHER', 'VINYL'] },
    ],
  },
  routing: {
    title: 'OUTPUT BUS',
    items: ['MASTER', 'SUB 1 · DRUMS', 'SUB 2 · BASS', 'SUB 3 · MUSIC', 'SUB 4 · VOX'],
  },
  meter: {
    title: 'TIME SIGNATURE',
    items: ['4/4', '3/4', '6/8', '5/4', '7/8', '11/8', '13/16'],
  },
};

const REPL_CMDS = [
  { cmd: 'bpm 128', cat: 'SONG', desc: 'Set song tempo (20–300 BPM)' },
  { cmd: 'meter 7/8', cat: 'SONG', desc: 'Set song time signature' },
  { cmd: 'len 19', cat: 'NOTE', desc: 'Set arbitrary pattern length (1–256)' },
  { cmd: 'euclid 5 16', cat: 'GEN', desc: 'Euclidean rhythm on active track' },
  { cmd: '= c4 e g b', cat: 'SEQ', desc: 'Enter notes on active pattern' },
  { cmd: 'mute 1', cat: 'MIX', desc: 'Toggle track 1 mute (0/1)' },
  { cmd: 'hear', cat: 'AUD', desc: 'Audition active pattern' },
  { cmd: 'help', cat: 'SYS', desc: 'List REPL commands' },
];

const state = {
  theme: initTheme,
  fxLook: initFxLook,
  density: 'default',
  bwOuter: 1,
  bwInner: 1,
  signalOn: false,
  navFilter: '',
  iconFilter: '',
  iconSize: 20,
  modeTab: 'arrange',
  mirrorVol: 72,
  mirrorPan: 0,
  mirrorWid: 100,
  modPreviewOn: true,
  lastGesture: 'Drag any InfoSlider, handle, or FX graph',
  menuVals: { voices: 'GLASS CHOIR', fx: 'PING-PONG', routing: 'MASTER', meter: '4/4' },
  cube: { x: 0.42, y: 0.58, z: 0.35 },
  adsr: { a: 18, d: 34, s: 66, r: 42 },
  lfo: { shape: 'SINE', sync: true, divIdx: 8 }, // index 8 === '1/4' (1 beat sync!)
  eq: {
    on: true,
    cut: 64,   // 0..127 HPF
    low: 72, lowF: 44,
    mid: 56, midF: 68,
    high: 78, highF: 94,
  },
  autoPts: [
    { bar: 0, val: 0.25 },
    { bar: 2, val: 0.78 },
    { bar: 4, val: 0.42 },
    { bar: 6, val: 0.88 },
    { bar: 8, val: 0.62 },
  ],
  replInput: '',
  replLog: [
    { k: 'out', txt: 'STELLATE 88 SPL REPL · Top-anchored, 0px jump' },
    { k: 'in', txt: 'bpm 124' },
    { k: 'out', txt: 'BPM = 124' },
  ],
  pg: {
    prim: 'p_btn',
    lbl: 'AUDITION',
    tone: 'blue',
    ico: 'play',
    active: true,
    val: 68,
    spread: false,
    fxType: 'SHIMMER',
  },
};

const fxState = new Map(FX_SHOWCASE.map(f => [f.id, { ...f, p: f.p.slice() }]));
const mirrorVolEls = new Set();
const mirrorPanEls = new Set();
const mirrorWidEls = new Set();
let splSession = null;
let toastTimer = 0;
let activeMenu = null;
let activeModalClose = null;
let animRaf = 0;
let lfoTickT0 = performance.now();
let catalogResizeObserver = null;

function toast(msg) {
  const el = document.getElementById('cl-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 1600);
}

function copyText(txt, label) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(() => toast('Copied: ' + (label || txt))).catch(() => toast(label || txt));
  } else {
    toast(label || txt);
  }
}

function formatVal(v, fmt, unit) {
  if (fmt === 'time') {
    const r = Math.round(v);
    return r >= 1000 ? (r / 1000).toFixed(2) + 's' : r + 'ms';
  }
  if (fmt === 'pan') {
    const r = Math.round(v);
    return r === 0 ? 'C' : (r < 0 ? 'L' + Math.abs(r) : 'R' + r);
  }
  const clean = Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : String(Math.round(v * 10) / 10);
  return clean + (unit || '');
}

async function bootSpl() {
  const cache = new Map();
  const sess = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
  const host = {
    song: () => ({}),
    here: () => ({}),
    has: () => false,
    check: () => [],
    exec: () => false,
    whyNot: () => '',
    lib: async name => {
      if (cache.has(name)) return cache.get(name);
      const res = await fetch('spl/libraries/' + name + '.spl', { cache: 'default' });
      if (!res.ok) return null;
      const text = await res.text();
      cache.set(name, text);
      return text;
    },
  };
  const r = await window.S88Spl.run('use "ui-prim"', host, sess);
  if (!r.ok) throw new Error('ui-prim.spl failed: line ' + r.line + ' ' + r.error);
  splSession = { sess, host };
}

async function splCall(fnName, ...args) {
  const here = {};
  const exprs = [];
  args.forEach((a, i) => {
    here['a' + i] = a === undefined ? null : a;
    exprs.push('here.a' + i);
  });
  const src = 'let __cl_out = ' + fnName + '(' + exprs.join(', ') + ')';
  const r = await window.S88Spl.run(src, { ...splSession.host, here: () => here }, splSession.sess);
  if (!r.ok) throw new Error(fnName + ': ' + r.error);
  return splSession.sess.vars.get('__cl_out');
}

function el(tag, cls, attrs, ch) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === false || v == null) continue;
      n.setAttribute(k, v === true ? '' : String(v));
    }
  }
  if (typeof ch === 'string') n.textContent = ch;
  else if (Array.isArray(ch)) ch.forEach(c => { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
  return n;
}

function mountVNode(node, parentSvg = false, handlers = {}) {
  if (!node) return null;
  if (node.t === 'frag') {
    const f = document.createDocumentFragment();
    (node.ch || []).forEach(c => { const m = mountVNode(c, parentSvg, handlers); if (m) f.appendChild(m); });
    return f;
  }
  const isSvg = !!(node.svg || parentSvg);
  const dom = isSvg ? document.createElementNS(SVG_NS, node.t) : document.createElement(node.t);
  if (node.c) {
    if (isSvg) dom.setAttribute('class', node.c);
    else dom.className = node.c;
  }
  if (node.a) {
    for (const [k, val] of Object.entries(node.a)) {
      if (val === false || val == null) continue;
      if (val === true && !isSvg && (k === 'disabled' || k === 'checked' || k === 'readonly')) dom[k === 'readonly' ? 'readOnly' : k] = true;
      else dom.setAttribute(k, val === true ? '' : String(val));
    }
  }
  if (node.s) {
    for (const [k, val] of Object.entries(node.s)) {
      if (k.startsWith('--')) dom.style.setProperty(k, String(val));
      else dom.style[k] = String(val);
    }
  }
  if (node.txt != null) dom.textContent = String(node.txt);
  if (Array.isArray(node.ch)) {
    node.ch.forEach(c => { const m = mountVNode(c, isSvg, handlers); if (m) dom.appendChild(m); });
  }
  if (node.v != null && !isSvg) dom.value = String(node.v);
  if (node.on) {
    for (const [evName, act] of Object.entries(node.on)) {
      dom.addEventListener(evName, ev => {
        if (act.stop) ev.stopPropagation();
        if (act.prevent) ev.preventDefault();
        if (handlers.onAction) handlers.onAction(act, ev, dom);
      });
    }
  }
  if (node.drag && node.drag.kind === 'infoslider' && window.S88Studio && window.S88Studio.attachInfoSlider) {
    const spec = {
      ...node.drag,
      update: (v, quiet) => {
        if (handlers.onSlider) handlers.onSlider(v, quiet, dom, node.drag);
        updateInspector(node.drag.lbl, v, formatVal(v, node.drag.fmt, node.drag.unit));
      },
    };
    window.S88Studio.attachInfoSlider(dom, spec, {
      formatInfoSliderVal: formatVal,
      dispatchAction: () => {},
      scheduleRender: () => {},
    });
  }
  if (node.drag && node.drag.kind === 'hwcontrol') {
    window.S88HwControls.attachControl(dom, node.drag, { format: formatVal, update: v => {
      if (handlers.onSlider) handlers.onSlider(v, false, dom, node.drag);
      updateInspector(node.drag.lbl, v, v + node.drag.unit);
    } });
  }
  return dom;
}

function updateInspector(lbl, rawVal, fmtText) {
  state.lastGesture = `${lbl} = ${rawVal} (${fmtText})`;
  const elOut = document.getElementById('cl-gesture-readout');
  if (elOut) elOut.textContent = state.lastGesture;
}

function syncMirrorSet(set, val) {
  set.forEach(node => {
    if (!node.classList.contains('dragging') && typeof node.setInfoValue === 'function') {
      node.setInfoValue(val);
    }
  });
}

function applyThemeAttrs() {
  const root = document.documentElement;
  root.dataset.theme = state.theme;
  root.dataset.fxLook = state.fxLook;
  root.dataset.density = state.density;
  root.style.setProperty('--bw-outer', state.bwOuter + 'px');
  root.style.setProperty('--bw-inner', state.bwInner + 'px');
}

function makeCard(title, rightBadge, bodyContent, footLeft, footRight) {
  const hdr = el('div', 'cl-card-hdr', null, [
    el('span', '', null, title),
    rightBadge ? el('span', 'cl-sec-sig', null, rightBadge) : null,
  ]);
  const body = el('div', 'cl-card-body', null, Array.isArray(bodyContent) ? bodyContent : [bodyContent]);
  const kids = [hdr, body];
  if (footLeft || footRight) {
    kids.push(el('div', 'cl-card-foot', null, [
      el('span', '', null, footLeft || ''),
      el('span', '', null, footRight || ''),
    ]));
  }
  return el('div', 'cl-card', null, kids);
}

function makeSectionHeader(sec, note) {
  return el('div', 'cl-sec-hdr', null, [
    el('div', 'cl-sec-title-grp', null, [
      el('span', 'cl-sec-idx', null, sec.num),
      el('h2', 'cl-sec-title', null, sec.title),
      el('span', 'cl-sec-sig', null, sec.sig),
    ]),
    note ? el('p', 'cl-sec-note', null, note) : null,
  ]);
}

function closeMenu() {
  if (!activeMenu) return;
  activeMenu.remove();
  activeMenu = null;
}

function openMenuPopover(triggerEl, menuId, onPick) {
  closeMenu();
  const data = MENU_DATA[menuId];
  if (!data) return;
  const pop = el('div', 'cl-menu-pop', { role: 'menu', 'aria-label': data.title });
  const renderCols = (selCat) => {
    pop.innerHTML = '';
    if (data.cols) {
      const catCol = el('div', 'cl-menu-col', null, [el('div', 'cl-menu-col-hdr', null, data.title)]);
      data.cols.forEach(c => {
        const b = el('button', 'cl-menu-item' + (c.key === selCat ? ' focused' : ''), { type: 'button', role: 'menuitem' }, [
          el('span', '', null, c.key),
          el('span', '', null, '▸'),
        ]);
        b.addEventListener('mouseenter', () => renderCols(c.key));
        b.addEventListener('click', ev => { ev.stopPropagation(); renderCols(c.key); });
        catCol.appendChild(b);
      });
      pop.appendChild(catCol);
      const activeCol = data.cols.find(c => c.key === selCat) || data.cols[0];
      const itemCol = el('div', 'cl-menu-col', null, [el('div', 'cl-menu-col-hdr', null, activeCol.key)]);
      activeCol.items.forEach(it => {
        const b = el('button', 'cl-menu-item' + (state.menuVals[menuId] === it ? ' selected' : ''), { type: 'button', role: 'menuitemradio', 'aria-checked': state.menuVals[menuId] === it ? 'true' : 'false' }, [
          el('span', '', null, it),
          state.menuVals[menuId] === it ? el('span', '', null, '●') : null,
        ]);
        b.addEventListener('click', ev => {
          ev.stopPropagation();
          state.menuVals[menuId] = it;
          onPick(it);
          closeMenu();
        });
        itemCol.appendChild(b);
      });
      pop.appendChild(itemCol);
    } else {
      const col = el('div', 'cl-menu-col', null, [el('div', 'cl-menu-col-hdr', null, data.title)]);
      data.items.forEach(it => {
        const b = el('button', 'cl-menu-item' + (state.menuVals[menuId] === it ? ' selected' : ''), { type: 'button', role: 'menuitemradio', 'aria-checked': state.menuVals[menuId] === it ? 'true' : 'false' }, [
          el('span', '', null, it),
          state.menuVals[menuId] === it ? el('span', '', null, '●') : null,
        ]);
        b.addEventListener('click', ev => {
          ev.stopPropagation();
          state.menuVals[menuId] = it;
          onPick(it);
          closeMenu();
        });
        col.appendChild(b);
      });
      pop.appendChild(col);
    }
  };
  renderCols(data.cols ? data.cols[0].key : null);
  document.body.appendChild(pop);
  const r = triggerEl.getBoundingClientRect();
  const pr = pop.getBoundingClientRect();
  const left = clamp(r.left, 8, Math.max(8, window.innerWidth - pr.width - 8));
  const top = r.bottom + 4 + pr.height <= window.innerHeight ? r.bottom + 4 : Math.max(8, r.top - pr.height - 4);
  pop.style.left = left + 'px';
  pop.style.top = top + 'px';
  activeMenu = pop;
}

document.addEventListener('click', e => {
  if (activeMenu && !activeMenu.contains(e.target) && !e.target.closest('.p-menu')) closeMenu();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (activeMenu) { closeMenu(); return; }
    if (activeModalClose) { activeModalClose(); return; }
  }
});

// ---- Canvas & SVG Interactive Painters ----
function prepHiDpiCanvas(cvs, fallbackW, fallbackH) {
  if (!cvs) return null;
  const ctx = cvs.getContext && cvs.getContext('2d');
  if (!ctx) return null;
  const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  const rect = cvs.getBoundingClientRect ? cvs.getBoundingClientRect() : { width: 0, height: 0 };
  const w = Math.max(16, Math.round(rect.width || cvs.clientWidth || fallbackW || 120));
  const h = Math.max(14, Math.round(rect.height || cvs.clientHeight || fallbackH || 24));
  const pw = Math.round(w * dpr);
  const ph = Math.round(h * dpr);
  if (cvs.width !== pw || cvs.height !== ph) {
    cvs.width = pw;
    cvs.height = ph;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h, dpr };
}

function syncSvgViewBox(svg, fallbackW, fallbackH) {
  if (!svg) return null;
  const r = svg.getBoundingClientRect ? svg.getBoundingClientRect() : { width: 0, height: 0 };
  const w = Math.max(40, Math.round(r.width || svg.clientWidth || fallbackW || 200));
  const h = Math.max(24, Math.round(r.height || svg.clientHeight || fallbackH || 76));
  const vb = `0 0 ${w} ${h}`;
  if (svg.getAttribute('viewBox') !== vb) svg.setAttribute('viewBox', vb);
  if (svg.hasAttribute('preserveAspectRatio')) svg.removeAttribute('preserveAspectRatio');
  return { w, h };
}

function paintWavecube(cvs, waveCvs) {
  const prep = prepHiDpiCanvas(cvs, 248, 148);
  if (!prep) return;
  const { ctx, w, h } = prep;
  const cs = getComputedStyle(document.documentElement);
  const ink = cs.getPropertyValue('--ink').trim() || '#111111';
  const bg = cs.getPropertyValue('--screen-bg').trim() || '#FFFFFF';
  const grid = cs.getPropertyValue('--screen-grid').trim() || '#DFDDD4';
  const rec = cs.getPropertyValue('--rec').trim() || '#E8E5DC';
  const mut = cs.getPropertyValue('--mut').trim() || '#6E6E66';
  const blue = cs.getPropertyValue('--blue').trim() || '#1D5BFF';
  const red = cs.getPropertyValue('--red').trim() || '#E52521';
  const amber = cs.getPropertyValue('--amber').trim() || '#FFB800';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const zRailW = 16;
  const zRailX = w - zRailW;

  // True isometric projection matching ui/spl-ui.js drawAllWavecubeCanvases
  const cx = zRailX * 0.5;
  const cy = h * 0.53;
  const edge = Math.max(16, Math.min((zRailX - 24) / 1.732, (h - 24) / 2.0));
  const sx = edge * 0.866;
  const sy = edge * 0.50;
  const sz = edge * 1.00;
  const proj = (px, py, pz) => {
    const rx = px - 0.5, ry = py - 0.5, rz = pz - 0.5;
    return [cx + (rx - ry) * sx, cy + (rx + ry) * sy - rz * sz];
  };
  const corners = [
    proj(0, 0, 0), proj(1, 0, 0), proj(1, 1, 0), proj(0, 1, 0),
    proj(0, 0, 1), proj(1, 0, 1), proj(1, 1, 1), proj(0, 1, 1),
  ];

  // Dashed hidden back edges
  ctx.strokeStyle = grid;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([2, 2]);
  for (const [a, b] of [[0, 1], [0, 3], [0, 4]]) {
    ctx.beginPath();
    ctx.moveTo(corners[a][0], corners[a][1]);
    ctx.lineTo(corners[b][0], corners[b][1]);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Active Z-slice plane
  const zL = clamp(state.cube.z, 0, 1);
  const zp = [proj(0, 0, zL), proj(1, 0, zL), proj(1, 1, zL), proj(0, 1, zL)];
  ctx.fillStyle = blue;
  ctx.globalAlpha = 0.16;
  ctx.beginPath();
  ctx.moveTo(zp[0][0], zp[0][1]);
  ctx.lineTo(zp[1][0], zp[1][1]);
  ctx.lineTo(zp[2][0], zp[2][1]);
  ctx.lineTo(zp[3][0], zp[3][1]);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = blue;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Bold front wireframe edges
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  ctx.lineJoin = 'round';
  for (const [a, b] of [[1, 2], [2, 3], [4, 5], [5, 6], [6, 7], [7, 4], [1, 5], [2, 6], [3, 7]]) {
    ctx.beginPath();
    ctx.moveTo(corners[a][0], corners[a][1]);
    ctx.lineTo(corners[b][0], corners[b][1]);
    ctx.stroke();
  }

  // Drop-line to floor + square cursor
  const xL = clamp(state.cube.x, 0, 1);
  const yL = clamp(state.cube.y, 0, 1);
  const orb = proj(xL, yL, zL);
  const flr = proj(xL, yL, 0);
  ctx.strokeStyle = mut;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 2]);
  ctx.beginPath();
  ctx.moveTo(orb[0], orb[1]);
  ctx.lineTo(flr[0], flr[1]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = red;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  ctx.fillRect(orb[0] - 4.5, orb[1] - 4.5, 9, 9);
  ctx.strokeRect(orb[0] - 4.5, orb[1] - 4.5, 9, 9);

  // Crisp X / Y / Z axis labels
  ctx.font = '800 9px ui-monospace, Menlo, monospace';
  ctx.fillStyle = ink;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('X', Math.min(zRailX - 10, corners[1][0] + 4), corners[1][1] + 1);
  ctx.textAlign = 'right';
  ctx.fillText('Y', Math.max(10, corners[3][0] - 4), corners[3][1] + 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('Z', corners[4][0], Math.max(11, corners[4][1] - 3));

  // Z-elevator rail on the right
  const railEdge = Math.floor(zRailX) + 0.5;
  ctx.fillStyle = rec;
  ctx.fillRect(zRailX, 0, zRailW, h);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(railEdge, 0);
  ctx.lineTo(railEdge, h);
  ctx.stroke();

  const rMid = zRailX + zRailW * 0.5;
  const rTop = 16;
  const rBot = h - 9;
  ctx.strokeStyle = mut;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rMid, rTop);
  ctx.lineTo(rMid, rBot);
  ctx.stroke();

  const zThumbY = rBot - zL * Math.max(1, rBot - rTop);
  ctx.fillStyle = amber;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  ctx.fillRect(rMid - 5, zThumbY - 4, 10, 8);
  ctx.strokeRect(rMid - 5, zThumbY - 4, 10, 8);

  ctx.font = '800 8px ui-monospace, Menlo, monospace';
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Z', rMid, 4);

  if (waveCvs) {
    const wp = prepHiDpiCanvas(waveCvs, 320, 48);
    if (!wp) return;
    const { ctx: wc, w: ww, h: wh } = wp;
    wc.fillStyle = bg;
    wc.fillRect(0, 0, ww, wh);
    const midY = Math.floor(wh * 0.5) + 0.5;
    wc.strokeStyle = grid;
    wc.lineWidth = 1;
    wc.beginPath();
    wc.moveTo(0, midY);
    wc.lineTo(ww, midY);
    wc.stroke();
    wc.strokeStyle = blue;
    wc.lineWidth = 2;
    wc.lineJoin = 'round';
    wc.beginPath();
    for (let i = 0; i <= ww; i += 1) {
      const u = i / ww;
      const t = u * Math.PI * 2;
      const sine = Math.sin(t);
      const tri = (2 / Math.PI) * Math.asin(Math.sin(t));
      const saw = i === ww ? 1 : (((u * 2) % 2) - 1);
      const sqr = Math.sin(t) >= 0 ? 0.9 : -0.9;
      const ab = sine * (1 - xL) + tri * xL;
      const cd = saw * (1 - xL) + sqr * xL;
      const mix = (ab * (1 - yL) + cd * yL) * (0.7 + zL * 0.3);
      const yy = wh * 0.5 - mix * (wh * 0.36);
      if (i === 0) wc.moveTo(i, yy);
      else wc.lineTo(i, yy);
    }
    wc.stroke();
  }
}

function paintAdsrSvg(svg, readoutEl) {
  const dim = syncSvgViewBox(svg, 320, 120);
  if (!dim) return;
  const { w, h } = dim;
  const pad = 12;
  const innerW = Math.max(40, w - pad * 2);
  const { a, d, s, r } = state.adsr;
  const x0 = pad, y0 = h - pad;
  const xA = x0 + (a / 100) * innerW * 0.25;
  const yA = pad;
  const xD = xA + (d / 100) * innerW * 0.25;
  const yS = pad + (1 - s / 100) * (h - pad * 2);
  const xS = xD + innerW * 0.16;
  const xR = Math.min(w - pad, xS + (r / 100) * innerW * 0.32);
  const cs = getComputedStyle(document.documentElement);
  const col = cs.getPropertyValue('--violet').trim() || '#7B2CBF';
  const ink = cs.getPropertyValue('--ink').trim() || '#111111';
  const grid = cs.getPropertyValue('--screen-grid').trim() || '#DFDDD4';
  const path = `M${x0},${y0} L${xA.toFixed(1)},${yA} L${xD.toFixed(1)},${yS.toFixed(1)} L${xS.toFixed(1)},${yS.toFixed(1)} L${xR.toFixed(1)},${y0}`;
  const fillPath = `${path} Z`;
  svg.innerHTML =
    `<line x1="${pad}" y1="${h/2}" x2="${w-pad}" y2="${h/2}" stroke="${grid}" stroke-width="1"/>` +
    `<path d="${fillPath}" fill="${col}" fill-opacity="0.18" stroke="none"/>` +
    `<path d="${path}" fill="none" stroke="${col}" stroke-width="2.4"/>` +
    `<circle data-env-handle="a" cx="${xA.toFixed(1)}" cy="${yA}" r="6" fill="#FFB800" stroke="${ink}" stroke-width="2"/>` +
    `<circle data-env-handle="d" cx="${xD.toFixed(1)}" cy="${yS.toFixed(1)}" r="6" fill="#0099CC" stroke="${ink}" stroke-width="2"/>` +
    `<circle data-env-handle="r" cx="${xR.toFixed(1)}" cy="${y0}" r="6" fill="#E52521" stroke="${ink}" stroke-width="2"/>`;
  if (readoutEl) {
    readoutEl.textContent = `A ${Math.round(a * 12)}ms · D ${Math.round(d * 18)}ms · S ${Math.round(s)}% · R ${Math.round(r * 24)}ms`;
  }
}

function paintEqSvg(svg, readoutEl) {
  const dim = syncSvgViewBox(svg, 224, 76);
  if (!dim) return;
  const { w, h } = dim;
  const cs = getComputedStyle(document.documentElement);
  const ink = cs.getPropertyValue('--ink').trim() || '#111111';
  const grid = cs.getPropertyValue('--screen-grid').trim() || '#DFDDD4';
  const cyan = cs.getPropertyValue('--cyan').trim() || '#0099CC';
  const on = state.eq.on;
  const toDb = v => ((v - 64) / 63) * 15;
  const dbToY = db => h * 0.5 - (db / 18) * (h * 0.44);
  const bands = [
    { key: 'cut', x: 8 + (state.eq.cut / 127) * (w * 0.24), db: 0, col: '#E52521' },
    { key: 'low', x: w * 0.08 + (state.eq.lowF / 127) * (w * 0.34), db: toDb(state.eq.low), col: '#FFB800' },
    { key: 'mid', x: w * 0.22 + (state.eq.midF / 127) * (w * 0.48), db: toDb(state.eq.mid), col: '#00A859' },
    { key: 'high', x: w * 0.60 + (state.eq.highF / 127) * (w * 0.34), db: toDb(state.eq.high), col: '#1D5BFF' },
  ];
  const sigma = Math.max(18, w * 0.15);
  const stepX = Math.max(2, Math.round(w / 64));
  let pts = '';
  for (let x = 0; x <= w; x += stepX) {
    let db = 0;
    if (on) {
      for (const b of bands) {
        if (b.key === 'cut') {
          if (x < b.x) db -= (b.x - x) * 0.45;
        } else {
          const dx = (x - b.x) / sigma;
          db += b.db * Math.exp(-dx * dx);
        }
      }
    }
    const y = clamp(dbToY(db), 3, h - 3);
    pts += (pts ? ' ' : '') + x + ',' + y.toFixed(1);
  }
  const circles = bands.map(b => {
    const cy = clamp(dbToY(on ? b.db : 0), 7, h - 7);
    return `<circle data-eq-band="${b.key}" cx="${b.x.toFixed(1)}" cy="${cy.toFixed(1)}" r="5.5" fill="${b.col}" stroke="${ink}" stroke-width="2" style="cursor:grab"/>`;
  }).join('');
  svg.innerHTML =
    `<line x1="0" y1="${h/2}" x2="${w}" y2="${h/2}" stroke="${grid}" stroke-width="1"/>` +
    `<line x1="${w*0.25}" y1="0" x2="${w*0.25}" y2="${h}" stroke="${grid}" stroke-width="1"/>` +
    `<line x1="${w*0.5}" y1="0" x2="${w*0.5}" y2="${h}" stroke="${grid}" stroke-width="1"/>` +
    `<line x1="${w*0.75}" y1="0" x2="${w*0.75}" y2="${h}" stroke="${grid}" stroke-width="1"/>` +
    `<polyline points="${pts}" fill="none" stroke="${on ? cyan : grid}" stroke-width="2.4"/>` +
    circles;
  if (readoutEl) {
    readoutEl.textContent = on
      ? `LOW ${toDb(state.eq.low).toFixed(1)}dB · MID ${toDb(state.eq.mid).toFixed(1)}dB · HI ${toDb(state.eq.high).toFixed(1)}dB`
      : 'EQ BYPASSED';
  }
}

function paintFxSvg(svg, st, phase = 0) {
  const dim = syncSvgViewBox(svg, 200, 56);
  if (!dim) return;
  const { w, h } = dim;
  const kind = svg.getAttribute('data-fx-kind') || 'field';
  const cs = getComputedStyle(document.documentElement);
  const grid = cs.getPropertyValue('--screen-grid').trim() || '#DFDDD4';
  const ink = cs.getPropertyValue('--ink').trim() || '#111111';
  const p0 = st.p[0] / 100, p1 = st.p[1] / 100, p2 = st.p[2] / 100;
  let body = `<line x1="0" y1="${h/2}" x2="${w}" y2="${h/2}" stroke="${grid}" stroke-width="1"/>`;
  const accentMap = {
    taps: cs.getPropertyValue('--fx-delay').trim() || '#0099CC',
    space: cs.getPropertyValue('--fx-space').trim() || '#7B2CBF',
    cycle: cs.getPropertyValue('--fx-mod').trim() || '#00A859',
    transfer: st.type === 'TAPE' ? (cs.getPropertyValue('--fx-drive').trim() || '#E52521') : (cs.getPropertyValue('--fx-dyn').trim() || '#D99B00'),
    response: cs.getPropertyValue('--fx-filter').trim() || '#1D5BFF',
    field: ink,
  };
  const col = accentMap[kind] || ink;
  if (kind === 'taps') {
    const gap = 14 + p0 * 24;
    let amp = h * 0.78;
    for (let x = 14; x < w - 6 && amp > 3; x += gap) {
      body += `<rect x="${x.toFixed(1)}" y="${(h - amp - 4).toFixed(1)}" width="8" height="${amp.toFixed(1)}" fill="${col}" stroke="${ink}" stroke-width="1.2"/>`;
      amp *= 0.42 + p1 * 0.42;
    }
  } else if (kind === 'space') {
    let pts = `0,${h - 6}`;
    for (let x = 0; x <= w; x += 6) {
      const env = Math.exp(-x / (40 + p0 * 140));
      const y = h - 6 - env * (h - 14) * (0.72 + 0.25 * Math.sin(x * (0.14 + p1 * 0.15) + phase));
      pts += ` ${x},${y.toFixed(1)}`;
    }
    pts += ` ${w},${h - 6}`;
    body += `<polygon points="${pts}" fill="${col}" fill-opacity="0.24" stroke="${col}" stroke-width="2.2"/>`;
  } else if (kind === 'cycle') {
    let pts = '';
    for (let x = 0; x <= w; x += 4) {
      const y = h * 0.5 - Math.sin((x / w) * Math.PI * (2 + p0 * 6) + phase) * (h * 0.36 * (0.3 + p1 * 0.7));
      pts += `${x},${y.toFixed(1)} `;
    }
    body += `<polyline points="${pts.trim()}" fill="none" stroke="${col}" stroke-width="2.5"/>`;
  } else if (kind === 'transfer') {
    let pts = '';
    for (let i = 0; i <= 40; i++) {
      const u = i / 40;
      const out = st.type === 'TAPE' ? Math.tanh(u * (1 + p0 * 4)) / Math.tanh(1 + p0 * 4) : (u < p0 ? u : p0 + (u - p0) / (1 + p1 * 6));
      pts += `${(u * w).toFixed(1)},${(h - 4 - out * (h - 10)).toFixed(1)} `;
    }
    body += `<line x1="0" y1="${h-4}" x2="${w}" y2="6" stroke="${grid}" stroke-width="1" stroke-dasharray="3 3"/>`;
    body += `<polyline points="${pts.trim()}" fill="none" stroke="${col}" stroke-width="2.6"/>`;
  } else if (kind === 'response') {
    const cx = 24 + p0 * (w - 48);
    let pts = '';
    for (let x = 0; x <= w; x += 4) {
      const roll = x < cx ? 0 : (x - cx) * 0.72;
      const peak = Math.exp(-Math.pow((x - cx) / 14, 2)) * p1 * 22;
      const y = clamp(h * 0.52 + roll - peak, 4, h - 4);
      pts += `${x},${y.toFixed(1)} `;
    }
    body += `<polyline points="${pts.trim()}" fill="none" stroke="${col}" stroke-width="2.6"/>`;
  } else {
    body += `<line x1="10" y1="${h-10}" x2="${w-10}" y2="10" stroke="${col}" stroke-width="2"/>`;
  }
  svg.innerHTML = body;
}

function paintAutoSvg(svg) {
  const dim = syncSvgViewBox(svg, 640, 76);
  if (!dim) return;
  const { w, h } = dim;
  const padX = 8, padY = 8;
  const innerW = Math.max(16, w - padX * 2);
  const innerH = Math.max(16, h - padY * 2);
  const cs = getComputedStyle(document.documentElement);
  const ink = cs.getPropertyValue('--ink').trim() || '#111111';
  const grid = cs.getPropertyValue('--screen-grid').trim() || '#DFDDD4';
  const blue = cs.getPropertyValue('--blue').trim() || '#1D5BFF';
  const sorted = state.autoPts.slice().sort((a, b) => a.bar - b.bar);
  const mapX = bar => padX + (bar / 8) * innerW;
  const mapY = val => padY + (1 - val) * innerH;
  const poly = sorted.map(p => `${mapX(p.bar).toFixed(1)},${mapY(p.val).toFixed(1)}`).join(' ');
  const dots = sorted.map((p, i) => {
    const cx = mapX(p.bar).toFixed(1);
    const cy = mapY(p.val).toFixed(1);
    return `<circle data-auto-pt="${i}" cx="${cx}" cy="${cy}" r="5.5" fill="${blue}" stroke="${ink}" stroke-width="2"/>`;
  }).join('');
  svg.innerHTML =
    `<line x1="0" y1="${h/2}" x2="${w}" y2="${h/2}" stroke="${grid}" stroke-width="1"/>` +
    [2, 4, 6].map(b => `<line x1="${mapX(b).toFixed(1)}" y1="0" x2="${mapX(b).toFixed(1)}" y2="${h}" stroke="${grid}" stroke-width="1"/>`).join('') +
    `<polyline points="${poly}" fill="none" stroke="${blue}" stroke-width="2.4"/>` +
    dots;
}

function evalLfoShape(shape, u) {
  const p = ((u % 1) + 1) % 1;
  if (shape === 'SINE') return Math.sin(p * Math.PI * 2);
  if (shape === 'TRI') return p < 0.5 ? p * 4 - 1 : 3 - p * 4;
  if (shape === 'SAW') return p * 2 - 1;
  if (shape === 'SQR') return p < 0.5 ? 0.85 : -0.85;
  if (shape === 'S&H') return Math.sin(Math.floor(p * 6) * 2.1);
  return Math.sin(p * Math.PI * 2) * 0.65 + Math.cos(p * Math.PI * 6) * 0.35;
}

function paintLfoCanvas(cvs, shape, active, tSec, accentVar) {
  const prep = prepHiDpiCanvas(cvs, 120, 28);
  if (!prep) return;
  const { ctx, w, h } = prep;
  const cs = getComputedStyle(document.documentElement);
  const bg = cs.getPropertyValue('--screen-bg').trim() || '#FFFFFF';
  const grid = cs.getPropertyValue('--screen-grid').trim() || '#DFDDD4';
  const slotCol = accentVar ? cs.getPropertyValue(accentVar).trim() : '';
  const col = slotCol || (shape === 'CUBE'
    ? (cs.getPropertyValue('--violet').trim() || '#7B2CBF')
    : (active ? (cs.getPropertyValue('--blue').trim() || '#1D5BFF') : (cs.getPropertyValue('--mut').trim() || '#4A4A44')));

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const midY = Math.floor(h * 0.5) + 0.5;
  ctx.strokeStyle = grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, midY);
  ctx.lineTo(w, midY);
  ctx.stroke();

  const amp = Math.max(4, h * 0.5 - 4);
  const phOff = active && state.signalOn ? tSec * 0.7 : 0;
  const steps = Math.max(64, Math.min(240, Math.round(w)));
  const mapY = val => h * 0.5 - val * amp;

  // Flat tint fill under the waveform
  ctx.beginPath();
  ctx.moveTo(0, midY);
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    ctx.lineTo(u * w, mapY(evalLfoShape(shape, u + phOff)));
  }
  ctx.lineTo(w, midY);
  ctx.closePath();
  ctx.fillStyle = col;
  ctx.globalAlpha = active ? 0.14 : 0.06;
  ctx.fill();
  ctx.globalAlpha = 1;

  // Crisp waveform stroke
  ctx.strokeStyle = col;
  ctx.lineWidth = active ? 1.8 : 1.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = u * w;
    const y = mapY(evalLfoShape(shape, u + phOff));
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Subtle phase hairline and indicator dot when signal is running
  if (active && state.signalOn) {
    const phNow = ((tSec * 0.7) % 1 + 1) % 1;
    const px = phNow * w;
    const py = mapY(evalLfoShape(shape, phNow + phOff));
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(px, py, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

// ---- Main Render ----
async function buildCatalog() {
  const app = document.getElementById('cl-app');
  app.innerHTML = '';

  // TOP BAR
  const topControls = el('div', 'cl-top-controls');
  const makeSeg = async (label, opts, current, onSelect) => {
    const grp = el('div', 'cl-seg-wrap', null, [el('span', 'cl-seg-lbl', null, label)]);
    for (const o of opts) {
      const btn = mountVNode(await splCall('p_btn', '', o.lbl, o.val === current, o.tone || 'blue', label + ': ' + o.lbl, { do: 'pick' }), false, {
        onAction: () => {
          onSelect(o.val);
          grp.querySelectorAll('.p-btn').forEach(b => {
            const on = b.textContent.trim() === o.lbl;
            b.classList.toggle('active', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
          });
        },
      });
      grp.appendChild(btn);
    }
    return grp;
  };
  topControls.appendChild(await makeSeg('THEME', [
    { val: 'studio', lbl: 'STUDIO', tone: 'blue' },
    { val: 'chalk', lbl: 'CHALK', tone: 'blue' },
    { val: 'slate', lbl: 'SLATE', tone: 'blue' },
    { val: 'obsidian', lbl: 'OBSIDIAN', tone: 'blue' },
  ], state.theme, v => { state.theme = v; applyThemeAttrs(); repaintDynamicVisuals(); }));

  topControls.appendChild(await makeSeg('FX', [
    { val: 'color', lbl: 'COLOR', tone: 'violet' },
    { val: 'mono', lbl: 'MONO', tone: 'violet' },
    { val: 'solid', lbl: 'SOLID', tone: 'violet' },
  ], state.fxLook, v => { state.fxLook = v; applyThemeAttrs(); repaintDynamicVisuals(); }));

  topControls.appendChild(await makeSeg('SIZE', [
    { val: 'compact', lbl: 'SM', tone: 'amber' },
    { val: 'default', lbl: 'MD', tone: 'amber' },
    { val: 'comfort', lbl: 'LG', tone: 'amber' },
  ], state.density, v => { state.density = v; applyThemeAttrs(); repaintDynamicVisuals(); }));

  const outSl = mountVNode(await splCall('p_slider', 'OUTER', 1, 5, 1, state.bwOuter, state.bwOuter + 'px', { do: 'noop' }, { col: '#111111', def: 1, unit: 'px', cls: 'cl-stroke-sl' }), false, {
    onSlider: v => { state.bwOuter = v; applyThemeAttrs(); },
  });
  const inSl = mountVNode(await splCall('p_slider', 'INNER', 1, 4, 1, state.bwInner, state.bwInner + 'px', { do: 'noop' }, { col: '#4A4A44', def: 1, unit: 'px', cls: 'cl-stroke-sl' }), false, {
    onSlider: v => { state.bwInner = v; applyThemeAttrs(); },
  });
  topControls.appendChild(outSl);
  topControls.appendChild(inSl);

  const sigBtn = mountVNode(await splCall('p_btn', 'wave', 'SIGNAL OFF', false, 'green', 'Toggle live simulated meter/scope/LFO signal', { do: 'sig' }), false, {
    onAction: (_a, _e, btn) => {
      state.signalOn = !state.signalOn;
      btn.classList.toggle('active', state.signalOn);
      btn.setAttribute('aria-pressed', state.signalOn ? 'true' : 'false');
      const lbl = btn.querySelector('.p-lbl');
      if (lbl) lbl.textContent = state.signalOn ? 'SIGNAL ON' : 'SIGNAL OFF';
      if (state.signalOn) startSignalLoop();
      else repaintDynamicVisuals();
    },
  });
  topControls.appendChild(sigBtn);

  const resetBtn = mountVNode(await splCall('p_btn', 'undo', 'RESET', false, '', 'Reset theme, density & stroke tokens', { do: 'rst' }), false, {
    onAction: () => {
      state.theme = 'studio'; state.fxLook = 'color'; state.density = 'default';
      state.bwOuter = 1; state.bwInner = 1;
      applyThemeAttrs();
      buildCatalog();
      toast('Tokens reset to Studio defaults');
    },
  });
  topControls.appendChild(resetBtn);
  if (!isEmbed) topControls.appendChild(el('a', 'cl-open-daw', { href: 'index.html' }, 'OPEN DAW ▸'));

  const topBar = el('header', 'cl-top', null, [
    el('div', 'cl-brand', null, [
      el('span', 'cl-logo', null, 'S88'),
      el('span', 'cl-brand-title', null, 'COMPONENT LIBRARY'),
      el('span', 'cl-brand-sub', null, 'LIVE · ui-prim.spl'),
    ]),
    topControls,
  ]);

  // BODY: NAV + MAIN
  const navList = el('nav', 'cl-nav-list', { 'aria-label': 'Component sections' });
  const sectionNodes = new Map();
  SECTIONS.forEach((sec, idx) => {
    const b = el('button', 'cl-nav-btn' + (idx === 0 ? ' active' : ''), { type: 'button', 'data-nav-id': sec.id }, [
      el('span', 'cl-nav-num', null, sec.num),
      el('span', '', null, sec.title),
    ]);
    b.addEventListener('click', () => {
      const target = sectionNodes.get(sec.id);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      navList.querySelectorAll('.cl-nav-btn').forEach(x => x.classList.toggle('active', x === b));
    });
    navList.appendChild(b);
  });

  const navSearch = mountVNode(await splCall('p_field', 'cl-nav-search', '', 'Filter sections…', { do: 'in' }, null, false, 'cl-nav-search'), false, {
    onAction: (_a, _e, inputEl) => {
      const q = String(inputEl.value || '').trim().toLowerCase();
      SECTIONS.forEach(sec => {
        const match = !q || sec.title.toLowerCase().includes(q) || sec.sig.toLowerCase().includes(q) || sec.num.includes(q);
        const sNode = sectionNodes.get(sec.id);
        const nBtn = navList.querySelector(`[data-nav-id="${sec.id}"]`);
        if (sNode) sNode.classList.toggle('is-hidden', !match);
        if (nBtn) nBtn.style.display = match ? '' : 'none';
      });
    },
  });

  const nav = el('aside', 'cl-nav', null, [
    navSearch,
    navList,
    el('div', 'cl-nav-foot', null, [
      el('strong', '', null, 'MINIMAL-DESIGN RULES'),
      el('span', '', null, '• Crisp 1px borders (--b3 / --b2)'),
      el('span', '', null, '• 0 radius · 0 shadow · 0 ellipsis'),
      el('span', '', null, '• Shift-drag InfoSlider = fine'),
      el('span', '', null, '• Dbl-click InfoSlider = reset'),
    ]),
  ]);

  const main = el('main', 'cl-main', { id: 'cl-main' });

  // HERO
  main.appendChild(el('div', 'cl-hero', null, [
    el('div', 'cl-hero-copy', null, [
      el('h1', 'cl-hero-title', null, 'STELLATE 88 — DESIGN SYSTEM & LIVE PRIMITIVES'),
      el('p', 'cl-hero-lead', null, 'Every control below renders directly from ui/spl/libraries/ui-prim.spl through the real SPL interpreter, styled by ui/raw.css, and driven by ui/infoslider.js and ui/drag-lock.js. Switch theme, FX faceplate look, density, or border weight above to review live.'),
    ]),
    el('div', 'cl-hero-stats', null, [
      el('div', 'cl-stat-box', null, [el('span', 'cl-stat-num', null, '7'), el('span', 'cl-stat-lbl', null, 'PRIMITIVES')]),
      el('div', 'cl-stat-box', null, [el('span', 'cl-stat-num', null, '32'), el('span', 'cl-stat-lbl', null, 'ICONS')]),
      el('div', 'cl-stat-box', null, [el('span', 'cl-stat-num', null, '4'), el('span', 'cl-stat-lbl', null, 'THEMES')]),
      el('div', 'cl-stat-box', null, [el('span', 'cl-stat-num', null, '7'), el('span', 'cl-stat-lbl', null, 'FX FAMILIES')]),
    ]),
  ]));

  const addSec = (idx, note, content) => {
    const meta = SECTIONS[idx];
    const sec = el('section', 'cl-section', { id: 'sec-' + meta.id }, [makeSectionHeader(meta, note), ...content]);
    sectionNodes.set(meta.id, sec);
    main.appendChild(sec);
    return sec;
  };

  // ---- 01: DESIGN TOKENS & PALETTE
  const cs = getComputedStyle(document.documentElement);
  const makeSwatch = (name, cssVar, hexFallback) => {
    const val = hexFallback || cs.getPropertyValue(cssVar).trim();
    const b = el('button', 'cl-swatch', { type: 'button', title: `Copy ${cssVar || val}` }, [
      el('div', 'cl-swatch-chip', { style: `background:${cssVar ? 'var(' + cssVar + ')' : val}` }),
      el('div', 'cl-swatch-meta', null, [
        el('span', 'cl-swatch-name', null, name),
        el('span', 'cl-swatch-val', null, cssVar || val),
      ]),
    ]);
    b.addEventListener('click', () => copyText(cssVar ? `var(${cssVar})` : val, name));
    return b;
  };
  const trackSwatches = [];
  for (let i = 0; i < 8; i++) {
    const c = await splCall('raw_track_color', i);
    trackSwatches.push(makeSwatch(`TRACK ${i + 1}`, '', c));
  }
  addSec(0, 'Click any swatch to copy its CSS token or hex color. All surfaces adapt automatically to Studio, Chalk, Slate, and Obsidian.', [
    el('div', 'cl-grid cl-grid-2', null, [
      makeCard('SURFACES & INK', 'THEME-AWARE', el('div', 'cl-swatch-grid', null, [
        makeSwatch('BG', '--bg'), makeSwatch('SURFACE', '--surf'), makeSwatch('RECESS', '--rec'),
        makeSwatch('LINE', '--line'), makeSwatch('INK', '--ink'), makeSwatch('MUTED', '--mut'),
        makeSwatch('SCREEN BG', '--screen-bg'), makeSwatch('SCREEN GRID', '--screen-grid'),
      ])),
      makeCard('8 TRACK COLORS', 'raw_track_color(0..7)', el('div', 'cl-swatch-grid', null, trackSwatches)),
    ]),
    el('div', 'cl-grid cl-grid-2', null, [
      makeCard('STUDIO ACCENTS', 'FLAT PRIMARY', el('div', 'cl-swatch-grid', null, [
        makeSwatch('BLUE', '--blue'), makeSwatch('GREEN', '--green'), makeSwatch('AMBER', '--amber'),
        makeSwatch('RED', '--red'), makeSwatch('VIOLET', '--violet'), makeSwatch('CYAN', '--cyan'),
        makeSwatch('ORANGE', '--orange'), makeSwatch('MAGENTA', '--magenta'),
      ])),
      makeCard('FX FACEPLATE FAMILIES', 'COLOR / MONO / SOLID', el('div', 'cl-swatch-grid', null, [
        makeSwatch('DLY-88', '--fx-delay'), makeSwatch('REV-88', '--fx-space'), makeSwatch('MOD-88', '--fx-mod'),
        makeSwatch('DYN-88', '--fx-dyn'), makeSwatch('FLT-88', '--fx-filter'), makeSwatch('DRV-88', '--fx-drive'),
        makeSwatch('DSP-88', '--fx-util'),
      ])),
    ]),
    makeCard('BORDERS, TYPOGRAPHY & HARD CONTRACT', '0 RADIUS · 0 SHADOW · 0 ELLIPSIS', el('div', 'cl-grid cl-grid-3', null, [
      el('div', 'cl-rule-bar', { style: 'border:var(--b3)' }, [el('span', '', null, '--b3 OUTER'), el('span', '', null, 'structural')]),
      el('div', 'cl-rule-bar', { style: 'border:var(--b2)' }, [el('span', '', null, '--b2 INNER'), el('span', '', null, 'controls')]),
      el('div', 'cl-rule-bar', { style: 'border:var(--b1)' }, [el('span', '', null, '--b1 HAIR'), el('span', '', null, 'seams')]),
    ]), 'MONO: ui-monospace (values, IDs, REPL)', 'SANS: system-ui (prose & hints)'),
  ]);

  // ---- 02: GEOMETRIC ICONOGRAPHY
  const iconGrid = el('div', 'cl-icon-grid');
  const iconBadge = el('span', 'cl-sec-sig');
  const updateIconBadge = sz => {
    const tier = sz <= 15 ? 'SM TIER · SIMPLIFIED' : (sz >= 24 ? 'LG TIER · REFINED' : 'MD TIER');
    const pxF = clamp(0.45 + sz * 0.020, 0.68, 1.10).toFixed(2);
    iconBadge.textContent = `${sz}px · ${tier} (~${pxF}px OUTLINE)`;
  };
  const rebuildIcons = async () => {
    iconGrid.innerHTML = '';
    const q = state.iconFilter.trim().toLowerCase();
    for (const nm of ICON_NAMES) {
      const ico = mountVNode(await splCall('p_icon', nm, state.iconSize), false);
      const tile = el('button', 'cl-icon-tile' + (q && !nm.includes(q) ? ' is-hidden' : ''), { type: 'button', title: `Copy p_icon("${nm}", ${state.iconSize})` }, [
        ico,
        el('span', '', null, nm === 'unknown' ? '(fallback)' : nm),
      ]);
      tile.addEventListener('click', () => copyText(`p_icon("${nm}", ${state.iconSize})`, nm));
      iconGrid.appendChild(tile);
    }
    updateIconBadge(state.iconSize);
  };
  const icoSearch = mountVNode(await splCall('p_field', 'cl-ico-search', '', 'Filter icons…', { do: 'in' }, null, false, ''), false, {
    onAction: (_a, _e, inputEl) => {
      state.iconFilter = inputEl.value;
      const q = state.iconFilter.trim().toLowerCase();
      iconGrid.querySelectorAll('.cl-icon-tile').forEach(t => t.classList.toggle('is-hidden', q && !t.textContent.toLowerCase().includes(q)));
    },
  });
  const icoSizeGrp = el('div', 'cl-seg-wrap', null, [el('span', 'cl-seg-lbl', null, 'PX')]);
  for (const sz of [12, 14, 16, 20, 24, 32]) {
    const sb = mountVNode(await splCall('p_btn', '', String(sz), sz === state.iconSize, 'blue', sz + 'px', { do: 'sz' }), false, {
      onAction: () => {
        state.iconSize = sz;
        icoSizeGrp.querySelectorAll('.p-btn').forEach(x => x.classList.toggle('active', x.textContent.trim() === String(sz)));
        rebuildIcons();
      },
    });
    icoSizeGrp.appendChild(sb);
  }
  await rebuildIcons();
  const iconCard = makeCard('ICON SET (32 + FALLBACK)', '', [el('div', 'cl-row', null, [icoSearch, icoSizeGrp]), iconGrid]);
  const iconCardHdr = iconCard.querySelector('.cl-card-hdr');
  if (iconCardHdr) iconCardHdr.appendChild(iconBadge);
  addSec(1, 'All 32 named geometric SVG icons from ui-icons.spl (plus fallback square). Strokes adapt optically to size (~0.7–1.1px outlines) and dense icons simplify cleanly at sm (≤15px). Click any tile to copy its SPL call.', [
    iconCard,
  ]);

  // ---- 03: BUTTONS (p_btn)
  const tbl = el('table', 'cl-matrix');
  const thead = el('thead', null, [el('tr', null, ['TONE', 'DEFAULT', 'ACTIVE (TOGGLE)', 'ICON + LABEL', 'ICON ONLY'].map(h => el('th', '', null, h)))]);
  const tbody = el('tbody');
  for (const tone of TONES) {
    const tr = el('tr');
    tr.appendChild(el('td', 'cl-row-lbl', null, tone ? tone.toUpperCase() : 'DEFAULT'));
    const mkBtn = async (ico, lbl, active) => {
      const b = mountVNode(await splCall('p_btn', ico, lbl, active, tone, (tone || 'default') + ' button', { do: 'tog' }), false, {
        onAction: (_a, _e, node) => {
          const next = !node.classList.contains('active');
          node.classList.toggle('active', next);
          node.setAttribute('aria-pressed', next ? 'true' : 'false');
        },
      });
      return el('td', '', null, [b]);
    };
    tr.appendChild(await mkBtn('', tone ? tone.toUpperCase() : 'BTN', false));
    tr.appendChild(await mkBtn('', 'ACTIVE', true));
    tr.appendChild(await mkBtn('play', 'PLAY', false));
    tr.appendChild(await mkBtn('fx', '', false));
    tbody.appendChild(tr);
  }
  tbl.appendChild(thead); tbl.appendChild(tbody);

  const modeSeg = el('div', 'raw-mode-seg');
  const modeReadout = el('span', 'cl-sec-sig', null, 'VIEW: ARRANGE');
  for (const [ico, val, tone, name] of [['arrange', 'arrange', 'blue', 'Arrange'], ['ops', 'ops', 'amber', 'Ops'], ['lanes', 'lanes', 'cyan', 'Lanes'], ['sndmix', 'sndmix', 'violet', 'Sound & Mix']]) {
    const mb = mountVNode(await splCall('p_btn', ico, '', val === state.modeTab, tone, name, { do: 'm' }), false, {
      onAction: () => {
        state.modeTab = val;
        modeReadout.textContent = 'VIEW: ' + name.toUpperCase();
        modeSeg.querySelectorAll('.p-btn').forEach(x => {
          const on = x.getAttribute('title') === name;
          x.classList.toggle('active', on);
          x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      },
    });
    modeSeg.appendChild(mb);
  }
  const msRow = el('div', 'cl-row');
  for (const [lbl, tone, tip] of [['M', 'red', 'Mute'], ['S', 'amber', 'Solo'], ['REC', 'red', 'Record arm'], ['SYNC', 'amber', 'Beat sync']]) {
    const b = mountVNode(await splCall('p_btn', '', lbl, lbl === 'SYNC', tone, tip, { do: 'ms' }), false, {
      onAction: (_a, _e, node) => {
        const on = !node.classList.contains('active');
        node.classList.toggle('active', on);
        node.setAttribute('aria-pressed', on ? 'true' : 'false');
      },
    });
    msRow.appendChild(b);
  }
  addSec(2, 'Interactive button matrix — click any button to toggle its active/pressed state.', [
    makeCard('TONE × STATE MATRIX', 'p_btn(ico, lbl, active, tone, tip, act)', el('div', 'cl-matrix-wrap', null, [tbl])),
    el('div', 'cl-grid cl-grid-2', null, [
      makeCard('SEGMENTED ROW MODE SWITCHER', 'ICONS OVER LABELS', [el('div', 'cl-row', null, [modeSeg, modeReadout])]),
      makeCard('COMPACT MIX & TRANSPORT TOGGLES', 'M / S / REC / SYNC', msRow),
    ]),
  ]);

  // ---- 04: INFOSLIDERS (p_slider)
  const gestureBar = el('div', 'cl-inspector', null, [
    el('span', 'cl-inspector-badge', null, 'LIVE GESTURE'),
    el('span', '', { id: 'cl-gesture-readout' }, state.lastGesture),
  ]);
  const hSliders = el('div', 'cl-card-body');
  const hDefs = [
    ['LEVEL', 0, 100, 1, 78, '78', { col: '#00A859', def: 80 }],
    ['CUTOFF', 0, 127, 1, 86, '86', { col: '#1D5BFF', def: 100 }],
    ['PAN', -100, 100, 1, -24, 'L24', { col: '#111111', def: 0, fmt: 'pan' }],
    ['GAIN', -24, 24, 0.5, 1.5, '1.5dB', { col: '#E52521', def: 0, unit: 'dB' }],
    ['ATTACK', 0, 4000, 1, 180, '180ms', { col: '#7B2CBF', def: 40, fmt: 'time' }],
  ];
  for (const [l, lo, hi, stp, val, txt, opts] of hDefs) {
    hSliders.appendChild(mountVNode(await splCall('p_slider', l, lo, hi, stp, val, txt, { do: 'noop' }, opts)));
  }

  const spreadSliders = el('div', 'cl-card-body', null, [
    mountVNode(await splCall('p_slider', 'WIDTH', 0, 200, 1, state.mirrorWid, state.mirrorWid + '%', { do: 'noop' }, { col: '#0099CC', def: 100, unit: '%', mode: 'spread' }), false, {
      onSlider: v => { state.mirrorWid = v; syncMirrorSet(mirrorWidEls, v); },
    }),
    mountVNode(await splCall('p_slider', 'SPREAD', 0, 100, 1, 56, '56%', { do: 'noop' }, { col: '#FFB800', def: 50, unit: '%', mode: 'spread' })),
    mountVNode(await splCall('p_slider', 'CHORUS', 0, 100, 1, 34, '34%', { do: 'noop' }, { col: '#00A859', def: 20, unit: '%', mode: 'spread' })),
  ]);

  const vertBank = el('div', 'cl-fader-bank');
  for (const [lbl, val, col] of [['DRUMS', 86, '#E52521'], ['BASS', 74, '#F07C00'], ['LEAD', 62, '#1D5BFF'], ['VOX', 80, '#7B2CBF']]) {
    vertBank.appendChild(mountVNode(await splCall('p_slider', lbl, 0, 100, 1, val, String(val), { do: 'noop' }, { vert: true, col, def: 80 })));
  }

  const mirA = mountVNode(await splCall('p_slider', 'VOL A (HEADER)', 0, 100, 1, state.mirrorVol, String(state.mirrorVol), { do: 'noop' }, { col: '#E52521', def: 80, cls: 'raw-head-vol' }), false, {
    onSlider: v => { state.mirrorVol = v; syncMirrorSet(mirrorVolEls, v); },
  });
  const mirB = mountVNode(await splCall('p_slider', 'VOL B (FINAL MIX)', 0, 100, 1, state.mirrorVol, String(state.mirrorVol), { do: 'noop' }, { col: '#E52521', def: 80 }), false, {
    onSlider: v => { state.mirrorVol = v; syncMirrorSet(mirrorVolEls, v); },
  });
  mirrorVolEls.add(mirA);
  mirrorVolEls.add(mirB);

  const modSl = mountVNode(await splCall('p_slider', 'MODULATED FILTER', 0, 127, 1, 64, '64', { do: 'noop' }, { col: '#1D5BFF', def: 64, mod: { dst: 'CUTOFF', track: 0, pad: 0 } }));
  const modRng = modSl.querySelector('.isl-mod-range');
  const modNdl = modSl.querySelector('.isl-mod-needle');
  const paintModOverlay = t => {
    if (!modRng || !modNdl) return;
    if (!state.modPreviewOn) { modRng.style.opacity = '0'; modNdl.style.opacity = '0'; return; }
    const base = clamp(Number(modSl.getAttribute('data-isl-pct')) || 50, 0, 100);
    const live = clamp(base + Math.sin(t * 2.2) * 22, 0, 100);
    modRng.style.left = Math.min(base, live).toFixed(1) + '%';
    modRng.style.width = Math.max(2, Math.abs(live - base)).toFixed(1) + '%';
    modRng.style.background = '#FFB800';
    modRng.style.opacity = '0.22';
    modNdl.style.left = live.toFixed(1) + '%';
    modNdl.style.background = '#FFB800';
    modNdl.style.opacity = '0.9';
  };
  paintModOverlay(0.6);

  const modTog = mountVNode(await splCall('p_btn', 'wave', 'MOD OVERLAY ON', true, 'amber', 'Toggle modulation needle overlay', { do: 'm' }), false, {
    onAction: (_a, _e, b) => {
      state.modPreviewOn = !state.modPreviewOn;
      b.classList.toggle('active', state.modPreviewOn);
      const lb = b.querySelector('.p-lbl');
      if (lb) lb.textContent = state.modPreviewOn ? 'MOD OVERLAY ON' : 'MOD OVERLAY OFF';
      paintModOverlay(0.6);
    },
  });

  addSec(3, 'Powered by real ui/infoslider.js — drag to adjust, hold Shift for fine control, double-click to reset, or use Arrow / Home / End keys.', [
    gestureBar,
    el('div', 'cl-grid cl-grid-2', null, [
      makeCard('HORIZONTAL & NON-LINEAR TIME', 'fmt: "num" | "pan" | "time"', hSliders),
      makeCard('CENTER-OUT SPREAD SLIDERS', 'mode: "spread"', spreadSliders),
      makeCard('VERTICAL FADER BANK', 'vert: true', vertBank),
      makeCard('TWO-WAY MIRROR & MODULATION OVERLAY', 'setInfoValue()', [mirA, mirB, modSl, modTog]),
    ]),
  ]);

  // ---- 05: DEEP MENUS (p_menu)
  const menuReadout = el('span', 'cl-sec-sig', null, 'SELECTED: ' + state.menuVals.voices);
  const menuRow = el('div', 'cl-row');
  for (const [ico, id, tone, tip] of [['wave', 'voices', 'violet', 'Voice Presets'], ['fx', 'fx', 'cyan', 'DSP-88 Insert FX'], ['mix', 'routing', 'blue', 'Output Routing'], ['arrange', 'meter', 'amber', 'Time Signature']]) {
    const mEl = mountVNode(await splCall('p_menu', ico, state.menuVals[id], id, {}, false, tone, tip), false, {
      onAction: (_a, _e, trig) => {
        openMenuPopover(trig, id, val => {
          const lbl = trig.querySelector('.p-menu-lbl');
          if (lbl) lbl.textContent = val;
          menuReadout.textContent = 'SELECTED: ' + val;
          toast(`${tip}: ${val}`);
        });
      },
    });
    menuRow.appendChild(mEl);
  }
  addSec(4, 'Flat, single-select cascading column menus. Click outside or press Escape to dismiss.', [
    makeCard('CASCADING DEEP MENUS', 'p_menu(ico, lbl, menu_id, ...)', [menuRow, menuReadout]),
  ]);

  // ---- 06: 3D WAVECUBE & ADSR ENVELOPE
  const cubeReadout = el('span', 'cl-sec-sig', null, `X ${(state.cube.x*100)|0}% · Y ${(state.cube.y*100)|0}% · Z ${(state.cube.z*100)|0}%`);
  const cubeNode = mountVNode(await splCall('p_cube', 0, 0, '#1D5BFF', 248, 148, 'Drag X/Y · Right rail/Shift/Wheel Z · Dbl-click center', null, 0));
  const cubeCvs = cubeNode.querySelector('canvas');
  const cubeWaveCvs = el('canvas', 'cl-cube-wave-cvs', { width: '320', height: '48' });

  const attachCubeDrag = () => {
    let dragging = false, dragMode = 'xy', sx = 0, sy = 0, bx = 0, by = 0, bz = 0;
    const updateZFromPointer = e => {
      const r = cubeCvs.getBoundingClientRect();
      const rTop = 16, rBot = Math.max(rTop + 1, r.height - 9);
      state.cube.z = clamp((rBot - (e.clientY - r.top)) / (rBot - rTop), 0, 1);
    };
    cubeCvs.addEventListener('pointerdown', e => {
      e.preventDefault();
      const r = cubeCvs.getBoundingClientRect();
      dragMode = (e.clientX - r.left >= r.width - 16) ? 'z' : 'xy';
      dragging = true; sx = e.clientX; sy = e.clientY;
      bx = state.cube.x; by = state.cube.y; bz = state.cube.z;
      if (dragMode === 'z') {
        updateZFromPointer(e);
        cubeReadout.textContent = `X ${(state.cube.x*100)|0}% · Y ${(state.cube.y*100)|0}% · Z ${(state.cube.z*100)|0}%`;
        paintWavecube(cubeCvs, cubeWaveCvs);
      }
      cubeCvs.setPointerCapture?.(e.pointerId);
    });
    cubeCvs.addEventListener('pointermove', e => {
      if (!dragging) return;
      if (dragMode === 'z') updateZFromPointer(e);
      else if (e.shiftKey) state.cube.z = clamp(bz + (sy - e.clientY) / 110, 0, 1);
      else {
        state.cube.x = clamp(bx + (e.clientX - sx) / 130, 0, 1);
        state.cube.y = clamp(by + (sy - e.clientY) / 110, 0, 1);
      }
      cubeReadout.textContent = `X ${(state.cube.x*100)|0}% · Y ${(state.cube.y*100)|0}% · Z ${(state.cube.z*100)|0}%`;
      paintWavecube(cubeCvs, cubeWaveCvs);
    });
    const end = () => { dragging = false; dragMode = 'xy'; };
    cubeCvs.addEventListener('pointerup', end);
    cubeCvs.addEventListener('pointercancel', end);
    cubeCvs.addEventListener('wheel', e => {
      e.preventDefault();
      state.cube.z = clamp(state.cube.z - e.deltaY * 0.002, 0, 1);
      cubeReadout.textContent = `X ${(state.cube.x*100)|0}% · Y ${(state.cube.y*100)|0}% · Z ${(state.cube.z*100)|0}%`;
      paintWavecube(cubeCvs, cubeWaveCvs);
    }, { passive: false });
    cubeCvs.addEventListener('dblclick', () => {
      state.cube = { x: 0.5, y: 0.5, z: 0.5 };
      cubeReadout.textContent = 'X 50% · Y 50% · Z 50%';
      paintWavecube(cubeCvs, cubeWaveCvs);
    });
  };
  attachCubeDrag();

  const adsrReadout = el('span', 'cl-sec-sig');
  const adsrSvg = document.createElementNS(SVG_NS, 'svg');
  adsrSvg.setAttribute('class', 'cl-adsr-svg');
  adsrSvg.setAttribute('viewBox', '0 0 320 120');
  let adsrDrag = null;
  adsrSvg.addEventListener('pointerdown', e => {
    const hd = e.target.closest('circle[data-env-handle]');
    if (!hd) return;
    e.preventDefault();
    adsrDrag = hd.getAttribute('data-env-handle');
    adsrSvg.setPointerCapture?.(e.pointerId);
  });
  adsrSvg.addEventListener('pointermove', e => {
    if (!adsrDrag) return;
    const r = adsrSvg.getBoundingClientRect();
    const pad = 12;
    const innerW = Math.max(40, r.width - pad * 2);
    const innerH = Math.max(20, r.height - pad * 2);
    const x = clamp(e.clientX - r.left, pad, r.width - pad);
    const y = clamp(e.clientY - r.top, pad, r.height - pad);
    if (adsrDrag === 'a') state.adsr.a = clamp(((x - pad) / (innerW * 0.25)) * 100, 2, 100);
    else if (adsrDrag === 'd') {
      const xA = pad + (state.adsr.a / 100) * innerW * 0.25;
      state.adsr.d = clamp(((x - xA) / (innerW * 0.25)) * 100, 4, 100);
      state.adsr.s = clamp((1 - (y - pad) / innerH) * 100, 0, 100);
    } else if (adsrDrag === 'r') {
      const xS = pad + (state.adsr.a / 100) * innerW * 0.25 + (state.adsr.d / 100) * innerW * 0.25 + innerW * 0.16;
      state.adsr.r = clamp(((x - xS) / (innerW * 0.32)) * 100, 4, 100);
    }
    paintAdsrSvg(adsrSvg, adsrReadout);
  });
  adsrSvg.addEventListener('pointerup', () => { adsrDrag = null; });
  const adsrReset = mountVNode(await splCall('p_btn', 'undo', 'RESET', false, '', 'Reset ADSR', { do: 'r' }), false, {
    onAction: () => { state.adsr = { a: 18, d: 34, s: 66, r: 42 }; paintAdsrSvg(adsrSvg, adsrReadout); },
  });

  addSec(5, 'Direct manipulation surfaces — zero slider-grids for envelopes or 3D morph spaces.', [
    el('div', 'cl-grid cl-grid-2', null, [
      makeCard('3D WAVECUBE PAD', 'p_cube()', [el('div', 'cl-cube-wrap', null, [cubeNode, cubeReadout]), cubeWaveCvs], 'Drag X/Y · Shift-drag or Wheel Z', 'Dbl-click: center'),
      makeCard('GRABBABLE ADSR ENVELOPE', 'SVG HANDLES', [adsrSvg, el('div', 'cl-row', null, [adsrReadout, adsrReset])], 'Drag Attack (amber), Decay/Sustain (cyan), Release (red)'),
    ]),
  ]);

  // ---- 07: LFO TILES, BEAT SYNC & METERS
  const lfoTilesRow = el('div', 'cl-lfo-tiles');
  const lfoCanvases = [];
  for (const [li, modCnt, isCube, shp, accentVar] of [[0, 0, false, 'SINE', '--blue'], [1, 2, false, 'TRI', '--red'], [2, 1, true, 'CUBE', '--cyan']]) {
    const tNode = mountVNode(await splCall('p_lfo_wave', 0, li, 120, 28, modCnt, isCube));
    const c = tNode.querySelector('canvas');
    if (c) lfoCanvases.push({ cvs: c, shape: shp, active: modCnt > 0 || isCube, accentVar });
    lfoTilesRow.appendChild(tNode);
  }

  const lfoSyncBadge = el('span', 'cl-sec-sig', null, state.lfo.sync ? `SYNC · ${LFO_DIVS[state.lfo.divIdx]}` : 'FREE · 1.2 Hz');
  const lfoPreviewCvs = el('canvas', 'cl-lfo-preview-cvs', { width: '320', height: '64' });
  lfoCanvases.push({ cvs: lfoPreviewCvs, get shape() { return state.lfo.shape; }, active: true, accentVar: '--violet' });

  const shapeRow = el('div', 'cl-row');
  for (const sName of LFO_SHAPES) {
    const b = mountVNode(await splCall('p_btn', '', sName, sName === state.lfo.shape, 'violet', 'Shape ' + sName, { do: 'sh' }), false, {
      onAction: () => {
        state.lfo.shape = sName;
        shapeRow.querySelectorAll('.p-btn').forEach(x => x.classList.toggle('active', x.textContent.trim() === sName));
        paintLfoCanvas(lfoPreviewCvs, state.lfo.shape, true, 0, '--violet');
      },
    });
    shapeRow.appendChild(b);
  }
  const syncGrid = el('div', 'cl-lfo-sync-grid');
  for (let i = 0; i < LFO_DIVS.length; i++) {
    const lbl = LFO_DIVS[i];
    const b = mountVNode(await splCall('p_btn', '', lbl, state.lfo.sync && i === state.lfo.divIdx, 'blue', 'Sync ' + lbl, { do: 'dv' }), false, {
      onAction: () => {
        state.lfo.sync = true;
        state.lfo.divIdx = i;
        syncGrid.querySelectorAll('.p-btn').forEach(x => x.classList.toggle('active', x.textContent.trim() === lbl));
        lfoSyncBadge.textContent = `SYNC · ${lbl}`;
        syncModeBtn.textContent = 'FREE';
      },
    });
    syncGrid.appendChild(b);
  }
  const syncModeBtn = el('button', 'p-btn t-amber', { type: 'button' }, state.lfo.sync ? 'FREE' : 'SYNC');
  syncModeBtn.addEventListener('click', () => {
    state.lfo.sync = !state.lfo.sync;
    syncModeBtn.textContent = state.lfo.sync ? 'FREE' : 'SYNC';
    lfoSyncBadge.textContent = state.lfo.sync ? `SYNC · ${LFO_DIVS[state.lfo.divIdx]}` : 'FREE · 1.2 Hz';
    syncGrid.querySelectorAll('.p-btn').forEach((x, idx) => x.classList.toggle('active', state.lfo.sync && idx === state.lfo.divIdx));
  });

  const vuTrack1 = mountVNode(await splCall('p_vu_track', 0, '#00A859'));
  const vuTrack2 = mountVNode(await splCall('p_vu_track', 1, '#FFB800'));
  const vuMasterL = mountVNode(await splCall('p_vu_master', 'L', '#00A859'));
  const vuMasterR = mountVNode(await splCall('p_vu_master', 'R', '#E52521'));
  const scopeCvs = el('canvas', 'cl-scope-cvs', { id: 'cl-scope-cvs', width: '320', height: '76' });

  addSec(6, 'Always-visible 5-column LFO sync grid defaulting to 1/4 (1 beat). Toggle SIGNAL ON in the top bar to animate meters & scope.', [
    el('div', 'cl-grid cl-grid-2', null, [
      makeCard('LFO TILES & ALWAYS-VISIBLE SYNC GRID', 'p_lfo_wave()', [
        lfoTilesRow,
        el('div', 'cl-lfo-panel', null, [
          el('div', 'cl-row', null, [lfoSyncBadge, syncModeBtn]),
          lfoPreviewCvs,
          shapeRow,
          syncGrid,
        ]),
      ]),
      makeCard('LIVE VU METERS & OSCILLOSCOPE', 'p_vu_track · p_vu_master', [
        el('div', 'cl-meter-stage', { style: 'height:86px' }, [vuTrack1, vuTrack2, scopeCvs, vuMasterL, vuMasterR]),
      ], 'Unused LFOs remain static when idle'),
    ]),
  ]);

  // ---- 08: INTERACTIVE 4-BAND PARAMETRIC EQ
  const eqBay = el('div', 'raw-eq-bay master', { style: 'margin:0' });
  const eqReadout = el('span', 'cl-sec-sig');
  const eqSvg = document.createElementNS(SVG_NS, 'svg');
  eqSvg.setAttribute('class', 'raw-eq-svg');
  eqSvg.setAttribute('viewBox', '0 0 224 76');
  let eqDrag = null;
  eqSvg.addEventListener('pointerdown', e => {
    const hd = e.target.closest('circle[data-eq-band]');
    if (!hd) return;
    e.preventDefault();
    eqDrag = hd.getAttribute('data-eq-band');
    eqSvg.setPointerCapture?.(e.pointerId);
  });
  eqSvg.addEventListener('pointermove', e => {
    if (!eqDrag) return;
    const r = eqSvg.getBoundingClientRect();
    const w = Math.max(40, r.width);
    const h = Math.max(24, r.height);
    const x = clamp(e.clientX - r.left, 6, w - 6);
    const y = clamp(e.clientY - r.top, 4, h - 4);
    const vGain = clamp(Math.round(64 + ((h * 0.5 - y) / (h * 0.44)) * 63), 0, 127);
    if (eqDrag === 'cut') state.eq.cut = clamp(Math.round(((x - 8) / (w * 0.24)) * 127), 0, 127);
    else if (eqDrag === 'low') { state.eq.lowF = clamp(Math.round(((x - w * 0.08) / (w * 0.34)) * 127), 0, 127); state.eq.low = vGain; }
    else if (eqDrag === 'mid') { state.eq.midF = clamp(Math.round(((x - w * 0.22) / (w * 0.48)) * 127), 0, 127); state.eq.mid = vGain; }
    else if (eqDrag === 'high') { state.eq.highF = clamp(Math.round(((x - w * 0.60) / (w * 0.34)) * 127), 0, 127); state.eq.high = vGain; }
    paintEqSvg(eqSvg, eqReadout);
  });
  eqSvg.addEventListener('pointerup', () => { eqDrag = null; });
  const eqTogBtn = mountVNode(await splCall('p_btn', 'eq', 'EQ ON', true, 'cyan', 'Toggle EQ', { do: 'eqt' }), false, {
    onAction: (_a, _e, b) => {
      state.eq.on = !state.eq.on;
      b.classList.toggle('active', state.eq.on);
      const lb = b.querySelector('.p-lbl');
      if (lb) lb.textContent = state.eq.on ? 'EQ ON' : 'EQ OFF';
      paintEqSvg(eqSvg, eqReadout);
    },
  });
  const eqFlatBtn = mountVNode(await splCall('p_btn', '', 'FLAT', false, '', 'Reset EQ flat', { do: 'flat' }), false, {
    onAction: () => {
      state.eq = { on: true, cut: 0, low: 64, lowF: 44, mid: 64, midF: 68, high: 64, highF: 94 };
      paintEqSvg(eqSvg, eqReadout);
    },
  });
  eqBay.appendChild(el('div', 'raw-cluster', null, [eqTogBtn, eqFlatBtn]));
  eqBay.appendChild(eqSvg);
  addSec(7, 'Compact 4-band parametric EQ bay (≤248px). Drag HPF (red), LOW (amber), MID (green), or HIGH (blue) directly on the curve.', [
    makeCard('COMPACT MASTER / TRACK EQ BAY', 'max-width: 248px', [el('div', 'cl-row', null, [eqBay, eqReadout])]),
  ]);

  // ---- 09: HARDWARE FX UNITS (ALL 7 FAMILIES)
  const fxGrid = el('div', 'cl-fx-grid');
  const fxSvgs = [];
  for (const spec of FX_SHOWCASE) {
    const st = fxState.get(spec.id);
    const meta = await splCall('p_fx_meta', st.type);
    const isOff = st.type === 'OFF';
    const ledBtn = el('button', 'p-btn p-fx-led-btn', { type: 'button', title: 'Toggle FX bypass' }, [
      el('span', 'p-fx-led' + (st.on && !isOff ? ' on' : '')),
    ]);
    const hdrR = [];
    if (!isOff) {
      const sb = mountVNode(await splCall('p_btn', '', st.sync ? 'SYNC' : 'FREE', st.sync, 'amber', 'Toggle beat sync', { do: 'syn' }), false, {
        onAction: (_a, _e, b) => {
          st.sync = !st.sync;
          b.classList.toggle('active', st.sync);
          const lb = b.querySelector('.p-lbl');
          if (lb) lb.textContent = st.sync ? 'SYNC' : 'FREE';
        },
      });
      hdrR.push(sb);
    }
    const visVNode = isOff ? null : await splCall('p_fx_vis', 'cl:' + st.id, st.type, meta.fam, meta.kind, st.type);
    const sliderEls = [];
    const deck = [];
    for (let pi = 0; pi < st.labels.length; pi++) {
      const slVNode = await splCall('p_slider', st.labels[pi], 0, 100, 1, st.p[pi], st.p[pi] + '%', { do: 'fxp' }, { col: meta.col, def: 50, unit: '%' });
      deck.push(slVNode);
    }
    const unitVNode = await splCall('p_fx_unit', 'insert', st.type, st.slot, st.on, [], [], null, visVNode, isOff ? [] : [await splCall('p_grid', 'raw-fx-params', deck, null)], isOff ? 'EMPTY SLOT' : (st.on ? 'DRAG GRAPH TO SCULPT' : 'BYPASSED'));
    const unitEl = mountVNode(unitVNode, false, {
      onSlider: (v, _q, _d, dragSpec) => {
        const idx = st.labels.indexOf(dragSpec.lbl);
        if (idx >= 0) {
          st.p[idx] = v;
          const svg = unitEl.querySelector('.p-fx-svg');
          if (svg) paintFxSvg(svg, st, 0);
        }
      },
    });
    const hdrL = unitEl.querySelector('.p-fx-hdr-l');
    if (hdrL && !isOff) hdrL.insertBefore(ledBtn, hdrL.firstChild);
    const hdrREl = unitEl.querySelector('.p-fx-hdr-r');
    if (hdrREl) hdrR.forEach(b => hdrREl.appendChild(b));

    ledBtn.addEventListener('click', () => {
      if (isOff) return;
      st.on = !st.on;
      ledBtn.querySelector('.p-fx-led').classList.toggle('on', st.on);
      unitEl.classList.toggle('is-bypass', !st.on);
      const ft = unitEl.querySelector('.p-fx-foot');
      if (ft) ft.textContent = st.on ? 'DRAG GRAPH TO SCULPT' : 'BYPASSED';
    });

    const svg = unitEl.querySelector('.p-fx-svg');
    if (svg) {
      paintFxSvg(svg, st, 0);
      fxSvgs.push({ svg, st });
      const domSls = Array.from(unitEl.querySelectorAll('.raw-fx-params .p-slider'));
      let dragging = false;
      svg.addEventListener('pointerdown', e => { dragging = true; svg.setPointerCapture?.(e.pointerId); });
      svg.addEventListener('pointermove', e => {
        if (!dragging) return;
        const r = svg.getBoundingClientRect();
        st.p[0] = clamp(Math.round(((e.clientX - r.left) / Math.max(1, r.width)) * 100), 0, 100);
        st.p[1] = clamp(Math.round((1 - (e.clientY - r.top) / Math.max(1, r.height)) * 100), 0, 100);
        if (domSls[0] && domSls[0].setInfoValue) domSls[0].setInfoValue(st.p[0]);
        if (domSls[1] && domSls[1].setInfoValue) domSls[1].setInfoValue(st.p[1]);
        paintFxSvg(svg, st, 0);
      });
      svg.addEventListener('pointerup', () => { dragging = false; });
    }
    fxGrid.appendChild(unitEl);
  }
  addSec(8, 'All 7 hardware FX families rendered via p_fx_unit + p_fx_vis (plus Bypassed and Empty states). Toggle COLOR / MONO / SOLID in the top bar.', [fxGrid]);

  // ---- 10: COMPOSITE DAW STRIPS
  const hdrVol = mountVNode(await splCall('p_slider', 'VOL', 0, 100, 1, state.mirrorVol, String(state.mirrorVol), { do: 'noop' }, { col: '#1D5BFF', def: 80, cls: 'raw-head-vol' }), false, {
    onSlider: v => { state.mirrorVol = v; syncMirrorSet(mirrorVolEls, v); },
  });
  const deskVol = mountVNode(await splCall('p_slider', 'VOL', 0, 100, 1, state.mirrorVol, String(state.mirrorVol), { do: 'noop' }, { col: '#1D5BFF', def: 80 }), false, {
    onSlider: v => { state.mirrorVol = v; syncMirrorSet(mirrorVolEls, v); },
  });
  mirrorVolEls.add(hdrVol);
  mirrorVolEls.add(deskVol);

  const deskPan = mountVNode(await splCall('p_slider', 'PAN', -100, 100, 1, state.mirrorPan, formatVal(state.mirrorPan, 'pan'), { do: 'noop' }, { col: '#111111', def: 0, fmt: 'pan' }), false, {
    onSlider: v => { state.mirrorPan = v; syncMirrorSet(mirrorPanEls, v); },
  });
  const deskWid = mountVNode(await splCall('p_slider', 'WID', 0, 200, 1, state.mirrorWid, state.mirrorWid + '%', { do: 'noop' }, { col: '#0099CC', def: 100, unit: '%', mode: 'spread' }), false, {
    onSlider: v => { state.mirrorWid = v; syncMirrorSet(mirrorWidEls, v); },
  });
  mirrorPanEls.add(deskPan);
  mirrorWidEls.add(deskWid);

  const mockHead = el('div', 'cl-mock-track-head', null, [
    el('div', 'track-stripe', { style: 'background:#1D5BFF' }),
    el('div', 'track-head-inner', null, [
      el('div', 'track-head-top', null, [
        mountVNode(await splCall('p_icon', 'wave', 13)),
        el('span', 'track-name-btn', null, 'SYNTH LEAD'),
        el('div', 'track-ms', null, [
          mountVNode(await splCall('p_btn', '', 'M', false, 'red', 'Mute', { do: 'noop' })),
          mountVNode(await splCall('p_btn', '', 'S', false, 'amber', 'Solo', { do: 'noop' })),
        ]),
      ]),
      el('div', 'raw-head-vol-row', null, [
        hdrVol,
        el('div', 'raw-head-vu', null, [el('div', 'track-vu-fill', { style: 'background:#1D5BFF;width:54%' })]),
      ]),
    ]),
  ]);

  const mockStrip = el('div', 'raw-mix-strip is-track', { style: 'border-top:4px solid #1D5BFF' }, [
    el('div', 'raw-strip-hdr', null, [
      el('div', 'raw-strip-title', null, [mountVNode(await splCall('p_icon', 'wave', 11)), el('span', 'raw-strip-name', null, 'SYNTH LEAD')]),
      el('span', 'raw-bus-trk-badge', null, 'MST'),
    ]),
    deskVol,
    el('div', 'raw-pair', null, [deskPan, deskWid]),
    el('div', 'raw-strip-auto', null, [
      mountVNode(await splCall('p_btn', '', 'A:V', true, 'green', 'Volume auto', { do: 'noop' })),
      mountVNode(await splCall('p_btn', '', 'A:P', false, 'blue', 'Pan auto', { do: 'noop' })),
      mountVNode(await splCall('p_btn', '', 'A:W', false, 'cyan', 'Width auto', { do: 'noop' })),
    ]),
  ]);

  const autoSvg = document.createElementNS(SVG_NS, 'svg');
  autoSvg.setAttribute('class', 'cl-auto-svg');
  autoSvg.setAttribute('viewBox', '0 0 640 76');
  let autoDragIdx = -1;
  autoSvg.addEventListener('pointerdown', e => {
    const c = e.target.closest('circle[data-auto-pt]');
    if (c) {
      e.preventDefault();
      autoDragIdx = Number(c.getAttribute('data-auto-pt'));
      autoSvg.setPointerCapture?.(e.pointerId);
      return;
    }
    const r = autoSvg.getBoundingClientRect();
    const bar = clamp(((e.clientX - r.left - 8) / Math.max(1, r.width - 16)) * 8, 0, 8);
    const val = clamp(1 - (e.clientY - r.top - 8) / Math.max(1, r.height - 16), 0, 1);
    state.autoPts.push({ bar, val });
    paintAutoSvg(autoSvg);
  });
  autoSvg.addEventListener('pointermove', e => {
    if (autoDragIdx < 0) return;
    const sorted = state.autoPts.slice().sort((a, b) => a.bar - b.bar);
    const pt = sorted[autoDragIdx];
    if (!pt) return;
    const r = autoSvg.getBoundingClientRect();
    pt.bar = clamp(((e.clientX - r.left - 8) / Math.max(1, r.width - 16)) * 8, 0, 8);
    pt.val = clamp(1 - (e.clientY - r.top - 8) / Math.max(1, r.height - 16), 0, 1);
    state.autoPts = sorted;
    paintAutoSvg(autoSvg);
  });
  autoSvg.addEventListener('pointerup', () => { autoDragIdx = -1; });
  autoSvg.addEventListener('dblclick', e => {
    const c = e.target.closest('circle[data-auto-pt]');
    if (!c || state.autoPts.length <= 2) return;
    const sorted = state.autoPts.slice().sort((a, b) => a.bar - b.bar);
    sorted.splice(Number(c.getAttribute('data-auto-pt')), 1);
    state.autoPts = sorted;
    paintAutoSvg(autoSvg);
  });
  const presetRow = el('div', 'cl-row');
  for (const [lbl, pts] of [
    ['RISE', [{ bar: 0, val: 0.15 }, { bar: 8, val: 0.92 }]],
    ['FALL', [{ bar: 0, val: 0.92 }, { bar: 8, val: 0.18 }]],
    ['WAVE', [{ bar: 0, val: 0.2 }, { bar: 2, val: 0.85 }, { bar: 4, val: 0.2 }, { bar: 6, val: 0.85 }, { bar: 8, val: 0.3 }]],
  ]) {
    presetRow.appendChild(mountVNode(await splCall('p_btn', '', lbl, false, '', lbl + ' curve', { do: 'ap' }), false, {
      onAction: () => { state.autoPts = pts.map(p => ({ ...p })); paintAutoSvg(autoSvg); },
    }));
  }

  addSec(9, 'Track header VOL live-mirrors the Final Mix strip VOL (and Section 04 mirrored sliders). Click the automation graph to add points, drag handles, or double-click a point to remove.', [
    makeCard('TRACK HEADER ⇄ MIRRORED MIX STRIP ⇄ AUTOMATION CURVE', 'LIVE 2-WAY', [
      el('div', 'cl-composite-row', null, [
        mockHead,
        mockStrip,
        el('div', '', { style: 'flex:1 1 280px;display:flex;flex-direction:column;gap:6px;min-width:0' }, [autoSvg, presetRow]),
      ]),
    ]),
  ]);

  // ---- 11: FIELDS, NON-JUMPING TOP REPL & GRIDS
  const singleField = mountVNode(await splCall('p_field', 'cl-fld-1', 'bpm 128', 'Enter command…', null, null, false, ''));
  const multiField = mountVNode(await splCall('p_field', 'cl-fld-2', '# SPL snippet\nlet root = 60\nrepeat 4 as i\n  say root + i * 3\nend', '', null, null, true, ''));
  multiField.rows = 4;

  const replAssist = el('div', 'wb-repl-assist inline', { id: 'cl-repl-assist' });
  const replLog = el('div', 'cl-repl-log');
  const paintReplLog = () => {
    replLog.innerHTML = '';
    state.replLog.forEach(entry => {
      replLog.appendChild(el('div', entry.k === 'in' ? 'wb-repl-line cmd' : 'wb-repl-line', null, (entry.k === 'in' ? '> ' : '') + entry.txt));
    });
    replLog.scrollTop = replLog.scrollHeight;
  };
  paintReplLog();
  const replInp = mountVNode(await splCall('p_field', 'cl-repl-inp', '', 'Type "bp", "eu", or "help" — 0px jump', { do: 'in' }, { do: 'kd' }, false, 'wb-repl-inp inline'), false, {
    onAction: (act, ev, inp) => {
      if (act.do === 'in') {
        const q = String(inp.value || '').trim().toLowerCase();
        replAssist.innerHTML = '';
        if (!q) return;
        const hits = REPL_CMDS.filter(c => c.cmd.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q));
        if (!hits.length) return;
        const list = el('div', 'repl-sug-list');
        hits.forEach(h => {
          const item = el('button', 'repl-sug-item', { type: 'button' }, [
            el('span', 'repl-sug-cat', null, h.cat),
            el('span', '', null, h.cmd),
          ]);
          item.addEventListener('click', () => { inp.value = h.cmd; replAssist.innerHTML = ''; inp.focus(); });
          list.appendChild(item);
        });
        replAssist.appendChild(list);
      } else if (act.do === 'kd' && ev.key === 'Enter') {
        const v = String(inp.value || '').trim();
        if (!v) return;
        state.replLog.push({ k: 'in', txt: v });
        state.replLog.push({ k: 'out', txt: 'OK: executed "' + v + '"' });
        inp.value = '';
        replAssist.innerHTML = '';
        paintReplLog();
      }
    },
  });
  const replRun = mountVNode(await splCall('p_btn', 'repl', 'RUN', true, 'green', 'Run command', { do: 'run' }), false, {
    onAction: () => {
      const v = String(replInp.value || '').trim() || 'help';
      state.replLog.push({ k: 'in', txt: v });
      state.replLog.push({ k: 'out', txt: 'OK: executed "' + v + '"' });
      replInp.value = '';
      replAssist.innerHTML = '';
      paintReplLog();
    },
  });
  const replBox = el('div', 'cl-repl-box', null, [
    el('div', 'raw-repl-input-wrap', null, [
      el('div', 'raw-repl-input-row', null, [
        el('span', 'raw-badge raw-repl-prompt', null, 'S88 >'),
        replInp,
        replRun,
      ]),
      replAssist,
    ]),
    replLog,
  ]);
  const gridDemo = mountVNode(await splCall('p_grid', 'cl-grid cl-grid-4', [
    { t: 'div', c: 'cl-grid-demo-cell', txt: 'COL 1' },
    { t: 'div', c: 'cl-grid-demo-cell', txt: 'COL 2' },
    { t: 'div', c: 'cl-grid-demo-cell', txt: 'COL 3' },
    { t: 'div', c: 'cl-grid-demo-cell', txt: 'COL 4' },
  ], null));

  addSec(10, 'Top-input REPL specimen with fixed 152px container and floating autocomplete overlay (0px vertical jump).', [
    el('div', 'cl-grid cl-grid-2', null, [
      makeCard('TEXT & SPL FIELDS', 'p_field()', [singleField, multiField]),
      makeCard('NON-JUMPING TOP REPL', 'position: absolute assist', [replBox]),
    ]),
    makeCard('RULED GRID PRIMITIVE', 'p_grid()', [gridDemo]),
  ]);

  // ---- 12: MODALS & DIALOGS (p_modal)
  const openDemoModal = async () => {
    const close = () => {
      document.querySelectorAll('.cl-demo-modal-wrap').forEach(n => n.remove());
      activeModalClose = null;
    };
    activeModalClose = close;
    const modalVNode = await splCall('p_modal', 'cl-demo-modal', 'Component Library Dialog Specimen', { do: 'close' }, [
      { t: 'div', c: 'ne-head', ch: [
        { t: 'span', c: 'raw-sys-title', txt: 'P_MODAL SPECIMEN' },
        await splCall('p_btn', 'close', '', false, 'red', 'Close dialog', { do: 'close' }),
      ]},
      { t: 'div', c: 'cl-card-body', ch: [
        { t: 'p', c: 'cl-sec-note', txt: 'Rendered directly from p_modal() in ui-prim.spl. Dismiss by clicking the backdrop, pressing Escape, or clicking the close button.' },
        await splCall('p_slider', 'THRESHOLD', 0, 100, 1, 45, '45%', { do: 'noop' }, { col: '#00A859', def: 45, unit: '%' }),
        { t: 'div', c: 'cl-row', ch: [
          await splCall('p_btn', '', 'CANCEL', false, '', 'Cancel', { do: 'close' }),
          await splCall('p_btn', 'play', 'APPLY', true, 'green', 'Apply', { do: 'close' }),
        ]},
      ]},
    ]);
    const wrap = el('div', 'cl-demo-modal-wrap');
    wrap.appendChild(mountVNode(modalVNode, false, { onAction: act => { if (act.do === 'close') close(); } }));
    document.body.appendChild(wrap);
  };
  const modalBtn = mountVNode(await splCall('p_btn', 'browser', 'OPEN P_MODAL DIALOG', true, 'blue', 'Open modal specimen', { do: 'open' }), false, {
    onAction: () => openDemoModal(),
  });
  addSec(11, 'Accessible dialog primitive with backdrop click and Escape light-dismiss.', [
    makeCard('DIALOG SPECIMEN', 'p_modal(cls, label, close_act, body)', [modalBtn]),
  ]);

  // ---- 13: LIVE PLAYGROUND & SPL INSPECTOR
  const pgStage = el('div', 'cl-play-stage');
  const pgCode = el('pre', 'cl-code-box');
  const renderPlayground = async () => {
    pgStage.innerHTML = '';
    const p = state.pg;
    let node, snippet;
    if (p.prim === 'p_btn') {
      node = await splCall('p_btn', p.ico, p.lbl, p.active, p.tone, p.lbl, { do: 'noop' });
      snippet = `p_btn("${p.ico}", "${p.lbl}", ${p.active}, "${p.tone}", "${p.lbl}", {do: "your_action"})`;
    } else if (p.prim === 'p_slider') {
      const opts = { col: '#1D5BFF', def: 50, unit: '%', mode: p.spread ? 'spread' : '' };
      node = await splCall('p_slider', p.lbl || 'PARAM', 0, 100, 1, p.val, p.val + '%', { do: 'noop' }, opts);
      snippet = `p_slider("${p.lbl || 'PARAM'}", 0, 100, 1, ${p.val}, "${p.val}%", {do: "your_action"}, {col: "#1D5BFF", def: 50, unit: "%" ${p.spread ? ', mode: "spread"' : ''}})`;
    } else if (p.prim === 'p_menu') {
      node = await splCall('p_menu', p.ico, p.lbl || 'MENU', 'fx_menu', {}, p.active, p.tone, 'Open menu');
      snippet = `p_menu("${p.ico}", "${p.lbl || 'MENU'}", "fx_menu", {}, ${p.active}, "${p.tone}", "Open menu")`;
    } else {
      const meta = await splCall('p_fx_meta', p.fxType);
      const vis = await splCall('p_fx_vis', 'pg:fx', p.fxType, meta.fam, meta.kind, p.fxType);
      node = await splCall('p_fx_unit', 'insert', p.fxType, 'FX 1', p.active, [], [], null, vis, [], p.active ? 'LIVE PREVIEW' : 'BYPASSED');
      snippet = `let meta = p_fx_meta("${p.fxType}")\nlet vis = p_fx_vis("ins:0:0", "${p.fxType}", meta.fam, meta.kind, "${p.fxType}")\np_fx_unit("insert", "${p.fxType}", "FX 1", ${p.active}, [], [], none, vis, [], "${p.active ? 'LIVE PREVIEW' : 'BYPASSED'}")`;
    }
    const mounted = mountVNode(node, false, { onSlider: v => { p.val = v; renderPlayground(); } });
    pgStage.appendChild(mounted);
    const fxSvg = mounted.querySelector && mounted.querySelector('.p-fx-svg');
    if (fxSvg) paintFxSvg(fxSvg, { type: p.fxType, p: [52, 60, 48, 50] }, 0);
    pgCode.textContent = snippet;
  };
  const pgPrimRow = el('div', 'cl-row');
  for (const prim of ['p_btn', 'p_slider', 'p_menu', 'p_fx_unit']) {
    pgPrimRow.appendChild(mountVNode(await splCall('p_btn', '', prim, prim === state.pg.prim, 'blue', prim, { do: 'p' }), false, {
      onAction: () => {
        state.pg.prim = prim;
        pgPrimRow.querySelectorAll('.p-btn').forEach(x => x.classList.toggle('active', x.textContent.trim() === prim));
        renderPlayground();
      },
    }));
  }
  const pgToneRow = el('div', 'cl-row');
  for (const tn of ['blue', 'green', 'amber', 'red', 'violet', 'cyan']) {
    pgToneRow.appendChild(mountVNode(await splCall('p_btn', '', tn.toUpperCase(), tn === state.pg.tone, tn, tn, { do: 't' }), false, {
      onAction: () => {
        state.pg.tone = tn;
        pgToneRow.querySelectorAll('.p-btn').forEach(x => x.classList.toggle('active', x.textContent.trim() === tn.toUpperCase()));
        renderPlayground();
      },
    }));
  }
  const pgLblField = mountVNode(await splCall('p_field', 'cl-pg-lbl', state.pg.lbl, 'Label text…', { do: 'l' }, null, false, ''), false, {
    onAction: (_a, _e, inp) => { state.pg.lbl = inp.value; renderPlayground(); },
  });
  const pgActiveBtn = mountVNode(await splCall('p_btn', '', 'ACTIVE', state.pg.active, 'green', 'Toggle active', { do: 'a' }), false, {
    onAction: (_a, _e, b) => { state.pg.active = !state.pg.active; b.classList.toggle('active', state.pg.active); renderPlayground(); },
  });
  const pgSpreadBtn = mountVNode(await splCall('p_btn', '', 'SPREAD', state.pg.spread, 'cyan', 'Toggle spread mode on p_slider', { do: 's' }), false, {
    onAction: (_a, _e, b) => { state.pg.spread = !state.pg.spread; b.classList.toggle('active', state.pg.spread); renderPlayground(); },
  });
  const pgFxBtn = mountVNode(await splCall('p_btn', 'fx', 'CYCLE FX', false, 'violet', 'Cycle FX type', { do: 'f' }), false, {
    onAction: () => {
      const list = ['PING-PONG', 'SHIMMER', 'PHASER', 'COMPRESSOR', 'MULTIMODE', 'TAPE'];
      state.pg.fxType = list[(list.indexOf(state.pg.fxType) + 1) % list.length];
      state.pg.prim = 'p_fx_unit';
      pgPrimRow.querySelectorAll('.p-btn').forEach(x => x.classList.toggle('active', x.textContent.trim() === 'p_fx_unit'));
      renderPlayground();
    },
  });
  const pgCopyBtn = mountVNode(await splCall('p_btn', 'export', 'COPY SPL', false, 'amber', 'Copy SPL snippet', { do: 'c' }), false, {
    onAction: () => copyText(pgCode.textContent, 'SPL snippet'),
  });
  await renderPlayground();

  addSec(12, 'Tweak props and watch the live component re-render directly from ui-prim.spl.', [
    el('div', 'cl-grid cl-grid-2', null, [
      makeCard('CONTROLS', 'LIVE SPL', [pgPrimRow, pgToneRow, el('div', 'cl-row', null, [pgLblField, pgActiveBtn, pgSpreadBtn, pgFxBtn])]),
      makeCard('PREVIEW & SPL SNIPPET', 'REAL INTERPRETER', [pgStage, pgCode, pgCopyBtn]),
    ]),
  ]);

  // Section 14: knobs, sliders, toggles, spinners and jacks (ui/hw-controls.js)
  const HW = window.S88HwControls;
  if (HW) {
    const hwGrid = el('div', 'cl-hw-grid');
    Object.values(HW.SKINS).forEach(sk => {
      const card = el('div', 'cl-hw-card');
      card.style.background = sk.faceBg;
      card.style.color = sk.ink;
      card.innerHTML = `
        <div class="cl-hw-card-hdr" style="border-bottom-color:${sk.arc}">
          <span class="cl-hw-title">${sk.name}</span>
          <span class="cl-hw-sub">${sk.subtitle}</span>
        </div>
        <div class="cl-hw-row">
          ${HW.renderKnobHtml({ skin: sk.id, size: 'lg', label: 'CUTOFF', min: 60, max: 9000, step: 10, value: 1480, def: 1480, unit: 'Hz' })}
          ${HW.renderKnobHtml({ skin: sk.id, size: 'md', label: 'RES', min: 0, max: 100, step: 1, value: 62, def: 50, valueText: '62%' })}
          ${HW.renderKnobHtml({ skin: sk.id, size: 'sm', label: 'TUNE', min: -12, max: 12, step: 1, value: 3, def: 0, valueText: '+3' })}
        </div>
        <div class="cl-hw-row">
          ${HW.renderToggleHtml({ skin: sk.id, style: sk.toggleStyle, label: 'MODE', on: true, offLabel: 'LP', onLabel: 'HP' })}
          ${HW.renderToggleHtml({ skin: sk.id, style: sk.toggleStyle, label: 'WAVE', on: false, offLabel: 'TRI', onLabel: 'SQR' })}
          ${HW.renderKnobHtml({ skin: sk.id, size: 'sm', label: 'DIV', min: 1, max: 16, step: 1, value: 5, def: 4, valueText: '÷5', stepped: true })}
          <div class="hw-bank" style="gap:0">${[7, -5, 12, 0].map((v, i) => HW.renderSliderHtml({ skin: sk.id, size: 'sm', label: String(i + 1), name: 'STEP ' + (i + 1), min: -12, max: 12, value: v, def: 0 })).join('')}</div>
        </div>
        <div class="cl-hw-row">
          ${HW.renderSpinnerHtml({ skin: sk.id, label: 'FILTER', options: ['LP', 'BP', 'HP'], index: 0 })}
          ${HW.renderSpinnerHtml({ skin: sk.id, label: 'QUANT', options: ['OFF', '12-ET', 'JUST MAJ', 'JUST MIN', '8-ET'], index: 2 })}
        </div>
        <div class="cl-hw-jacks" style="border-top-color:${sk.track}">
          <span class="cl-hw-jack-item">${HW.renderJackHtml({ skin: sk.id, sig: 'audio', patched: true })} AUDIO</span>
          <span class="cl-hw-jack-item">${HW.renderJackHtml({ skin: sk.id, sig: 'cv', patched: true })} CV</span>
          <span class="cl-hw-jack-item">${HW.renderJackHtml({ skin: sk.id, sig: 'trig', patched: false })} TRIG</span>
        </div>`;
      HW.bindKnobs(card, (kEl, v) => {
        const lbl = kEl.getAttribute('aria-label');
        if (lbl === 'RES') return Math.round(v) + '%';
        if (lbl === 'TUNE') return (v > 0 ? '+' : '') + Math.round(v);
        if (lbl === 'DIV') return '÷' + Math.round(v);
        return null; // (its own unit)
      });
      HW.bindSpinners(card);
      hwGrid.appendChild(card);
    });

    // Delegated click listener flips any mechanical toggle cleanly
    hwGrid.querySelectorAll('.cl-hw-card').forEach(card => {
      card.addEventListener('click', ev => {
        const btn = ev.target && ev.target.closest ? ev.target.closest('.hw-toggle') : null;
        if (!btn) return;
        const skId = (btn.className.match(/hw-skin-([a-z0-9]+)/) || [])[1] || 'm32';
        const sk = HW.getSkin(skId);
        const next = btn.getAttribute('aria-pressed') !== 'true';
        const lbl = btn.querySelector('.hw-tog-lbl')?.textContent || '';
        const tmp = document.createElement('div');
        tmp.innerHTML = HW.renderToggleHtml({
          skin: sk.id, style: sk.toggleStyle, label: lbl, on: next,
          offLabel: lbl === 'MODE' ? 'LP' : 'TRI', onLabel: lbl === 'MODE' ? 'HP' : 'SQR',
        });
        btn.replaceWith(tmp.firstElementChild);
      }, true);
    });

    // the family, made by ui-prim.spl in the page's own colours
    const act = { do: 'noop' };
    const knob = async (...a) => mountVNode(await splCall('p_knob', ...a));
    const fader = async (...a) => mountVNode(await splCall('p_fader', ...a));
    const row = (note, ...items) => el('div', 'cl-hw-kind', null, [el('span', 'cl-hw-kind-lbl', null, note), el('div', 'hw-bank', null, items)]);
    const knobs = [
      row('SIZES', await knob('CUTOFF', 20, 20000, 1, 880, null, act, { unit: 'Hz', size: 'lg', def: 880 }), await knob('DRIVE', 0, 100, 1, 64, null, act, { unit: '%', def: 50 }), await knob('TRIM', 0, 100, 1, 40, null, act, { unit: '%', size: 'sm' })),
      row('EITHER WAY FROM ZERO', await knob('PAN', -100, 100, 1, -30, null, act, { def: 0 }), await knob('GAIN', -12, 12, 0.1, 4.5, null, act, { unit: 'dB', def: 0 }), await knob('FINE', -50, 50, 1, 0, null, act, { unit: 'ct', def: 0, size: 'sm' })),
      row('IN STEPS', await knob('WAVE', 1, 4, 1, 2, null, act, { stepped: true }), await knob('DIVIDE', 1, 16, 1, 5, null, act, { stepped: true }), await knob('OCT', -2, 2, 1, 1, null, act, { stepped: true, def: 0, size: 'sm' })),
      row('MOVED BY A ROUTE', await knob('CUTOFF', 0, 100, 1, 50, null, act, { unit: '%', mod: { lo: 0.3, hi: 0.75, now: 0.62 } })),
      row('OFF', await knob('MIX', 0, 100, 1, 35, null, act, { unit: '%', disabled: true })),
    ];
    const each = async (list, make) => { const out = []; for (const [k, x] of list.entries()) out.push(await make(x, k)); return out; }; // (one call at a time: splCall has one result)
    const env = await each([['A', 'ATTACK', 1, 5000, 12, 'ms'], ['D', 'DECAY', 1, 5000, 240, 'ms'], ['S', 'SUSTAIN', 0, 100, 62, '%'], ['R', 'RELEASE', 1, 10000, 900, 'ms']], ([l, name, lo, hi, v, unit]) => fader(l, lo, hi, 1, v, null, act, { unit, name }));
    const bands = await each(['125', '250', '500', '1k', '2k', '4k', '8k'], (l, k) => fader(l, -12, 12, 0.5, [0, 3, 5, 0, -4, -2, 1][k], null, act, { size: 'sm', def: 0, name: l + ' HZ' }));
    const across = el('div', 'cl-hw-across', null, [await fader('LEVEL', 0, 100, 1, 72, null, act, { unit: '%', vertical: false }), await fader('A TO B', -50, 50, 1, -12, null, act, { vertical: false, def: 0 })]);
    const sliders = [
      row('AN ENVELOPE', ...env), row('BANDS', ...bands),
      row('A CHANNEL', await fader('LEVEL', -60, 6, 0.5, -9, null, act, { unit: 'dB', size: 'lg', bipolar: false, def: 0 })),
      row('ACROSS', across),
    ];
    let splTogOn = true;
    const fltOpts = ['LP', 'BP', 'HP'];
    const splTog = mountVNode(await splCall('p_toggle', 'BYPASS', splTogOn, 'OFF', 'ON', { do: 't' }, { col: '#00A859' }), false, {
      onAction: (_a, _e, b) => { splTogOn = !splTogOn; b.setAttribute('aria-pressed', String(splTogOn)); b.classList.toggle('is-on', splTogOn); b.querySelector('.hw-tog-val').textContent = splTogOn ? 'ON' : 'OFF'; },
    });
    const choices = [['FILTER', fltOpts, 0], ['QUANT', ['OFF', '12-ET', 'JUST MAJ', 'JUST MIN', '8-ET'], 2]];
    const spinners = await each(choices, async ([l, list, at]) => mountVNode(await splCall('p_spinner', l, list, at, { do: 'sp' }, { skin: 'master' })));
    spinners.forEach((b, k) => { b.dataset.hwSpinOpts = JSON.stringify(choices[k][1]); });
    const family = el('div', 'cl-hw-family', null, [
      makeCard('KNOBS: ONE SETTING, TURNED BY EAR', 'p_knob', el('div', 'cl-hw-kinds', null, knobs)),
      makeCard('SLIDERS: VALUES READ SIDE BY SIDE', 'p_fader', el('div', 'cl-hw-kinds', null, sliders)),
      makeCard('SWITCHES', 'p_toggle · p_spinner', el('div', 'cl-hw-kinds', null, [row('TWO STATES', splTog), row('A FEW', spinners[0]), row('MANY', spinners[1])])),
    ]);
    HW.bindSpinners(family);

    addSec(13, 'Drag, Shift for fine. Wheel, arrows, Page Up and Down. Double-click resets. Type a value.', [family, hwGrid]);
  }

  // Repaint helper for theme/FX look changes
  window._clRepaint = () => {
    paintWavecube(cubeCvs, cubeWaveCvs);
    paintAdsrSvg(adsrSvg, adsrReadout);
    paintEqSvg(eqSvg, eqReadout);
    paintAutoSvg(autoSvg);
    fxSvgs.forEach(x => paintFxSvg(x.svg, x.st, 0));
    lfoCanvases.forEach(x => paintLfoCanvas(x.cvs, x.shape, x.active, 0, x.accentVar));
  };
  window._clTickVisuals = tSec => {
    paintModOverlay(tSec);
    lfoCanvases.forEach(x => { if (x.active) paintLfoCanvas(x.cvs, x.shape, true, tSec, x.accentVar); });
    const sc = document.getElementById('cl-scope-cvs');
    const sp = prepHiDpiCanvas(sc, 320, 86);
    if (sp) {
      const { ctx, w, h } = sp;
      const gcs = getComputedStyle(document.documentElement);
      ctx.fillStyle = gcs.getPropertyValue('--screen-bg').trim() || '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      const midY = Math.floor(h * 0.5) + 0.5;
      ctx.strokeStyle = gcs.getPropertyValue('--screen-grid').trim() || '#DFDDD4';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, midY); ctx.lineTo(w, midY); ctx.stroke();
      ctx.strokeStyle = gcs.getPropertyValue('--green').trim() || '#00A859';
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let x = 0; x <= w; x += 1) {
        const y = h * 0.5 - (state.signalOn ? Math.sin(x * 0.06 + tSec * 7) * 0.6 + Math.sin(x * 0.14 - tSec * 4) * 0.3 : 0) * (h * 0.38);
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    const vals = state.signalOn
      ? [0.4 + 0.45 * Math.abs(Math.sin(tSec * 4.1)), 0.3 + 0.5 * Math.abs(Math.sin(tSec * 2.7 + 0.9)), 0.5 + 0.4 * Math.abs(Math.sin(tSec * 5.2)), 0.45 + 0.42 * Math.abs(Math.sin(tSec * 4.9 + 0.4))]
      : [0, 0, 0, 0];
    document.querySelectorAll('.raw-vu-vert .track-vu-fill').forEach((f, i) => { f.style.height = Math.round(vals[i % 2] * 100) + '%'; });
    document.querySelectorAll('.raw-vu-vert .master-vu-fill').forEach((f, i) => { f.style.height = Math.round(vals[2 + (i % 2)] * 100) + '%'; });
  };

  app.appendChild(topBar);
  app.appendChild(el('div', 'cl-body', null, [nav, main]));

  // Paint after mount so every canvas measures its real CSS box at HiDPI
  repaintDynamicVisuals();
  requestAnimationFrame(() => repaintDynamicVisuals());
  if (catalogResizeObserver) catalogResizeObserver.disconnect();
  if (typeof ResizeObserver === 'function') {
    catalogResizeObserver = new ResizeObserver(() => repaintDynamicVisuals());
    catalogResizeObserver.observe(main);
  }

  // Active nav highlight on scroll
  main.addEventListener('scroll', () => {
    const top = main.scrollTop + 40;
    let current = SECTIONS[0].id;
    SECTIONS.forEach(s => {
      const node = sectionNodes.get(s.id);
      if (node && !node.classList.contains('is-hidden') && node.offsetTop <= top) current = s.id;
    });
    navList.querySelectorAll('.cl-nav-btn').forEach(b => b.classList.toggle('active', b.getAttribute('data-nav-id') === current));
  }, { passive: true });
}

function repaintDynamicVisuals() {
  if (typeof window._clRepaint === 'function') window._clRepaint();
  if (typeof window._clTickVisuals === 'function') window._clTickVisuals((performance.now() - lfoTickT0) * 0.001);
}

function startSignalLoop() {
  if (animRaf) return;
  const step = () => {
    if (!state.signalOn) { animRaf = 0; return; }
    if (typeof window._clTickVisuals === 'function') window._clTickVisuals((performance.now() - lfoTickT0) * 0.001);
    animRaf = requestAnimationFrame(step);
  };
  animRaf = requestAnimationFrame(step);
}

(async () => {
  try {
    applyThemeAttrs();
    await bootSpl();
    await buildCatalog();
  } catch (err) {
    console.error('Component Library boot error:', err);
    const app = document.getElementById('cl-app');
    if (app) app.innerHTML = `<div class="loading">Component Library failed to boot: ${String(err && err.message || err)}</div>`;
  }
})();
})();
