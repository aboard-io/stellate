// STELLATE 88 Studio Builder UI (ui/os/hires/pages/v-sdk-builder.js):
// Typed drag-and-drop visual studio builder on top of V.SDK.
// Left: grouped draggable widget palette. Center: live V.SDK canvas with 5-zone docking
// drop targets (LEFT / RIGHT / TOP / BOTTOM / TAB) and draggable split gutters.
// Right: auto-generated typed Inspector (Track, Progression, ParamTarget, Command, Color).
(function () {
'use strict';
const G = window.S88G, K = window.S88K, V = window.S88V, A = window.S88App, C = window.S88C, M = window.S88, U = V.U;
const AA = /** @type {any} */ (A), VV = /** @type {any} */ (V);
const clamp = window.S88Host.clamp;

const GAP = 6;
const HEADER_H = 20;

/** Mirror V.SDK split/panel layout geometry so design-mode overlays and gutters align pixel-for-pixel
 * @param {any} node @param {string} path @param {Rect} rect
 * @param {{ path: string, node: any, rect: Rect }[]} boxes
 * @param {{ splitPath: string, axis: 'h' | 'v', index: number, rect: Rect, parentRect: Rect }[]} gutters */
function collectLayout(node, path, rect, boxes, gutters) {
  if (!node || typeof node !== 'object' || rect.w < 12 || rect.h < 12) return;
  if (node.kind === 'split_h') {
    const items = Array.isArray(node.items) ? node.items : [];
    if (!items.length) return;
    const ws = Array.isArray(node.weights) && node.weights.length === items.length ? node.weights : items.map(() => 1);
    const cols = K.cols(rect.x, rect.w, ws.map((/** @type {number} */ w) => Math.max(0.1, Number(w) || 1) + 'fr'), GAP);
    items.forEach((/** @type {any} */ ch, /** @type {number} */ i) => {
      collectLayout(ch, path + '.' + i, { x: cols[i][0], y: rect.y, w: cols[i][1], h: rect.h }, boxes, gutters);
      if (i + 1 < items.length) {
        gutters.push({
          splitPath: path, axis: 'h', index: i,
          rect: { x: cols[i][0] + cols[i][1], y: rect.y, w: GAP, h: rect.h },
          parentRect: rect,
        });
      }
    });
    return;
  }
  if (node.kind === 'split_v') {
    const items = Array.isArray(node.items) ? node.items : [];
    if (!items.length) return;
    const ws = Array.isArray(node.weights) && node.weights.length === items.length ? node.weights : items.map(() => 1);
    const totalW = ws.reduce((/** @type {number} */ a, /** @type {number} */ b) => a + Math.max(0.1, Number(b) || 1), 0);
    const availH = Math.max(12, rect.h - GAP * (items.length - 1));
    let yy = rect.y;
    items.forEach((/** @type {any} */ ch, /** @type {number} */ i) => {
      const share = i === items.length - 1 ? Math.max(12, rect.y + rect.h - yy) : Math.max(16, Math.round(availH * (Math.max(0.1, Number(ws[i]) || 1) / totalW)));
      collectLayout(ch, path + '.' + i, { x: rect.x, y: yy, w: rect.w, h: share }, boxes, gutters);
      if (i + 1 < items.length) {
        gutters.push({
          splitPath: path, axis: 'v', index: i,
          rect: { x: rect.x, y: yy + share, w: rect.w, h: GAP },
          parentRect: rect,
        });
      }
      yy += share + GAP;
    });
    return;
  }
  if (node.kind === 'panel') {
    const body = node.body;
    // If panel wraps a split, descend into split children inside panel body; otherwise panel is a single selectable widget box
    if (body && (body.kind === 'split_h' || body.kind === 'split_v')) {
      const pad = 4;
      const inner = { x: rect.x + pad, y: rect.y + HEADER_H + pad, w: Math.max(12, rect.w - pad * 2), h: Math.max(12, rect.h - HEADER_H - pad * 2) };
      collectLayout(body, path + '.b', inner, boxes, gutters);
      return;
    }
    boxes.push({ path, node, rect });
    return;
  }
  boxes.push({ path, node, rect });
}

/** Determine 5-zone dock side (left/right/top/bottom/tab) from cursor position inside a target rect
 * @param {Rect} box @param {number} mx @param {number} my @returns {'left'|'right'|'top'|'bottom'|'tab'} */
function dockZone(box, mx, my) {
  const rx = clamp((mx - box.x) / Math.max(1, box.w), 0, 1);
  const ry = clamp((my - box.y) / Math.max(1, box.h), 0, 1);
  if (rx > 0.28 && rx < 0.72 && ry > 0.28 && ry < 0.72) return 'tab';
  const dL = rx, dR = 1 - rx, dT = ry, dB = 1 - ry;
  const m = Math.min(dL, dR, dT, dB);
  if (m === dL) return 'left';
  if (m === dR) return 'right';
  if (m === dT) return 'top';
  return 'bottom';
}

/** Preview highlight rectangle for a docking side @param {Rect} box @param {string} side @returns {Rect} */
function dockPreviewRect(box, side) {
  if (side === 'left') return { x: box.x, y: box.y, w: Math.round(box.w * 0.45), h: box.h };
  if (side === 'right') return { x: box.x + Math.round(box.w * 0.55), y: box.y, w: Math.round(box.w * 0.45), h: box.h };
  if (side === 'top') return { x: box.x, y: box.y, w: box.w, h: Math.round(box.h * 0.45) };
  if (side === 'bottom') return { x: box.x, y: box.y + Math.round(box.h * 0.55), w: box.w, h: Math.round(box.h * 0.45) };
  return { x: box.x + 6, y: box.y + 6, w: Math.max(16, box.w - 12), h: Math.max(16, box.h - 12) };
}

/** Find hovered drop target among boxes @param {any} B @param {number} mx @param {number} my */
function updateHoverDrop(B, mx, my) {
  const st = B.state;
  st.hoverDrop = null;
  if (!st.drag) return;
  for (let i = st.boxes.length - 1; i >= 0; --i) {
    const b = st.boxes[i];
    if (st.drag.type === 'move' && (b.path === st.drag.srcPath || b.path.startsWith(st.drag.srcPath + '.'))) continue;
    if (mx >= b.rect.x && mx <= b.rect.x + b.rect.w && my >= b.rect.y && my <= b.rect.y + b.rect.h) {
      st.hoverDrop = { path: b.path, side: dockZone(b.rect, mx, my), rect: b.rect };
      return;
    }
  }
}

/** Commit an active drag-and-drop operation @param {any} B */
function commitDrop(B) {
  const st = B.state;
  if (!st.drag) return;
  const drag = st.drag, drop = st.hoverDrop;
  st.drag = null;
  st.hoverDrop = null;
  if (!drop) return;
  if (drag.type === 'palette' && drag.kind) {
    const pal = B.paletteOf(drag.kind);
    B.dockDrop(drop.path, drop.side, pal.make());
  } else if (drag.type === 'move' && drag.srcPath) {
    B.moveNode(drag.srcPath, drop.path, drop.side);
  }
}

/** Draw the Left Draggable Widget Palette @param {any} B @param {Rect} p */
function drawPalette(B, p) {
  const st = B.state;
  const inner = K.Panel(p.x, p.y, p.w, p.h, 'WIDGET PALETTE', { own: 'mB' });
  const ix = inner.x, iy = inner.y, iw = inner.w, ih = inner.h;
  // Category tabs
  const catCols = K.cols(ix, iw, B.CATEGORIES.map(() => '1fr'), 2);
  B.CATEGORIES.forEach((/** @type {{ id: string, label: string }} */ cat, /** @type {number} */ i) => {
    const on = st.cat === cat.id;
    K.button('sb.cat.' + cat.id, catCols[i][0], iy, catCols[i][1], K.H, {
      cmd: 'sdk.builder', args: {}, label: cat.label, icon: null, on,
      col: on ? 'amber' : undefined, ink: on ? 'ink' : undefined, font: 'small',
      click: () => { st.cat = cat.id; },
    });
  });
  const items = B.PALETTE.filter((/** @type {any} */ it) => it.cat === st.cat);
  let yy = iy + K.H + 6;
  const cardH = 38;
  items.forEach((/** @type {any} */ it, /** @type {number} */ idx) => {
    if (yy + cardH > iy + ih - 18) return;
    const hot = K.mouse.x >= ix && K.mouse.x < ix + iw && K.mouse.y >= yy && K.mouse.y < yy + cardH;
    G.bevel(ix, yy, iw, cardH, true, hot ? 'faceHi' : 'face');
    G.fill(ix + 2, yy + 2, 4, cardH - 4, it.color);
    K.elide('sb.pi.t' + idx, ix + 10, yy + 12, iw - 14, it.label, G.look === 'smooth' ? 'white' : 'ink', 'ui');
    K.elide('sb.pi.d' + idx, ix + 10, yy + 27, iw - 14, it.about, 'g6', 'small');
    K.region(ix, yy, iw, cardH, {
      id: 'sb.pi.' + it.kind, cursor: 'hand', cmd: 'sdk.builder.add', args: { kind: it.kind },
      tip: 'Drag onto canvas to split/tab, or click to add ' + it.label,
      down: (mx, my) => {
        st.drag = { type: 'palette', kind: it.kind, label: it.label, x: mx, y: my };
        updateHoverDrop(B, mx, my);
      },
      move: (mx, my) => {
        if (!st.drag) return;
        st.drag.x = mx; st.drag.y = my;
        updateHoverDrop(B, mx, my);
      },
      up: () => {
        const d = /** @type {any} */ (K.drag);
        if (d && d.moved && st.hoverDrop) { commitDrop(B); return; }
        st.drag = null; st.hoverDrop = null;
        if (!d || !d.moved) C.exec('sdk.builder.add', { kind: it.kind });
      },
    });
    yy += cardH + 4;
  });
  // Hint footer
  K.elide('sb.pal.hint', ix, iy + ih - 8, iw, 'DRAG TO CANVAS OR CLICK', 'g6', 'small', 'center');
}

/** Draw the Center Live Canvas + Design Mode Docking Overlays & Split Gutters @param {any} B @param {Rect} cv */
function drawCanvas(B, cv) {
  const st = B.state;
  // 1. LIVE mode: render real interactive V.SDK directly
  if (st.mode === 'live') {
    K.panels.push({ stop: true, at: K.hits.length });
    if (VV.SDK) VV.SDK.renderNode(st.tree, cv, { id: 'builder', pfx: 'sb.live', depth: 0 });
    return;
  }

  const inner = K.Panel(cv.x, cv.y, cv.w, cv.h, st.title + ' · DRAG TO SPLIT OR TAB', { own: 'play' });

  // 2. DESIGN mode: draw real live visual preview (without stealing hits or text lints)
  const h0 = K.hits.length, p0 = K.panels.length;
  const savedTexts = G.texts;
  G.texts = null;
  G.clip(inner.x, inner.y, inner.w, inner.h);
  if (VV.SDK) VV.SDK.renderNode(st.tree, inner, { id: 'builder', pfx: 'sb.prev', depth: 0 });
  G.unclip();
  G.texts = savedTexts;
  K.hits.length = h0;
  K.panels.length = p0;

  // 3. Collect exact widget boxes and split gutters
  st.boxes = [];
  st.gutters = [];
  collectLayout(st.tree, 'r', inner, st.boxes, st.gutters);

  // 4. Interactive box selection + drag-to-move overlays
  st.boxes.forEach((/** @type {{ path: string, node: any, rect: Rect }} */ box, /** @type {number} */ idx) => {
    const sel = st.sel === box.path;
    const br = box.rect;
    const isHover = !st.drag && K.mouse.x >= br.x && K.mouse.x < br.x + br.w && K.mouse.y >= br.y && K.mouse.y < br.y + br.h;
    if (sel) G.frame(br.x, br.y, br.w, br.h, 'amber', 2);
    else if (isHover) G.frame(br.x, br.y, br.w, br.h, 'mB', 1);
    // Top-right type tag pill on selected or hovered box
    if (sel || isHover) {
      const innerNode = box.node.kind === 'panel' && box.node.body ? box.node.body : box.node;
      const tag = B.labelOf(innerNode).slice(0, 12);
      const tw = Math.min(br.w - 8, Math.max(44, Math.ceil(G.tw(tag, 'small')) + 10));
      G.fill(br.x + br.w - tw - 2, br.y + 2, tw, 13, sel ? 'amber' : 'mB');
      K.elide('sb.tag.' + idx, br.x + br.w - tw, br.y + 8.5, tw - 4, tag, sel ? 'black' : 'white', 'small', 'center');
    }
    K.region(br.x, br.y, br.w, br.h, {
      id: 'sb.box.' + idx, cursor: 'hand', cmd: 'sdk.builder', args: {},
      tip: 'Click to inspect ' + B.labelOf(box.node) + ', or drag onto another panel to move/tab',
      down: (mx, my) => {
        st.sel = box.path;
        st.drag = { type: 'move', srcPath: box.path, label: B.labelOf(box.node), x: mx, y: my };
      },
      move: (mx, my) => {
        if (!st.drag) return;
        st.drag.x = mx; st.drag.y = my;
        const d = /** @type {any} */ (K.drag);
        if (d && d.moved) updateHoverDrop(B, mx, my);
      },
      up: () => {
        const d = /** @type {any} */ (K.drag);
        if (d && d.moved && st.hoverDrop) commitDrop(B);
        else { st.drag = null; st.hoverDrop = null; }
      },
    });
  });

  // 5. Draggable split gutters for live weight resizing
  st.gutters.forEach((/** @type {any} */ g, /** @type {number} */ idx) => {
    const gr = g.rect;
    const hot = K.mouse.x >= gr.x - 1 && K.mouse.x <= gr.x + gr.w + 1 && K.mouse.y >= gr.y - 1 && K.mouse.y <= gr.y + gr.h + 1;
    if (hot) G.fill(gr.x, gr.y, gr.w, gr.h, 'amber');
    else G.fill(gr.x + (g.axis === 'h' ? 2 : 0), gr.y + (g.axis === 'v' ? 2 : 0), g.axis === 'h' ? 2 : gr.w, g.axis === 'v' ? 2 : gr.h, 'g4');
    K.region(gr.x, gr.y, Math.max(4, gr.w), Math.max(4, gr.h), {
      id: 'sb.gut.' + idx, cursor: g.axis === 'h' ? 'ew' : 'ns', cmd: 'sdk.builder', args: {},
      tip: 'Drag divider to resize split proportions',
      down: (mx, my) => {
        B.pushUndo();
        const d = /** @type {any} */ (K.drag);
        if (d) { d.gLast = g.axis === 'h' ? mx : my; }
      },
      move: (mx, my) => {
        const d = /** @type {any} */ (K.drag);
        if (!d || d.gLast == null) return;
        const cur = g.axis === 'h' ? mx : my;
        const span = Math.max(40, g.axis === 'h' ? g.parentRect.w : g.parentRect.h);
        const delta = (cur - d.gLast) / span;
        if (Math.abs(delta) >= 0.005) {
          B.resizeSplit(g.splitPath, g.index, delta);
          d.gLast = cur;
        }
      },
    });
  });

  // 6. Active 5-zone docking drop preview + floating drag ghost
  if (st.drag && st.hoverDrop) {
    const pr = dockPreviewRect(st.hoverDrop.rect, st.hoverDrop.side);
    const labelMap = { left: 'SPLIT LEFT', right: 'SPLIT RIGHT', top: 'SPLIT TOP', bottom: 'SPLIT BOTTOM', tab: 'ADD AS TAB', replace: 'REPLACE' };
    const lbl = labelMap[/** @type {keyof typeof labelMap} */ (st.hoverDrop.side)] || 'DROP';
    G.frame(pr.x, pr.y, pr.w, pr.h, 'amber', 2);
    const bw = Math.min(pr.w - 4, Math.max(66, Math.ceil(G.tw(lbl, 'small')) + 14));
    const bx = pr.x + Math.floor((pr.w - bw) / 2), by = pr.y + Math.floor((pr.h - 16) / 2);
    G.fill(bx, by, bw, 16, 'amber');
    K.elide('sb.drop.lbl', bx + 2, by + 8, bw - 4, lbl, 'black', 'small', 'center');
  }
  if (st.drag) {
    const d = /** @type {any} */ (K.drag);
    if (d && d.moved) {
      const gx = clamp(st.drag.x - 42, inner.x, inner.x + inner.w - 86);
      const gy = clamp(st.drag.y - 10, inner.y, inner.y + inner.h - 20);
      G.fill(gx, gy, 84, 18, 'mB');
      G.frame(gx, gy, 84, 18, 'white', 1);
      K.elide('sb.ghost', gx + 4, gy + 9, 76, st.drag.label, 'white', 'small', 'center');
    }
  }
}

/** Draw the Right Auto-Generated Typed Property Inspector @param {any} B @param {Rect} ins */
function drawInspector(B, ins) {
  const st = B.state;
  const node = B.getNode(st.tree, st.sel) || st.tree;
  const isPanel = node && node.kind === 'panel';
  const leaf = isPanel && node.body ? node.body : node;
  const kind = leaf ? String(leaf.kind || 'widget') : 'widget';
  const inner = K.Panel(ins.x, ins.y, ins.w, ins.h, 'TYPED INSPECTOR', { own: 'amber' });
  const ix = inner.x, iw = inner.w, maxY = inner.y + inner.h;
  let yy = inner.y;

  // Type badge
  G.fill(ix, yy, iw, K.H, G.look === 'smooth' ? 'mCard' : 'ink');
  K.elide('sb.ins.kind', ix + 6, yy + (K.H >> 1), iw - 12, kind.toUpperCase().replace(/_/g, ' '), 'amber', 'ui');
  yy += K.ROW + 2;

  // Panel props (title preset + accent color swatches)
  if (isPanel && yy + K.ROW * 2 <= maxY) {
    K.elide('sb.ins.tl', ix, yy + 6, iw, 'PANEL TITLE & COLOR', 'g6', 'small');
    yy += 13;
    const tIdx = Math.max(0, B.TITLE_PRESETS.indexOf(node.title));
    K.button('sb.ins.title', ix, yy, iw, K.H, {
      cmd: 'sdk.builder', args: {}, label: String(node.title || 'PANEL').slice(0, 18), icon: null, font: 'small',
      tip: 'Click to cycle live panel title template tokens',
      click: () => { B.setProp(st.sel, 'title', B.TITLE_PRESETS[(tIdx + 1) % B.TITLE_PRESETS.length]); },
    });
    yy += K.ROW;
    const swCols = K.cols(ix, iw, B.PANEL_COLORS.map(() => '1fr'), 2);
    B.PANEL_COLORS.forEach((/** @type {Colour} */ col, /** @type {number} */ i) => {
      const on = node.color === col;
      G.fill(swCols[i][0], yy, swCols[i][1], 14, col);
      if (on) G.frame(swCols[i][0], yy, swCols[i][1], 14, 'white', 2);
      K.region(swCols[i][0], yy, swCols[i][1], 14, {
        id: 'sb.ins.col' + i, cursor: 'finger', cmd: 'sdk.builder', args: {}, tip: 'Panel accent ' + col,
        click: () => { B.setProp(st.sel, 'color', col); },
      });
    });
    yy += 18;
  }

  // Typed Track binding (TrackRef)
  if (['note_editor', 'synth_face', 'chip_macros', 'rack', 'keyboard'].includes(kind) && yy + K.ROW + 14 <= maxY) {
    const t = clamp(leaf.track | 0, 0, Math.max(0, M.song.tracks.length - 1));
    const tr = M.song.tracks[t] || { name: 'TRACK ' + (t + 1) };
    K.elide('sb.ins.trl', ix, yy + 6, iw, 'TRACK BINDING (TrackRef)', 'g6', 'small');
    yy += 13;
    const tCols = K.cols(ix, iw, [24, '1fr', 24], 3);
    K.button('sb.ins.tp', tCols[0][0], yy, tCols[0][1], K.H, {
      cmd: 'sdk.builder', args: {}, label: '<', icon: null, font: 'small',
      click: () => { B.setProp(st.sel, 'track', (t + M.song.tracks.length - 1) % M.song.tracks.length); },
    });
    K.elide('sb.ins.tn', tCols[1][0], yy + (K.H >> 1), tCols[1][1], (t + 1) + ' ' + tr.name, G.look === 'smooth' ? 'white' : 'ink', 'small', 'center');
    K.button('sb.ins.tnx', tCols[2][0], yy, tCols[2][1], K.H, {
      cmd: 'sdk.builder', args: {}, label: '>', icon: null, font: 'small',
      click: () => { B.setProp(st.sel, 'track', (t + 1) % M.song.tracks.length); },
    });
    yy += K.ROW + 2;
  }

  // Note Editor View Mode (enum)
  if (kind === 'note_editor' && yy + K.ROW + 14 <= maxY) {
    K.elide('sb.ins.vl', ix, yy + 6, iw, 'VIEW MODE', 'g6', 'small');
    yy += 13;
    const views = ['auto', 'roll', 'steps', 'staff'], curV = String(leaf.view || 'auto');
    const vCols = K.cols(ix, iw, views.map(() => '1fr'), 2);
    views.forEach((v, i) => {
      const on = curV === v;
      K.button('sb.ins.v' + i, vCols[i][0], yy, vCols[i][1], K.H, {
        cmd: 'sdk.builder', args: {}, label: v.toUpperCase(), icon: null, on,
        col: on ? 'amber' : undefined, ink: on ? 'ink' : undefined, font: 'small',
        click: () => { B.setProp(st.sel, 'view', v); },
      });
    });
    yy += K.ROW + 2;
  }

  // Keyboard Octave (int)
  if (kind === 'keyboard' && yy + K.ROW + 14 <= maxY) {
    K.elide('sb.ins.ol', ix, yy + 6, iw, 'OCTAVE', 'g6', 'small');
    yy += 13;
    const octs = [2, 3, 4, 5], curO = leaf.oct == null ? 4 : leaf.oct | 0;
    const oCols = K.cols(ix, iw, octs.map(() => '1fr'), 2);
    octs.forEach((o, i) => {
      const on = curO === o;
      K.button('sb.ins.o' + i, oCols[i][0], yy, oCols[i][1], K.H, {
        cmd: 'sdk.builder', args: {}, label: 'OCT ' + o, icon: null, on,
        col: on ? 'amber' : undefined, ink: on ? 'ink' : undefined, font: 'small',
        click: () => { B.setProp(st.sel, 'oct', o); },
      });
    });
    yy += K.ROW + 2;
  }

  // Progression binding (ProgRef)
  if (['fifths', 'chord_lane', 'chord_editor', 'chord_voices'].includes(kind) && yy + K.ROW + 14 <= maxY) {
    const progs = M.song.progs || [], p = clamp(leaf.prog | 0, 0, Math.max(0, progs.length - 1));
    K.elide('sb.ins.pl', ix, yy + 6, iw, 'PROGRESSION (ProgRef)', 'g6', 'small');
    yy += 13;
    K.button('sb.ins.prog', ix, yy, iw, K.H, {
      cmd: 'sdk.builder', args: {}, label: 'PROG ' + (p + 1) + ' (' + ((progs[p] && progs[p].chords.length) || 0) + ' CHORDS)', icon: null, font: 'small',
      click: () => { B.setProp(st.sel, 'prog', (p + 1) % Math.max(1, progs.length)); },
    });
    yy += K.ROW + 2;
  }

  // XY Pad ParamTarget X & Y
  if (kind === 'xy_pad' && yy + K.ROW * 2 + 28 <= maxY) {
    for (const axis of ['x', 'y']) {
      const tgt = leaf[axis] || { track: 1, param: axis === 'x' ? 'cutoff' : 'send' };
      const ti = clamp(tgt.track | 0, 0, Math.max(0, M.song.tracks.length - 1));
      const pIdx = Math.max(0, B.PARAM_KINDS.indexOf(String(tgt.param || 'cutoff').toLowerCase()));
      K.elide('sb.ins.xy' + axis, ix, yy + 6, iw, axis.toUpperCase() + ' AXIS (ParamTarget)', 'g6', 'small');
      yy += 13;
      const xyCols = K.cols(ix, iw, ['1fr', '1fr'], 3);
      K.button('sb.ins.xyt' + axis, xyCols[0][0], yy, xyCols[0][1], K.H, {
        cmd: 'sdk.builder', args: {}, label: 'T' + (ti + 1) + ' ' + ((M.song.tracks[ti] && M.song.tracks[ti].name) || '').slice(0, 5), icon: null, font: 'small',
        click: () => { B.setProp(st.sel, axis + '.track', (ti + 1) % M.song.tracks.length); },
      });
      K.button('sb.ins.xyp' + axis, xyCols[1][0], yy, xyCols[1][1], K.H, {
        cmd: 'sdk.builder', args: {}, label: String(tgt.param || 'cutoff').toUpperCase(), icon: null, col: 'amber', ink: 'ink', on: true, font: 'small',
        click: () => { B.setProp(st.sel, axis + '.param', B.PARAM_KINDS[(pIdx + 1) % B.PARAM_KINDS.length]); },
      });
      yy += K.ROW + 2;
    }
  }

  // Automation Lane ParamTarget
  if (kind === 'auto_lane' && yy + K.ROW + 14 <= maxY) {
    const tgt = leaf.target || { track: 1, param: 'cutoff', label: 'FILTER' };
    const ti = clamp(tgt.track | 0, 0, Math.max(0, M.song.tracks.length - 1));
    const pIdx = Math.max(0, B.PARAM_KINDS.indexOf(String(tgt.param || 'cutoff').toLowerCase()));
    K.elide('sb.ins.autl', ix, yy + 6, iw, 'TARGET (ParamTarget)', 'g6', 'small');
    yy += 13;
    const aCols = K.cols(ix, iw, ['1fr', '1fr'], 3);
    K.button('sb.ins.autt', aCols[0][0], yy, aCols[0][1], K.H, {
      cmd: 'sdk.builder', args: {}, label: 'T' + (ti + 1) + ' ' + ((M.song.tracks[ti] && M.song.tracks[ti].name) || '').slice(0, 5), icon: null, font: 'small',
      click: () => { B.setProp(st.sel, 'target.track', (ti + 1) % M.song.tracks.length); },
    });
    K.button('sb.ins.autp', aCols[1][0], yy, aCols[1][1], K.H, {
      cmd: 'sdk.builder', args: {}, label: String(tgt.param || 'cutoff').toUpperCase(), icon: null, col: 'amber', ink: 'ink', on: true, font: 'small',
      click: () => { B.setProp(st.sel, 'target.param', B.PARAM_KINDS[(pIdx + 1) % B.PARAM_KINDS.length]); },
    });
    yy += K.ROW + 2;
  }

  // Mixer track group
  if (kind === 'mixer' && yy + K.ROW + 14 <= maxY) {
    K.elide('sb.ins.ml', ix, yy + 6, iw, 'TRACK GROUP', 'g6', 'small');
    yy += 13;
    const groups = [{ label: '1-4', t: [0, 1, 2, 3] }, { label: '5-8', t: [4, 5, 6, 7] }, { label: 'ALL', t: [0, 1, 2, 3, 4, 5] }];
    const mCols = K.cols(ix, iw, groups.map(() => '1fr'), 3);
    groups.forEach((g, i) => {
      const on = Array.isArray(leaf.tracks) && leaf.tracks.length === g.t.length && leaf.tracks[0] === g.t[0];
      K.button('sb.ins.mg' + i, mCols[i][0], yy, mCols[i][1], K.H, {
        cmd: 'sdk.builder', args: {}, label: g.label, icon: null, on, col: on ? 'amber' : undefined, ink: on ? 'ink' : undefined, font: 'small',
        click: () => { B.setProp(st.sel, 'tracks', g.t); },
      });
    });
    yy += K.ROW + 2;
  }

  // Action bar command preset adder
  if (kind === 'actions' && yy + K.ROW + 14 <= maxY) {
    K.elide('sb.ins.al', ix, yy + 6, iw, 'ADD COMMAND (S88C)', 'g6', 'small');
    yy += 13;
    const curItems = Array.isArray(leaf.items) ? leaf.items : [];
    const nextCmd = B.ACTION_PRESETS[curItems.length % B.ACTION_PRESETS.length];
    K.button('sb.ins.aadd', ix, yy, iw, K.H, {
      cmd: 'sdk.builder', args: {}, label: '+ ' + nextCmd.label, icon: null, font: 'small',
      click: () => { B.setProp(st.sel, 'items', curItems.concat([B.clone(nextCmd)]).slice(0, 5)); },
    });
    yy += K.ROW + 2;
  }

  // Quick Dock & Structure Controls at bottom of Inspector
  const botH = 13 + K.ROW * 2 + 4;
  if (yy + botH <= maxY) {
    const by = maxY - botH;
    K.elide('sb.ins.sl', ix, by + 6, iw, 'STRUCTURE & DOCK', 'g6', 'small');
    const row1 = K.cols(ix, iw, ['1fr', '1fr'], 3);
    K.button('sb.ins.wrap', row1[0][0], by + 13, row1[0][1], K.H, {
      cmd: 'sdk.builder', args: {}, label: isPanel ? 'UNWRAP' : 'PANEL', icon: null, font: 'small',
      click: () => { if (isPanel) B.unwrapPanel(st.sel); else B.wrapPanel(st.sel); },
    });
    K.button('sb.ins.tab', row1[1][0], by + 13, row1[1][1], K.H, {
      cmd: 'sdk.builder', args: {}, label: '+ TAB', icon: null, font: 'small',
      click: () => { B.dockDrop(st.sel, 'tab', B.paletteOf('xy_pad').make()); },
    });
    const row2 = K.cols(ix, iw, ['1fr', '1fr'], 3);
    K.button('sb.ins.del', row2[0][0], by + 13 + K.ROW, row2[0][1], K.H, {
      cmd: 'sdk.builder.delete', args: {}, label: 'REMOVE', icon: null, col: 'rec', font: 'small',
    });
    K.button('sb.ins.tpl', row2[1][0], by + 13 + K.ROW, row2[1][1], K.H, {
      cmd: 'sdk.builder.template', args: { name: st.title.includes('CHIP') ? 'STAGE' : st.title.includes('STAGE') ? 'HARMONY' : 'CHIP' },
      label: 'TEMPLATE', icon: null, font: 'small',
    });
  }
}

/** Draw the Split-Screen Live Prototyping Playground (SPL Code Left + Live Interactive Studio Right)
 * @param {any} B @param {Rect} body */
function drawCodePlayground(B, body) {
  const st = B.state;
  const cols = K.cols(body.x, body.w, ['46fr', '54fr'], GAP);
  const left = { x: cols[0][0], y: body.y, w: cols[0][1], h: body.h };
  const right = { x: cols[1][0], y: body.y, w: cols[1][1], h: body.h };

  // LEFT: Live SPL Playground Editor + Describe-a-Studio Bar + Auto-Fix + Prompt + Paste + Diagnostics
  const inner = K.Panel(left.x, left.y, left.w, left.h, 'SPL PLAYGROUND · ' + st.title.slice(0, 18), { own: 'amber' });
  const ix = inner.x, iy = inner.y, iw = inner.w, ih = inner.h;

  // Row 0: Natural-language "Describe a Studio" Live Generator Bar
  const genCols = K.cols(ix, iw, ['1fr', 56], 4);
  K.textField('sb.code.idea', genCols[0][0], iy, genCols[0][1], K.H, {
    cmd: 'sdk.builder.generate',
    upper: false,
    allowEmpty: true,
    elide: true,
    max: 140,
    font: 'small',
    placeholder: 'Describe a studio (dub tonnetz, tape, mixer)…',
    tip: 'Describe any studio in plain English — press Enter or GEN to build live SPL',
    get: () => st.idea || '',
    set: (/** @type {string} */ v) => { st.idea = v; C.exec('sdk.builder.generate', { idea: v }); },
  });
  K.button('sb.code.gen', genCols[1][0], iy, genCols[1][1], K.H, {
    cmd: 'sdk.builder.generate', args: {}, label: st.genBusy ? '...' : 'GEN', icon: null, primary: true, font: 'small',
  });

  // Row 1: APPLY / AUTO-FIX / PROMPT / PASTE
  const actY = iy + K.H + 4;
  const actCols = K.cols(ix, iw, ['1fr', '1fr', '1fr', '1fr'], 4);
  const hasIssues = st.codeIssues && st.codeIssues.length > 0;
  K.button('sb.code.apply', actCols[0][0], actY, actCols[0][1], K.H, {
    cmd: 'sdk.builder.codeApply', args: {}, label: 'APPLY', icon: null, primary: true, font: 'small',
  });
  K.button('sb.code.fix', actCols[1][0], actY, actCols[1][1], K.H, {
    cmd: 'sdk.builder.autofix', args: {}, label: hasIssues ? 'FIX (' + st.codeIssues.length + ')' : 'AUTO-FIX', icon: null,
    col: hasIssues ? 'amber' : undefined, ink: hasIssues ? 'ink' : undefined, on: hasIssues, font: 'small',
  });
  K.button('sb.code.prompt', actCols[2][0], actY, actCols[2][1], K.H, {
    cmd: 'sdk.builder.prompt', args: {}, label: 'PROMPT', icon: null, font: 'small',
  });
  K.button('sb.code.paste', actCols[3][0], actY, actCols[3][1], K.H, {
    cmd: 'sdk.builder.paste', args: {}, label: 'PASTE', icon: null, font: 'small',
  });

  // Row 2: Quick Prototype Starter Row
  const starters = ['TONNETZ', 'PENDULUM', 'HARMONY', 'CHIP', 'STAGE'];
  const stCols = K.cols(ix, iw, starters.map(() => '1fr'), 3);
  const row2y = actY + K.H + 4;
  starters.forEach((name, i) => {
    const on = st.title.includes(name);
    K.button('sb.code.st' + i, stCols[i][0], row2y, stCols[i][1], K.H, {
      cmd: 'sdk.builder.template', args: { name }, label: name.slice(0, 7), icon: null, on,
      col: on ? 'mB' : undefined, font: 'small',
    });
  });

  // Multiline SPL code editor
  const edY = row2y + K.H + 5;
  const diagH = 26;
  const edH = Math.max(48, iy + ih - edY - diagH - 4);
  K.textArea('sb.code.ed', ix, edY, iw, edH, {
    cmd: 'sdk.builder.codeApply',
    font: 'small',
    upper: false,
    allowEmpty: true,
    code: { inspect: (/** @type {string} */ v) => window.S88Spl.parse(v) },
    tip: 'Edit SPL studio code — press APPLY or click outside to live-compile',
    get: () => st.codeSrc,
    set: (/** @type {string} */ v) => { st.codeSrc = v; void B.applyCode(v); },
  });

  // Live diagnostics strip
  const dy = edY + edH + 4;
  const smooth = G.look === 'smooth';
  const ok = !st.codeError && !hasIssues;
  const diagBg = ok ? (smooth ? 'mCard' : 'g2') : (st.codeError ? 'rec' : 'amber');
  const diagInk = ok ? 'play' : (st.codeError ? 'white' : 'ink');
  if (smooth) { G.rfill(ix, dy, iw, diagH, 4, diagBg); G.rframe(ix, dy, iw, diagH, 4, ok ? 'play' : diagBg); }
  else { G.fill(ix, dy, iw, diagH, diagBg); G.frame(ix, dy, iw, diagH, ok ? 'play' : 'ink'); }
  const okTag = st.genSource === 'llm' ? 'OK · LLM GENERATED · LIVE SYNCED'
    : st.genSource === 'offline' ? 'OK · GENERATED CARTRIDGE · LIVE SYNCED'
    : 'OK · 0 ERRORS · LIVE PREVIEW SYNCED';
  const msg = st.codeError
    ? 'ERR: ' + st.codeError
    : (hasIssues ? '! ' + st.codeIssues[0].path + ': ' + st.codeIssues[0].message : okTag);
  K.elide('sb.code.diag', ix + 6, dy + (diagH >> 1), iw - 12, msg, diagInk, 'small');

  // RIGHT: Live interactive studio preview
  const livePanel = K.Panel(right.x, right.y, right.w, right.h, 'LIVE PREVIEW · PLAYABLE', { own: 'play' });
  if (VV.SDK && VV.SDK.renderNode) {
    VV.SDK.renderNode(st.tree, { x: livePanel.x, y: livePanel.y, w: livePanel.w, h: livePanel.h }, { id: 'builder-code', pfx: 'sbc' });
  }
}

/** Main HI-RES Studio Builder screen @param {Rect} r */
function drawSdkBuilder(r) {
  const B = AA.sdkBuilder;
  if (!B || !B.state.active) return;
  const st = B.state;
  const c = V.header(r, 'STUDIO BUILDER', 'pDesign', { actions: [
    { id: 'sb.code', cmd: 'sdk.builder.mode', args: { mode: st.mode === 'code' ? 'design' : 'code' }, label: st.mode === 'code' ? 'DESIGN' : 'CODE+LIVE', icon: 'studyCode', primary: st.mode === 'code' },
    { id: 'sb.mode', cmd: 'sdk.builder.mode', args: { mode: st.mode === 'live' ? 'design' : 'live' }, label: st.mode === 'live' ? 'DESIGN' : 'TEST LIVE', icon: st.mode === 'live' ? 'pencil' : 'play', primary: st.mode === 'live' },
    { id: 'sb.spl', cmd: 'sdk.builder.openSpl', label: 'VIEW SPL', icon: 'studyCode' },
    { id: 'sb.save', cmd: 'sdk.builder.save', label: 'SAVE & RUN', icon: 'check', primary: st.mode === 'design' },
    { id: 'sb.leave', cmd: 'sdk.builder.close', label: 'LEAVE', icon: 'left' },
    { id: 'sb.undo', cmd: 'sdk.builder.undo', label: 'UNDO', icon: 'left', more: 'Undo layout edit' },
    { id: 'sb.llm', cmd: 'sdk.builder.llmConfig', label: 'LLM ENDPOINT', icon: 'pSetup', more: 'BYOK / Ollama LLM endpoint status' },
    { id: 'sb.prompt', cmd: 'sdk.builder.prompt', label: 'LLM PROMPT', icon: 'studyCode', more: 'Copy full LLM Prototyping Prompt' },
    { id: 'sb.paste', cmd: 'sdk.builder.paste', label: 'PASTE SPL', icon: 'open', more: 'Paste SPL from LLM & Run Live' },
    { id: 'sb.autofix', cmd: 'sdk.builder.autofix', label: 'AUTO-FIX', icon: 'check', more: 'Auto-fix SDK validation issues' },
    { id: 'sb.spec', cmd: 'sdk.copySpec', label: 'LLM SPEC', icon: 'studyCode', more: 'Copy live LLM SDK Spec' },
    { id: 'sb.link', cmd: 'sdk.shareUrl', label: 'COPY LINK', icon: 'link', more: 'Copy shareable Studio URL' },
    { id: 'sb.floppy', cmd: 'sdk.exportFloppy', label: 'FLOPPY PNG', icon: 'floppy', more: 'Export Studio Floppy PNG' },
    { id: 'sb.valid', cmd: 'sdk.validate', label: 'VALIDATE', icon: 'check', more: 'Validate Studio SDK Tree' },
  ] });
  const body = { x: c.x + 6, y: c.y, w: c.w - 12, h: c.h - 4 };
  if (st.mode === 'live') {
    drawCanvas(B, body);
    return;
  }
  if (st.mode === 'code') {
    drawCodePlayground(B, body);
    return;
  }
  const cols = K.cols(body.x, body.w, [164, '1fr', 204], 6);
  drawPalette(B, { x: cols[0][0], y: body.y, w: cols[0][1], h: body.h });
  drawCanvas(B, { x: cols[1][0], y: body.y, w: cols[1][1], h: body.h });
  drawInspector(B, { x: cols[2][0], y: body.y, w: cols[2][1], h: body.h });
}

VV.drawSdkBuilder = drawSdkBuilder;
})();
