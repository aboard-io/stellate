// 3D Adjust plate: real studio material (anodised aluminium, walnut cheeks,
// brass corner screws, felt backing), standing beside a thing and tied by a
// thin brass line. Pure layout engine runs in Node without a browser.
// Defines window.S88HudPanel.
(function (root) {
'use strict';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const MIN_TARGET = 44;
const PAD = 10;
const GAP = 8;
const HEAD_H = 44;
const TAB_H = 44;
const SLIDE_H = 48;
const SWITCH_H = 46;
const GROUP_LABEL_H = 18;

const ALUM_FACE = [0.22, 0.23, 0.25];
const WALNUT_CHEEK = [0.20, 0.10, 0.052];
const BRASS_SCREW = [0.80, 0.565, 0.235];
const FELT_BACK = [0.07, 0.11, 0.09];
const TETHER_COL = [0.76, 0.56, 0.28];

/** Build a complete plate specification from a thing's `thing.spl` definition. */
function specFor(kindDef, thingState, T) {
  const k = kindDef;
  const val = id => (T?.value ? T.value(thingState, id) : (thingState?.set?.[id] ?? k.dials.find(d => d.id === id)?.rest ?? 0));
  const fmt = (d, v) => (T?.shown ? T.shown(d, v) : String(Math.round(v)));
  const rawGroups = k.groups?.length ? k.groups : (k.dials.length ? [[k.title, k.dials.map(d => d.id)]] : []);
  const dialById = new Map(k.dials.map(d => [d.id, d]));
  const seen = new Set();

  const groups = [];
  for (const [title, ids] of rawGroups) {
    const items = [];
    for (const id of ids) {
      const d = dialById.get(id);
      if (!d || seen.has(id)) continue;
      seen.add(id);
      items.push(controlOf(d, val(d.id), fmt));
    }
    if (items.length) groups.push({ title: title || k.title, items });
  }
  // Never drop a dial that was left out of groups.
  const extra = [];
  for (const d of k.dials) {
    if (seen.has(d.id)) continue;
    seen.add(d.id);
    extra.push(controlOf(d, val(d.id), fmt));
  }
  if (extra.length) groups.push({ title: k.title, items: extra });

  return {
    slot: thingState?.slot ?? 0,
    kind: k.id,
    title: T?.called && thingState?._table ? T.called(thingState._table, thingState) : k.title,
    about: k.about || '',
    main: k.main || '',
    wears: Boolean(k.wears),
    presets: (k.presets || []).map(p => ({ name: p[0], label: p[2] || p[0] })),
    groups,
    totalControls: seen.size,
  };
}

function controlOf(d, value, fmt) {
  const type = d.curve === 'switch' ? 'switch' : (d.marks && d.marks.length <= 6 ? 'choice' : 'slide');
  return {
    id: d.id,
    name: d.name,
    type,
    value,
    def: d.rest,
    min: 0,
    max: 100,
    unit: d.unit || '',
    hint: d.hint || '',
    marks: d.marks || null,
    shown: fmt(d, value),
    command: 'room.set',
  };
}

/** Measure one control's required height at column width `colW`. */
function itemHeight(item, colW) {
  const Choice = root.S88HudChoice;
  if (item.type === 'switch') return Math.max(MIN_TARGET, SWITCH_H);
  if (item.type === 'choice') {
    return Choice ? Choice.heightFor(item.marks.length, colW) : Math.max(MIN_TARGET, 64);
  }
  return Math.max(MIN_TARGET, SLIDE_H);
}

/**
 * Pure layout for a plate on desk or phone.
 * Phone: lower edge up to at most 50% of viewport height; paged by group/chunk
 * so every interactive control is >= 44 px and never overlaps.
 * Desk: compact floating plate beside the thing (1 or 2 columns, paged if tall).
 */
function layout(spec, viewport, pageIndex = 0) {
  const vw = Math.max(320, viewport?.w || 1440);
  const vh = Math.max(320, viewport?.h || 900);
  const phone = vw < 700 || vh < 540;
  const landscapePhone = phone && vw >= 640 && vh < 540;
  const pad = landscapePhone ? 6 : PAD;
  const gap = landscapePhone ? 6 : GAP;
  const maxH = phone ? Math.floor(vh * 0.50) : Math.min(540, Math.floor(vh * 0.72));
  const plateW = landscapePhone
    ? Math.min(vw - 16, spec.totalControls > 1 ? 680 : 380)
    : phone
      ? Math.min(vw - 16, 440)
      : Math.min(vw - 48, spec.totalControls > 6 ? 480 : 300);

  // Header buttons: Close (always), Mend (if wears), Preset (if presets exist).
  const headButtons = [];
  let rx = plateW - pad;
  const addHeadBtn = (id, label, command) => {
    const bw = Math.max(MIN_TARGET, id === 'close' ? MIN_TARGET : Math.min(92, Math.max(MIN_TARGET, label.length * 9 + 18)));
    rx -= bw;
    headButtons.push({ id, label, command, x: rx, y: 0, w: bw, h: HEAD_H });
    rx -= 4;
  };
  addHeadBtn('close', 'Close', 'room.adjust');
  if (spec.wears) addHeadBtn('mend', 'Mend', 'room.mend');
  if (spec.presets.length) addHeadBtn('preset', 'Preset', 'room.preset');
  const dragRect = { x: pad, y: 0, w: Math.max(MIN_TARGET, rx - pad), h: HEAD_H };

  // Flatten groups into labelled entries and split cleanly across pages so no
  // control ever overflows `maxH` or shrinks below 44 px.
  const cols = landscapePhone ? (spec.totalControls > 1 ? 2 : 1) : (!phone && spec.totalControls > 6 ? 2 : 1);
  const colW = Math.floor((plateW - pad * 2 - (cols - 1) * gap) / cols);

  const flat = [];
  for (const g of spec.groups) {
    flat.push({ kind: 'group', title: g.title });
    for (const item of g.items) flat.push({ kind: 'item', item });
  }

  // First try single page without tabs; if it exceeds maxH, reserve tab bar height.
  const packPages = (bodyMaxH) => {
    const pages = [];
    let cur = { items: [], headings: [], h: 0 };
    let col = 0;
    let colY = new Array(cols).fill(0);
    let lastGroup = '';
    let pendingGroup = null;

    const pushPage = () => {
      cur.h = Math.max(...colY, 0);
      if (cur.items.length || !pages.length) pages.push(cur);
      cur = { items: [], headings: [], h: 0 };
      col = 0;
      colY = new Array(cols).fill(0);
    };

    for (const entry of flat) {
      if (entry.kind === 'group') {
        lastGroup = entry.title;
        pendingGroup = entry.title;
        continue;
      }
      const it = entry.item;
      const h = itemHeight(it, colW);
      const headH = pendingGroup ? GROUP_LABEL_H + 2 : 0;
      const need = headH + h;
      if (pendingGroup) col = shortestCol(colY);

      if (colY[col] > 0 && colY[col] + need > bodyMaxH) {
        const other = colY.findIndex(y => y + need <= bodyMaxH);
        if (other >= 0) col = other;
        else {
          pushPage();
          if (!pendingGroup && lastGroup) pendingGroup = lastGroup;
        }
      }
      if (pendingGroup && colY[col] + GROUP_LABEL_H + 2 + h <= bodyMaxH) {
        cur.headings.push({
          title: pendingGroup,
          x: pad + col * (colW + gap),
          y: colY[col],
          w: colW,
          h: GROUP_LABEL_H,
        });
        colY[col] += GROUP_LABEL_H + 2;
      }
      pendingGroup = null;
      cur.items.push({
        ...it,
        x: pad + col * (colW + gap),
        y: colY[col],
        w: colW,
        h,
      });
      colY[col] += h + gap;
    }
    cur.h = Math.max(...colY, 0);
    if (cur.items.length || !pages.length) pages.push(cur);
    return pages;
  };

  const singleLimit = Math.max(MIN_TARGET, maxH - HEAD_H - pad * 2);
  let pages = packPages(singleLimit);
  let paged = pages.length > 1;
  if (paged) {
    const pagedLimit = Math.max(MIN_TARGET, maxH - HEAD_H - TAB_H - pad * 2 - gap);
    pages = packPages(pagedLimit);
  }

  // Offset every page's items & headings beneath header (and tabs if paged).
  const bodyTop = HEAD_H + pad + (paged ? TAB_H + gap : 0);
  const placedPages = pages.map(p => ({
    headings: p.headings.map(hd => ({ ...hd, y: hd.y + bodyTop })),
    items: p.items.map(it => ({ ...it, y: it.y + bodyTop })),
    height: Math.min(maxH, Math.max(HEAD_H + pad * 2 + MIN_TARGET, bodyTop + p.h + pad)),
  }));

  const page = clamp(pageIndex | 0, 0, placedPages.length - 1);
  const tabs = [];
  if (paged) {
    const n = placedPages.length;
    const availW = plateW - pad * 2;
    const fitsAll = n * MIN_TARGET + (n - 1) * gap <= availW;
    if (fitsAll) {
      const tw = Math.floor((availW - (n - 1) * gap) / n);
      for (let i = 0; i < n; ++i) {
        const firstHead = placedPages[i].headings[0]?.title || ('Page ' + (i + 1));
        tabs.push({
          index: i,
          active: i === page,
          label: n <= 4 ? firstHead : String(i + 1),
          x: pad + i * (tw + gap),
          y: HEAD_H + pad,
          w: tw,
          h: TAB_H,
        });
      }
    } else {
      // Compact 3-button stepper bar so tabs never shrink below 44 px or overflow plateW.
      const btnW = Math.max(MIN_TARGET, Math.min(72, Math.floor((availW - gap * 2) * 0.24)));
      const midW = Math.max(MIN_TARGET, availW - btnW * 2 - gap * 2);
      const curTitle = placedPages[page].headings[0]?.title || 'Controls';
      tabs.push(
        { index: Math.max(0, page - 1), active: false, label: '‹ Prev', x: pad, y: HEAD_H + pad, w: btnW, h: TAB_H },
        { index: page, active: true, label: `${curTitle} (${page + 1}/${n})`, x: pad + btnW + gap, y: HEAD_H + pad, w: midW, h: TAB_H },
        { index: Math.min(n - 1, page + 1), active: false, label: 'Next ›', x: pad + btnW + gap + midW + gap, y: HEAD_H + pad, w: btnW, h: TAB_H },
      );
    }
  }

  const active = placedPages[page];
  const plateH = paged ? Math.min(maxH, Math.max(...placedPages.map(p => p.height))) : active.height;

  return {
    phone,
    w: plateW,
    h: plateH,
    maxH,
    page,
    pageCount: placedPages.length,
    pages: placedPages,
    dragRect,
    headButtons,
    tabs,
    headings: active.headings,
    items: active.items,
  };
}

function shortestCol(ys) {
  let best = 0;
  for (let i = 1; i < ys.length; ++i) if (ys[i] < ys[best]) best = i;
  return best;
}

/** Hit-test local plate coordinates (u, v) against header, tabs, and controls. */
function hit(lay, u, v) {
  if (u < 0 || v < 0 || u > lay.w || v > lay.h) return null;
  for (const b of lay.headButtons) {
    if (u >= b.x && u <= b.x + b.w && v >= b.y && v <= b.y + b.h) {
      return { kind: 'head', id: b.id, button: b };
    }
  }
  if (u >= lay.dragRect.x && u <= lay.dragRect.x + lay.dragRect.w && v >= lay.dragRect.y && v <= lay.dragRect.y + lay.dragRect.h) {
    return { kind: 'drag' };
  }
  for (const t of lay.tabs) {
    if (u >= t.x && u <= t.x + t.w && v >= t.y && v <= t.y + t.h) {
      return { kind: 'tab', index: t.index };
    }
  }
  const Choice = root.S88HudChoice;
  for (const it of lay.items) {
    if (u >= it.x && u <= it.x + it.w && v >= it.y && v <= it.y + it.h) {
      if (it.type === 'choice' && Choice) {
        const idx = Choice.hit(it, it.marks, u, v);
        if (idx >= 0) return { kind: 'control', item: it, choiceIndex: idx };
      }
      return { kind: 'control', item: it, choiceIndex: -1 };
    }
  }
  return { kind: 'plate' };
}

/** Paint the crisp 2D face texture for a plate (title, group headings, control labels & values). */
function paintFace(ctx, w, h, pal, spec, lay, uiState = {}) {
  const L = root.S88HudLabel;
  const sx = w / lay.w;
  const sy = h / lay.h;

  // Satin anodised aluminium dark surface tint
  ctx.fillStyle = pal.plateBg;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal brushed-metal hairline
  ctx.strokeStyle = pal.rule;
  ctx.lineWidth = Math.max(1, sy);
  ctx.beginPath();
  ctx.moveTo(PAD * sx, HEAD_H * sy);
  ctx.lineTo((lay.w - PAD) * sx, HEAD_H * sy);
  ctx.stroke();

  // Title
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = pal.ink;
  ctx.font = `700 ${Math.round(16 * sy)}px ${L.FONT_FAMILY}`;
  L.fitText(ctx, spec.title, (PAD + 4) * sx, HEAD_H * 0.52 * sy, (lay.dragRect.w - 8) * sx);

  // Header buttons
  for (const b of lay.headButtons) {
    const bx = b.x * sx, by = (b.y + 6) * sy, bw = b.w * sx, bh = (b.h - 12) * sy;
    ctx.fillStyle = b.id === 'close' ? 'rgba(255,255,255,0.08)' : 'rgba(90,148,235,0.18)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = uiState.focusId === 'head:' + b.id ? pal.blue : pal.ink;
    ctx.font = `700 ${Math.round(12 * sy)}px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'center';
    L.fitText(ctx, b.id === 'close' ? '×' : b.label, bx + bw * 0.5, by + bh * 0.52, bw - 6 * sx);
  }

  // Page tabs
  for (const t of lay.tabs) {
    const on = t.active ?? (t.index === lay.page);
    const tx = t.x * sx, ty = (t.y + 4) * sy, tw = t.w * sx, th = (t.h - 8) * sy;
    ctx.fillStyle = on ? 'rgba(242,139,48,0.22)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(tx, ty, tw, th);
    if (on) {
      ctx.fillStyle = pal.orange;
      ctx.fillRect(tx, ty + th - 3 * sy, tw, 3 * sy);
    }
    ctx.fillStyle = on ? pal.ink : pal.muted;
    ctx.font = `600 ${Math.round(12 * sy)}px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'center';
    L.fitText(ctx, t.label, tx + tw * 0.5, ty + th * 0.5, tw - 8 * sx);
  }

  // Group headings
  for (const hd of lay.headings) {
    ctx.textAlign = 'left';
    ctx.fillStyle = pal.muted;
    ctx.font = `700 ${Math.round(11 * sy)}px ${L.FONT_FAMILY}`;
    L.fitText(ctx, String(hd.title || '').toUpperCase(), (hd.x + 4) * sx, (hd.y + hd.h * 0.55) * sy, hd.w * sx - 8 * sx);
  }

  // Control labels & live values
  const Slide = root.S88HudSlide;
  const Switch = root.S88HudSwitch;
  const Choice = root.S88HudChoice;
  for (const it of lay.items) {
    const active = uiState.dragId === it.id;
    const focused = uiState.focusId === it.id;
    if (it.type === 'slide' && Slide) {
      Slide.paintLabel(ctx, it, sx, sy, pal, { name: it.name, shown: it.shown, active, focused });
    } else if (it.type === 'switch' && Switch) {
      Switch.paintLabel(ctx, it, sx, sy, pal, { name: it.name, on: it.value > 0, focused });
    } else if (it.type === 'choice' && Choice) {
      Choice.paintLabel(ctx, it, it.marks, sx, sy, pal, { name: it.name, value: it.value, focused });
    }
  }
}

/** Emit the 3D studio hardware plate (aluminium body, walnut cheeks, brass screws, felt back, controls). */
function emit3d(emit, lay, scale, faceTex, uiState = {}) {
  const pw = lay.w * scale;
  const ph = lay.h * scale;
  const thick = 0.72;
  const cheek = 0.52;

  // Main anodised aluminium chassis & dark felt backing
  emit('box', 'aluminium', ALUM_FACE, { x: 0, y: 0, z: -thick * 0.5, size: [pw, ph, thick] }, 0);
  emit('box', 'damperFelt', FELT_BACK, { x: 0, y: 0, z: -thick - 0.08, size: [pw - 0.4, ph - 0.4, 0.16] }, 0);

  // Walnut side cheeks
  for (const s of [-1, 1]) {
    emit('box', 'walnut', WALNUT_CHEEK, {
      x: s * (pw * 0.5 + cheek * 0.48), y: 0, z: -thick * 0.42, size: [cheek, ph + 0.32, thick + 0.28],
    }, 0);
  }

  // Four corner brass screws
  const sx = pw * 0.5 - 0.55;
  const sy = ph * 0.5 - 0.55;
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    emit('nut', 'brass', BRASS_SCREW, { x: a * sx, y: b * sy, z: 0.08, size: [0.22, 0.22, 0.14] }, 0);
  }

  // Printed crisp typography face (PRINT = 100)
  if (faceTex) {
    emit('quad', 'print', [1, 1, 1], { x: 0, y: 0, z: 0.02, size: [pw, ph, 1] }, 0.35, faceTex);
  }

  // 3D hardware controls mounted on the plate
  const Slide = root.S88HudSlide;
  const Switch = root.S88HudSwitch;
  const Choice = root.S88HudChoice;
  for (const it of lay.items) {
    const hover = uiState.hoverId === it.id;
    const active = uiState.dragId === it.id;
    if (it.type === 'slide' && Slide) {
      Slide.emit3d(emit, it, lay.w, lay.h, scale, {
        value: it.value, def: it.def, hover, active, sound: uiState.soundId === it.id,
      });
    } else if (it.type === 'switch' && Switch) {
      const pos = uiState.spring?.('sw:' + it.id, it.value > 0 ? 1 : 0) ?? (it.value > 0 ? 1 : 0);
      Switch.emit3d(emit, it, lay.w, lay.h, scale, { on: it.value > 0, pos, hover });
    } else if (it.type === 'choice' && Choice) {
      Choice.emit3d(emit, it, it.marks, lay.w, lay.h, scale, {
        value: it.value,
        hoverIndex: uiState.hoverId === it.id ? uiState.hoverChoice : -1,
        focusIndex: uiState.focusId === it.id ? uiState.focusChoice : -1,
        pressAt: i => uiState.spring?.('ch:' + it.id + ':' + i, Choice.activeIndex(it.marks, it.value) === i ? 1 : 0) ?? 0,
      });
    }
  }
}

root.S88HudPanel = {
  MIN_TARGET, HEAD_H, TAB_H, TETHER_COL,
  specFor, layout, hit, paintFace, emit3d,
};
})(typeof window !== 'undefined' ? window : globalThis);
