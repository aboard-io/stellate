// 3D Adjust plate: brushed satin anodised aluminium face with dark engraved
// lettering (>= 12:1 contrast), oiled walnut side cheeks, bevelled trim rails,
// gleaming brass corner screws, drop shadow, and thin brass tether to its thing.
// Pure layout engine runs in Node without a browser.
// Defines window.S88HudPanel.
(function (root) {
'use strict';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const MIN_TARGET = 44;
const PAD = 14;
const GAP = 8;
const HEAD_H = 44;
const TAB_H = 44;
const SLIDE_H = 48;
const SWITCH_H = 46;
const GROUP_LABEL_H = 18;

const ALUM_CHASSIS = [0.74, 0.72, 0.67];
const ALUM_TRIM = [0.84, 0.82, 0.78];
const WALNUT_CHEEK = [0.26, 0.135, 0.065];
const BRASS_SCREW = [0.88, 0.65, 0.28];
const FELT_BACK = [0.08, 0.16, 0.11];
const SHADOW_DARK = [0.015, 0.016, 0.020];
const TETHER_COL = [0.86, 0.65, 0.30];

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
    return Choice ? Choice.heightFor(item.marks, colW) : Math.max(MIN_TARGET, 64);
  }
  return Math.max(MIN_TARGET, SLIDE_H);
}

/**
 * Pure layout for a plate on desk or phone.
 * Phone: lower edge up to at most 48% of viewport height with safe bottom margin;
 * Desk: compact floating studio plate beside its thing (never covering it).
 */
function layout(spec, viewport, pageIndex = 0) {
  const vw = Math.max(320, viewport?.w || 1440);
  const vh = Math.max(320, viewport?.h || 900);
  const phone = vw < 700 || vh < 540;
  const landscapePhone = phone && vw >= 640 && vh < 540;
  const pad = landscapePhone ? 6 : PAD;
  const gap = landscapePhone ? 6 : GAP;
  // Reserve safe bottom breathing room on phone so the last row is never clipped by the edge.
  const maxH = phone
    ? Math.min(Math.floor(vh * 0.50), Math.floor((vh - 20) * 0.48))
    : Math.min(540, Math.floor(vh * 0.72));
  const plateW = landscapePhone
    ? Math.min(vw - 16, spec.totalControls > 1 ? 720 : 400)
    : phone
      ? Math.min(vw - 16, 440)
      : Math.min(vw - 48, spec.totalControls > 6 ? 488 : 316);

  // Header buttons: Close (always), Mend (if wears), Preset (if presets exist).
  const headButtons = [];
  let rx = plateW - pad;
  const addHeadBtn = (id, label, command) => {
    const bw = Math.max(MIN_TARGET, id === 'close' ? MIN_TARGET : Math.min(88, Math.max(MIN_TARGET, label.length * 9 + 18)));
    rx -= bw;
    headButtons.push({ id, label, command, x: rx, y: 0, w: bw, h: HEAD_H });
    rx -= 4;
  };
  addHeadBtn('close', 'Close', 'room.adjust');
  if (spec.wears) addHeadBtn('mend', 'Mend', 'room.mend');
  if (spec.presets.length) addHeadBtn('preset', 'Preset', 'room.preset');
  const dragRect = { x: pad, y: 0, w: Math.max(MIN_TARGET, rx - pad), h: HEAD_H };

  const cols = landscapePhone ? (spec.totalControls > 1 ? 2 : 1) : (!phone && spec.totalControls > 6 ? 2 : 1);
  const colW = Math.floor((plateW - pad * 2 - (cols - 1) * gap) / cols);

  const flat = [];
  for (const g of spec.groups) {
    flat.push({ kind: 'group', title: g.title });
    for (const item of g.items) flat.push({ kind: 'item', item });
  }

  const packPages = (bodyMaxH, suppressFirstHeading) => {
    const pages = [];
    let cur = { items: [], headings: [], firstGroup: '', h: 0 };
    let col = 0;
    let colY = new Array(cols).fill(0);
    let lastGroup = '';
    let pendingGroup = null;

    const pushPage = () => {
      cur.h = Math.max(...colY, 0);
      if (cur.items.length || !pages.length) pages.push(cur);
      cur = { items: [], headings: [], firstGroup: '', h: 0 };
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
      const fullW = plateW - pad * 2;
      let useW = colW;
      let spanAll = false;
      let h = itemHeight(it, useW);
      // On short landscape phone, span a wide choice across all columns so its keys sit on 1 row without wrapping past maxH.
      if (cols > 1 && it.type === 'choice' && h > bodyMaxH && itemHeight(it, fullW) <= bodyMaxH) {
        spanAll = true;
        useW = fullW;
        h = itemHeight(it, fullW);
      }
      if (pendingGroup) col = spanAll ? 0 : shortestCol(colY);

      const curColY = spanAll ? Math.max(...colY) : colY[col];
      const isTopOfFreshPage = cur.items.length === 0 && curColY === 0;
      const skipHeading = suppressFirstHeading && isTopOfFreshPage && pendingGroup;
      const headH = (pendingGroup && !skipHeading) ? GROUP_LABEL_H + 2 : 0;
      const need = headH + h;

      if (curColY > 0 && curColY + need > bodyMaxH) {
        const other = spanAll ? -1 : colY.findIndex(y => y + need <= bodyMaxH);
        if (other >= 0) col = other;
        else {
          pushPage();
          col = 0;
          if (!pendingGroup && lastGroup) pendingGroup = lastGroup;
        }
      }
      const startY = spanAll ? Math.max(...colY) : colY[col];
      const nowFreshTop = cur.items.length === 0 && startY === 0;
      if (pendingGroup && !cur.firstGroup) cur.firstGroup = pendingGroup;
      const skipNow = suppressFirstHeading && nowFreshTop && Boolean(pendingGroup);
      let y = startY;
      if (pendingGroup && !skipNow && y + GROUP_LABEL_H + 2 + h <= bodyMaxH) {
        cur.headings.push({
          title: pendingGroup,
          x: pad + (spanAll ? 0 : col * (colW + gap)),
          y,
          w: useW,
          h: GROUP_LABEL_H,
        });
        y += GROUP_LABEL_H + 2;
      }
      pendingGroup = null;
      cur.items.push({
        ...it,
        x: pad + (spanAll ? 0 : col * (colW + gap)),
        y,
        w: useW,
        h,
      });
      const nextY = y + h + gap;
      if (spanAll) colY.fill(nextY);
      else colY[col] = nextY;
    }
    cur.h = Math.max(...colY, 0);
    if (cur.items.length || !pages.length) pages.push(cur);
    return pages;
  };

  const singleLimit = Math.max(MIN_TARGET, maxH - HEAD_H - pad * 2);
  let pages = packPages(singleLimit, false);
  const paged = pages.length > 1;
  if (paged) {
    const pagedLimit = Math.max(MIN_TARGET, maxH - HEAD_H - TAB_H - pad * 2 - gap);
    // Suppress the redundant top heading when the tab already names that group.
    pages = packPages(pagedLimit, true);
  }

  const bodyTop = HEAD_H + pad + (paged ? TAB_H + gap : 0);
  const placedPages = pages.map(p => ({
    firstGroup: p.firstGroup,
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
        const label = placedPages[i].firstGroup || placedPages[i].headings[0]?.title || ('Page ' + (i + 1));
        tabs.push({
          index: i,
          active: i === page,
          label: n <= 4 ? label : String(i + 1),
          x: pad + i * (tw + gap),
          y: HEAD_H + pad,
          w: tw,
          h: TAB_H,
        });
      }
    } else {
      const btnW = Math.max(MIN_TARGET, Math.min(72, Math.floor((availW - gap * 2) * 0.24)));
      const midW = Math.max(MIN_TARGET, availW - btnW * 2 - gap * 2);
      const curTitle = placedPages[page].firstGroup || 'Controls';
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
    hasChoices: active.items.some(it => it.type === 'choice'),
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

/** Paint the brushed satin aluminium face in 1:1 logical pixels (dark engraved ink >= 12:1 contrast). */
function paintFace(ctx, w, h, pal, spec, lay, uiState = {}) {
  const L = root.S88HudLabel;

  // Warm brushed anodised aluminium plate face with subtle top-to-bottom light gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#e5e0d7');
  grad.addColorStop(0.5, pal.plateBg);
  grad.addColorStop(1, '#cdc7bc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Fine horizontal brushed-aluminium grain lines
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  for (let y = 3; y < h; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Subtle recessed inner bevel border
  ctx.strokeStyle = 'rgba(20,22,26,0.16)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  // Header divider rule
  ctx.strokeStyle = pal.plateRule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(10, HEAD_H);
  ctx.lineTo(w - 10, HEAD_H);
  ctx.stroke();

  // Title (dark engraved ink)
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = pal.plateInk;
  ctx.font = `700 16px ${L.FONT_FAMILY}`;
  L.fitText(ctx, spec.title, lay.dragRect.x + 6, HEAD_H * 0.52, lay.dragRect.w - 12);

  // Header buttons
  for (const b of lay.headButtons) {
    const bx = b.x, by = b.y + 6, bw = b.w, bh = b.h - 12;
    ctx.fillStyle = b.id === 'close' ? 'rgba(20,22,26,0.12)' : 'rgba(23,75,166,0.14)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = 'rgba(20,22,26,0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    ctx.fillStyle = uiState.focusId === 'head:' + b.id ? pal.plateBlue : pal.plateInk;
    ctx.font = `700 ${b.id === 'close' ? 16 : 12}px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'center';
    L.fitText(ctx, b.id === 'close' ? '×' : b.label, bx + bw * 0.5, by + bh * 0.52, bw - 6);
  }

  // Page tabs
  for (const t of lay.tabs) {
    const on = t.active ?? (t.index === lay.page);
    const tx = t.x, ty = t.y + 4, tw = t.w, th = t.h - 8;
    ctx.fillStyle = on ? '#22252b' : 'rgba(20,22,26,0.08)';
    ctx.fillRect(tx, ty, tw, th);
    if (on) {
      ctx.fillStyle = pal.orange;
      ctx.fillRect(tx, ty + th - 3, tw, 3);
    } else {
      ctx.strokeStyle = 'rgba(20,22,26,0.18)';
      ctx.lineWidth = 1;
      ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, th - 1);
    }
    ctx.fillStyle = on ? pal.keyOnInk : pal.plateInk;
    ctx.font = `700 12px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'center';
    L.fitText(ctx, t.label, tx + tw * 0.5, ty + th * 0.5, tw - 8);
  }

  // Group headings (never repeated if the tab already carries it)
  for (const hd of lay.headings) {
    ctx.textAlign = 'left';
    ctx.fillStyle = pal.plateMuted;
    ctx.font = `700 11px ${L.FONT_FAMILY}`;
    L.fitText(ctx, String(hd.title || '').toUpperCase(), hd.x + 8, hd.y + hd.h * 0.55, hd.w - 16);
  }

  // Control labels & live values on the aluminium plate face
  const Slide = root.S88HudSlide;
  const Switch = root.S88HudSwitch;
  const Choice = root.S88HudChoice;
  for (const it of lay.items) {
    const active = uiState.dragId === it.id;
    const focused = uiState.focusId === it.id;
    if (it.type === 'slide' && Slide) {
      Slide.paintLabel(ctx, it, pal, { name: it.name, shown: it.shown, active, focused });
    } else if (it.type === 'switch' && Switch) {
      Switch.paintLabel(ctx, it, pal, { name: it.name, on: it.value > 0, focused });
    } else if (it.type === 'choice' && Choice) {
      Choice.paintLabel(ctx, it, pal, { name: it.name, focused });
    }
  }
}

/** Paint choice key captions onto the transparent front overlay drawn IN FRONT of 3D key tops. */
function paintKeyOverlay(ctx, _w, _h, pal, lay) {
  const Choice = root.S88HudChoice;
  if (!Choice) return;
  for (const it of lay.items) {
    if (it.type === 'choice') Choice.paintKeyCaps(ctx, it, it.marks, pal, { value: it.value });
  }
}

/** Emit the lit 3D studio hardware plate (brushed aluminium, walnut cheeks, brass screws, shadow, controls). */
function emit3d(emit, lay, scale, faceTex, keyTex, uiState = {}) {
  const pw = lay.w * scale;
  const ph = lay.h * scale;
  const thick = 0.85;
  const cheek = 10 * scale;
  const trim = 4 * scale;

  // Soft dark drop shadow behind the plate
  emit('box', 'dark', SHADOW_DARK, {
    x: 0.35, y: -0.45, z: -thick - 0.55, size: [pw + cheek * 2.2, ph + trim * 2.2, 0.14],
  }, 0);

  // Main brushed anodised aluminium chassis & dark green felt backing
  emit('box', 'aluminium', ALUM_CHASSIS, { x: 0, y: 0, z: -thick * 0.5 - 0.04, size: [pw, ph, thick] }, 0);
  emit('box', 'damperFelt', FELT_BACK, { x: 0, y: 0, z: -thick - 0.12, size: [pw - 0.4, ph - 0.4, 0.12] }, 0);

  // Bevelled top & bottom brushed aluminium trim rails
  for (const s of [-1, 1]) {
    emit('box', 'aluminium', ALUM_TRIM, {
      x: 0, y: s * (ph * 0.5 + trim * 0.45), z: -thick * 0.36, size: [pw + cheek * 0.4, trim, thick + 0.18],
    }, 0);
  }

  // Oiled walnut side cheeks (clearly visible when the plate turns slightly toward the viewer)
  for (const s of [-1, 1]) {
    emit('box', 'walnut', WALNUT_CHEEK, {
      x: s * (pw * 0.5 + cheek * 0.48), y: 0, z: -thick * 0.34, size: [cheek, ph + trim * 2.2, thick + 0.36],
    }, 0);
  }

  // Four gleaming brass corner screws
  const screwR = 5.5 * scale;
  const sx = pw * 0.5 - 10 * scale;
  const sy = ph * 0.5 - 10 * scale;
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    emit('nut', 'brass', BRASS_SCREW, { x: a * sx, y: b * sy, z: 0.10, size: [screwR, screwR, 0.16] }, 0);
  }

  // Lit printed brushed-aluminium face (PRINT = 100 with glow = 0 -> shaded by the warm studio lamp!)
  if (faceTex) {
    emit('quad', 'print', [1, 1, 1], { x: 0, y: 0, z: 0.02, size: [pw, ph, 1] }, 0, faceTex);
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

  // Crisp key-cap captions rendered IN FRONT of 3D choice keys so keys are never blank!
  if (keyTex && lay.hasChoices) {
    const kz = (Choice?.KEY_FRONT_Z || 0.46) + 0.03;
    emit('quad', 'printAlpha', [1, 1, 1], { x: 0, y: 0, z: kz, size: [pw, ph, 1] }, 1.0, keyTex);
  }
}

root.S88HudPanel = {
  MIN_TARGET, HEAD_H, TAB_H, TETHER_COL,
  specFor, layout, hit, paintFace, paintKeyOverlay, emit3d,
};
})(typeof window !== 'undefined' ? window : globalThis);
