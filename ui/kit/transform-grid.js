// STELLATE 88: SHARED TRANSFORMATION GRID COMPONENT (docs/TRANSFORMS.md; ui/kit/transform-grid.js).
// One accessible, phone-first visual programming grid used across Clip (Note Editor), Notation,
// Canvas, Room, and Machine Builder. Modeled on the Labs faces (fx-face.css, fx-labs.js) and
// Plain Controls (plain.css): soft white tiles, Labs colorway, single-weight drawn SVG icons,
// S88Plain.range sliders, non-destructive audition/remove/write-notes lifecycle.
// Zero top-level side effects so later.mjs loads it strictly on demand. Defines window.S88TransformGrid.
/* global window, document, ResizeObserver */
(function () {
'use strict';
const SVG_NS = 'http://www.w3.org/2000/svg';
const styledDocs = new WeakSet();
let iconHooked = false;
/** @type {Record<string, S88IconSvgDef> | null} */
let cachedIcons = null;
/** @type {Set<() => void>} */
const iconListeners = new Set();

/** @param {string} id @param {Record<string, string | number>} [args] @returns {string} */
function msg(id, args) {
  return window.S88L10n ? window.S88L10n.t(id, args) : id;
}

const KEY_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const VOICE_SHORT = ['S', 'A', 'T', 'B'];

/** @param {{ icons?: Record<string, S88IconSvgDef> } | null} set */
function pullIcons(set) {
  const map = (set && set.icons) || (window.S88IconSvgs && window.S88IconSvgs.icons) || null;
  if (map) cachedIcons = map;
}

function ensureIconsReady(/** @type {() => void} */ onReady) {
  pullIcons(null);
  if (cachedIcons) return;
  iconListeners.add(onReady);
  const notify = () => {
    if (!cachedIcons) return;
    for (const fn of iconListeners) fn();
    iconListeners.clear();
  };
  if (!iconHooked && typeof document !== 'undefined') {
    iconHooked = true;
    document.addEventListener('kit-icons', () => {
      if (window.S88Icons?.set) window.S88Icons.set().then(s => { pullIcons(s); notify(); });
      else { pullIcons(null); notify(); }
    });
  }
  if (!cachedIcons && window.S88Icons?.set) {
    window.S88Icons.set().then(s => { pullIcons(s); notify(); });
  }
}

function ensureStyle(/** @type {Document | null | undefined} */ doc = null) {
  const d = doc || (typeof document !== 'undefined' ? document : null);
  if (!d || !d.head || styledDocs.has(d)) return;
  styledDocs.add(d);
  const s = d.createElement('style');
  s.textContent = `
.txg { container: txg / inline-size; width: 100%; display: flex; flex-direction: column; gap: 8px; max-width: 100%; min-width: 0; box-sizing: border-box; color: var(--pl-ink, #1c1e21); font: 500 13px/1.35 "Avenir Next", Avenir, "Segoe UI Variable", "Segoe UI", system-ui, sans-serif }
.txg * { box-sizing: border-box }
.txg :focus-visible { outline: 2.5px solid var(--pl-ink, #1c1e21); outline-offset: 2px }

/* Calm single top row: heading, program menu, and the few acts */
.txg-head { display: flex; align-items: center; gap: 6px; min-width: 0; width: 100% }
.txg-title { margin: 0 2px 0 0; font-size: 15px; font-weight: 700; color: var(--pl-ink, #1c1e21); white-space: nowrap; flex: none }
.txg.pl .txg-head .txg-prog-btn { flex: 0 1 auto; min-width: 96px; max-width: 240px; margin-inline-end: auto; min-height: 32px; justify-content: space-between; padding: 0 10px !important; font-size: 13px }
.txg-prog-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0 }
.txg-chev { flex: none; opacity: .6; font-size: 12px; margin-inline-start: 4px }
.txg.pl .txg-head .txg-play { flex: none; min-height: 32px; min-width: 32px; padding: 0 8px !important; color: var(--pl-ink, #1c1e21) }
.txg.pl .txg-head .txg-go { flex: none; min-height: 32px; padding: 0 12px !important; background: #22875a; color: #fff; box-shadow: none; font-size: 13px }
.txg.pl .txg-head .txg-go:hover:not(:disabled) { background: #1b6f4a }
.txg.pl .txg-head .txg-write { flex: none; min-height: 32px; padding: 0 10px !important; font-size: 13px }
.txg.pl .txg-head .txg-rem { flex: none; min-height: 32px; padding: 0 8px !important; font-size: 13px; color: #b3261e }
.txg.pl .txg-head .txg-rem:hover { background: rgba(179,38,30,.08) }
.txg.pl .txg-head .txg-close { flex: none; min-height: 32px; min-width: 32px; padding: 0 !important; color: var(--pl-soft, #555a60) }
.txg.pl .txg-head .pl-b:disabled { opacity: .4; cursor: default; box-shadow: none }

/* Quiet status text + plain Original / Transformed switch (no box around the count) */
.txg-meta { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 10px; min-width: 0 }
.txg-status { font-size: 12px; font-weight: 500; color: var(--pl-soft, #555a60); min-width: 0; flex: 1 1 160px; line-height: 1.35 }
.txg-status.ok { color: var(--pl-soft, #555a60); font-weight: 500 }
.txg-status.warn { color: #a12b20; font-weight: 600 }
.txg-status.empty { color: #8a4b00; font-weight: 600 }
.txg-compare { flex: none }
.txg.pl .txg-compare button { min-height: 28px; padding: 0 9px; font-size: 12px }

/* Program menu drawer (soft card, no heavy outline) */
.txg-drawer { display: flex; flex-direction: column; gap: 8px; padding: 10px; background: #fff; border-radius: 9px; box-shadow: 0 1px 3px rgba(24,30,34,.10), inset 0 0 0 1px var(--pl-line, #d9dcdc) }
.txg-presets { display: flex; flex-wrap: wrap; gap: 5px; align-items: center }
.txg.pl .txg-presets .pl-b { min-height: 30px; font-size: 12px; padding: 0 9px !important; background: #f3f4f5; box-shadow: none; color: var(--pl-ink, #1c1e21) }
.txg.pl .txg-presets .pl-b:hover { background: #e7eaeb }
.txg.pl .txg-presets .pl-b[aria-pressed=true] { background: var(--pl-ink, #1c1e21); color: #fff }
.txg-save-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px }
.txg-save-row input { flex: 1 1 120px; min-width: 0; height: 32px; font-size: 13px }
.txg.pl .txg-save-row .pl-b { min-height: 32px; font-size: 12px; padding: 0 10px !important }
.txg.pl .txg-save-row .pl-b[aria-pressed=true] { background: var(--pl-ink, #1c1e21); color: #fff; box-shadow: none }

/* 2D Grid directly on the panel paper (zero outer box, fills available width) */
.txg-grid-wrap { width: 100%; max-width: 100%; overflow: visible; padding: 2px 0; transition: opacity .15s }
.txg-grid-wrap[data-hearing=original] { opacity: .55 }
.txg-stage { display: flex; flex-direction: column; gap: 4px; width: 100%; min-width: 0 }
.txg-board { position: relative; display: grid; width: 100%; gap: var(--tx-rgap, 11px) var(--tx-cgap, 11px); align-items: stretch; justify-items: stretch; padding-inline-start: var(--tx-lbl, 0px) }
.txg-wires { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible }
.txg-row { display: contents }
.txg-rlbl { position: absolute; left: 0; width: 14px; text-align: center; font-size: 12px; font-weight: 700; color: var(--pl-soft, #555a60); pointer-events: none; line-height: 1 }

/* Soft Labs-style tiles: kind shown ONCE by icon color; chosen tile lights up solidly in its kind's color */
.txg-cell { position: relative; z-index: 1; height: var(--tx-h, 48px); min-width: 0; border-radius: 9px; padding: 3px 3px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; cursor: pointer; text-align: center; user-select: none; transition: background-color .12s, box-shadow .12s, opacity .12s }
.txg-cell.has-tile { background: #fff; box-shadow: 0 1px 2px rgba(24,30,34,.08), inset 0 0 0 1px rgba(28,30,33,.11) }
.txg-cell.has-tile:hover { box-shadow: 0 2px 6px rgba(24,30,34,.12), inset 0 0 0 1.5px var(--fam, #59626a) }
.txg-cell.has-tile.sel { background: var(--fam, #3a63cc); box-shadow: 0 3px 10px color-mix(in srgb, var(--fam, #3a63cc) 34%, transparent); z-index: 3 }
.txg-cell.empty { opacity: 0; background: rgba(255,255,255,.55); box-shadow: inset 0 0 0 1px dashed rgba(28,30,33,.24); border: 1px dashed rgba(28,30,33,.26); color: var(--pl-soft, #555a60) }
.txg-board.dragging .txg-cell.empty,
.txg-cell.empty:hover,
.txg-cell.empty:focus-visible,
.txg-cell.empty.sel,
.txg-cell.empty.drop-over { opacity: 1 }
.txg-cell.empty.sel { border-color: var(--pl-ink, #1c1e21); background: #fff; color: var(--pl-ink, #1c1e21) }
.txg-cell.empty.drop-over, .txg-cell.drop-over { border-color: #3a63cc; background: rgba(58,99,204,.08); box-shadow: inset 0 0 0 2px #3a63cc }
.txg-cell.bypassed { opacity: .55; background: #f4f5f5; border: 1px dashed rgba(28,30,33,.28); box-shadow: none }
.txg-cell.bypassed.sel { opacity: .88; background: var(--fam, #3a63cc); border-color: transparent }
.txg-cell.muted { background: #eceeee; box-shadow: inset 0 0 0 1px rgba(28,30,33,.16) }
.txg-cell.muted .txg-ico { opacity: .45 }
.txg-cell.muted .txg-short { text-decoration: line-through; color: var(--pl-soft, #555a60) }
.txg-cell.muted.sel .txg-short { color: #fff }

.txg-ico { flex: none; width: 22px; height: 22px; display: grid; place-items: center; color: var(--fam, #59626a) }
.txg-ico svg { width: 22px; height: 22px; display: block }
.txg-cell.sel .txg-ico { color: #fff }
.txg-short { font-size: 12px; font-weight: 600; line-height: 1.1; color: var(--pl-ink, #1c1e21); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
.txg-cell.sel .txg-short { color: #fff }
.txg-plus { font-size: 14px; font-weight: 500; line-height: 1 }

/* Quiet state dot badge on bypassed / muted tiles */
.txg-mark { position: absolute; top: -5px; right: -5px; width: 16px; height: 16px; border-radius: 50%; background: var(--pl-ink, #1c1e21); color: #fff; display: grid; place-items: center; pointer-events: none; z-index: 4; box-shadow: 0 0 0 1.5px #fff }
.txg-mark svg { width: 10px; height: 10px }

/* Quiet + Row / + Col actions under the grid */
.txg-grid-foot { display: flex; gap: 6px; justify-content: flex-end }
.txg.pl .txg-grid-foot .txg-edge-btn { min-height: 26px; padding: 0 8px !important; font-size: 12px; color: var(--pl-soft, #555a60) }
.txg.pl .txg-grid-foot .txg-edge-btn:hover { color: var(--pl-ink, #1c1e21) }

/* Inspector: open directly beneath the grid with a hairline divider (no box-in-box) */
.txg-insp { padding-top: 8px; border-top: 1px solid var(--pl-line, #d9dcdc); display: flex; flex-direction: column; gap: 7px; --fam: #59626a }
.txg-insp-head { display: flex; flex-wrap: wrap; align-items: center; gap: 5px }
.txg-insp-head h4 { margin: 0; font-size: 13px; font-weight: 700; color: var(--pl-ink, #1c1e21); display: flex; align-items: center; gap: 6px; margin-inline-end: auto }
.txg-insp-head .txg-ico, .txg-insp-head .txg-ico svg { width: 18px; height: 18px }
.txg-insp-hint { color: var(--pl-soft, #555a60); font-size: 12px; margin-inline-end: auto }
.txg.pl .txg-insp .txg-icobtn { min-width: 30px; min-height: 28px; padding: 0 7px !important; border-radius: 5px; background: #fff; color: #465157; box-shadow: inset 0 0 0 1px #cdd5d6; font-size: 12px; gap: 4px }
.txg.pl .txg-insp .txg-icobtn:hover { box-shadow: inset 0 0 0 1.5px var(--fam, #59626a); color: var(--pl-ink, #1c1e21) }
.txg.pl .txg-insp .txg-icobtn[aria-pressed=true] { background: var(--fam, #3a63cc); color: #fff; box-shadow: none }
.txg.pl .txg-insp .txg-icobtn svg { width: 15px; height: 15px; display: block }
.txg.pl .txg-insp .txg-icobtn.bad { color: #b3261e }
.txg.pl .txg-insp .txg-icobtn.bad:hover { box-shadow: inset 0 0 0 1.5px #b3261e }
.txg-params { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 175px), 1fr)); gap: 6px; align-items: center }
.txg-param-row { display: flex; align-items: center; gap: 6px; min-width: 0 }
.txg-param-row.wide { grid-column: 1 / -1 }
.txg-param-row label { font-size: 12px; font-weight: 600; color: var(--pl-soft, #555a60); white-space: nowrap }
.txg-param-row .pl-seg { flex: 0 1 auto; min-width: 0; flex-wrap: wrap }
.txg.pl .txg-param-row .pl-seg button { min-height: 28px; padding: 0 8px; font-size: 12px }

/* Tile tray by kind: Labs-style family pills that light up in the kind's color */
.txg-tray { padding-top: 8px; border-top: 1px solid var(--pl-line, #d9dcdc); display: flex; flex-direction: column; gap: 7px }
.txg-fams { display: flex; flex-wrap: wrap; gap: 4px }
.txg.pl .txg-fams .txg-fam-btn { min-height: 28px; padding: 0 10px !important; border-radius: 14px; background: #edf0f1; color: var(--pl-ink, #1c1e21); font-weight: 600 !important; font-size: 12px; box-shadow: none }
.txg.pl .txg-fams .txg-fam-btn:hover { box-shadow: inset 0 0 0 1.5px var(--fam) }
.txg.pl .txg-fams .txg-fam-btn[aria-pressed=true] { background: var(--fam); color: #fff; box-shadow: none }
.txg-tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px }
.txg.pl .txg-tiles .txg-tile-btn { min-height: 32px; padding: 0 7px !important; border-radius: 6px; background: #fff; color: var(--pl-ink, #1c1e21); box-shadow: inset 0 0 0 1px #d4d9da; display: flex; align-items: center; justify-content: flex-start; gap: 6px; cursor: grab; text-align: start; font-weight: 600 !important; font-size: 12px; min-width: 0 }
.txg.pl .txg-tiles .txg-tile-btn:hover { box-shadow: inset 0 0 0 1.5px var(--fam, #59626a) }
.txg-tile-btn .txg-ico, .txg-tile-btn .txg-ico svg { width: 18px; height: 18px }
.txg-tile-btn span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0 }

/* SPL editor */
.txg-spl { display: flex; flex-direction: column; gap: 6px; padding-top: 8px; border-top: 1px solid var(--pl-line, #d9dcdc) }
.txg-spl textarea { width: 100%; min-height: 110px; font: 12px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace; padding: 8px; border: 0; border-radius: 6px; background: #eceeee; box-shadow: var(--pl-sunk); color: var(--pl-ink, #1c1e21); resize: vertical }
.txg-spl-err { color: #a12b20; font-size: 12px; font-weight: 600 }
.txg-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px }

@container txg (max-width: 440px) {
  .txg-head { gap: 4px }
  .txg-title { display: none }
  .txg-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)) }
  .txg-head { flex-wrap: wrap }
}
@container txg (max-width: 380px) {
  .txg-cell { height: var(--tx-h, 48px); padding: 3px 2px; gap: 2px }
  .txg-ico, .txg-ico svg { width: 20px; height: 20px }
  .txg.pl .txg-head .txg-prog-btn { min-width: 74px; flex: 1 1 74px; padding: 0 5px !important }
  .txg.pl .txg-head .txg-write, .txg.pl .txg-head .txg-rem { padding: 0 5px !important; font-size: 12px }
  .txg-meta { gap: 4px }
  .txg-status { flex-basis: 130px }
  .txg-insp-head { gap: 4px }
  .txg-short { letter-spacing: -.2px }
}
@media (max-width: 540px), (pointer: coarse) {
  .txg.pl .txg-head .pl-b { min-height: 44px }
  .txg.pl .txg-head .txg-play, .txg.pl .txg-head .txg-close { min-width: 44px }
  .txg.pl .txg-compare button { min-height: 44px }
  .txg.pl .txg-fams .txg-fam-btn, .txg.pl .txg-tiles .txg-tile-btn, .txg.pl .txg-insp .txg-icobtn, .txg.pl .txg-presets .pl-b { min-height: 44px }
  .txg.pl .txg-insp .txg-icobtn { min-width: 44px }
  .txg.pl .txg-grid-foot .txg-edge-btn { min-height: 44px }
  .txg.pl .txg-param-row .pl-seg button { min-height: 44px; min-width: 44px; padding: 0 7px }
  .txg-params { grid-template-columns: 1fr }
}
@media (prefers-reduced-motion: reduce) {
  .txg, .txg * { transition: none !important; animation: none !important }
}
`;
  d.head.append(s);
}

/** @param {unknown} v @returns {v is S88IconSvgDef} */
function isIconSvgDef(v) {
  return typeof v === 'object' && v !== null && 'p' in v && Array.isArray(v.p);
}

/** Look up icon definition from S88Icons (loaded via S88Icons.set()) or window.S88IconSvgs.
 * @param {string} name @returns {S88IconSvgDef | null} */
function iconDataOf(name) {
  if (cachedIcons && cachedIcons[name]) return cachedIcons[name];
  const box = window.S88IconSvgs;
  if (!box) return null;
  const fromIcons = box.icons && box.icons[name];
  if (fromIcons) return fromIcons;
  const direct = box[name];
  return isIconSvgDef(direct) ? direct : null;
}

/** Crisp Labs-hand inline action glyphs for the tile inspector (24x24, 2px stroke).
 * @type {Record<string, string>} */
const ACT_PATHS = {
  bypass: 'M4 12h16M15 8l4 4-4 4',
  mute: 'M5 9v6h4l5 4V5l-5 4H5zM18 9l3 6M21 9l-3 6',
};

/** Render a drawn SVG icon from S88IconSvgs (24x24) as an inline <svg> element.
 * @param {string} name @param {string} [accentColor] @returns {SVGSVGElement} */
function makeIconSvg(name, accentColor) {
  const el = document.createElementNS(SVG_NS, 'svg');
  el.setAttribute('viewBox', '0 0 24 24');
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('fill', 'none');
  el.setAttribute('stroke', 'currentColor');
  el.setAttribute('stroke-width', '2');
  el.setAttribute('stroke-linecap', 'round');
  el.setAttribute('stroke-linejoin', 'round');
  if (ACT_PATHS[name]) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', ACT_PATHS[name]);
    el.append(p);
    return el;
  }
  const data = iconDataOf(name);
  if (!data || !Array.isArray(data.p)) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', 'M4 15L9 9L14 13L20 7');
    p.setAttribute('stroke', accentColor || 'currentColor');
    p.setAttribute('stroke-width', '2');
    el.append(p);
    return el;
  }
  const acc = accentColor || data.a || 'currentColor';
  const pal = data.c || [];
  const colorOf = (/** @type {number} */ code) => code === 0 ? 'none' : code === 1 ? 'currentColor' : code === 2 ? acc : (pal[code - 3] || acc);
  for (const op of data.p) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', op[0]);
    p.setAttribute('fill', colorOf(op[1]));
    p.setAttribute('stroke', colorOf(op[2]));
    p.setAttribute('stroke-width', String(op[3] || 2));
    if (op[4] != null && op[4] < 1) p.setAttribute('opacity', String(op[4]));
    if (op[5]) p.setAttribute('fill-rule', 'evenodd');
    el.append(p);
  }
  return el;
}

/** Kept on API for any external callers; tiles now render large Labs icons + readable names.
 * @param {readonly Note[]} notes @param {string} [color] @returns {SVGSVGElement} */
function makeMiniRoll(notes, color) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 60 12');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  if (!notes || !notes.length) return svg;
  const minS = Math.min(...notes.map(x => (x.s || 0) + (x.o || 0) / 100));
  const maxE = Math.max(minS + 8, ...notes.map(x => (x.s || 0) + (x.o || 0) / 100 + (x.l || 1)));
  const span = Math.max(1, maxE - minS);
  let lo = Math.min(...notes.map(x => x.n)), hi = Math.max(...notes.map(x => x.n));
  if (hi - lo < 10) { const mid = (lo + hi) / 2; lo = mid - 5; hi = mid + 5; }
  const pSpan = Math.max(1, hi - lo);
  for (const x of notes.slice(0, 48)) {
    const t = (x.s || 0) + (x.o || 0) / 100;
    const rect = document.createElementNS(SVG_NS, 'rect');
    rect.setAttribute('x', (((t - minS) / span) * 56 + 2).toFixed(1));
    rect.setAttribute('y', (9.5 - ((x.n - lo) / pSpan) * 7.5).toFixed(1));
    rect.setAttribute('width', Math.max(2, ((x.l || 1) / span) * 56).toFixed(1));
    rect.setAttribute('height', '2.2');
    rect.setAttribute('rx', '0.8');
    rect.setAttribute('fill', color || '#59626a');
    svg.append(rect);
  }
  return svg;
}

/** Audition a note list safely through the engine if available (non-mutating preview).
 * @param {readonly Note[]} notes */
function defaultHear(notes) {
  const M = window.S88;
  if (!notes || !notes.length || !M) return;
  const sorted = notes.slice().sort((a, b) => (a.s || 0) - (b.s || 0)).slice(0, 24);
  const first = sorted[0];
  if (!first) return;
  const t0 = first.s || 0;
  const stepMs = 60000 / Math.max(40, (M.song?.bpm || 120) * 4);
  const track = window.S88State?.U?.track || 0;
  if (typeof M.notePreview === 'function') {
    const previewNote = M.notePreview.bind(M);
    for (const x of sorted) {
      const delay = Math.round(((x.s || 0) - t0) * stepMs);
      const dur = Math.max(80, Math.round((x.l || 1) * stepMs));
      window.setTimeout(() => { try { previewNote(track, x.n, x.v ?? 90, dur); } catch { /* quiet */ } }, delay);
    }
  } else if (typeof M.preview === 'function') {
    try { M.preview(track, first.n, first.v ?? 90); } catch { /* quiet */ }
  }
}

/** Compact readable label for tile face (full name is in inspector, title, aria-label, and tray).
 * @param {string} tileId @param {TransformCell | null} cell @returns {string} */
function shortLabel(tileId, cell) {
  if (tileId === 'codetta' && cell?.params?.target === 'cadence') return 'Cadence';
  if (tileId === 'counterpoint' && cell?.params?.style === 'free') return 'Free CP';
  if (tileId === 'counterpoint') return 'Counter';
  if (tileId === 'voice' && typeof cell?.params?.voice === 'number') {
    return ['Voice', 'Soprano', 'Alto', 'Tenor', 'Bass'][cell.params.voice] || 'Voice';
  }
  /** @type {Record<string, string>} */
  const map = {
    transpose: 'Shift', invert: 'Invert', mirror: 'Mirror', octave: 'Octave', fold: 'Fold',
    answer: 'Answer', snap: 'Snap', widen: 'Widen', reverse: 'Reverse', augment: 'Slower',
    diminish: 'Faster', rotate: 'Rotate', shift: 'Delay', repeat: 'Repeat', quantize: 'Grid',
    swing: 'Swing', stretto: 'Stretto', humanize: 'Human', legato: 'Legato', euclid: 'Euclid',
    slice: 'Slice', thin: 'Thin', fill: 'Fill', ornament: 'Ornam.', sequence: 'Seq.',
    rhythmMap: 'Rhythm', arpeggiate: 'Arp', dynamics: 'Dynam.', codetta: 'Codetta',
    copyVoice: 'Copy V', harmonize: 'Harm.', voicing: 'Voicing', bass: 'Bass',
    every: 'Every', onBar: 'On bar', chance: 'Chance', filter: 'Filter', byVoice: 'Voice',
    life: 'Life', split: 'Split', join: 'Join', loop: 'Loop', program: 'Prog.', sticky: 'Sticky',
  };
  return map[tileId] || msg('tx-tile-' + tileId);
}

/** Six columns leave 43 px per tile on a phone. The button still
 * announces the full name, and the inspector spells it out.
 * @param {string} label */
function compactLabel(label) {
  /** @type {Record<string,string>} */
  const names = {
    Soprano: 'Sop.', Counter: 'Ctr.', 'Free CP': 'Free', Cadence: 'Cad.',
    Answer: 'Ans.', Reverse: 'Rev.', Stretto: 'Str.', Rhythm: 'Rhy.',
    Slower: 'Slow', Faster: 'Fast', Chance: 'Pct.', Codetta: 'Cod.',
    Voicing: 'Vc.', 'Copy V': 'Copy', Human: 'Hum.', 'Dynam.': 'Dyn.',
  };
  return names[label] || label;
}

/** Build thin, crisp SVG branch & flow lines true to actual grid cell geometry.
 * @param {TransformProgram} prog @param {TransformRunResult | null} lastResult
 * @param {number} cellW @param {number} cellH @param {number} colGap @param {number} rowGap @param {number} lblW */
function makeWiresSvg(prog, lastResult, cellW, cellH, colGap, rowGap, lblW) {
  const TT = window.S88TransformTiles;
  const cols = prog.cols, rows = prog.rows;
  const stepX = cellW + colGap;
  const stepY = cellH + rowGap;
  const totalW = lblW + cols * cellW + Math.max(0, cols - 1) * colGap;
  const totalH = rows * cellH + Math.max(0, rows - 1) * rowGap;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'txg-wires');
  svg.setAttribute('viewBox', '0 0 ' + totalW.toFixed(1) + ' ' + totalH.toFixed(1));
  svg.setAttribute('aria-hidden', 'true');

  const cx = (/** @type {number} */ c) => lblW + c * stepX + cellW / 2;
  const cy = (/** @type {number} */ r) => r * stepY + cellH / 2;
  const byPos = new Map((prog.cells || []).map(x => [x.r + ':' + x.c, x]));

  const addLine = (
    /** @type {number} */ x1, /** @type {number} */ y1,
    /** @type {number} */ x2, /** @type {number} */ y2,
    /** @type {string} */ stroke, /** @type {boolean} */ arrow, /** @type {string} */ dir, /** @type {number} */ op = 1,
  ) => {
    const ln = document.createElementNS(SVG_NS, 'line');
    ln.setAttribute('x1', x1.toFixed(1)); ln.setAttribute('y1', y1.toFixed(1));
    ln.setAttribute('x2', x2.toFixed(1)); ln.setAttribute('y2', y2.toFixed(1));
    ln.setAttribute('stroke', stroke); ln.setAttribute('stroke-width', '1.5');
    ln.setAttribute('stroke-linecap', 'round');
    if (op < 1) ln.setAttribute('opacity', String(op));
    svg.append(ln);
    if (arrow) {
      const p = document.createElementNS(SVG_NS, 'path');
      let d = '';
      if (dir === 'r') d = `M${(x2 - 4).toFixed(1)} ${(y2 - 3).toFixed(1)}L${(x2 - 0.5).toFixed(1)} ${y2.toFixed(1)}L${(x2 - 4).toFixed(1)} ${(y2 + 3).toFixed(1)}`;
      else if (dir === 'd') d = `M${(x2 - 3).toFixed(1)} ${(y2 - 4).toFixed(1)}L${x2.toFixed(1)} ${(y2 - 0.5).toFixed(1)}L${(x2 + 3).toFixed(1)} ${(y2 - 4).toFixed(1)}`;
      else if (dir === 'u') d = `M${(x2 - 3).toFixed(1)} ${(y2 + 4).toFixed(1)}L${x2.toFixed(1)} ${(y2 + 0.5).toFixed(1)}L${(x2 + 3).toFixed(1)} ${(y2 + 4).toFixed(1)}`;
      p.setAttribute('d', d);
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', stroke);
      p.setAttribute('stroke-width', '1.5');
      p.setAttribute('stroke-linecap', 'round');
      p.setAttribute('stroke-linejoin', 'round');
      if (op < 1) p.setAttribute('opacity', String(op));
      svg.append(p);
    }
  };

  /** @type {boolean[][]} */
  const active = Array.from({ length: rows }, () => Array(cols).fill(false));
  for (let c = 0; c < cols; ++c) {
    for (let r = 0; r < rows; ++r) {
      const row = active[r];
      const aboveRow = r > 0 ? active[r - 1] : undefined;
      const fromLeft = c === 0 ? r === 0 : (Boolean(row?.[c - 1]) && !byPos.get(r + ':' + (c - 1))?.up);
      const fromAbove = r > 0 && Boolean(aboveRow?.[c]) && (byPos.get((r - 1) + ':' + c)?.down || byPos.get((r - 1) + ':' + c)?.tile === 'split');
      const hasTrace = (lastResult?.trace?.[r]?.[c]?.length || 0) > 0;
      if (row) row[c] = !!(fromLeft || fromAbove || hasTrace);
    }
  }

  const hasBox = (/** @type {TransformCell | undefined} */ x) => Boolean(x && x.tile);

  for (let r = 0; r < rows; ++r) {
    const row = active[r];
    let lastUsedC = -1;
    for (let c = 0; c < cols; ++c) if (byPos.get(r + ':' + c)) lastUsedC = c;
    for (let c = 0; c < cols; ++c) {
      const cell = byPos.get(r + ':' + c);
      const isAct = Boolean(row?.[c]);
      const fromLeft = c > 0 && Boolean(row?.[c - 1]) && !byPos.get(r + ':' + (c - 1))?.up;
      if (c < cols - 1 && isAct && !cell?.up && (c < lastUsedC || byPos.get(r + ':' + (c + 1)))) {
        const nextCell = byPos.get(r + ':' + (c + 1));
        const x1 = hasBox(cell) ? cx(c) + cellW / 2 : cx(c);
        const x2 = hasBox(nextCell) ? cx(c + 1) - cellW / 2 : cx(c + 1);
        addLine(x1, cy(r), x2, cy(r), '#8e989e', hasBox(nextCell), 'r');
        if (!hasBox(cell) && fromLeft && hasBox(byPos.get(r + ':' + (c - 1)))) {
          /* previous tile already drew to cx(c), nothing needed */
        }
      }
      if ((cell?.down || cell?.tile === 'split') && r < rows - 1) {
        const belowCell = byPos.get((r + 1) + ':' + c);
        const y1 = hasBox(cell) ? cy(r) + cellH / 2 : cy(r);
        const y2 = hasBox(belowCell) ? cy(r + 1) - cellH / 2 : cy(r + 1);
        const col = (cell?.tile && TT?.get(cell.tile)?.color) || '#3a63cc';
        addLine(cx(c), y1, cx(c), y2, col, hasBox(belowCell), 'd', 0.8);
      }
      if (cell?.up && r > 0) {
        const aboveCell = byPos.get((r - 1) + ':' + c);
        const y1 = hasBox(cell) ? cy(r) - cellH / 2 : cy(r);
        const y2 = hasBox(aboveCell) ? cy(r - 1) + cellH / 2 : cy(r - 1);
        addLine(cx(c), y1, cx(c), y2, '#22875a', true, 'u', 0.85);
      }
    }
  }
  return svg;
}

/** Mount the shared Transform Grid editor inside `host`.
 * @param {HTMLElement} host @param {TransformGridOpts} [opts] @returns {TransformGridHandle} */
function mount(host, opts = {}) {
  ensureStyle(host?.ownerDocument);
  const T = window.S88Transforms;
  const TT = window.S88TransformTiles;
  const P = window.S88Plain;
  const h = P.h;

  const getSource = () => (typeof opts.sourceNotes === 'function' ? opts.sourceNotes() : opts.sourceNotes) || [];
  const getCtx = () => (typeof opts.context === 'function' ? opts.context() : opts.context) || { key: window.S88?.song?.key || 0, scale: window.S88?.song?.scale || 'MAJOR', barSteps: 16, beatSteps: 4 };
  const isDrumCtx = !!getCtx().drums;
  const initialRaw = opts.program || window.S88App?.transforms?.current || T.preset(isDrumCtx ? 'drum-fill' : 'fugue-4');
  let prog = T.normalize(initialRaw);
  const appliedKey = opts.attached && opts.program ? JSON.stringify(T.normalize(opts.program)) : '';
  let hearOriginal = !!opts.hearOriginal;
  let selR = 0, selC = 0;
  let activeFam = isDrumCtx ? 'time' : 'pitch';
  let menuOpen = false;
  let splOpen = false;
  let splErr = '';
  let saveNameDraft = prog.name || '';
  /** @type {{ r: number, c: number } | null} */
  let dragFrom = null;
  let lastKey = '';
  /** @type {((step: number) => number[]) | undefined} */
  let lastChordAt;
  let failed = '';
  /** @type {TransformRunResult | null} */
  let lastResult = null;
  /** @type {HTMLElement | null} */
  let boardEl = null;
  let boardMetrics = { cellH: 54, colGap: 11, rowGap: 11, lblW: 0 };

  const rootEl = h('div', { class: 'txg pl', 'data-k': 'transform-toolkit' });
  const headEl = h('div', { class: 'txg-head' });
  const drawerEl = h('div', { class: 'txg-drawer', hidden: true });
  const metaEl = h('div', { class: 'txg-meta' });
  const statusEl = h('span', { class: 'txg-status', role: 'status', 'aria-live': 'polite' });
  const compareEl = h('div', { class: 'pl-seg txg-compare', role: 'group', 'aria-label': msg('tx-compare') });
  metaEl.append(statusEl, compareEl);
  const gridWrap = h('div', { class: 'txg-grid-wrap' });
  const inspEl = h('div', { class: 'txg-insp', 'aria-label': msg('tx-inspector') });
  const trayEl = h('div', { class: 'txg-tray', 'aria-label': msg('tx-tray') });
  const splEl = h('div', { class: 'txg-spl', hidden: true });
  rootEl.append(headEl, drawerEl, metaEl, gridWrap, inspEl, trayEl, splEl);
  host.replaceChildren(rootEl);

  const syncWires = () => {
    if (!boardEl) return;
    const cols = prog.cols;
    const { cellH, colGap, rowGap, lblW } = boardMetrics;
    const availW = boardEl.clientWidth || (lblW + cols * 64 + Math.max(0, cols - 1) * colGap);
    const cellW = Math.max(36, (availW - lblW - Math.max(0, cols - 1) * colGap) / cols);
    const nextSvg = makeWiresSvg(prog, lastResult, cellW, cellH, colGap, rowGap, lblW);
    const oldSvg = boardEl.querySelector?.('.txg-wires');
    if (oldSvg && oldSvg.parentNode) oldSvg.replaceWith(nextSvg);
    else boardEl.prepend?.(nextSvg);
  };

  /** @type {ResizeObserver | null} */
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => syncWires()) : null;
  if (ro && gridWrap instanceof window.Element) ro.observe(gridWrap);

  const onIconsArrived = () => {
    if (!rootEl.isConnected) { iconListeners.delete(onIconsArrived); return; }
    renderGrid();
    renderInspector();
    renderTray();
  };
  ensureIconsReady(onIconsArrived);

  function isEmptySource() {
    return !opts.allowEmptyApply && getSource().length === 0;
  }

  function isDirty() {
    if (!opts.attached) return true;
    return JSON.stringify(prog) !== appliedKey;
  }

  function evaluate(notifyPreview = true) {
    const src = getSource();
    const ctx = getCtx();
    const key = JSON.stringify([prog, src, ctx]);
    if (key === lastKey && lastChordAt === ctx.chordAt) return lastResult;
    lastKey = key;
    lastChordAt = ctx.chordAt;
    failed = '';
    try {
      lastResult = T.run(prog, src, ctx);
    } catch (error) {
      failed = String(error);
      lastResult = null;
      window.S88Doc?.tried?.();
      return null;
    }
    if (window.S88App?.transforms) window.S88App.transforms.current = prog;
    if (notifyPreview && !hearOriginal && src.length > 0 && typeof opts.onPreview === 'function') {
      opts.onPreview(lastResult, prog, { live: true });
    }
    return lastResult;
  }

  function hearCell(/** @type {number} */ r, /** @type {number} */ c) {
    const notes = hearOriginal ? getSource() : (lastResult?.trace?.[r]?.[c] || lastResult?.notes || []);
    if (typeof opts.onHear === 'function') opts.onHear(notes, T.cellAt(prog, r, c));
    else defaultHear(notes);
  }

  function setProgram(/** @type {TransformProgram} */ next, notify = true) {
    const normalized = T.normalize(next);
    if (JSON.stringify(prog) === JSON.stringify(normalized)) {
      renderHeader();
      renderDrawer();
      return;
    }
    prog = normalized;
    saveNameDraft = prog.name || '';
    selR = Math.min(selR, prog.rows - 1);
    selC = Math.min(selC, prog.cols - 1);
    if (hearOriginal) {
      hearOriginal = false;
      opts.onHearOriginal?.(false);
    }
    evaluate(notify);
    render();
  }

  function placeTileAtSelected(/** @type {string} */ tileId) {
    setProgram(T.addTile(prog, selR, selC, tileId));
    if (tileId !== 'split' && selC + 1 < prog.cols && !T.cellAt(prog, selR, selC + 1)) {
      selC += 1;
      render();
    }
  }

  function playAll() {
    if (isEmptySource()) return;
    if (typeof opts.onPlay === 'function') opts.onPlay(lastResult, prog, { original: hearOriginal });
    else if (window.S88C?.exec) window.S88C.exec('transport.play');
    else defaultHear(hearOriginal ? getSource() : (lastResult?.notes || []));
  }

  function setHearing(/** @type {boolean} */ original) {
    if (hearOriginal === original) return;
    hearOriginal = original;
    gridWrap.setAttribute('data-hearing', original ? 'original' : 'transformed');
    if (typeof opts.onHearOriginal === 'function') {
      opts.onHearOriginal(original);
    } else if (typeof opts.onPreview === 'function' && getSource().length > 0) {
      if (original) window.S88Doc?.tried?.();
      else opts.onPreview(lastResult, prog, { live: true });
    }
    renderMeta();
  }

  function renderHeader() {
    const emptySrc = isEmptySource();
    const dirty = isDirty();
    const items = [];
    if (opts.title) {
      items.push(h('h3', { class: 'txg-title' }, opts.title));
    }
    const progBtn = h('button', {
      type: 'button',
      class: 'pl-b txg-prog-btn',
      'data-k': 'tx-menu',
      'aria-expanded': String(menuOpen),
      'aria-haspopup': 'true',
      title: msg('tx-presets'),
      onclick: () => { menuOpen = !menuOpen; renderHeader(); renderDrawer(); },
    },
      h('span', { class: 'txg-prog-name' }, prog.name || msg('tx-title')),
      h('span', { class: 'txg-chev', 'aria-hidden': 'true' }, menuOpen ? '\u25b4' : '\u25be'));
    items.push(progBtn);

    const playBtn = h('button', {
      type: 'button',
      class: 'pl-b pl-q txg-play',
      'data-k': 'tx-play',
      'aria-label': msg('tx-play'),
      title: msg('tx-play'),
      disabled: emptySrc,
      onclick: playAll,
    }, P.icon('play', 14));
    items.push(playBtn);

    if (dirty || !opts.attached) {
      items.push(h('button', {
        type: 'button',
        class: 'pl-b txg-go',
        'data-k': 'tx-apply',
        title: msg('tx-apply-tip'),
        disabled: !!failed || emptySrc,
        onclick: () => {
          if (failed) return;
          if (typeof opts.onApply === 'function') {
            opts.onApply(prog, { live: true, result: lastResult });
          }
        },
      }, msg('tx-apply')));
    }

    if (opts.attached && typeof opts.onWriteOut === 'function') {
      items.push(h('button', {
        type: 'button',
        class: 'pl-b txg-write',
        'data-k': 'tx-write-notes',
        title: msg('tx-write-notes-tip'),
        onclick: () => opts.onWriteOut?.(prog),
      }, msg('tx-write-notes')));
    }

    if (opts.attached && typeof opts.onRemove === 'function') {
      items.push(h('button', {
        type: 'button',
        class: 'pl-b pl-q txg-rem',
        'data-k': 'tx-remove-program',
        title: msg('tx-remove-program-tip'),
        onclick: () => opts.onRemove?.(prog),
      }, msg('tx-remove-program')));
    }

    if (typeof opts.onClose === 'function') {
      items.push(h('button', {
        type: 'button',
        class: 'pl-b pl-q txg-close',
        'data-k': opts.closeKey || 'tx-close',
        'aria-label': msg('tx-cancel'),
        title: msg('tx-cancel'),
        onclick: opts.onClose,
      }, P.icon('close', 14)));
    }
    headEl.replaceChildren(...items);
  }

  function renderDrawer() {
    drawerEl.hidden = !menuOpen;
    if (!menuOpen) return;
    const all = window.S88App?.transforms?.allPrograms ? window.S88App.transforms.allPrograms(window.S88?.song) : T.PRESETS;
    const presetBtns = all.map(p => h('button', {
      type: 'button',
      class: 'pl-b',
      'data-k': 'tx-preset-' + p.id,
      'aria-pressed': String(prog.id === p.id),
      title: p.about || p.name,
      onclick: () => {
        selR = 0; selC = 0;
        menuOpen = false;
        setProgram(p, true);
      },
    }, p.name));
    presetBtns.push(h('button', {
      type: 'button',
      class: 'pl-b',
      'data-k': 'tx-new',
      onclick: () => {
        selR = 0; selC = 0;
        menuOpen = false;
        setProgram(T.empty(msg('tx-new'), 2, 4), true);
      },
    }, '+ ' + msg('tx-new')));

    const nameInput = h('input', {
      type: 'text',
      class: 'pl-in',
      'data-k': 'tx-name-input',
      'aria-label': msg('tx-name'),
      placeholder: msg('tx-name'),
      value: saveNameDraft,
      oninput: (/** @type {Event} */ e) => {
        if (e.target instanceof HTMLInputElement) saveNameDraft = e.target.value;
      },
      onkeydown: (/** @type {KeyboardEvent} */ e) => {
        e.stopPropagation();
        if (e.key === 'Enter') { e.preventDefault(); doSave(); }
      },
    });
    const doSave = () => {
      const cleanName = (saveNameDraft || prog.name || 'Transform').trim();
      const saved = window.S88C?.exec('transform.save', { name: cleanName, program: prog });
      if (!saved || typeof saved !== 'object' || !('program' in saved) || !saved.program) return;
      prog = T.normalize(saved.program);
      saveNameDraft = prog.name;
      renderHeader();
      renderDrawer();
    };
    const saveBtn = h('button', {
      type: 'button',
      class: 'pl-b',
      'data-k': 'tx-save',
      onclick: doSave,
    }, msg('tx-save'));

    const splBtn = h('button', {
      type: 'button',
      class: 'pl-b',
      'data-k': 'tx-spl',
      'aria-pressed': String(splOpen),
      onclick: () => { splOpen = !splOpen; splErr = ''; renderSpl(); renderDrawer(); },
    }, msg('tx-spl'));

    const seedRange = P.range({
      label: msg('tx-seed'),
      min: 0,
      max: 99,
      step: 1,
      def: 1,
      value: prog.seed ?? 1,
      color: '#59626a',
      set: (/** @type {number} */ v) => setProgram({ ...prog, seed: Math.round(v) }, true),
    });

    drawerEl.replaceChildren(
      h('div', { class: 'txg-presets', role: 'toolbar', 'aria-label': msg('tx-presets') }, ...presetBtns),
      h('div', { class: 'txg-save-row' }, nameInput, saveBtn, splBtn),
      seedRange,
    );
  }

  function renderMeta() {
    const emptySrc = isEmptySource();
    if (failed) {
      statusEl.className = 'txg-status warn';
      statusEl.textContent = failed;
    } else if (emptySrc) {
      statusEl.className = 'txg-status empty';
      statusEl.textContent = msg('tx-no-notes');
    } else if (lastResult) {
      const r = lastResult;
      const ck = r.check || { ok: true, issues: [], stats: { voices: 1 } };
      const voices = ck.stats?.voices || 1;
      statusEl.className = 'txg-status ' + (voices > 1 ? (ck.ok ? 'ok' : 'warn') : '');
      const parts = [];
      if (voices > 1) {
        parts.push(ck.ok ? msg('tx-voices-ok', { voices }) : msg('tx-voices-issues', { voices, count: ck.issues.length }));
      }
      if (r.keyInfo?.inferred) {
        parts.push(KEY_NAMES[((r.keyInfo.key % 12) + 12) % 12] + (String(r.keyInfo.scale).toUpperCase().includes('MIN') ? ' minor' : ' major'));
      }
      parts.push(msg('tx-cell-notes', { count: hearOriginal ? getSource().length : r.notes.length }));
      parts.push(opts.attached ? msg('tx-original-kept') : msg('tx-keeps-original'));
      statusEl.textContent = parts.join(' \u00b7 ');
    } else {
      statusEl.textContent = '';
    }

    const showCompare = !emptySrc && (Boolean(opts.attached) || typeof opts.onPreview === 'function');
    compareEl.hidden = !showCompare;
    if (showCompare) {
      compareEl.replaceChildren(
        h('button', {
          type: 'button',
          'data-k': 'tx-hear-original',
          'aria-pressed': String(hearOriginal),
          onclick: () => setHearing(true),
        }, msg('tx-original')),
        h('button', {
          type: 'button',
          'data-k': 'tx-hear-transformed',
          'aria-pressed': String(!hearOriginal),
          onclick: () => setHearing(false),
        }, msg('tx-transformed')),
      );
    }
  }

  function renderGrid() {
    const narrow = typeof window !== 'undefined' && window.innerWidth <= 540;
    const cols = prog.cols, rows = prog.rows;
    const hasVoices = rows > 1 && prog.cells.some(x => x.tile === 'voice');
    const lblW = hasVoices ? 16 : 0;
    const colGap = narrow ? 7 : 11;
    const rowGap = narrow ? 7 : 10;
    const cellH = narrow ? 44 : 48;
    boardMetrics = { cellH, colGap, rowGap, lblW };

    const board = h('div', {
      class: 'txg-board',
      role: 'grid',
      'aria-label': msg('tx-grid'),
      'aria-rowcount': String(rows),
      'aria-colcount': String(cols),
      style: {
        'grid-template-columns': 'repeat(' + cols + ', minmax(0, 1fr))',
        'grid-template-rows': 'repeat(' + rows + ', ' + cellH + 'px)',
        '--tx-h': cellH + 'px',
        '--tx-cgap': colGap + 'px',
        '--tx-rgap': rowGap + 'px',
        '--tx-lbl': lblW + 'px',
      },
    });
    boardEl = board;

    if (hasVoices) {
      for (let r = 0; r < rows; ++r) {
        const y = r * (cellH + rowGap) + cellH / 2 - 5.5;
        board.append(h('span', {
          class: 'txg-rlbl',
          'aria-hidden': 'true',
          style: { top: y + 'px' },
        }, VOICE_SHORT[r] || String(r + 1)));
      }
    }

    for (let r = 0; r < rows; ++r) {
      const rowEl = h('div', { class: 'txg-row', role: 'row', 'aria-rowindex': String(r + 1) });
      for (let c = 0; c < cols; ++c) {
        const cell = T.cellAt(prog, r, c);
        const tile = cell && cell.tile ? TT.get(cell.tile) : null;
        const notesAfter = lastResult?.trace?.[r]?.[c] || [];
        const isSel = r === selR && c === selC;
        const tileName = tile ? (cell?.tile === 'codetta' && cell?.params?.target === 'cadence' ? 'Cadence' : msg('tx-tile-' + tile.id)) : '';
        const ariaParts = tile
          ? [msg('tx-cell-label', { name: tileName, row: r + 1, col: c + 1 }), msg('tx-cell-notes', { count: notesAfter.length })]
          : [msg('tx-empty-cell', { row: r + 1, col: c + 1 })];
        if (cell?.bypass) ariaParts.push(msg('tx-cell-bypassed'));
        if (cell?.mute) ariaParts.push(msg('tx-cell-muted'));
        if (cell?.down || cell?.tile === 'split') ariaParts.push(msg('tx-branch'));
        if (cell?.up) ariaParts.push(msg('tx-join'));

        const cls = ['txg-cell', tile ? 'has-tile' : 'empty', isSel ? 'sel' : '', cell?.bypass ? 'bypassed' : '', cell?.mute ? 'muted' : ''].filter(Boolean).join(' ');
        const cellEl = h('div', {
          class: cls,
          role: 'gridcell',
          tabindex: isSel ? '0' : '-1',
          'aria-colindex': String(c + 1),
          'aria-selected': String(isSel),
          'aria-label': ariaParts.join(', '),
          title: tile ? tileName : msg('tx-empty-cell', { row: r + 1, col: c + 1 }),
          'data-r': String(r),
          'data-c': String(c),
          draggable: tile ? 'true' : 'false',
          style: tile ? { '--fam': tile.color } : undefined,
          onclick: () => {
            selR = r; selC = c;
            renderGrid(); renderInspector();
            if (tile && !cell?.mute) hearCell(r, c);
          },
          onkeydown: (/** @type {KeyboardEvent} */ e) => {
            if (e.key === 'ArrowRight') { e.preventDefault(); selC = Math.min(prog.cols - 1, c + 1); renderGrid(); renderInspector(); focusCell(selR, selC); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); selC = Math.max(0, c - 1); renderGrid(); renderInspector(); focusCell(selR, selC); }
            else if (e.key === 'ArrowDown') { e.preventDefault(); selR = Math.min(prog.rows - 1, r + 1); renderGrid(); renderInspector(); focusCell(selR, selC); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); selR = Math.max(0, r - 1); renderGrid(); renderInspector(); focusCell(selR, selC); }
            else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hearCell(r, c); }
            else if ((e.key === 'Delete' || e.key === 'Backspace') && cell) { e.preventDefault(); setProgram(T.removeTile(prog, r, c)); focusCell(r, c); }
            else if ((e.key === 'b' || e.key === 'B') && cell) { e.preventDefault(); setProgram(T.setTile(prog, r, c, { bypass: !cell.bypass })); focusCell(r, c); }
            else if ((e.key === 'm' || e.key === 'M') && cell) { e.preventDefault(); setProgram(T.setTile(prog, r, c, { mute: !cell.mute })); focusCell(r, c); }
            else if (e.key === 'd' || e.key === 'D') { e.preventDefault(); setProgram(T.toggleBranch(prog, r, c)); focusCell(r, c); }
            else if ((e.key === 'j' || e.key === 'J') && r > 0) { e.preventDefault(); setProgram(T.toggleJoin(prog, r, c)); focusCell(r, c); }
          },
          ondragstart: (/** @type {DragEvent} */ e) => {
            if (!tile) return;
            dragFrom = { r, c };
            board.classList?.add('dragging');
            e.dataTransfer?.setData('text/plain', 'move:' + r + ':' + c);
          },
          ondragend: () => { board.classList?.remove('dragging'); },
          ondragover: (/** @type {DragEvent} */ e) => { e.preventDefault(); cellEl.classList?.add('drop-over'); },
          ondragleave: () => { cellEl.classList?.remove('drop-over'); },
          ondrop: (/** @type {DragEvent} */ e) => {
            e.preventDefault();
            board.classList?.remove('dragging');
            cellEl.classList?.remove('drop-over');
            const payload = e.dataTransfer?.getData('text/plain') || '';
            if (payload.startsWith('tile:')) {
              selR = r; selC = c;
              setProgram(T.addTile(prog, r, c, payload.slice(5)));
            } else if (dragFrom) {
              selR = r; selC = c;
              setProgram(T.moveTile(prog, dragFrom.r, dragFrom.c, r, c));
              dragFrom = null;
            }
          },
        });

        if (tile) {
          cellEl.append(
            h('span', { class: 'txg-ico' }, makeIconSvg(tile.icon)),
            h('span', { class: 'txg-short' }, narrow && cols >= 6
              ? compactLabel(shortLabel(tile.id, cell)) : shortLabel(tile.id, cell)),
          );
          if (cell?.mute) {
            cellEl.append(h('span', { class: 'txg-mark', title: msg('tx-cell-muted') }, makeIconSvg('mute')));
          } else if (cell?.bypass) {
            cellEl.append(h('span', { class: 'txg-mark', title: msg('tx-cell-bypassed') }, makeIconSvg('bypass')));
          }
        } else {
          cellEl.append(h('span', { class: 'txg-plus', 'aria-hidden': 'true' }, cell?.up ? '\u2191' : '+'));
        }
        rowEl.append(cellEl);
      }
      board.append(rowEl);
    }

    const footBtns = [];
    if (prog.rows < 8) {
      footBtns.push(h('button', {
        type: 'button',
        class: 'pl-b pl-q txg-edge-btn',
        'aria-label': msg('tx-add-row'),
        onclick: () => setProgram({ ...prog, rows: Math.min(8, prog.rows + 1) }, false),
      }, '+ ' + msg('tx-add-row')));
    }
    if (prog.cols < 16) {
      footBtns.push(h('button', {
        type: 'button',
        class: 'pl-b pl-q txg-edge-btn',
        'aria-label': msg('tx-add-col'),
        onclick: () => setProgram({ ...prog, cols: Math.min(16, prog.cols + 1) }, false),
      }, '+ ' + msg('tx-add-col')));
    }
    const stage = h('div', { class: 'txg-stage' }, board, footBtns.length ? h('div', { class: 'txg-grid-foot' }, ...footBtns) : null);
    gridWrap.setAttribute('data-hearing', hearOriginal ? 'original' : 'transformed');
    gridWrap.replaceChildren(stage);
    syncWires();
  }

  function focusCell(/** @type {number} */ r, /** @type {number} */ c) {
    const el = gridWrap.querySelector?.('[data-r="' + r + '"][data-c="' + c + '"]');
    if (el instanceof HTMLElement) el.focus();
  }

  function renderInspector() {
    const cell = T.cellAt(prog, selR, selC);
    const tile = cell && cell.tile ? TT.get(cell.tile) : null;
    if (!cell || !tile) {
      inspEl.style?.setProperty?.('--fam', '#59626a');
      const acts = h('div', { class: 'txg-insp-head' },
        h('span', { class: 'txg-insp-hint' }, msg('tx-select-tile')),
        selR > 0 ? h('button', {
          type: 'button', class: 'pl-b txg-icobtn', 'aria-pressed': String(!!cell?.up),
          onclick: () => setProgram(T.toggleJoin(prog, selR, selC)),
        }, makeIconSvg('tx:join'), msg('tx-join')) : null,
      );
      inspEl.replaceChildren(acts);
      return;
    }
    inspEl.style?.setProperty?.('--fam', tile.color);
    const tileName = cell?.tile === 'codetta' && cell?.params?.target === 'cadence' ? 'Cadence' : msg('tx-tile-' + tile.id);
    const head = h('div', { class: 'txg-insp-head' },
      h('h4', null, h('span', { class: 'txg-ico', style: { color: tile.color } }, makeIconSvg(tile.icon)), tileName),
      h('button', {
        type: 'button', class: 'pl-b txg-icobtn', 'aria-label': msg('tx-hear'), title: msg('tx-hear'),
        onclick: () => hearCell(selR, selC),
      }, P.icon('play', 14)),
      h('button', {
        type: 'button', class: 'pl-b txg-icobtn', 'data-k': 'tx-bypass',
        'aria-label': msg('tx-bypass'), title: msg('tx-bypass'), 'aria-pressed': String(!!cell.bypass),
        onclick: () => setProgram(T.setTile(prog, selR, selC, { bypass: !cell.bypass })),
      }, makeIconSvg('bypass')),
      h('button', {
        type: 'button', class: 'pl-b txg-icobtn', 'data-k': 'tx-mute',
        'aria-label': msg('tx-mute'), title: msg('tx-mute'), 'aria-pressed': String(!!cell.mute),
        onclick: () => setProgram(T.setTile(prog, selR, selC, { mute: !cell.mute })),
      }, makeIconSvg('mute')),
      h('button', {
        type: 'button', class: 'pl-b txg-icobtn', 'data-k': 'tx-branch',
        'aria-label': msg('tx-branch'), title: msg('tx-branch'), 'aria-pressed': String(!!cell.down),
        onclick: () => setProgram(T.toggleBranch(prog, selR, selC)),
      }, makeIconSvg('tx:split')),
      selR > 0 ? h('button', {
        type: 'button', class: 'pl-b txg-icobtn', 'data-k': 'tx-join',
        'aria-label': msg('tx-join'), title: msg('tx-join'), 'aria-pressed': String(!!cell.up),
        onclick: () => setProgram(T.toggleJoin(prog, selR, selC)),
      }, makeIconSvg('tx:join')) : null,
      h('button', {
        type: 'button', class: 'pl-b txg-icobtn bad', 'data-k': 'tx-remove',
        'aria-label': msg('tx-remove'), title: msg('tx-remove'),
        onclick: () => setProgram(T.removeTile(prog, selR, selC)),
      }, P.icon('bin', 14)));

    const paramsWrap = h('div', { class: 'txg-params' });
    const vals = TT.defaultsOf(tile.id, cell.params || {});
    const orderedParams = tile.params.slice().sort((a, b) => {
      const aw = a.type === 'choice' && (a.choices || []).length >= 4 ? 1 : 0;
      const bw = b.type === 'choice' && (b.choices || []).length >= 4 ? 1 : 0;
      return aw - bw;
    });
    for (const pr of orderedParams) {
      const pLabel = msg('tx-param-' + pr.key);
      if (pr.type === 'int' || pr.type === 'num') {
        const unit = pr.unit ? (' ' + pr.unit) : '';
        paramsWrap.append(P.range({
          label: pLabel,
          min: pr.min ?? 0,
          max: pr.max ?? 100,
          step: pr.step ?? 1,
          def: pr.def,
          value: vals[pr.key],
          color: tile.color,
          format: (/** @type {number} */ v) => (pr.type === 'int' ? String(Math.round(v)) : String(Math.round(v * 100) / 100)) + unit,
          set: (/** @type {number} */ v) => setProgram(T.setTile(prog, selR, selC, { key: pr.key, value: pr.type === 'int' ? Math.round(v) : v })),
        }));
      } else if (pr.type === 'choice') {
        const prettyChoice = (/** @type {string | number} */ ch) => {
          /** @type {Record<string, string>} */
          const map = {
            step: 'Scale step', semitone: 'Semitone', diatonic: 'Diatonic', chromatic: 'Chromatic',
            first: 'First note', middle: 'Center', root: 'Key root', note: 'Fixed note',
            tonal: 'Tonal', real: 'Real', fifth: 'Fifth', fourth: 'Fourth',
            phrase: 'Phrase', bar: 'Bar', all: 'All beats', strong: 'Strong beats',
            legato: 'Legato', staccato: 'Staccato', gate: 'Gate',
            head: 'Head', tail: 'Tail', subdivide: 'Subdivide',
            skeleton: 'Skeleton', every2: 'Every 2nd', dropWeak: 'Drop weak', density: 'Density',
            roll: 'Roll', snare: 'Snare roll', passing: 'Passing', neighbor: 'Neighbor', trill: 'Trill', turn: 'Turn',
            secondary: 'Branch', reverse: 'Reverse', rotate: 'Rotate',
            up: 'Up', down: 'Down', updown: 'Up and down', alberti: 'Alberti',
            cresc: 'Crescendo', dim: 'Diminuendo', arch: 'Arch', accent: 'Accent', flat: 'Flat',
            auto: 'Auto', dominant: 'Dominant', tonic: 'Tonic', cadence: 'Cadence',
            soprano: 'Soprano', alto: 'Alto', tenor: 'Tenor', bass: 'Bass', free: 'Free',
            third: 'Third', sixth: 'Sixth', triad: 'Triad', custom: 'Custom',
            close: 'Close', open: 'Open', drop2: 'Drop 2', smooth: 'Smooth',
            countersubject: 'Countersubject', walking: 'Walking', pedal: 'Pedal', octaves: 'Octaves', roots: 'Roots',
            high: 'High', low: 'Low', long: 'Long', short: 'Short', onBeat: 'On beat', offBeat: 'Off beat',
            life: 'Life', rule30: 'Rule 30', rule90: 'Rule 90', rule110: 'Rule 110',
          };
          return map[String(ch)] || String(ch);
        };
        /** @type {Array<readonly [string | number, string]>} */
        const optsList = (pr.choices || []).map(ch => [ch, prettyChoice(ch)]);
        const rawChoice = vals[pr.key];
        const choiceVal = typeof rawChoice === 'string' || typeof rawChoice === 'number' ? rawChoice : String(rawChoice ?? '');
        paramsWrap.append(h('div', { class: 'txg-param-row' + (optsList.length >= 4 ? ' wide' : '') },
          h('label', null, pLabel),
          P.choice(pLabel, optsList, choiceVal, v => setProgram(T.setTile(prog, selR, selC, { key: pr.key, value: v })))));
      } else if (pr.type === 'bool') {
        paramsWrap.append(h('div', { class: 'txg-param-row' },
          h('label', null, pLabel),
          P.choice(pLabel, [[0, 'Off'], [1, 'On']], vals[pr.key] ? 1 : 0, (/** @type {number} */ v) => setProgram(T.setTile(prog, selR, selC, { key: pr.key, value: v })))));
      } else {
        const inp = h('input', {
          class: 'pl-in',
          type: 'text',
          value: String(vals[pr.key] || ''),
          'aria-label': pLabel,
          onchange: (/** @type {Event} */ e) => {
            if (e.target instanceof HTMLInputElement) {
              setProgram(T.setTile(prog, selR, selC, { key: pr.key, value: e.target.value }));
            }
          },
        });
        paramsWrap.append(h('div', { class: 'txg-param-row' }, h('label', null, pLabel), inp));
      }
    }
    inspEl.replaceChildren(head, paramsWrap);
  }

  function renderTray() {
    const fams = Object.values(TT.FAMILIES).sort((a, b) => a.order - b.order);
    const famBar = h('div', { class: 'txg-fams', role: 'tablist', 'aria-label': msg('tx-tray') },
      ...fams.map(f => h('button', {
        type: 'button',
        class: 'pl-b txg-fam-btn',
        'aria-pressed': String(activeFam === f.id),
        style: { '--fam': f.color },
        onclick: () => { activeFam = f.id; renderTray(); },
      }, msg('tx-fam-' + f.id))));

    const tiles = TT.byFamily(activeFam);
    const list = h('div', { class: 'txg-tiles' },
      ...tiles.map(t => {
        const name = msg('tx-tile-' + t.id);
        return h('button', {
          type: 'button',
          class: 'pl-b txg-tile-btn',
          draggable: 'true',
          'data-tile': t.id,
          title: name,
          style: { '--fam': t.color },
          onclick: () => placeTileAtSelected(t.id),
          ondragstart: (/** @type {DragEvent} */ e) => {
            dragFrom = null;
            boardEl?.classList?.add('dragging');
            e.dataTransfer?.setData('text/plain', 'tile:' + t.id);
          },
          ondragend: () => { boardEl?.classList?.remove('dragging'); },
        }, h('span', { class: 'txg-ico' }, makeIconSvg(t.icon)), h('span', null, name));
      }));
    trayEl.replaceChildren(famBar, list);
  }

  function renderSpl() {
    splEl.hidden = !splOpen;
    if (!splOpen) return;
    const area = h('textarea', { 'aria-label': msg('tx-spl'), spellcheck: 'false' }, T.toSpl(prog));
    const errEl = h('div', { class: 'txg-spl-err' }, splErr);
    const loadBtn = h('button', {
      type: 'button', class: 'pl-b txg-go',
      onclick: () => {
        try {
          const text = area instanceof HTMLTextAreaElement ? area.value : '';
          const parsed = T.fromSpl(text);
          splErr = '';
          setProgram(parsed, true);
        } catch (e) {
          splErr = e instanceof Error ? e.message : String(e);
          errEl.textContent = splErr;
        }
      },
    }, msg('tx-spl-apply'));
    const copyBtn = h('button', {
      type: 'button', class: 'pl-b',
      onclick: () => {
        try {
          const text = area instanceof HTMLTextAreaElement ? area.value : '';
          navigator.clipboard?.writeText(text);
        } catch { /* noop */ }
      },
    }, msg('tx-spl-copy'));
    splEl.replaceChildren(area, h('div', { class: 'txg-bar' }, loadBtn, copyBtn), errEl);
  }

  function render() {
    renderHeader();
    renderDrawer();
    renderMeta();
    renderGrid();
    renderInspector();
    renderTray();
    renderSpl();
  }

  evaluate(opts.previewOnMount !== false);
  render();

  return {
    el: rootEl,
    getProgram: () => prog,
    getResult: () => lastResult,
    setProgram,
    refresh() {
      if (typeof opts.sourceNotes !== 'function' && typeof opts.context !== 'function') return;
      const previous = lastResult;
      if (evaluate(false) !== previous) render();
    },
    destroy() {
      ro?.disconnect();
      iconListeners.delete(onIconsArrived);
      host.replaceChildren();
    },
  };
}

window.S88TransformGrid = { mount, makeIconSvg, makeMiniRoll };
})();
