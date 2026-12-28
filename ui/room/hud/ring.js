// 3D radial action ring around a pressed thing: 3 to 6 physical brass-rimmed
// bakelite tokens built dynamically from the command graph and thing capabilities.
// Defines window.S88HudRing.
(function (root) {
'use strict';

const MIN_TARGET = 44;
const TOKEN_W = 92;
const TOKEN_H = 44;
const BRASS = [0.88, 0.65, 0.28];
const BAKELITE = [0.09, 0.10, 0.12];
const BLUE = [0.12, 0.36, 0.80];
const ORANGE = [1.0, 0.52, 0.14];
const RED_DARK = [0.58, 0.14, 0.10];

/**
 * Build the 3 to 6 ring actions for a thing from the command graph & thing.spl.
 */
function actionsFor(thing, T, C, A) {
  if (!thing || !T) return [];
  const k = T.kind(thing.kind);
  if (!k) return [];
  const can = (id, args) => (!C?.get || Boolean(C.get(id))) && (!C?.when || C.when(id, args));
  const out = [];

  if (k.dials.length && can('room.adjust', { slot: thing.slot })) {
    out.push({
      id: 'adjust', label: 'Adjust', accent: 'blue',
      command: 'room.adjust', args: { slot: thing.slot, open: true },
    });
  }

  const isKeys = Boolean(k.lays && !k.takes) || k.id === 'piano' || k.id === 'clavinet';
  if ((isKeys || k.near) && can('room.look', { slot: thing.slot, at: isKeys ? 'keys' : 'near' })) {
    out.push({
      id: 'play', label: isKeys ? 'Play' : 'Near', accent: 'orange',
      command: 'room.look', args: { slot: thing.slot, at: isKeys ? 'keys' : 'near' },
    });
  }

  if (thing.kind !== 'tape' && can('room.turn', { slot: thing.slot, value: (thing.turn + 45) % 360 })) {
    out.push({
      id: 'turn', label: 'Turn', accent: 'brass',
      command: 'room.turn', args: { slot: thing.slot, value: (thing.turn + 45) % 360 },
    });
  }

  const standing = A?.standBy ? A.standBy(thing.slot) : [];
  if (standing.length && can('track.solo', { t: standing[0] })) {
    out.push({
      id: 'solo', label: 'Hear alone', accent: 'orange',
      command: 'track.solo', args: { t: standing[0] },
    });
  } else if (T.playable?.(thing.kind) && can('room.choose', { slot: thing.slot })) {
    out.push({
      id: 'solo', label: 'Hear', accent: 'orange',
      command: 'room.choose', args: { slot: thing.slot },
    });
  }

  if (k.wears && can('room.mend', { slot: thing.slot })) {
    out.push({
      id: 'mend', label: 'Mend', accent: 'brass',
      command: 'room.mend', args: { slot: thing.slot },
    });
  }

  if (!T.plain?.(thing.kind) && can('room.take', { slot: thing.slot })) {
    out.push({
      id: 'take', label: 'Take away', accent: 'red',
      command: 'room.take', args: { slot: thing.slot },
    });
  }

  if (out.length < 3 && !out.some(a => a.id === 'play') && can('room.look', { slot: thing.slot, at: 'near' })) {
    out.push({
      id: 'look', label: 'Look', accent: 'blue',
      command: 'room.look', args: { slot: thing.slot, at: 'near' },
    });
  }
  if (out.length < 3 && can('room.look', { at: 'all' })) {
    out.push({
      id: 'whole', label: 'Whole', accent: 'brass',
      command: 'room.look', args: { at: 'all' },
    });
  }

  return out.slice(0, 6);
}

/**
 * Lay out ring tokens on screen about `(cx, cy)` without overlapping one another
 * or escaping viewport safe margins. Guarantees every target >= 44 x 44 px.
 */
function layout(actions, cx, cy, viewport, open = 1) {
  const n = actions.length;
  if (!n) return [];
  const vw = Math.max(320, viewport?.w || 1440);
  const vh = Math.max(320, viewport?.h || 900);
  const padX = 14;
  const padTop = 64;
  const padBot = 24;
  const w = Math.max(MIN_TARGET, Math.min(TOKEN_W, Math.floor((vw - padX * 2) / Math.min(n, 4))));
  const h = Math.max(MIN_TARGET, TOKEN_H);
  const rx = Math.max(w * 0.92, Math.min(142, vw * 0.24)) * open;
  const ry = Math.max(h * 1.15, Math.min(106, vh * 0.18)) * open;

  const anchorX = Math.max(padX + rx + w * 0.5, Math.min(vw - padX - rx - w * 0.5, cx));
  const anchorY = Math.max(padTop + ry + h * 0.5, Math.min(vh - padBot - ry - h * 0.5, cy));

  const out = [];
  for (let i = 0; i < n; ++i) {
    const a = -Math.PI * 0.5 + (i / n) * Math.PI * 2;
    const x = Math.round(anchorX + Math.cos(a) * rx - w * 0.5);
    const y = Math.round(anchorY + Math.sin(a) * ry - h * 0.5);
    out.push({ ...actions[i], index: i, x, y, w, h, cx: x + w * 0.5, cy: y + h * 0.5, angle: a });
  }
  for (let pass = 0; pass < 4; ++pass) {
    for (let i = 0; i < out.length; ++i) {
      for (let j = i + 1; j < out.length; ++j) {
        const a = out[i], b = out[j];
        const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (ox > 0 && oy > 0) {
          const push = Math.ceil(oy * 0.5) + 2;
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

/** Hit-test screen point `(px, py)` against laid-out ring tokens. */
function hit(tokens, px, py) {
  for (const t of tokens) {
    if (px >= t.x && px <= t.x + t.w && py >= t.y && py <= t.y + t.h) return t;
  }
  return null;
}

/** Emit lit 3D brass-rimmed bakelite tokens for the ring. */
function emit3d(emit, tokens, projectToCamera, labels, uiState = {}) {
  for (const t of tokens) {
    const p = projectToCamera(t.cx, t.cy);
    if (!p) continue;
    const hover = uiState.hoverId === t.id || uiState.focusId === t.id;
    const accent = t.accent === 'blue' ? BLUE : t.accent === 'orange' ? ORANGE : t.accent === 'red' ? RED_DARK : BRASS;
    const sw = t.w * p.scale;
    const sh = t.h * p.scale;
    const zLift = hover ? 0.42 : 0;

    emit('box', 'brass', BRASS, { x: p.x, y: p.y, z: p.z + zLift - 0.16, size: [sw + 5 * p.scale, sh + 5 * p.scale, 0.26] }, 0);
    emit('box', 'dark', BAKELITE, { x: p.x, y: p.y, z: p.z + zLift, size: [sw, sh, 0.36] }, 0);
    emit('box', t.accent === 'orange' ? 'lamp' : 'enamel', accent, {
      x: p.x, y: p.y - sh * 0.40, z: p.z + zLift + 0.20, size: [sw * 0.66, 3 * p.scale, 0.08],
    }, t.accent === 'orange' ? 0.85 : (hover ? 0.35 : 0.12));

    const pic = labels?.badge?.('ring:' + t.id + ':' + t.label, t.label, '', t.w, t.h, {
      accent: t.accent, highContrast: uiState.highContrast,
    });
    if (pic?.tex) {
      emit('quad', 'printAlpha', [1, 1, 1], { x: p.x, y: p.y, z: p.z + zLift + 0.22, size: [sw, sh, 1] }, 1.0, pic.tex);
    }
  }
}

root.S88HudRing = { MIN_TARGET, actionsFor, layout, hit, emit3d };
})(typeof window !== 'undefined' ? window : globalThis);
