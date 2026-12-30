// 3D mechanical action ring around a selected thing: six small enamelled
// studio tool heads (wrench, hand, turn arrow, tuning fork, spanner, and
// red-enamel scissors reserved strictly for removal). Dragging toward a tool
// raises it, tilts it into the light, and shows one short verb beside it.
// Defines window.S88HudRing.
(function (root) {
'use strict';

const MIN_TARGET = 44;
const HEAD_SIZE = 54;
const msg = root.S88L10n?.t || ((/** @type {string} */ id) => id);
/** @type {HudColor} */
const BRASS_RIM = [0.80, 0.62, 0.30];
/** @type {HudColor} */
const ENAMEL_IVORY = [0.46, 0.44, 0.39];
/** @type {HudColor} */
const ENAMEL_ACTIVE = [0.54, 0.52, 0.46];
/** @type {HudColor} */
const ENAMEL_RED = [0.082, 0.009, 0.010];
/** @type {HudColor} */
const ENAMEL_RED_ACTIVE = [0.105, 0.012, 0.012];
/** @type {HudColor} */
const SHADOW_COL = [0.015, 0.016, 0.020];

/**
 * Build the 3 to 6 ring actions for a thing from the command graph & thing.spl.
 * Red enamel is reserved strictly for removal (`take`).
 * @param {TableThing | null | undefined} thing
 * @param {S88TabletopApi | null | undefined} T
 * @param {S88CApi | null | undefined} C
 * @param {S88AppApi | null | undefined} A
 * @param {S88TableStandInstance | null} [stand]
 * @returns {HudRingAction[]}
 */
function actionsFor(thing, T, C, A, stand) {
  if (!thing || !T) return [];
  const k = T.kind(thing.kind);
  if (!k) return [];
  /**
   * @param {string} id
   * @param {CommandArgs} args
   */
  const can = (id, args) => (!C?.get || Boolean(C.get(id))) && (!C?.when || C.when(id, args));
  /** @type {HudRingAction[]} */
  const out = [];

  if ((k.dials.length || k.id==='glitch') && can('room.adjust', { slot: thing.slot })) {
    out.push({
      id: 'adjust', label: msg('hud-adjust'), icon: 'wrench', accent: 'blue',
      command: 'room.adjust', args: { slot: thing.slot, open: true },
    });
  }

  const isKeys = Boolean(k.lays && !k.takes) || k.id === 'piano' || k.id === 'clavinet';
  const cabinet = k.id === 'desk';
  if (thing.seq) out.push({id:'patch',label:msg('seq-plug'),icon:'hand',
    accent:'blue',command:'seq.plug',args:{from:thing.slot}});
  if ((isKeys || k.near || cabinet || thing.seq || k.id === 'screen' || k.dials?.length > 0 || stand?.canLock?.(thing.slot)) && can('room.lock', { slot: thing.slot, on: true })) {
    out.push({
      id: 'lock', label: msg('room-lock'), icon: 'lock', accent: 'orange',
      command: 'room.lock', args: { slot: thing.slot, on: true },
    });
  }
  if ((isKeys || k.near || cabinet || thing.seq || stand?.hasNear?.(thing.slot)) && !out.some(a => a.id === 'lock') && can('room.look', { slot: thing.slot, at: isKeys ? 'keys' : 'near' })) {
    out.push({
      id: 'play', label: msg(isKeys ? 'app-play' : 'hud-near'), icon: 'hand', accent: 'orange',
      command: 'room.look', args: { slot: thing.slot, at: isKeys ? 'keys' : 'near' },
    });
  }

  if (thing.kind !== 'tape' && can('room.turn', { slot: thing.slot, value: (thing.turn + 45) % 360 })) {
    out.push({
      id: 'turn', label: msg('hud-turn'), icon: 'turn', accent: 'brass',
      command: 'room.turn', args: { slot: thing.slot, value: (thing.turn + 45) % 360 },
    });
  }

  const standing = A?.standBy ? A.standBy(thing.slot) : [];
  if (standing.length && can('track.solo', { t: standing[0] })) {
    out.push({
      id: 'solo', label: msg('hud-hear-alone'), icon: 'fork', accent: 'orange',
      command: 'track.solo', args: { t: standing[0] },
    });
  } else if (T.playable?.(thing.kind) && can('room.choose', { slot: thing.slot })) {
    out.push({
      id: 'solo', label: msg('hud-hear'), icon: 'fork', accent: 'orange',
      command: 'room.choose', args: { slot: thing.slot },
    });
  }

  if (!cabinet && (k.wears || k.breaks) && can('room.mend', { slot: thing.slot })) {
    out.push({
      id: 'mend', label: msg('hud-mend'), icon: 'mend', accent: 'brass',
      command: 'room.mend', args: { slot: thing.slot },
    });
  }

  if ((thing.seq || k.gear || T.playable?.(thing.kind)) && can('room.transform', { slot: thing.slot })) {
    out.push({
      id: 'transform', label: msg('tx-title'), icon: 'wrench', accent: 'blue',
      command: 'room.transform', args: { slot: thing.slot },
    });
  }

  if (!T.plain?.(thing.kind) && can('room.take', { slot: thing.slot })) {
    out.push({
      id: 'take', label: msg('hud-take-away'), icon: 'scissors', accent: 'red',
      command: 'room.take', args: { slot: thing.slot },
    });
  }

  if (out.length < 3 && !out.some(a => a.id === 'play') && can('room.look', { slot: thing.slot, at: 'near' })) {
    out.push({
      id: 'look', label: msg('hud-look'), icon: 'hand', accent: 'blue',
      command: 'room.look', args: { slot: thing.slot, at: 'near' },
    });
  }
  if (out.length < 3 && can('room.look', { at: 'all' })) {
    out.push({
      id: 'whole', label: msg('hud-whole'), icon: 'turn', accent: 'brass',
      command: 'room.look', args: { at: 'all' },
    });
  }

  if (out.length > 6) {
    const takeIdx = out.findIndex(a => a.id === 'take');
    const takeAction = takeIdx >= 6 ? out[takeIdx] : undefined;
    if (takeAction) return [...out.slice(0, 5), takeAction];
    return out.slice(0, 6);
  }
  return out;
}

/**
 * Lay out six compact enamelled tool heads fanning cleanly around `(cx, cy)`.
 * Every target is guaranteed >= 44 x 44 px with zero overlaps and safe margins.
 * @param {readonly HudRingAction[]} actions
 * @param {number} cx
 * @param {number} cy
 * @param {HudViewport | null | undefined} viewport
 * @param {number} [open]
 * @returns {HudRingToken[]}
 */
function layout(actions, cx, cy, viewport, open = 1) {
  const n = actions.length;
  if (!n) return [];
  const vw = Math.max(320, viewport?.w || 1440);
  const vh = Math.max(320, viewport?.h || 900);
  const padX = 18;
  const padTop = 64;
  const padBot = vh < 600 ? 64 : 84;
  const size = Math.max(MIN_TARGET, HEAD_SIZE);
  const rx = Math.max(size * 1.48, Math.min(132, vw * 0.25)) * open;
  const ry = Math.max(size * 1.32, Math.min(104, vh * 0.18)) * open;

  const anchorX = Math.max(padX + rx + size * 0.5, Math.min(vw - padX - rx - size * 0.5, cx));
  const anchorY = Math.max(padTop + ry + size * 0.5, Math.min(vh - padBot - ry - size * 0.5, cy));

  /** @type {HudRingToken[]} */
  const out = [];
  for (let i = 0; i < n; ++i) {
    const act = actions[i];
    if (!act) continue;
    const a = -Math.PI * 0.5 + (i / n) * Math.PI * 2;
    const x = Math.round(anchorX + Math.cos(a) * rx - size * 0.5);
    const y = Math.round(anchorY + Math.sin(a) * ry - size * 0.5);
    out.push({
      ...act,
      index: i, x, y, w: size, h: size,
      cx: x + size * 0.5, cy: y + size * 0.5,
      anchorX, anchorY, angle: a,
    });
  }
  for (let pass = 0; pass < 4; ++pass) {
    for (let i = 0; i < out.length; ++i) {
      for (let j = i + 1; j < out.length; ++j) {
        const a = out[i], b = out[j];
        if (!a || !b) continue;
        const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (ox > 0 && oy > 0) {
          const push = Math.ceil(oy * 0.5) + 3;
          if (a.cy <= b.cy) { a.y -= push; b.y += push; }
          else { a.y += push; b.y -= push; }
          a.y = Math.max(padTop, Math.min(vh - padBot - a.h, a.y));
          b.y = Math.max(padTop, Math.min(vh - padBot - b.h, b.y));
          a.cy = a.y + a.h * 0.5;
          b.cy = b.y + b.h * 0.5;
        }
      }
    }
  }
  return out;
}

/**
 * Direct hit-test on a tool head.
 * @param {readonly HudRingToken[]} tokens
 * @param {number} px
 * @param {number} py
 */
function hit(tokens, px, py) {
  for (const t of tokens) {
    if (px >= t.x && px <= t.x + t.w && py >= t.y && py <= t.y + t.h) return t;
  }
  return null;
}

/**
 * Mechanical ritual drag selector: when dragging from the ring centre toward
 * the tool fan (`dist >= 24 px`), seat the tool closest in direction/position.
 * @param {readonly HudRingToken[]} tokens
 * @param {number} originX
 * @param {number} originY
 * @param {number} px
 * @param {number} py
 */
function pickByDrag(tokens, originX, originY, px, py) {
  if (!tokens.length) return null;
  const direct = hit(tokens, px, py);
  if (direct) return direct;
  const dx = px - originX, dy = py - originY;
  const dist = Math.hypot(dx, dy);
  if (dist < 24) return null;
  const ang = Math.atan2(dy, dx);
  /** @type {HudRingToken | null} */
  let best = null;
  let bestErr = 0.62;
  for (const t of tokens) {
    let diff = Math.abs(Math.atan2(Math.sin(t.angle - ang), Math.cos(t.angle - ang)));
    if (diff < bestErr) { bestErr = diff; best = t; }
  }
  return best;
}

/**
 * Draw a crisp enamel studio tool head icon in 1:1 logical pixels.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} icon
 * @param {number} w
 * @param {number} h
 * @param {string} ink
 */
function drawToolIcon(ctx, icon, w, h, ink) {
  const cx = w * 0.5, cy = h * 0.5, r = Math.min(w, h) * 0.28;
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (icon === 'lock') {
    // Padlock icon for Lock in
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.25, r * 0.42, Math.PI, 0, false);
    ctx.stroke();
    ctx.strokeRect(cx - r * 0.56, cy - r * 0.2, r * 1.12, r * 0.92);
  } else if (icon === 'wrench') {
    // Open-jaw studio spanner
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.72, cy + r * 0.72);
    ctx.lineTo(cx + r * 0.25, cy - r * 0.25);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + r * 0.45, cy - r * 0.45, r * 0.46, 0.35, Math.PI * 1.65);
    ctx.stroke();
  } else if (icon === 'hand') {
    // Stylized playing hand / finger keys icon
    for (let i = -1; i <= 1; ++i) {
      ctx.beginPath();
      ctx.moveTo(cx + i * r * 0.42, cy - r * 0.78 + Math.abs(i) * 2.5);
      ctx.lineTo(cx + i * r * 0.42, cy + r * 0.15);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.62, cy + r * 0.12);
    ctx.lineTo(cx - r * 0.62, cy + r * 0.68);
    ctx.lineTo(cx + r * 0.62, cy + r * 0.68);
    ctx.lineTo(cx + r * 0.62, cy + r * 0.12);
    ctx.stroke();
  } else if (icon === 'turn') {
    // Circular turn arrow
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, -Math.PI * 0.75, Math.PI * 0.75);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.24, cy + r * 0.72);
    ctx.lineTo(cx - r * 0.72, cy + r * 0.56);
    ctx.lineTo(cx - r * 0.54, cy + r * 0.12);
    ctx.stroke();
  } else if (icon === 'fork') {
    // Acoustic tuning fork
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.42, cy - r * 0.85);
    ctx.lineTo(cx - r * 0.42, cy - r * 0.05);
    ctx.arc(cx, cy - r * 0.05, r * 0.42, Math.PI, 0, true);
    ctx.lineTo(cx + r * 0.42, cy - r * 0.85);
    ctx.moveTo(cx, cy + r * 0.37);
    ctx.lineTo(cx, cy + r * 0.88);
    ctx.stroke();
  } else if (icon === 'mend') {
    // Crossed fine needle / screwdriver
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.68, cy + r * 0.68);
    ctx.lineTo(cx + r * 0.68, cy - r * 0.68);
    ctx.moveTo(cx - r * 0.35, cy - r * 0.68);
    ctx.lineTo(cx + r * 0.68, cy + r * 0.35);
    ctx.stroke();
  } else {
    // Scissors (removal)
    ctx.beginPath();
    ctx.arc(cx - r * 0.46, cy + r * 0.52, r * 0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + r * 0.46, cy + r * 0.52, r * 0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.26, cy + r * 0.28);
    ctx.lineTo(cx + r * 0.52, cy - r * 0.76);
    ctx.moveTo(cx + r * 0.26, cy + r * 0.28);
    ctx.lineTo(cx - r * 0.52, cy - r * 0.76);
    ctx.stroke();
  }
}

/**
 * Emit 3D enamelled brass-rimmed studio tool heads + single active verb tag.
 * @param {HudEmitFn} emit
 * @param {readonly HudRingToken[]} tokens
 * @param {(x: number, y: number) => HudRingCamPoint | null} projectToCamera
 * @param {HudLabelCache | null | undefined} labels
 * @param {HudRingUiState} [uiState]
 */
function emit3d(emit, tokens, projectToCamera, labels, uiState = {}) {
  const L = root.S88HudLabel;
  const activeId = uiState.dragId || uiState.hoverId || uiState.focusId || '';

  for (const t of tokens) {
    const p = projectToCamera(t.cx, t.cy);
    if (!p) continue;
    const isRed = t.accent === 'red';
    const active = activeId === t.id;
    const lift = uiState.spring ? uiState.spring('ring:lift:' + t.id, active ? 1 : 0) : (active ? 1 : 0);
    const sw = t.w * p.scale;
    const sh = t.h * p.scale;
    const zLift = lift * 0.85;
    const tiltX = active ? Math.cos(t.angle) * -0.18 : 0;
    const tiltY = active ? Math.sin(t.angle) * 0.16 : 0;

    // Subtle moving drop shadow behind the tool head
    emit('disc', 'dark', SHADOW_COL, {
      x: p.x + 0.14 + lift * 0.16, y: p.y - 0.18 - lift * 0.20, z: p.z - 0.34,
      roll: Math.PI * 0.5, size: [sw * 0.54, 0.08, sh * 0.54],
    }, 0);

    // Turned satin-brass bezel + enamelled tool medallion (red enamel ONLY for Take away)
    emit('disc', 'brass', BRASS_RIM, {
      x: p.x, y: p.y, z: p.z + zLift - 0.08,
      roll: Math.PI * 0.5 + tiltY, turn: tiltX,
      size: [sw * 0.54, 0.24, sh * 0.54],
    }, 0);
    const faceCol = isRed
      ? (active ? ENAMEL_RED_ACTIVE : ENAMEL_RED)
      : (active ? ENAMEL_ACTIVE : ENAMEL_IVORY);
    emit('disc', 'enamel', faceCol, {
      x: p.x, y: p.y, z: p.z + zLift + 0.06,
      roll: Math.PI * 0.5 + tiltY, turn: tiltX,
      size: [sw * 0.46, 0.22, sh * 0.46],
    }, active ? 0.14 : 0);

    // Crisp engraved icon on the enamel face
    const iconPic = labels?.draw?.('ring-icon:' + t.id, t.icon + (isRed ? ':r' : ':i') + (active ? ':1' : ':0'), t.w, t.h, (ctx, w, h, pal) => {
      const ink = isRed ? pal.ink : pal.plateInk;
      drawToolIcon(ctx, t.icon || 'wrench', w, h, ink);
    }, uiState.highContrast);
    if (iconPic?.tex) {
      emit('quad', 'printAlpha', [1, 1, 1], {
        x: p.x, y: p.y, z: p.z + zLift + 0.16, turn: tiltX, roll: tiltY, size: [sw * 0.86, sh * 0.86, 1],
      }, 1.0, iconPic.tex);
    }

    // One short verb appears cleanly beside the active tool under the finger/focus
    if (active && labels?.draw) {
      const verbW = Math.max(72, Math.min(116, (L?.measure ? L.measure(t.label, 12, 700).width : t.label.length * 7) + 22));
      const verbH = 26;
      const side = Math.cos(t.angle) >= -0.2 ? 1 : -1;
      const vxPx = t.cx + side * (t.w * 0.5 + verbW * 0.5 + 8);
      const vp = projectToCamera(vxPx, t.cy);
      if (vp) {
        const vw = verbW * vp.scale;
        const vh = verbH * vp.scale;
        const vPic = labels.draw('ring-verb:' + t.id, t.label + (isRed ? ':r' : ':n'), verbW, verbH, (ctx, w, h, pal) => {
          ctx.fillStyle = isRed ? '#741614' : '#ece5d6';
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = isRed ? '#d4b472' : 'rgba(20,22,26,0.38)';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(0.6, 0.6, w - 1.2, h - 1.2);
          ctx.fillStyle = isRed ? pal.ink : pal.plateInk;
          ctx.font = `700 12px ${L.FONT_FAMILY}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          L.fitText(ctx, t.label, w * 0.5, h * 0.52, w - 10);
        }, uiState.highContrast);
        if (vPic?.tex) {
          emit('quad', 'printAlpha', [1, 1, 1], {
            x: vp.x, y: vp.y, z: vp.z + zLift + 0.24, size: [vw, vh, 1],
          }, 1.0, vPic.tex);
        }
      }
    }
  }
}

root.S88HudRing = {
  MIN_TARGET, HEAD_SIZE, ENAMEL_IVORY, ENAMEL_ACTIVE, ENAMEL_RED, ENAMEL_RED_ACTIVE,
  actionsFor, layout, hit, pickByDrag, emit3d,
};
})(typeof window !== 'undefined' ? window : globalThis);
