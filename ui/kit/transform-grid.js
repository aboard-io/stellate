// STELLATE 88: SHARED TRANSFORMATION GRID COMPONENT (docs/TRANSFORMS.md; ui/kit/transform-grid.js).
// One accessible, phone-first visual programming grid used across Notation, Arrange, Note Editor,
// Canvas, Room, and Machine Builder. Uses S88Plain.range (InfoSliders), S88Icons (24px drawn SVGs),
// and S88L10n.t for all labels. Zero top-level side effects so later.mjs loads it strictly on demand.
// Defines window.S88TransformGrid.
/* global window, document */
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
.txg { container-type: inline-size; width: 100%; display: flex; flex-direction: column; gap: 7px; max-width: 100%; min-width: 0; box-sizing: border-box; color: #141619; font-size: 13px; font-family: system-ui, -apple-system, sans-serif }
.txg * { box-sizing: border-box }
.txg .pl-b { display: inline-flex; align-items: center; justify-content: center; gap: 4px; border-radius: 6px; font: inherit; font-weight: 600; line-height: 1.2; cursor: pointer; text-decoration: none }
.txg :focus-visible { outline: 3px solid #1448d6; outline-offset: 2px }

/* Single compact top bar: program menu, live/write-out choice, play, apply, close */
.txg-head { display: flex; align-items: center; gap: 6px; min-width: 0; width: 100% }
.txg.pl .txg-head .txg-prog-btn { flex: 1 1 0; min-width: 0; justify-content: space-between; padding: 0 9px !important; min-height: 38px; background: #fff; color: #141619; border: 1.5px solid #596066; box-shadow: none; font-weight: 700 !important }
.txg.pl .txg-head .txg-prog-btn:hover { background: #f3f4f5 }
.txg.pl .txg-head .txg-prog-btn[aria-expanded=true] { background: #141619; color: #fff; border-color: #141619; box-shadow: none }
.txg-prog-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0 }
.txg-chev { flex: none; font-size: 11px; margin-inline-start: 4px }
.txg.pl .txg-head .txg-mode-btn { flex: none; min-height: 38px; padding: 0 9px !important; border-radius: 6px; border: 1.5px solid #116638; background: #e8f6ee; color: #0c4d29; font-size: 12px; font-weight: 700 !important; box-shadow: none; gap: 5px }
.txg.pl .txg-head .txg-mode-btn[data-mode=written] { border-color: #495057; background: #eceeee; color: #141619 }
.txg-dot { width: 8px; height: 8px; border-radius: 50%; background: currentColor; display: inline-block; flex: none }
.txg-mode-btn[data-mode=written] .txg-dot { border-radius: 2px }
.txg.pl .txg-head .txg-play { flex: none; min-height: 38px; min-width: 38px; padding: 0 9px !important; background: #fff; color: #141619; border: 1.5px solid #596066; box-shadow: none }
.txg.pl .txg-head .txg-play:hover { background: #f3f4f5 }
.txg.pl .txg-head .txg-go { flex: none; min-height: 38px; padding: 0 12px !important; background: #116638; color: #fff; border: 1.5px solid #0c4d29; box-shadow: none }
.txg.pl .txg-head .txg-go:hover:not(:disabled) { background: #0d522d }
.txg.pl .txg-head .txg-go:disabled, .txg.pl .txg-head .txg-play:disabled { opacity: 0.45; cursor: not-allowed }
.txg.pl .txg-head .txg-close { flex: none; min-height: 38px; min-width: 36px; padding: 0 !important; background: #fff; color: #141619; border: 1.5px solid #596066; box-shadow: none }

/* Inline program drawer behind the name button */
.txg-drawer { display: flex; flex-direction: column; gap: 8px; padding: 8px 10px; background: #f4f3ee; border: 1.5px solid #596066; border-radius: 8px }
.txg-presets { display: flex; flex-wrap: wrap; gap: 5px; align-items: center }
.txg.pl .txg-presets .pl-b { min-height: 32px; font-size: 12px; padding: 0 9px !important; background: #fff; color: #141619; border: 1.5px solid #596066; box-shadow: none }
.txg.pl .txg-presets .pl-b:hover { background: #eceeee }
.txg.pl .txg-presets .pl-b[aria-pressed=true] { background: #141619; color: #fff; border-color: #141619; box-shadow: none }
.txg-save-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px }
.txg-save-row input { flex: 1 1 130px; min-width: 0; height: 34px; border: 1.5px solid #596066; background: #fff; color: #141619; box-shadow: none; padding: 0 8px; border-radius: 6px; font-size: 13px }
.txg.pl .txg-save-row .pl-b { min-height: 34px; font-size: 12px; padding: 0 10px !important; background: #fff; color: #141619; border: 1.5px solid #596066; box-shadow: none }
.txg.pl .txg-save-row .pl-b[aria-pressed=true] { background: #141619; color: #fff; border-color: #141619; box-shadow: none }

/* Status line (compact, high contrast) */
.txg-status { font-size: 12px; font-weight: 600; color: #2b3036; padding: 3px 8px; background: #fff; border-radius: 6px; border: 1px solid #6b7278; display: flex; align-items: center; gap: 6px; min-height: 26px }
.txg-status.ok { color: #0c4d29; border-color: #116638; background: #f2fbf5 }
.txg-status.warn { color: #8c1d18; border-color: #a8221b; background: #fdf3f2 }
.txg-status.empty { color: #5c3a00; border-color: #8f5c00; background: #fff9eb }

/* 2D Grid canvas: voices = rows, order/time = left to right, square tiles + crisp SVG branches */
.txg-grid-wrap { background: #ebe9e1; border-radius: 9px; padding: 8px; border: 1.5px solid #596066; max-width: 100%; overflow-x: auto }
.txg-stage { display: flex; flex-direction: column; gap: 6px; align-items: flex-start; min-width: max-content }
.txg-board { position: relative; display: grid; gap: var(--tx-rgap, 12px) var(--tx-cgap, 12px); align-items: center; justify-items: center; padding-inline-start: var(--tx-lbl, 0px) }
.txg-wires { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible }
.txg-row { display: contents }
.txg-rlbl { position: absolute; left: 0; width: 14px; text-align: center; font-size: 11px; font-weight: 800; color: #2b3036; pointer-events: none; line-height: 1 }

.txg-cell { position: relative; z-index: 1; width: var(--tx-sz, 60px); height: var(--tx-sz, 60px); border-radius: 8px; background: #fff; border: 1.5px solid #596066; padding: 3px 3px 2px; display: flex; flex-direction: column; align-items: center; justify-content: space-between; cursor: pointer; text-align: center; user-select: none }
.txg-cell.empty { background: rgba(255, 255, 255, 0.32); border: 1.5px dashed #6b7278; justify-content: center; color: #3d454d }
.txg-cell.empty:hover { background: rgba(255, 255, 255, 0.85); border-color: #141619 }
.txg-cell.sel { border-color: #1448d6; box-shadow: 0 0 0 2.5px #1448d6; z-index: 3 }
.txg-cell.has-tile { border-top: 4px solid var(--fam, #3d454d); padding-top: 2px }
.txg-cell.bypassed { border-style: dashed; background: repeating-linear-gradient(135deg, #fff, #fff 5px, #e6e5de 5px, #e6e5de 10px) }
.txg-cell.muted { background: #dcdfd9; border-color: #141619 }
.txg-cell.muted .txg-ico { opacity: 0.45 }
.txg-cell.drop-over { outline: 3px dashed #1448d6; outline-offset: 2px }

.txg-ico { flex: none; width: 26px; height: 26px; display: grid; place-items: center; color: #141619 }
.txg-ico svg { width: 26px; height: 26px; display: block }
.txg-short { font-size: 9.5px; font-weight: 700; line-height: 1.05; color: #141619; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
.txg-cell.muted .txg-short { text-decoration: line-through }
.txg-mini { width: 100%; height: 11px; background: #f4f3ee; border-radius: 3px; border: 1px solid #aeb3b8; overflow: hidden; flex: none }
.txg-mini svg { width: 100%; height: 100%; display: block }

/* Tiny state icon badge when a tile is bypassed or muted */
.txg-mark { position: absolute; top: -6px; right: -6px; width: 18px; height: 18px; border-radius: 50%; background: #141619; color: #fff; display: grid; place-items: center; pointer-events: none; z-index: 4; border: 1.5px solid #fff }
.txg-mark svg { width: 11px; height: 11px }

/* Compact + Row / + Col footer inside the grid canvas */
.txg-grid-foot { display: flex; gap: 6px; width: 100% }
.txg.pl .txg-grid-foot .txg-edge-btn { flex: 1; height: 26px; min-height: 26px; padding: 0 8px !important; background: #f7f6f2; color: #141619; border: 1.5px dashed #596066; box-shadow: none; font-size: 12px; border-radius: 6px }
.txg.pl .txg-grid-foot .txg-edge-btn:hover { background: #fff; border-color: #141619 }

/* Compact chosen-tile inspector */
.txg-insp { background: #fff; border: 1.5px solid #596066; border-radius: 8px; padding: 7px 9px; display: flex; flex-direction: column; gap: 6px }
.txg-insp-head { display: flex; flex-wrap: wrap; align-items: center; gap: 5px }
.txg-insp-head h4 { margin: 0; font-size: 13px; font-weight: 700; color: #141619; display: flex; align-items: center; gap: 6px; margin-inline-end: auto }
.txg-insp-head .txg-ico, .txg-insp-head .txg-ico svg { width: 22px; height: 22px }
.txg.pl .txg-insp .txg-icobtn { min-width: 34px; min-height: 32px; padding: 0 7px !important; background: #f4f3ee; color: #141619; border: 1.5px solid #596066; box-shadow: none; font-size: 12px; gap: 4px }
.txg.pl .txg-insp .txg-icobtn:hover { background: #e6e5de }
.txg.pl .txg-insp .txg-icobtn[aria-pressed=true] { background: #141619; color: #fff; border-color: #141619; box-shadow: none }
.txg.pl .txg-insp .txg-icobtn svg { width: 16px; height: 16px; display: block }
.txg.pl .txg-insp .txg-icobtn.bad { color: #8c1d18; border-color: #a8221b }
.txg-params { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 6px; align-items: center }
.txg-param-row { display: flex; align-items: center; gap: 6px; min-width: 0 }
.txg-param-row.wide { grid-column: 1 / -1 }
.txg-param-row label { font-size: 12px; font-weight: 600; color: #2b3036; white-space: nowrap }
.txg-param-row .pl-seg { flex: 1 1 auto; min-width: 0 }
.txg.pl .txg-param-row .pl-seg button { min-height: 30px; padding: 0 7px; font-size: 12px }

/* Compact tile tray */
.txg-tray { background: #f4f3ee; border: 1.5px solid #596066; border-radius: 8px; padding: 6px 8px; display: flex; flex-direction: column; gap: 6px }
.txg-fams { display: flex; flex-wrap: wrap; gap: 4px }
.txg.pl .txg-fams .txg-fam-btn { min-height: 30px; padding: 0 8px !important; border-radius: 6px; border: 1.5px solid #596066; background: #fff; color: #141619; font-weight: 700 !important; font-size: 12px; display: inline-flex; align-items: center; gap: 5px; cursor: pointer; box-shadow: none }
.txg-fam-btn i { width: 9px; height: 9px; border-radius: 2px; background: var(--fam); display: inline-block; flex: none }
.txg.pl .txg-fams .txg-fam-btn[aria-pressed=true] { background: #141619; color: #fff; border-color: #141619; box-shadow: none }
.txg-tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px }
.txg.pl .txg-tiles .txg-tile-btn { min-height: 34px; padding: 3px 5px !important; border-radius: 7px; border: 1.5px solid #596066; border-left: 4px solid var(--fam, #3d454d); background: #fff; color: #141619; display: flex; align-items: center; gap: 4px; cursor: grab; text-align: left; font-weight: 600 !important; font-size: 11.5px; min-width: 0; box-shadow: none }
.txg.pl .txg-tiles .txg-tile-btn:hover { background: #eceeee }
.txg-tile-btn .txg-ico, .txg-tile-btn .txg-ico svg { width: 22px; height: 22px }
.txg-tile-btn span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0 }

/* SPL editor */
.txg-spl { display: flex; flex-direction: column; gap: 6px; background: #fff; border: 1.5px solid #596066; border-radius: 8px; padding: 8px }
.txg-spl textarea { width: 100%; min-height: 110px; font: 12px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace; padding: 7px; border: 1.5px solid #596066; border-radius: 6px; background: #fbfbfa; color: #141619; resize: vertical }
.txg-spl-err { color: #8c1d18; font-size: 12px; font-weight: 600 }
.txg-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px }

@container (max-width: 440px) {
  .txg-head { gap: 4px }
  .txg.pl .txg-head .txg-play .txg-play-lbl { display: none }
  .txg.pl .txg-head .txg-mode-btn { padding: 0 7px !important; font-size: 11px }
  .txg.pl .txg-head .txg-go { padding: 0 10px !important }
  .txg-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)) }
}
@media (max-width: 540px) {
  .txg-head { gap: 4px }
  .txg.pl .txg-head .txg-play .txg-play-lbl { display: none }
  .txg.pl .txg-head .txg-prog-btn, .txg.pl .txg-head .txg-mode-btn, .txg.pl .txg-head .txg-play, .txg.pl .txg-head .txg-go, .txg.pl .txg-head .txg-close { min-height: 44px }
  .txg.pl .txg-head .txg-mode-btn { padding: 0 7px !important; font-size: 11px }
  .txg.pl .txg-head .txg-go { padding: 0 10px !important }
  .txg-grid-wrap { padding: 6px }
  .txg-short { display: none }
  .txg-mini { height: 10px }
  .txg-ico, .txg-ico svg { width: 26px; height: 26px }
  .txg-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)) }
  .txg-params { grid-template-columns: 1fr }
}
@media (pointer: coarse) {
  .txg.pl .txg-fams .txg-fam-btn, .txg.pl .txg-tiles .txg-tile-btn, .txg.pl .txg-insp .txg-icobtn, .txg.pl .txg-presets .pl-b { min-height: 44px }
  .txg.pl .txg-insp .txg-icobtn { min-width: 44px }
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

/** Render a drawn SVG icon from S88IconSvgs (24x24) as an inline <svg> element.
 * @param {string} name @param {string} [accentColor] @returns {SVGSVGElement} */
function makeIconSvg(name, accentColor) {
  const el = document.createElementNS(SVG_NS, 'svg');
  el.setAttribute('viewBox', '0 0 24 24');
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('fill', 'none');
  el.setAttribute('stroke', 'currentColor');
  el.setAttribute('stroke-linecap', 'round');
  el.setAttribute('stroke-linejoin', 'round');
  const data = iconDataOf(name);
  if (!data || !Array.isArray(data.p)) {
    // Fallback crisp icon while kit/iconsvg.js is fetching (never an empty mystery box)
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', 'M4 15L9 9L14 13L20 7');
    p.setAttribute('stroke', accentColor || 'currentColor');
    p.setAttribute('stroke-width', '2.2');
    el.append(p);
    return el;
  }
  const acc = accentColor || data.a || '#1448d6';
  const pal = data.c || [];
  const colorOf = (/** @type {number} */ code) => code === 0 ? 'none' : code === 1 ? 'currentColor' : code === 2 ? acc : (pal[code - 3] || acc);
  for (const op of data.p) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', op[0]);
    p.setAttribute('fill', colorOf(op[1]));
    p.setAttribute('stroke', colorOf(op[2]));
    p.setAttribute('stroke-width', String(op[3] || 2));
    // Ensure faint "before" traces still clear 3:1 contrast at arm's length
    if (op[4] != null && op[4] < 1) p.setAttribute('opacity', String(Math.max(0.55, op[4])));
    if (op[5]) p.setAttribute('fill-rule', 'evenodd');
    el.append(p);
  }
  return el;
}

/** Render a mini piano-roll SVG of the notes after a tile, in its family color.
 * @param {readonly Note[]} notes @param {string} [color] @returns {SVGSVGElement} */
function makeMiniRoll(notes, color) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 60 12');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  if (!notes || !notes.length) {
    const ln = document.createElementNS(SVG_NS, 'line');
    ln.setAttribute('x1', '5'); ln.setAttribute('y1', '6'); ln.setAttribute('x2', '55'); ln.setAttribute('y2', '6');
    ln.setAttribute('stroke', '#7c848a'); ln.setAttribute('stroke-width', '1'); ln.setAttribute('stroke-dasharray', '3 3');
    svg.append(ln);
    return svg;
  }
  const minS = Math.min(...notes.map(x => (x.s || 0) + (x.o || 0) / 100));
  const maxE = Math.max(minS + 8, ...notes.map(x => (x.s || 0) + (x.o || 0) / 100 + (x.l || 1)));
  const span = Math.max(1, maxE - minS);
  let lo = Math.min(...notes.map(x => x.n)), hi = Math.max(...notes.map(x => x.n));
  if (hi - lo < 10) { const mid = (lo + hi) / 2; lo = mid - 5; hi = mid + 5; }
  const pSpan = Math.max(1, hi - lo);
  for (const x of notes.slice(0, 48)) {
    const t = (x.s || 0) + (x.o || 0) / 100;
    const rx = ((t - minS) / span) * 56 + 2;
    const rw = Math.max(2, ((x.l || 1) / span) * 56);
    const ry = 9.5 - ((x.n - lo) / pSpan) * 7.5;
    const rect = document.createElementNS(SVG_NS, 'rect');
    rect.setAttribute('x', rx.toFixed(1));
    rect.setAttribute('y', ry.toFixed(1));
    rect.setAttribute('width', rw.toFixed(1));
    rect.setAttribute('height', '2.2');
    rect.setAttribute('rx', '0.8');
    rect.setAttribute('fill', color || '#3d454d');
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

/** Compact short label for square tile face (full name is in inspector, title, aria-label, and tray).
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

/** Build the crisp SVG branch & flow connection overlay for the 2D grid.
 * @param {TransformProgram} prog @param {TransformRunResult | null} lastResult
 * @param {number} cellSz @param {number} colGap @param {number} rowGap @param {number} lblW */
function makeWiresSvg(prog, lastResult, cellSz, colGap, rowGap, lblW) {
  const cols = prog.cols, rows = prog.rows;
  const stepX = cellSz + colGap;
  const stepY = cellSz + rowGap;
  const totalW = lblW + cols * cellSz + Math.max(0, cols - 1) * colGap;
  const totalH = rows * cellSz + Math.max(0, rows - 1) * rowGap;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'txg-wires');
  svg.setAttribute('viewBox', '0 0 ' + totalW + ' ' + totalH);
  svg.setAttribute('aria-hidden', 'true');

  const cx = (/** @type {number} */ c) => lblW + c * stepX + cellSz / 2;
  const cy = (/** @type {number} */ r) => r * stepY + cellSz / 2;
  const byPos = new Map((prog.cells || []).map(x => [x.r + ':' + x.c, x]));

  const addLine = (/** @type {number} */ x1, /** @type {number} */ y1, /** @type {number} */ x2, /** @type {number} */ y2, /** @type {string} */ stroke, /** @type {boolean} */ arrow, /** @type {string} */ dir) => {
    const ln = document.createElementNS(SVG_NS, 'line');
    ln.setAttribute('x1', x1.toFixed(1)); ln.setAttribute('y1', y1.toFixed(1));
    ln.setAttribute('x2', x2.toFixed(1)); ln.setAttribute('y2', y2.toFixed(1));
    ln.setAttribute('stroke', stroke); ln.setAttribute('stroke-width', '2.5');
    ln.setAttribute('stroke-linecap', 'round');
    svg.append(ln);
    if (arrow) {
      const p = document.createElementNS(SVG_NS, 'path');
      let d = '';
      if (dir === 'r') d = `M${(x2 - 5).toFixed(1)} ${(y2 - 3.5).toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}L${(x2 - 5).toFixed(1)} ${(y2 + 3.5).toFixed(1)}`;
      else if (dir === 'd') d = `M${(x2 - 4).toFixed(1)} ${(y2 - 5).toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}L${(x2 + 4).toFixed(1)} ${(y2 - 5).toFixed(1)}`;
      else if (dir === 'u') d = `M${(x2 - 4).toFixed(1)} ${(y2 + 5).toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}L${(x2 + 4).toFixed(1)} ${(y2 + 5).toFixed(1)}`;
      p.setAttribute('d', d);
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', stroke);
      p.setAttribute('stroke-width', '2.2');
      p.setAttribute('stroke-linecap', 'round');
      p.setAttribute('stroke-linejoin', 'round');
      svg.append(p);
    }
  };

  // Determine which rows are active (receive input from row 0 or a branch down) and up to which column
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

  for (let r = 0; r < rows; ++r) {
    const row = active[r];
    // Find last occupied column on row r so horizontal flow lines reach cleanly across empty passthrough cells
    let lastUsedC = -1;
    for (let c = 0; c < cols; ++c) if (byPos.get(r + ':' + c)) lastUsedC = c;
    for (let c = 0; c < cols; ++c) {
      const cell = byPos.get(r + ':' + c);
      const isAct = Boolean(row?.[c]);
      // Horizontal flow right
      if (c < cols - 1 && isAct && !cell?.up && (c < lastUsedC || byPos.get(r + ':' + (c + 1)))) {
        const nextCell = byPos.get(r + ':' + (c + 1));
        const x1 = cx(c) + cellSz / 2 - 1;
        const x2 = cx(c + 1) - cellSz / 2 + 1;
        addLine(x1, cy(r), x2, cy(r), '#3d454d', !!nextCell, 'r');
        // If current cell is empty passthrough, draw a continuous horizontal line straight through its center
        if (!cell) {
          addLine(cx(c) - cellSz / 2, cy(r), cx(c) + cellSz / 2, cy(r), '#596066', false, 'r');
        }
      } else if (!cell && isAct && c < lastUsedC) {
        addLine(cx(c) - cellSz / 2, cy(r), cx(c) + cellSz / 2, cy(r), '#596066', false, 'r');
      }
      // Downward branch fork
      if ((cell?.down || cell?.tile === 'split') && r < rows - 1) {
        const y1 = cy(r) + cellSz / 2 - 1;
        const y2 = cy(r + 1) - cellSz / 2 + 1;
        addLine(cx(c), y1, cx(c), y2, '#1448d6', true, 'd');
      }
      // Upward join
      if (cell?.up && r > 0) {
        const y1 = cy(r) - cellSz / 2 + 1;
        const y2 = cy(r - 1) + cellSz / 2 - 1;
        addLine(cx(c), y1, cx(c), y2, '#116638', true, 'u');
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
  let prog = T.normalize(opts.program || window.S88App?.transforms?.current || T.preset(isDrumCtx ? 'drum-fill' : 'fugue-4'));
  let live = opts.live !== undefined ? !!opts.live : (prog.live !== false);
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

  const rootEl = h('div', { class: 'txg pl', 'data-k': 'transform-toolkit' });
  const headEl = h('div', { class: 'txg-head' });
  const drawerEl = h('div', { class: 'txg-drawer', hidden: true });
  const statusEl = h('div', { class: 'txg-status', role: 'status', 'aria-live': 'polite' });
  const gridWrap = h('div', { class: 'txg-grid-wrap' });
  const inspEl = h('div', { class: 'txg-insp', 'aria-label': msg('tx-inspector') });
  const trayEl = h('div', { class: 'txg-tray', 'aria-label': msg('tx-tray') });
  const splEl = h('div', { class: 'txg-spl', hidden: true });
  rootEl.append(headEl, drawerEl, statusEl, gridWrap, inspEl, trayEl, splEl);
  host.replaceChildren(rootEl);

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
    if (notifyPreview && src.length > 0 && typeof opts.onPreview === 'function') {
      opts.onPreview(lastResult, prog, { live });
    }
    return lastResult;
  }

  function hearCell(/** @type {number} */ r, /** @type {number} */ c) {
    const notes = lastResult?.trace?.[r]?.[c] || lastResult?.notes || [];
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
    if (typeof opts.onPlay === 'function') opts.onPlay(lastResult, prog);
    else if (window.S88C?.exec) window.S88C.exec('transport.play');
    else defaultHear(lastResult?.notes || []);
  }

  function renderHeader() {
    const emptySrc = isEmptySource();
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
      h('span', { class: 'txg-chev', 'aria-hidden': 'true' }, menuOpen ? '▴' : '▾'));

    // Single unified Live / Write out choice (says in the picture which it is, and switches in one tap)
    const modeBtn = h('button', {
      type: 'button',
      class: 'pl-b txg-mode-btn',
      'data-k': 'tx-mode',
      'data-mode': live ? 'live' : 'written',
      'aria-pressed': String(live),
      title: live ? msg('tx-live-tip') : msg('tx-written-tip'),
      onclick: () => {
        live = !live;
        prog = { ...prog, live };
        evaluate(true);
        renderHeader();
      },
    },
      h('span', { class: 'txg-dot', 'aria-hidden': 'true' }),
      live ? msg('tx-live') : msg('tx-write-out'));

    const playBtn = h('button', {
      type: 'button',
      class: 'pl-b txg-play',
      'data-k': 'tx-play',
      'aria-label': msg('tx-play'),
      title: msg('tx-play'),
      disabled: emptySrc,
      onclick: playAll,
    }, P.icon('play', 14), h('span', { class: 'txg-play-lbl' }, msg('tx-play')));

    const applyBtn = h('button', {
      type: 'button',
      class: 'pl-b txg-go',
      'data-k': 'tx-apply',
      disabled: !!failed || (emptySrc && !opts.canWriteOut),
      onclick: () => {
        if (failed) return;
        const unchanged = opts.program && JSON.stringify(T.normalize(opts.program)) === JSON.stringify(prog);
        if (!live && unchanged && opts.canWriteOut && typeof opts.onWriteOut === 'function') {
          opts.onWriteOut(prog);
        } else if (typeof opts.onApply === 'function') {
          opts.onApply(prog, { live, result: lastResult });
        }
      },
    }, msg('tx-apply'));

    const items = [progBtn, modeBtn, playBtn, applyBtn];
    if (typeof opts.onClose === 'function') {
      items.push(h('button', {
        type: 'button',
        class: 'pl-b txg-close',
        'data-k': 'tx-close',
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
      color: '#3d454d',
      set: (/** @type {number} */ v) => setProgram({ ...prog, seed: Math.round(v) }, true),
    });

    drawerEl.replaceChildren(
      h('div', { class: 'txg-presets', role: 'toolbar', 'aria-label': msg('tx-presets') }, ...presetBtns),
      h('div', { class: 'txg-save-row' }, nameInput, saveBtn, splBtn),
      seedRange,
    );
  }

  function renderStatus() {
    if (failed) {
      statusEl.className = 'txg-status warn';
      statusEl.textContent = failed;
      return;
    }
    if (isEmptySource()) {
      statusEl.className = 'txg-status empty';
      statusEl.textContent = msg('tx-no-notes');
      return;
    }
    const r = lastResult;
    if (!r) { statusEl.textContent = ''; return; }
    const ck = r.check || { ok: true, issues: [], stats: { voices: 1 } };
    const voices = ck.stats?.voices || 1;
    statusEl.className = 'txg-status ' + (voices > 1 ? (ck.ok ? 'ok' : 'warn') : '');
    const keyTag = r.keyInfo?.inferred
      ? (' · ' + KEY_NAMES[((r.keyInfo.key % 12) + 12) % 12] + (String(r.keyInfo.scale).toUpperCase().includes('MIN') ? ' minor' : ' major'))
      : '';
    const noteText = msg('tx-cell-notes', { count: r.notes.length });
    if (voices > 1) {
      statusEl.textContent = (ck.ok ? msg('tx-voices-ok', { voices }) : msg('tx-voices-issues', { voices, count: ck.issues.length })) + keyTag + ' · ' + noteText;
    } else {
      statusEl.textContent = noteText + keyTag;
    }
  }

  function renderGrid() {
    const narrow = typeof window !== 'undefined' && window.innerWidth <= 540;
    const cols = prog.cols, rows = prog.rows;
    const hasVoices = rows > 1 && prog.cells.some(x => x.tile === 'voice');
    const lblW = hasVoices ? (narrow ? 14 : 18) : 0;
    const colGap = narrow ? 7 : 12;
    const rowGap = narrow ? 12 : 10;
    // Choose crisp square cell size so 6 columns fit 100% inside 390px phone (>= 44px touch target) and 1360x860 desktop with zero scrolling
    const cellSz = narrow ? Math.max(44, Math.min(48, Math.floor((336 - lblW - (cols - 1) * colGap) / Math.max(4, cols)))) : 58;

    const board = h('div', {
      class: 'txg-board',
      role: 'grid',
      'aria-label': msg('tx-grid'),
      'aria-rowcount': String(rows),
      'aria-colcount': String(cols),
      style: {
        'grid-template-columns': 'repeat(' + cols + ', ' + cellSz + 'px)',
        'grid-template-rows': 'repeat(' + rows + ', ' + cellSz + 'px)',
        '--tx-sz': cellSz + 'px',
        '--tx-cgap': colGap + 'px',
        '--tx-rgap': rowGap + 'px',
        '--tx-lbl': lblW + 'px',
      },
    });

    board.append(makeWiresSvg(prog, lastResult, cellSz, colGap, rowGap, lblW));

    // Row voice labels (S, A, T, B or 1..4)
    if (hasVoices) {
      for (let r = 0; r < rows; ++r) {
        const y = r * (cellSz + rowGap) + cellSz / 2 - 6;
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
            e.dataTransfer?.setData('text/plain', 'move:' + r + ':' + c);
          },
          ondragover: (/** @type {DragEvent} */ e) => { e.preventDefault(); cellEl.classList.add('drop-over'); },
          ondragleave: () => { cellEl.classList.remove('drop-over'); },
          ondrop: (/** @type {DragEvent} */ e) => {
            e.preventDefault();
            cellEl.classList.remove('drop-over');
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
            h('span', { class: 'txg-ico' }, makeIconSvg(tile.icon, tile.color)),
            h('span', { class: 'txg-short' }, shortLabel(tile.id, cell)),
            h('div', { class: 'txg-mini' }, makeMiniRoll(notesAfter, tile.color)),
          );
          if (cell?.mute) {
            cellEl.append(h('span', { class: 'txg-mark', title: msg('tx-cell-muted') }, makeIconSvg('mixMute', '#ff8080')));
          } else if (cell?.bypass) {
            cellEl.append(h('span', { class: 'txg-mark', title: msg('tx-cell-bypassed') }, makeIconSvg('mixBypass', '#ffffff')));
          }
        } else {
          cellEl.append(h('span', { style: { 'font-size': '13px', 'font-weight': '700' } }, cell?.up ? '↑' : '+'));
        }
        rowEl.append(cellEl);
      }
      board.append(rowEl);
    }

    const footBtns = [];
    if (prog.rows < 8) {
      footBtns.push(h('button', {
        type: 'button',
        class: 'pl-b txg-edge-btn',
        'aria-label': msg('tx-add-row'),
        onclick: () => setProgram({ ...prog, rows: Math.min(8, prog.rows + 1) }, false),
      }, '+ ' + msg('tx-add-row')));
    }
    if (prog.cols < 16) {
      footBtns.push(h('button', {
        type: 'button',
        class: 'pl-b txg-edge-btn',
        'aria-label': msg('tx-add-col'),
        onclick: () => setProgram({ ...prog, cols: Math.min(16, prog.cols + 1) }, false),
      }, '+ ' + msg('tx-add-col')));
    }
    const stage = h('div', { class: 'txg-stage' }, board, footBtns.length ? h('div', { class: 'txg-grid-foot' }, ...footBtns) : null);
    gridWrap.replaceChildren(stage);
  }

  function focusCell(/** @type {number} */ r, /** @type {number} */ c) {
    const el = gridWrap.querySelector('[data-r="' + r + '"][data-c="' + c + '"]');
    if (el instanceof HTMLElement) el.focus();
  }

  function renderInspector() {
    const cell = T.cellAt(prog, selR, selC);
    const tile = cell && cell.tile ? TT.get(cell.tile) : null;
    if (!cell || !tile) {
      const acts = h('div', { class: 'txg-insp-head' },
        h('span', { style: { color: '#3d454d', 'font-size': '12px', 'margin-inline-end': 'auto' } }, msg('tx-select-tile')),
        selR > 0 ? h('button', {
          type: 'button', class: 'pl-b txg-icobtn', 'aria-pressed': String(!!cell?.up),
          onclick: () => setProgram(T.toggleJoin(prog, selR, selC)),
        }, makeIconSvg('tx:join', '#116638'), msg('tx-join')) : null,
      );
      inspEl.replaceChildren(acts);
      return;
    }
    const tileName = cell?.tile === 'codetta' && cell?.params?.target === 'cadence' ? 'Cadence' : msg('tx-tile-' + tile.id);
    // Bypass & Mute use drawn icons — shown ONLY on the chosen tile (never bare "B" or "M" letters!)
    const head = h('div', { class: 'txg-insp-head' },
      h('h4', null, h('span', { class: 'txg-ico' }, makeIconSvg(tile.icon, tile.color)), tileName),
      h('button', {
        type: 'button', class: 'pl-b txg-icobtn', 'aria-label': msg('tx-hear'), title: msg('tx-hear'),
        onclick: () => hearCell(selR, selC),
      }, P.icon('play', 14)),
      h('button', {
        type: 'button', class: 'pl-b txg-icobtn', 'data-k': 'tx-bypass',
        'aria-label': msg('tx-bypass'), title: msg('tx-bypass'), 'aria-pressed': String(!!cell.bypass),
        onclick: () => setProgram(T.setTile(prog, selR, selC, { bypass: !cell.bypass })),
      }, makeIconSvg('mixBypass', cell.bypass ? '#ffffff' : '#141619')),
      h('button', {
        type: 'button', class: 'pl-b txg-icobtn', 'data-k': 'tx-mute',
        'aria-label': msg('tx-mute'), title: msg('tx-mute'), 'aria-pressed': String(!!cell.mute),
        onclick: () => setProgram(T.setTile(prog, selR, selC, { mute: !cell.mute })),
      }, makeIconSvg('mixMute', cell.mute ? '#ff8080' : '#a8221b')),
      h('button', {
        type: 'button', class: 'pl-b txg-icobtn', 'data-k': 'tx-branch',
        'aria-label': msg('tx-branch'), title: msg('tx-branch'), 'aria-pressed': String(!!cell.down),
        onclick: () => setProgram(T.toggleBranch(prog, selR, selC)),
      }, makeIconSvg('tx:split', cell.down ? '#ffffff' : '#1448d6')),
      selR > 0 ? h('button', {
        type: 'button', class: 'pl-b txg-icobtn', 'data-k': 'tx-join',
        'aria-label': msg('tx-join'), title: msg('tx-join'), 'aria-pressed': String(!!cell.up),
        onclick: () => setProgram(T.toggleJoin(prog, selR, selC)),
      }, makeIconSvg('tx:join', cell.up ? '#ffffff' : '#116638')) : null,
      h('button', {
        type: 'button', class: 'pl-b txg-icobtn bad', 'data-k': 'tx-remove',
        'aria-label': msg('tx-remove'), title: msg('tx-remove'),
        onclick: () => setProgram(T.removeTile(prog, selR, selC)),
      }, P.icon('bin', 14)));

    const paramsWrap = h('div', { class: 'txg-params' });
    const vals = TT.defaultsOf(tile.id, cell.params || {});
    // Render compact params first, wide (>= 4 choice) rows last so short params pack cleanly onto one row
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
        class: 'txg-fam-btn',
        'aria-pressed': String(activeFam === f.id),
        style: { '--fam': f.color },
        onclick: () => { activeFam = f.id; renderTray(); },
      }, h('i', { 'aria-hidden': 'true' }), msg('tx-fam-' + f.id))));

    const tiles = TT.byFamily(activeFam);
    const list = h('div', { class: 'txg-tiles' },
      ...tiles.map(t => {
        const name = msg('tx-tile-' + t.id);
        return h('button', {
          type: 'button',
          class: 'txg-tile-btn',
          draggable: 'true',
          'data-tile': t.id,
          title: name,
          style: { '--fam': t.color },
          onclick: () => placeTileAtSelected(t.id),
          ondragstart: (/** @type {DragEvent} */ e) => {
            dragFrom = null;
            e.dataTransfer?.setData('text/plain', 'tile:' + t.id);
          },
        }, h('span', { class: 'txg-ico' }, makeIconSvg(t.icon, t.color)), h('span', null, name));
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
    renderStatus();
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
    destroy() { iconListeners.delete(onIconsArrived); host.replaceChildren(); },
  };
}

window.S88TransformGrid = { mount, makeIconSvg, makeMiniRoll };
})();
