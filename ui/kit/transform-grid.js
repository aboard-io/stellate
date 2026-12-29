// STELLATE 88: SHARED TRANSFORMATION GRID COMPONENT (docs/TRANSFORMS.md; ui/kit/transform-grid.js).
// One accessible, phone-first visual programming grid used across Notation, Arrange, Note Editor,
// Canvas, Room, and Machine Builder. Uses S88Plain.range (InfoSliders), S88Icons (24px drawn SVGs),
// and S88L10n.t for all labels. Zero top-level side effects so later.mjs loads it strictly on demand.
// Defines window.S88TransformGrid.
/* global window, document */
(function () {
'use strict';
const W = /** @type {any} */ (window);
const SVG_NS = 'http://www.w3.org/2000/svg';
let styled = false;

function msg(/** @type {string} */ id, /** @type {any} */ args) {
  return W.S88L10n ? W.S88L10n.t(id, args) : id;
}

function ensureStyle() {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = `
.txg { display: flex; flex-direction: column; gap: 10px; max-width: 100%; min-width: 0; box-sizing: border-box; color: var(--pl-ink, #1c1e21); font-size: 13px }
.txg * { box-sizing: border-box }
.txg :focus-visible { outline: 3px solid #1d5bff; outline-offset: 2px }
.txg-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 10px; background: #f4f3ee; border-radius: 10px; border: 1px solid #8a8d8f }
.txg-title { font-weight: 700; font-size: 15px; margin-inline-end: auto; display: flex; align-items: center; gap: 8px; min-width: 0 }
.txg-badge { display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px; border-radius: 999px; font-size: 12px; font-weight: 700; border: 1.5px solid currentColor; white-space: nowrap }
.txg-badge.live { color: #116638; background: #e8f7ee }
.txg-badge.live i { width: 8px; height: 8px; border-radius: 50%; background: #157a43; display: inline-block }
.txg-badge.written { color: #1c1e21; background: #eceeee }
.txg-badge.written i { width: 8px; height: 8px; border-radius: 2px; background: #1c1e21; display: inline-block }
.txg-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px }
.txg-presets { display: flex; flex-wrap: wrap; gap: 6px; align-items: center }
.txg-presets .pl-b { min-height: 32px; font-size: 12px; padding: 0 10px !important }
.txg-presets .pl-b[aria-pressed=true] { background: #1c1e21; color: #fff; box-shadow: none }
.txg-status { font-size: 12px; font-weight: 600; color: #3d454d; padding: 4px 8px; background: #fff; border-radius: 6px; border: 1px solid #b4b7b9; display: flex; align-items: center; gap: 6px }
.txg-status.ok { color: #116638; border-color: #157a43 }
.txg-status.warn { color: #9a2417; border-color: #b3261e }
.txg-grid-wrap { background: #e8e6de; border-radius: 10px; padding: 10px; border: 1px solid #8a8d8f; max-width: 100% }
.txg-grid { display: grid; gap: 14px 12px; width: 100%; align-items: stretch }
.txg-row { display: contents }
.txg-cell { position: relative; min-height: 86px; min-width: 0; border-radius: 8px; background: #fff; border: 1.5px solid #6b6f73; padding: 6px 7px; display: flex; flex-direction: column; gap: 4px; cursor: pointer; text-align: left }
.txg-cell.empty { background: #f7f6f2; border-style: dashed; border-color: #7c8085; justify-content: center; align-items: center; color: #4a4a44 }
.txg-cell.sel { border-color: #1d5bff; box-shadow: 0 0 0 2px #1d5bff }
.txg-cell.has-tile { border-left-width: 5px; border-left-color: var(--fam, #3d454d) }
.txg-cell.bypassed { border-style: dashed; background: repeating-linear-gradient(135deg, #fff, #fff 6px, #f0f0ec 6px, #f0f0ec 12px) }
.txg-cell.muted { background: #e4e3dc; border-color: #1c1e21 }
.txg-cell.muted .txg-name { text-decoration: line-through }
.txg-state-tag { font-size: 10px; font-weight: 700; color: #1c1e21; background: #fff; border: 1px solid #555a60; border-radius: 4px; padding: 1px 4px; align-self: flex-start }
.txg-cell.drop-over { outline: 3px dashed #1d5bff; outline-offset: 2px }
.txg-cell-top { display: flex; align-items: center; gap: 5px; min-width: 0 }
.txg-ico { flex: none; width: 24px; height: 24px; display: grid; place-items: center; color: #1c1e21 }
.txg-ico svg { width: 24px; height: 24px; display: block }
.txg-name { font-weight: 700; font-size: 12px; line-height: 1.2; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; min-width: 0 }
.txg-mini { width: 100%; height: 28px; background: #f4f3ee; border-radius: 4px; border: 1px solid #c9cbc7; overflow: hidden; flex: none }
.txg-mini svg { width: 100%; height: 100%; display: block }
.txg-cell-acts { display: flex; gap: 4px; align-items: center; justify-content: flex-end; margin-top: auto }
.txg-act { min-width: 24px; min-height: 24px; padding: 0 5px; border-radius: 4px; border: 1px solid #8a8d8f; background: #f7f6f2; color: #1c1e21; font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; cursor: pointer }
.txg-act[aria-pressed=true] { background: #1c1e21; color: #fff; border-color: #1c1e21 }
.txg-conn-r { position: absolute; right: -13px; top: 50%; width: 12px; height: 2px; background: #3d454d; pointer-events: none }
.txg-conn-r::after { content: ""; position: absolute; right: 0; top: -3px; border: 4px solid transparent; border-left-color: #3d454d; border-right: 0 }
.txg-conn-d { position: absolute; left: 50%; bottom: -15px; width: 2px; height: 14px; background: #1d5bff; pointer-events: none }
.txg-conn-d::after { content: ""; position: absolute; bottom: 0; left: -3px; border: 4px solid transparent; border-top-color: #1d5bff; border-bottom: 0 }
.txg-conn-u { position: absolute; left: 50%; top: -15px; width: 2px; height: 14px; background: #157a43; pointer-events: none }
.txg-conn-u::after { content: ""; position: absolute; top: 0; left: -3px; border: 4px solid transparent; border-bottom-color: #157a43; border-top: 0 }
.txg-insp { background: #fff; border: 1px solid #8a8d8f; border-radius: 10px; padding: 10px; display: flex; flex-direction: column; gap: 8px }
.txg-insp-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px }
.txg-insp-head h4 { margin: 0; font-size: 14px; font-weight: 700; display: flex; align-items: center; gap: 6px; margin-inline-end: auto }
.txg-params { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 8px; align-items: center }
.txg-param-row { display: flex; flex-direction: column; gap: 4px; min-width: 0 }
.txg-param-row label { font-size: 12px; font-weight: 600; color: #3d454d }
.txg-tray { background: #f4f3ee; border: 1px solid #8a8d8f; border-radius: 10px; padding: 8px 10px; display: flex; flex-direction: column; gap: 8px }
.txg-fams { display: flex; flex-wrap: wrap; gap: 6px }
.txg-fam-btn { min-height: 32px; padding: 0 10px; border-radius: 6px; border: 1.5px solid #8a8d8f; background: #fff; font-weight: 700; font-size: 12px; display: inline-flex; align-items: center; gap: 6px; cursor: pointer }
.txg-fam-btn i { width: 10px; height: 10px; border-radius: 3px; background: var(--fam); display: inline-block }
.txg-fam-btn[aria-pressed=true] { background: #1c1e21; color: #fff; border-color: #1c1e21 }
.txg-tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 6px }
.txg-tile-btn { min-height: 44px; padding: 6px 8px; border-radius: 8px; border: 1.5px solid #7c8085; border-left: 4px solid var(--fam, #3d454d); background: #fff; display: flex; align-items: center; gap: 6px; cursor: grab; text-align: left; font-weight: 600; font-size: 12px; min-width: 0 }
.txg-tile-btn:hover { background: #f0f2f5 }
.txg-tile-btn span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0 }
.txg-spl { display: flex; flex-direction: column; gap: 6px; background: #fff; border: 1px solid #8a8d8f; border-radius: 10px; padding: 8px }
.txg-spl textarea { width: 100%; min-height: 120px; font: 12px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace; padding: 8px; border: 1px solid #8a8d8f; border-radius: 6px; background: #fbfbfa; color: #1c1e21; resize: vertical }
.txg-spl-err { color: #9a2417; font-size: 12px; font-weight: 600 }
.txg-grid-ctrl { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; align-items: center }
.txg-grid-ctrl .rg { flex: 1 1 160px; max-width: 240px }
.txg-primary { background: #1c1e21 !important; color: #fff !important; box-shadow: none !important }
.txg-go { background: #157a43 !important; color: #fff !important; box-shadow: none !important }
@media (max-width: 680px) {
  .txg-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important }
  .txg-conn-r, .txg-conn-d, .txg-conn-u { display: none }
  .txg-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)) }
  .txg-params { grid-template-columns: 1fr }
}
@media (pointer: coarse) {
  .txg .pl-b, .txg-fam-btn, .txg-act, .txg-tile-btn { min-height: 44px; min-width: 44px }
}
@media (prefers-reduced-motion: reduce) {
  .txg, .txg * { transition: none !important; animation: none !important }
}
`;
  document.head.append(s);
}

/** Render a drawn SVG icon from S88IconSvgs (24x24) as an inline <svg> element. */
function makeIconSvg(/** @type {string} */ name, /** @type {string} */ accentColor) {
  const el = document.createElementNS(SVG_NS, 'svg');
  el.setAttribute('viewBox', '0 0 24 24');
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('fill', 'none');
  el.setAttribute('stroke', 'currentColor');
  el.setAttribute('stroke-linecap', 'round');
  el.setAttribute('stroke-linejoin', 'round');
  const data = W.S88IconSvgs && W.S88IconSvgs[name];
  if (!data || !Array.isArray(data.p)) {
    const r = document.createElementNS(SVG_NS, 'rect');
    r.setAttribute('x', '5'); r.setAttribute('y', '5'); r.setAttribute('width', '14'); r.setAttribute('height', '14'); r.setAttribute('rx', '3');
    el.append(r);
    return el;
  }
  const acc = accentColor || data.a || '#1d5bff';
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

/** Render a mini piano-roll SVG of the notes after a tile, in its family color. */
function makeMiniRoll(/** @type {any[]} */ notes, /** @type {string} */ color) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 28');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  if (!notes || !notes.length) {
    const ln = document.createElementNS(SVG_NS, 'line');
    ln.setAttribute('x1', '8'); ln.setAttribute('y1', '14'); ln.setAttribute('x2', '92'); ln.setAttribute('y2', '14');
    ln.setAttribute('stroke', '#b4b7b9'); ln.setAttribute('stroke-width', '1.2'); ln.setAttribute('stroke-dasharray', '3 3');
    svg.append(ln);
    return svg;
  }
  const minS = Math.min(...notes.map(x => (x.s || 0) + (x.o || 0) / 100));
  const maxE = Math.max(minS + 8, ...notes.map(x => (x.s || 0) + (x.o || 0) / 100 + (x.l || 1)));
  const span = Math.max(1, maxE - minS);
  let lo = Math.min(...notes.map(x => x.n)), hi = Math.max(...notes.map(x => x.n));
  if (hi - lo < 12) { const mid = (lo + hi) / 2; lo = mid - 6; hi = mid + 6; }
  const pSpan = Math.max(1, hi - lo);
  for (const x of notes.slice(0, 64)) {
    const t = (x.s || 0) + (x.o || 0) / 100;
    const rx = ((t - minS) / span) * 96 + 2;
    const rw = Math.max(2.5, ((x.l || 1) / span) * 96);
    const ry = 23 - ((x.n - lo) / pSpan) * 19;
    const rect = document.createElementNS(SVG_NS, 'rect');
    rect.setAttribute('x', rx.toFixed(1));
    rect.setAttribute('y', ry.toFixed(1));
    rect.setAttribute('width', rw.toFixed(1));
    rect.setAttribute('height', '3.2');
    rect.setAttribute('rx', '1');
    rect.setAttribute('fill', color || '#3d454d');
    svg.append(rect);
  }
  return svg;
}

/** Audition a note list safely through the engine if available (non-mutating preview). */
function defaultHear(/** @type {any[]} */ notes) {
  const M = W.S88;
  if (!notes || !notes.length || !M) return;
  const sorted = notes.slice().sort((a, b) => (a.s || 0) - (b.s || 0)).slice(0, 24);
  const t0 = sorted[0].s || 0;
  const stepMs = 60000 / Math.max(40, (M.song?.bpm || 120) * 4);
  const track = W.S88State?.U?.track || 0;
  if (typeof M.notePreview === 'function') {
    for (const x of sorted) {
      const delay = Math.round(((x.s || 0) - t0) * stepMs);
      const dur = Math.max(80, Math.round((x.l || 1) * stepMs));
      W.setTimeout(() => { try { M.notePreview(track, x.n, x.v ?? 90, dur); } catch { /* quiet */ } }, delay);
    }
  } else if (typeof M.preview === 'function') {
    try { M.preview(track, sorted[0].n, sorted[0].v ?? 90); } catch { /* quiet */ }
  }
}

/** Mount the shared Transform Grid editor inside `host`.
 * @param {HTMLElement} host @param {any} [opts] */
function mount(host, opts = {}) {
  ensureStyle();
  const T = W.S88Transforms;
  const TT = W.S88TransformTiles;
  const P = W.S88Plain;
  const h = P.h;

  const getSource = () => (typeof opts.sourceNotes === 'function' ? opts.sourceNotes() : opts.sourceNotes) || [];
  const getCtx = () => (typeof opts.context === 'function' ? opts.context() : opts.context) || { key: W.S88?.song?.key || 0, scale: W.S88?.song?.scale || 'MAJOR', barSteps: 16, beatSteps: 4 };
  const isDrumCtx = !!getCtx().drums;
  let prog = T.normalize(opts.program || W.S88App?.transforms?.current || T.preset(isDrumCtx ? 'drum-fill' : 'fugue-4'));
  let live = opts.live !== undefined ? !!opts.live : (prog.live !== false);
  let selR = 0, selC = 0;
  let activeFam = isDrumCtx ? 'time' : 'pitch';
  let splOpen = false;
  let splErr = '';
  /** @type {{ r: number, c: number } | null} */
  let dragFrom = null;
  let lastResult = /** @type {any} */ (null);

  const rootEl = h('div', { class: 'txg pl', 'data-k': 'transform-toolkit' });
  const headEl = h('div', { class: 'txg-head' });
  const presetEl = h('div', { class: 'txg-presets', role: 'toolbar', 'aria-label': msg('tx-presets') });
  const statusEl = h('div', { class: 'txg-status', role: 'status', 'aria-live': 'polite' });
  const gridWrap = h('div', { class: 'txg-grid-wrap' });
  const inspEl = h('div', { class: 'txg-insp', 'aria-label': msg('tx-inspector') });
  const trayEl = h('div', { class: 'txg-tray', 'aria-label': msg('tx-tray') });
  const splEl = h('div', { class: 'txg-spl', hidden: true });
  rootEl.append(headEl, presetEl, statusEl, gridWrap, inspEl, trayEl, splEl);
  host.replaceChildren(rootEl);

  function evaluate(notifyPreview = true) {
    const src = getSource();
    const ctx = getCtx();
    lastResult = T.run(prog, src, ctx);
    if (W.S88App?.transforms) W.S88App.transforms.current = prog;
    if (notifyPreview && typeof opts.onPreview === 'function') {
      opts.onPreview(lastResult, prog, { live });
    }
    return lastResult;
  }

  function hearCell(/** @type {number} */ r, /** @type {number} */ c) {
    const notes = lastResult?.trace?.[r]?.[c] || lastResult?.notes || [];
    if (typeof opts.onHear === 'function') opts.onHear(notes, T.cellAt(prog, r, c));
    else defaultHear(notes);
  }

  function setProgram(/** @type {any} */ next, notify = true) {
    prog = T.normalize(next);
    selR = Math.min(selR, prog.rows - 1);
    selC = Math.min(selC, prog.cols - 1);
    evaluate(notify);
    render();
  }

  function placeTileAtSelected(/** @type {string} */ tileId) {
    setProgram(T.addTile(prog, selR, selC, tileId));
    // Advance selection right when placing into a non-branch cell so tapping a sequence feels effortless
    if (tileId !== 'split' && selC + 1 < prog.cols && !T.cellAt(prog, selR, selC + 1)) {
      selC += 1;
      render();
    }
  }

  function renderHeader() {
    const badge = h('span', { class: 'txg-badge ' + (live ? 'live' : 'written') },
      h('i', { 'aria-hidden': 'true' }),
      live ? msg('tx-following') : msg('tx-baked'));
    const title = h('div', { class: 'txg-title' },
      h('span', null, prog.name || msg('tx-title')),
      badge);

    const modeChoice = P.choice(msg('tx-live'), [
      ['live', msg('tx-live')],
      ['written', msg('tx-written')],
    ], live ? 'live' : 'written', (/** @type {string} */ v) => {
      live = v === 'live';
      prog = { ...prog, live };
      evaluate(true);
      render();
    });

    const applyBtn = h('button', {
      type: 'button',
      class: 'pl-b txg-go',
      'data-k': 'tx-apply',
      onclick: () => {
        evaluate(false);
        if (typeof opts.onApply === 'function') opts.onApply(prog, { live, result: lastResult });
      },
    }, msg('tx-apply'));

    const writeOutBtn = h('button', {
      type: 'button',
      class: 'pl-b',
      'data-k': 'tx-write-out',
      hidden: !opts.canWriteOut && !live,
      onclick: () => {
        live = false;
        prog = { ...prog, live: false };
        if (typeof opts.onWriteOut === 'function') opts.onWriteOut(prog);
        render();
      },
    }, msg('tx-write-out'));

    const saveBtn = h('button', {
      type: 'button',
      class: 'pl-b',
      'data-k': 'tx-save',
      onclick: () => {
        if (W.S88C) W.S88C.exec('transform.save', { name: prog.name, program: prog });
        renderPresets();
      },
    }, msg('tx-save'));

    const splBtn = h('button', {
      type: 'button',
      class: 'pl-b',
      'data-k': 'tx-spl',
      'aria-pressed': String(splOpen),
      onclick: () => { splOpen = !splOpen; splErr = ''; renderSpl(); renderHeader(); },
    }, msg('tx-spl'));

    const bar = h('div', { class: 'txg-bar' }, modeChoice, applyBtn, writeOutBtn, saveBtn, splBtn);
    if (typeof opts.onClose === 'function') {
      bar.append(h('button', { type: 'button', class: 'pl-b', 'data-k': 'tx-close', onclick: opts.onClose }, msg('tx-cancel')));
    }
    headEl.replaceChildren(title, bar);
  }

  function renderPresets() {
    const all = W.S88App?.transforms?.allPrograms ? W.S88App.transforms.allPrograms(W.S88?.song) : T.PRESETS;
    const btns = all.map((/** @type {any} */ p) => h('button', {
      type: 'button',
      class: 'pl-b',
      'data-k': 'tx-preset-' + p.id,
      'aria-pressed': String(prog.id === p.id),
      title: p.about || p.name,
      onclick: () => {
        selR = 0; selC = 0;
        setProgram(p, true);
      },
    }, p.name));
    btns.push(h('button', {
      type: 'button',
      class: 'pl-b',
      'data-k': 'tx-new',
      onclick: () => {
        selR = 0; selC = 0;
        setProgram(T.empty(msg('tx-new'), 2, 4), true);
      },
    }, '+ ' + msg('tx-new')));
    presetEl.replaceChildren(...btns);
  }

  function renderStatus() {
    const r = lastResult;
    if (!r) { statusEl.textContent = ''; return; }
    const ck = r.check || { ok: true, issues: [], stats: { voices: 1 } };
    const voices = ck.stats?.voices || 1;
    statusEl.className = 'txg-status ' + (voices > 1 ? (ck.ok ? 'ok' : 'warn') : '');
    const noteText = msg('tx-cell-notes', { count: r.notes.length });
    if (voices > 1) {
      statusEl.textContent = (ck.ok ? msg('tx-voices-ok', { voices }) : msg('tx-voices-issues', { voices, count: ck.issues.length })) + ' - ' + noteText;
    } else {
      statusEl.textContent = noteText;
    }
  }

  function renderGrid() {
    const grid = h('div', {
      class: 'txg-grid',
      role: 'grid',
      'aria-label': msg('tx-grid'),
      'aria-rowcount': String(prog.rows),
      'aria-colcount': String(prog.cols),
      style: { gridTemplateColumns: 'repeat(' + prog.cols + ', minmax(0, 1fr))' },
    });

    for (let r = 0; r < prog.rows; ++r) {
      const rowEl = h('div', { class: 'txg-row', role: 'row', 'aria-rowindex': String(r + 1) });
      for (let c = 0; c < prog.cols; ++c) {
        const cell = T.cellAt(prog, r, c);
        const tile = cell && cell.tile ? TT.get(cell.tile) : null;
        const notesAfter = lastResult?.trace?.[r]?.[c] || [];
        const isSel = r === selR && c === selC;
        const tileName = tile ? msg('tx-tile-' + tile.id) : '';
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
          const ico = h('span', { class: 'txg-ico' }, makeIconSvg(tile.icon, tile.color));
          const top = h('div', { class: 'txg-cell-top' }, ico, h('span', { class: 'txg-name', title: tileName }, tileName));
          const mini = h('div', { class: 'txg-mini' }, makeMiniRoll(notesAfter, tile.color));
          const acts = h('div', { class: 'txg-cell-acts' },
            cell?.bypass ? h('span', { class: 'txg-state-tag' }, msg('tx-cell-bypassed')) : null,
            cell?.mute ? h('span', { class: 'txg-state-tag' }, msg('tx-cell-muted')) : null,
            h('button', {
              type: 'button', class: 'txg-act', 'aria-label': msg('tx-bypass') + ' ' + tileName,
              'aria-pressed': String(!!cell?.bypass), title: msg('tx-bypass'),
              onclick: (/** @type {Event} */ e) => { e.stopPropagation(); setProgram(T.setTile(prog, r, c, { bypass: !cell?.bypass })); },
            }, 'B'),
            h('button', {
              type: 'button', class: 'txg-act', 'aria-label': msg('tx-mute') + ' ' + tileName,
              'aria-pressed': String(!!cell?.mute), title: msg('tx-mute'),
              onclick: (/** @type {Event} */ e) => { e.stopPropagation(); setProgram(T.setTile(prog, r, c, { mute: !cell?.mute })); },
            }, 'M'));
          cellEl.append(top, mini, acts);
        } else {
          cellEl.append(h('span', { style: { fontSize: '11px', fontWeight: '600' } }, cell?.up ? msg('tx-join') : '+'));
        }

        // Visual neighbor flow connectors (no free wires)
        if (c < prog.cols - 1 && notesAfter.length > 0 && !cell?.up) {
          cellEl.append(h('span', { class: 'txg-conn-r', 'aria-hidden': 'true' }));
        }
        if ((cell?.down || cell?.tile === 'split') && r < prog.rows - 1) {
          cellEl.append(h('span', { class: 'txg-conn-d', 'aria-hidden': 'true' }));
        }
        if (cell?.up && r > 0) {
          cellEl.append(h('span', { class: 'txg-conn-u', 'aria-hidden': 'true' }));
        }

        rowEl.append(cellEl);
      }
      grid.append(rowEl);
    }

    const ctrl = h('div', { class: 'txg-grid-ctrl' },
      h('button', {
        type: 'button', class: 'pl-b', disabled: prog.rows >= 8,
        onclick: () => setProgram({ ...prog, rows: Math.min(8, prog.rows + 1) }, false),
      }, '+ ' + msg('tx-add-row')),
      h('button', {
        type: 'button', class: 'pl-b', disabled: prog.cols >= 16,
        onclick: () => setProgram({ ...prog, cols: Math.min(16, prog.cols + 1) }, false),
      }, '+ ' + msg('tx-add-col')),
      P.range({
        label: msg('tx-seed'), min: 1, max: 99, step: 1, def: 1, value: prog.seed || 1,
        on: (/** @type {number} */ v) => setProgram({ ...prog, seed: Math.round(v) }, true),
      }));
    gridWrap.replaceChildren(grid, ctrl);
  }

  function focusCell(/** @type {number} */ r, /** @type {number} */ c) {
    const el = gridWrap.querySelector('[data-r="' + r + '"][data-c="' + c + '"]');
    if (el && typeof /** @type {any} */ (el).focus === 'function') /** @type {any} */ (el).focus();
  }

  function renderInspector() {
    const cell = T.cellAt(prog, selR, selC);
    const tile = cell && cell.tile ? TT.get(cell.tile) : null;
    if (!tile) {
      inspEl.replaceChildren(h('div', { style: { color: '#4a4a44', fontSize: '12px' } }, msg('tx-select-tile')));
      return;
    }
    const tileName = msg('tx-tile-' + tile.id);
    const head = h('div', { class: 'txg-insp-head' },
      h('h4', null, h('span', { class: 'txg-ico' }, makeIconSvg(tile.icon, tile.color)), tileName),
      h('button', { type: 'button', class: 'pl-b', onclick: () => hearCell(selR, selC) }, msg('tx-hear')),
      h('button', {
        type: 'button', class: 'pl-b', 'aria-pressed': String(!!cell.bypass),
        onclick: () => setProgram(T.setTile(prog, selR, selC, { bypass: !cell.bypass })),
      }, msg('tx-bypass')),
      h('button', {
        type: 'button', class: 'pl-b', 'aria-pressed': String(!!cell.mute),
        onclick: () => setProgram(T.setTile(prog, selR, selC, { mute: !cell.mute })),
      }, msg('tx-mute')),
      h('button', {
        type: 'button', class: 'pl-b', 'aria-pressed': String(!!cell.down),
        onclick: () => setProgram(T.toggleBranch(prog, selR, selC)),
      }, msg('tx-branch')),
      selR > 0 ? h('button', {
        type: 'button', class: 'pl-b', 'aria-pressed': String(!!cell.up),
        onclick: () => setProgram(T.toggleJoin(prog, selR, selC)),
      }, msg('tx-join')) : null,
      h('button', {
        type: 'button', class: 'pl-b', style: { color: '#9a2417' },
        onclick: () => setProgram(T.removeTile(prog, selR, selC)),
      }, msg('tx-remove')));

    const paramsWrap = h('div', { class: 'txg-params' });
    const vals = TT.defaultsOf(tile.id, cell.params || {});
    for (const pr of tile.params) {
      const pLabel = msg('tx-param-' + pr.key);
      if (pr.type === 'int' || pr.type === 'num') {
        paramsWrap.append(P.range({
          label: pLabel,
          min: pr.min ?? 0,
          max: pr.max ?? 100,
          step: pr.step ?? 1,
          def: pr.def,
          value: vals[pr.key],
          unit: pr.unit || '',
          hue: tile.color,
          on: (/** @type {number} */ v) => setProgram(T.setTile(prog, selR, selC, { key: pr.key, value: pr.type === 'int' ? Math.round(v) : v })),
        }));
      } else if (pr.type === 'choice') {
        const prettyChoice = (/** @type {any} */ ch) => {
          const map = /** @type {Record<string, string>} */ ({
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
            auto: 'Auto', dominant: 'Dominant', tonic: 'Tonic',
            soprano: 'Soprano', alto: 'Alto', tenor: 'Tenor', bass: 'Bass', free: 'Free',
            third: 'Third', sixth: 'Sixth', triad: 'Triad', custom: 'Custom',
            close: 'Close', open: 'Open', drop2: 'Drop 2', smooth: 'Smooth',
            countersubject: 'Countersubject', walking: 'Walking', pedal: 'Pedal', octaves: 'Octaves', roots: 'Roots',
            high: 'High', low: 'Low', long: 'Long', short: 'Short', onBeat: 'On beat', offBeat: 'Off beat',
            life: 'Life', rule30: 'Rule 30', rule90: 'Rule 90', rule110: 'Rule 110',
          });
          return map[String(ch)] || String(ch);
        };
        const optsList = (pr.choices || []).map((/** @type {any} */ ch) => [ch, prettyChoice(ch)]);
        paramsWrap.append(h('div', { class: 'txg-param-row' },
          h('label', null, pLabel),
          P.choice(pLabel, optsList, vals[pr.key], (/** @type {any} */ v) => setProgram(T.setTile(prog, selR, selC, { key: pr.key, value: v })))));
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
          onchange: (/** @type {any} */ e) => setProgram(T.setTile(prog, selR, selC, { key: pr.key, value: e.target.value })),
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
      type: 'button', class: 'pl-b txg-primary',
      onclick: () => {
        try {
          const parsed = T.fromSpl(area.value);
          splErr = '';
          setProgram(parsed, true);
        } catch (e) {
          splErr = String(e && e.message || e);
          errEl.textContent = splErr;
        }
      },
    }, msg('tx-spl-apply'));
    const copyBtn = h('button', {
      type: 'button', class: 'pl-b',
      onclick: () => { try { navigator.clipboard?.writeText(area.value); } catch { /* noop */ } },
    }, msg('tx-spl-copy'));
    splEl.replaceChildren(area, h('div', { class: 'txg-bar' }, loadBtn, copyBtn), errEl);
  }

  function render() {
    renderHeader();
    renderPresets();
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
    refresh() { evaluate(false); render(); },
    destroy() { host.replaceChildren(); },
  };
}

W.S88TransformGrid = { mount, makeIconSvg, makeMiniRoll };
})();
