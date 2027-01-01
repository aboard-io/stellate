// Translucent 3D Space Cube component (ui/kit/space-cube.js):
// Interactive rotatable, horizontally expandable translucent 3D cube for placing tracks, buses, and drums in 3D space
// (X pan, Y height, Z depth) with per-voice 3D Spatial LFOs (Orbit, Figure-8, Helix, Pendulum, Bounce, Drift).
// Reusable component library module: window.S88SpaceCube = { create }.
(function () {
'use strict';

const root = window;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
/** @param {string} k @param {Record<string, string | number>} [v] */
const msg = (k, v) => root.S88L10n ? root.S88L10n.t(k, v) : k;

// Persisted camera & individual-voice selection across mixer repaints so edits never jolt the user's 3D view.
const CAM = { yaw: -0.42, pitch: 0.40, preset: '3d', targetYaw: -0.42, targetPitch: 0.40, zoom: 1, panX: 0, panY: 0 };
const NEAR = 4, FAR = 0.6;
const wholeBox = () => { CAM.zoom = 1; CAM.panX = CAM.panY = 0; };
let selectedVoiceKey = '';
const PRESET_VIEWS = {
  '3d':    { yaw: -0.42, pitch: 0.40 },
  'top':   { yaw: 0.0,   pitch: 1.46 },
  'front': { yaw: 0.0,   pitch: 0.06 },
  'side':  { yaw: -1.52, pitch: 0.10 },
};

const LFO_DIVS = [64, 32, 16, 8, 4, 2, 1, 0.5, 0.25];
const division = (/** @type {number} */ rate) => {
  const beats = LFO_DIVS[clamp(Math.round(rate / 100 * 8), 0, 8)] ?? 4;
  return beats >= 4 ? msg('count-bars', { count: beats / 4 }) : '1/' + 4 / beats;
};

/** Pure 3D LFO evaluator matching Stage.cpp::spaceLfoAt sample-for-sample.
 * @param {SpaceLfo} lfo @param {number} beats @param {number} seconds @returns {[number, number, number]} */
function spaceLfoAt(lfo, beats, seconds) {
  if (!lfo || !lfo.shape || !(lfo.size > 0)) return [0, 0, 0];
  let turns = 0;
  if (lfo.sync) {
    const idx = clamp(Math.round((lfo.rate ?? 32) / 100 * 8), 0, 8);
    turns = beats / (LFO_DIVS[idx] || 4);
  } else {
    const hz = 0.03 * Math.pow(133.333333, clamp(lfo.rate ?? 32, 0, 100) / 100);
    turns = seconds * hz;
  }
  const th = 2 * Math.PI * (turns + (lfo.phase || 0) / 360);
  const softTri = (/** @type {number} */ t) => (2 / Math.PI) * Math.asin(0.96 * Math.sin(t));
  let ux = 0, uy = 0, uz = 0;
  if (lfo.shape === 1) { ux = Math.cos(th); uy = 0; uz = Math.sin(th); }
  else if (lfo.shape === 2) { ux = Math.sin(th); uy = 0.55 * Math.sin(2 * th); uz = Math.cos(th); }
  else if (lfo.shape === 3) { ux = Math.cos(2 * th); uy = Math.sin(0.5 * th); uz = Math.sin(2 * th); }
  else if (lfo.shape === 4) { const u = Math.sin(th); ux = u; uy = 0.72 * (u * u - 0.5); uz = 0.45 * Math.cos(2 * th); }
  else if (lfo.shape === 5) { ux = softTri(th); uy = softTri(1.37 * th + 0.42); uz = softTri(1.618 * th + 1.13); }
  else if (lfo.shape === 6) {
    ux = 0.62 * Math.sin(th) + 0.38 * Math.sin(1.73 * th + 1.1);
    uy = 0.58 * Math.sin(0.79 * th + 0.7) + 0.42 * Math.cos(1.41 * th + 2.3);
    uz = 0.60 * Math.cos(1.13 * th + 0.3) + 0.40 * Math.sin(1.91 * th + 1.9);
  }
  const rad = (lfo.tilt || 0) * Math.PI / 180, ct = Math.cos(rad), st = Math.sin(rad);
  const ry = uy * ct - uz * st, rz = uy * st + uz * ct;
  const amp = clamp(lfo.size ?? 40, 0, 100) / 100;
  return [ux * amp * 85, ry * amp * 85, rz * amp * 45];
}

const LFO_SHAPES = [
  { v: 0, id: 'off',      key: 'cube-lfo-off' },
  { v: 1, id: 'orbit',    key: 'cube-lfo-orbit' },
  { v: 2, id: 'fig8',     key: 'cube-lfo-fig8' },
  { v: 3, id: 'helix',    key: 'cube-lfo-helix' },
  { v: 4, id: 'pendulum', key: 'cube-lfo-pendulum' },
  { v: 5, id: 'bounce',   key: 'cube-lfo-bounce' },
  { v: 6, id: 'drift',    key: 'cube-lfo-drift' },
];

// Cache Path2D strokes for crisp instrument/voice glyphs inside 3D orbs.
/** @type {Map<string, Path2D | null>} */
const iconPaths = new Map();
/** @param {string} id @returns {Path2D | null} */
function iconPath(id) {
  if (iconPaths.has(id)) return iconPaths.get(id) ?? null;
  const def = root.S88Plain?.ICONS?.[id];
  const d = typeof def === 'string' ? def : (def?.lines || def?.d || '');
  const p = d && typeof Path2D !== 'undefined' ? new Path2D(d) : null;
  iconPaths.set(id, p);
  return p;
}

/** Parse CSS hex color to [r, g, b]. @param {string} hex @returns {[number, number, number]} */
function hexRgb(hex) {
  const m = String(hex || '#1d5bff').trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  const raw = m?.[1];
  if (!raw) return [29, 91, 255];
  const r0 = raw[0] ?? '0', r1 = raw[1] ?? '0', r2 = raw[2] ?? '0';
  const s = raw.length === 3 ? r0 + r0 + r1 + r1 + r2 + r2 : raw;
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}
/** @param {string} hex @param {number} a */
const rgba = (hex, a) => { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${a.toFixed(3)})`; };

/** Horizontal cube half-width from stage aspect (0..100). 50 -> 1.35, 0 -> 0.85, 100 -> 2.35.
 * @param {number} aspect */
const halfXOf = aspect => 1.35 * Math.pow(1.75, (clamp(aspect ?? 50, 0, 100) - 50) / 50);

/** Create a translucent 3D Space Cube widget.
 * @param {SpaceCubeOptions} o */
function create(o) {
  const P = root.S88Plain, Wd = root.S88Widgets;
  const { h, icon, range } = P;
  let dragSeq = 0;
  let hoverKey = '';
  let pingKey = '', pingAt = 0;
  let told = () => {};

  // Viewport container
  const box = h('div', { class: 'sc-wrap' + (o.small ? ' small' : '') });
  const stageEl = h('div', { class: 'sc-viewport' });
  const canvas = document.createElement('canvas');
  canvas.className = 'sc-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  stageEl.append(canvas);

  // Camera view snap pills (top-left glass overlay)
  const viewBar = h('div', { class: 'sc-views', role: 'group', 'aria-label': msg('cube-views') });
  /** @type {HTMLElement[]} */
  const viewBtns = [];
  /** @type {[keyof typeof PRESET_VIEWS, string][]} */
  const views = [['3d', 'cube-view-3d'], ['top', 'cube-view-top'], ['front', 'cube-view-front'], ['side', 'cube-view-side']];
  for (const [id, key] of views) {
    const b = h('button', {
      type: 'button', class: 'sc-vbtn', 'data-k': 'cube.view.' + id, 'aria-pressed': String(CAM.preset === id),
      onclick: () => {
        CAM.preset = id;
        CAM.targetYaw = PRESET_VIEWS[id].yaw;
        CAM.targetPitch = PRESET_VIEWS[id].pitch;
        wholeBox();
        syncViewBtns();
      }
    }, msg(key));
    viewBtns.push(b);
    viewBar.append(b);
  }
  const syncViewBtns = () => viewBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === 'cube.view.' + CAM.preset)));

  // Horizontal expansion handles (Left & Right translucent rails)
  /** @param {'left' | 'right'} side */
  const makeExpandRail = side => {
    const rail = h('button', {
      type: 'button',
      class: 'sc-rail sc-rail-' + side,
      'data-k': 'cube.expand.' + side,
      'aria-label': msg('cube-expand-tip'),
      title: msg('cube-expand-tip')
    }, h('span', { class: 'sc-rail-grip', 'aria-hidden': 'true' }));
    rail.addEventListener('pointerdown', (/** @type {PointerEvent} */ ev) => {
      if (ev.button) return;
      ev.preventDefault(); ev.stopPropagation();
      const startX = ev.clientX, startAspect = o.readAspect();
      const dir = side === 'right' ? 1 : -1;
      const merge = 'sc-aspect-' + (++dragSeq);
      rail.classList.add('held');
      root.S88Hold?.start(ev, {
        move(q) {
          const rect = stageEl.getBoundingClientRect();
          const delta = ((q.clientX - startX) * dir) / Math.max(80, rect.width * 0.28) * 50;
          o.setAspect(Math.round(clamp(startAspect + delta, 0, 100)), merge);
          syncAspectReadout();
        },
        end() { rail.classList.remove('held'); o.done(); },
        cancel() { rail.classList.remove('held'); o.setAspect(startAspect, merge); o.done(); }
      });
    });
    rail.addEventListener('dblclick', e => { e.stopPropagation(); o.setAspect(50, 'sc-aspect-reset'); o.done(); syncAspectReadout(); });
    return rail;
  };
  const railL = makeExpandRail('left'), railR = makeExpandRail('right');

  // Top-right horizontal scale readout badge
  const aspectBadge = h('div', { class: 'sc-aspect-tag', title: msg('cube-expand-tip') });
  const syncAspectReadout = () => {
    const asp = o.readAspect();
    const mult = Math.pow(2, (asp - 50) / 50);
    aspectBadge.textContent = msg('cube-width-readout', { value: mult.toFixed(1) });
  };
  syncAspectReadout();

  // Accessible keyboard focus overlay for placed voices
  const a11yLayer = h('div', { class: 'sc-a11y', role: 'group', 'aria-label': msg('cube-title') });
  /** @type {Map<string, HTMLElement>} */
  const a11yNodes = new Map();

  stageEl.append(viewBar, aspectBadge, railL, railR, a11yLayer);

  // ---- 3D Camera projection math
  let cw = 320, ch = 260, dpr = 1;
  function camera() {
    const hx = halfXOf(o.readAspect());
    return { cy: Math.cos(CAM.yaw), sy: Math.sin(CAM.yaw), cp: Math.cos(CAM.pitch), sp: Math.sin(CAM.pitch),
      dist: 4.35 + Math.max(0, hx - 1.35) * 0.95, fov: Math.min(cw / (hx * 1.22 + 1.05), ch / 2.02) * 2.1 * CAM.zoom };
  }
  /** (a pitch over 0 looks down from above: what is further back stands higher in the picture)
   * @param {number} wx @param {number} wy @param {number} wz @returns {{ sx: number, sy: number, cz: number, scale: number }} */
  function project(wx, wy, wz) {
    const { cy, sy, cp, sp, dist, fov } = camera();
    // Rotate around Y (yaw)
    const x1 = wx * cy - wz * sy;
    const z1 = wx * sy + wz * cy;
    // Rotate around X (pitch)
    const y2 = wy * cp + z1 * sp;
    const z2 = z1 * cp - wy * sp;
    const cz = dist + z2;
    const scale = fov / Math.max(0.8, cz);
    return { sx: cw * 0.5 + CAM.panX + x1 * scale, sy: ch * 0.51 + CAM.panY - y2 * scale, cz, scale };
  }

  /** Convert song coordinates (pan -100..100, height -100..100, depth 0..100) to cube world space.
   * @param {number} pan @param {number} height @param {number} depth @returns {[number, number, number]} */
  function toWorld(pan, height, depth) {
    const hx = halfXOf(o.readAspect());
    return [clamp(pan, -100, 100) / 100 * hx, clamp(height, -100, 100) / 100, clamp(depth, 0, 100) / 50 - 1];
  }

  /** Compute live beats & seconds matching C++ Stage timing. */
  const freeT0 = performance.now();
  function liveClock() {
    const clk = o.clock?.();
    const playing = !!clk?.playing;
    const bpm = clk?.bpm || 120;
    const sec = (performance.now() - freeT0) * 0.001;
    const pos16 = clk?.pos16 ?? 0;
    const beats = playing ? pos16 * 0.25 : sec * bpm / 60;
    return { beats, sec };
  }

  /** @typedef {{ sx: number; sy: number; cz: number; scale: number }} ProjPt */
  /** @typedef {{ v: SpaceCubeVoice; stack: SpaceCubeVoice[]; badge?: {x:number; y:number; w:number; h:number}; anchor: ProjPt; live: ProjPt; floor: ProjPt; r: number; elevBtn: { sx: number; sy: number } | undefined; wx: number; wy: number; wz: number }} ProjVoice */
  /** @type {ProjVoice[]} */
  let lastProjected = [];

  /** @returns {ProjVoice[]} */
  function buildProjected() {
    const { beats, sec } = liveClock();
    const voices = o.voices();
    /** @type {ProjVoice[]} */
    const out = [];
    for (const v of voices) {
      let lx = v.x, ly = v.height, lz = v.depth;
      if (v.lfo && v.lfo.shape > 0 && v.lfo.size > 0) {
        const [dx, dy, dz] = spaceLfoAt(v.lfo, beats, sec);
        lx = clamp(v.x + dx, -100, 100);
        ly = clamp(v.height + dy, -100, 100);
        lz = clamp(v.depth + dz, 0, 100);
      }
      const [ax, ay, az] = toWorld(v.x, v.height, v.depth);
      const [wx, wy, wz] = toWorld(lx, ly, lz);
      const anchor = project(ax, ay, az);
      const live = project(wx, wy, wz);
      const floor = project(wx, -1, wz);
      const baseR = v.drum ? 11 : 14;
      const r = clamp(baseR * (live.scale / 110), v.drum ? 9 : 11, v.drum ? 16 : 21);
      const elevBtn = v.selected ? { sx: anchor.sx, sy: anchor.sy - r - 18 } : undefined;
      out.push({ v, stack: [], anchor, live, floor, r, elevBtn, wx, wy, wz });
    }
    // Collapse only the marks, never the song positions. Keep the original
    // roster order for cycling, even when selection changes the paint order.
    out.sort((a, b) => Number(a.v.selected) - Number(b.v.selected) || b.live.cz - a.live.cz);
    /** @type {ProjVoice[]} */
    const fronts = [];
    for (let i = out.length - 1; i >= 0; --i) {
      const p = out[i];
      if (!p) continue;
      const front = fronts.find(q => Math.hypot(p.live.sx - q.live.sx, p.live.sy - q.live.sy) < p.r + q.r + 3);
      if (front) front.stack.push(p.v);
      else { p.stack.push(p.v); fronts.push(p); }
    }

    lastProjected = out;
    return out;
  }

  // Keep accessible focus nodes synced with voices (so Tab / Arrow / Delete work cleanly)
  function syncA11y() {
    const list = lastProjected;
    const alive = new Set(list.map(p => p.v.key));
    for (const [k, el] of a11yNodes) if (!alive.has(k)) { el.remove(); a11yNodes.delete(k); }
    for (const p of list) {
      let btn = a11yNodes.get(p.v.key);
      if (!btn) {
        const created = h('button', {
          type: 'button', class: 'sc-hit', role: 'slider', 'data-k': 'cube.voice.' + p.v.key,
          'aria-valuemin': -100, 'aria-valuemax': 100
        });
        created.addEventListener('keydown', ev => {
          if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
          if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); o.leave(p.v.strip); return; }
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); o.choose(p.v.strip); return; }
          const step = ev.shiftKey ? 10 : 5;
          const dx = (ev.key === 'ArrowRight' ? 1 : 0) - (ev.key === 'ArrowLeft' ? 1 : 0);
          const dy = (ev.key === 'ArrowUp' ? 1 : 0) - (ev.key === 'ArrowDown' ? 1 : 0);
          if (!dx && !dy) return;
          ev.preventDefault(); ev.stopPropagation();
          const cur = o.voices().find(q => q.key === p.v.key);
          if (!cur) return;
          if (ev.shiftKey && dy) o.place(cur.strip, { height: clamp(cur.height + dy * step, -100, 100) }, 'sc-key-' + cur.key);
          else o.place(cur.strip, { x: clamp(cur.x + dx * step, -100, 100), depth: clamp(cur.depth + dy * step, 0, 100) }, 'sc-key-' + cur.key);
          o.done();
        });
        a11yLayer.append(created);
        a11yNodes.set(p.v.key, created);
        btn = created;
      }
      btn.setAttribute('aria-label', p.v.name);
      if (p.stack.length > 1) btn.setAttribute('aria-description', msg('cube-stack-tip', { count: p.stack.length }));
      else btn.removeAttribute('aria-description');
      btn.setAttribute('aria-valuenow', String(Math.round(p.v.x)));
      btn.setAttribute('aria-valuetext', msg('cube-at', { name: p.v.name, pan: Math.round(p.v.x), height: Math.round(p.v.height), depth: Math.round(p.v.depth) }));
      btn.style.left = (p.anchor.sx - 18).toFixed(1) + 'px';
      btn.style.top = (p.anchor.sy - 18).toFixed(1) + 'px';
    }
  }

  // ---- Hit testing & pointer interaction on the translucent 3D Cube
  /** @param {{ clientX: number; clientY: number }} ev */
  function hitTest(ev) {
    const r = canvas.getBoundingClientRect();
    const x = ev.clientX - r.left, y = ev.clientY - r.top;
    // Check elevation handle of selected orb first!
    for (let i = lastProjected.length - 1; i >= 0; --i) {
      const p = lastProjected[i];
      if (p?.elevBtn && Math.hypot(x - p.elevBtn.sx, y - p.elevBtn.sy) <= 16) return { kind: 'elev', p };
    }
    // The count and the orb share a tap target.
    for (const p of lastProjected) {
      const b = p.badge;
      if (b && Math.abs(x - b.x) <= b.w && Math.abs(y - b.y) <= b.h) return { kind: 'orb', p };
    }
    // Check orbs front-to-back (anchor or live orb)
    for (let i = lastProjected.length - 1; i >= 0; --i) {
      const p = lastProjected[i];
      if (!p) continue;
      const hitR = Math.max(20, p.r + 6);
      if (Math.hypot(x - p.anchor.sx, y - p.anchor.sy) <= hitR || Math.hypot(x - p.live.sx, y - p.live.sy) <= hitR) {
        return { kind: 'orb', p };
      }
    }
    return { kind: 'cube', p: null };
  }

  /** The place in the song under a point of the picture, for one that stands at FROM and moves in the plane the eye looks
   * onto: the floor from above, the wall in front of it from the front or the side. Up and down alone with `vertical`.
   * null: the eye looks along that plane @param {number} sx @param {number} sy
   * @param {{ x: number, height: number, depth: number }} from @param {boolean} vertical
   * @returns {{ x: number, height: number, depth: number } | null} */
  function placeUnder(sx, sy, from, vertical) {
    const { cy, sy: sn, cp, sp, dist, fov } = camera(), [ax, ay, az] = toWorld(from.x, from.height, from.depth);
    const X = (sx - cw * 0.5 - CAM.panX) / fov, Y = (ch * 0.51 + CAM.panY - sy) / fov;
    const back = (/** @type {number} */ wx, /** @type {number} */ wy, /** @type {number} */ wz) => ({
      x: clamp(wx / halfXOf(o.readAspect()) * 100, -100, 100), height: clamp(wy * 100, -100, 100), depth: clamp((wz + 1) * 50, 0, 100) });
    if (vertical) {
      const z1 = ax * sn + az * cy, by = cp + Y * sp;
      return by < 0.25 ? null : back(ax, (Y * (dist + z1 * cp) - z1 * sp) / by, az);
    }
    // the ray from the eye: E + D * t
    const dz = Y * sp + cp, D = [X * cy + dz * sn, Y * cp - sp, -X * sn + dz * cy], E = [-dist * cp * sn, dist * sp, -dist * cp * cy], at = [ax, ay, az];
    const axis = Math.abs(CAM.pitch) >= 0.22 ? 1 : Math.abs(cy) > 0.7 ? 2 : 0;
    const t = ((at[axis] ?? 0) - (E[axis] ?? 0)) / (D[axis] || 1e-9);
    if (!(t > 0.4 && t < 40)) return null;
    const to = D.map((d, k) => k === axis ? at[k] ?? 0 : (E[k] ?? 0) + d * t);
    return back(to[0] ?? 0, to[1] ?? 0, to[2] ?? 0);
  }

  canvas.addEventListener('pointermove', (/** @type {PointerEvent} */ ev) => {
    const hit = hitTest(ev);
    hoverKey = hit.p ? hit.p.v.key : '';
    canvas.style.cursor = hit.kind === 'elev' ? 'ns-resize' : hit.kind === 'orb' ? 'grab' : 'move';
  });
  canvas.addEventListener('pointerleave', () => { hoverKey = ''; });
  // Two fingers, a trackpad's pinch, or Ctrl or Cmd with the wheel: nearer to what is under the hand
  root.S88Pinch?.on(stageEl, {
    can: times => times > 1 ? CAM.zoom < NEAR : CAM.zoom > FAR,
    by(times, x, y, x0, y0) {
      const r = stageEl.getBoundingClientRect(), was = CAM.zoom;
      CAM.zoom = clamp(was * times, FAR, NEAR);
      const f = CAM.zoom / was, cx = r.left + cw * 0.5, cy = r.top + ch * 0.51;
      CAM.panX = clamp(x - cx - (x0 - cx - CAM.panX) * f, -cw * CAM.zoom, cw * CAM.zoom);
      CAM.panY = clamp(y - cy - (y0 - cy - CAM.panY) * f, -ch * CAM.zoom, ch * CAM.zoom);
      if (CAM.zoom <= 1) CAM.panX = CAM.panY = 0;
    }
  });

  canvas.addEventListener('dblclick', (/** @type {MouseEvent} */ ev) => {
    const hit = hitTest(ev);
    if (hit.p) {
      if (hit.p.stack.length > 1) return;
      const v = hit.p.v;
      if (Math.abs(v.height) > 1) o.place(v.strip, { height: 0 }, 'sc-dbl-' + (++dragSeq));
      else o.place(v.strip, { x: 0, height: 0 }, 'sc-dbl-' + (++dragSeq));
      o.done();
    } else {
      CAM.preset = '3d'; CAM.targetYaw = PRESET_VIEWS['3d'].yaw; CAM.targetPitch = PRESET_VIEWS['3d'].pitch;
      wholeBox();
      syncViewBtns();
    }
  });

  canvas.addEventListener('pointerdown', (/** @type {PointerEvent} */ ev) => {
    if (ev.button) return;
    ev.preventDefault(); ev.stopPropagation();
    const hit = hitTest(ev);
    if (hit.kind === 'cube' || !hit.p) {
      // Orbit-rotate the translucent 3D cube
      const startX = ev.clientX, startY = ev.clientY, yaw0 = CAM.yaw, pitch0 = CAM.pitch;
      canvas.style.cursor = 'grabbing';
      root.S88Hold?.start(ev, {
        move(q) {
          CAM.yaw = yaw0 + (q.clientX - startX) * 0.0085;
          CAM.pitch = clamp(pitch0 + (q.clientY - startY) * 0.0075, -0.85, 1.48);
          CAM.targetYaw = CAM.yaw; CAM.targetPitch = CAM.pitch;
          CAM.preset = '';
          syncViewBtns();
        },
        end() { canvas.style.cursor = 'move'; },
        cancel() { CAM.yaw = yaw0; CAM.pitch = pitch0; CAM.targetYaw = yaw0; CAM.targetPitch = pitch0; canvas.style.cursor = 'move'; }
      });
      return;
    }

    // Drag a voice orb in 3D (or its vertical height handle)
    const { v: v0, stack } = hit.p;
    if (stack.length > 1) {
      const order = o.voices().map(v => v.key);
      stack.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
    }
    const isElev = hit.kind === 'elev';
    const from = hit.p.anchor;
    const startX = ev.clientX, startY = ev.clientY;
    const merge = 'sc-orb-' + (++dragSeq);
    let moved = false;
    canvas.style.cursor = isElev ? 'ns-resize' : 'grabbing';
    root.S88Hold?.start(ev, {
      move(q) {
        const dpx = q.clientX - startX, dpy = q.clientY - startY;
        if (!moved && Math.hypot(dpx, dpy) < 3) return;
        moved = true;
        const slow = q.altKey ? 0.25 : 1;
        const vert = isElev || q.shiftKey;
        const to = placeUnder(from.sx + dpx * slow, from.sy + dpy * slow, v0, vert)
          || (vert ? { x: v0.x, height: clamp(v0.height - dpy * slow / Math.max(45, from.scale) * 100, -100, 100), depth: v0.depth } : null);
        if (!to) return;
        if (!q.altKey && Math.abs(to.x) < 3 && to.x !== v0.x) to.x = 0;
        if (!q.altKey && Math.abs(to.height) < 4 && to.height !== v0.height) to.height = 0;
        o.place(v0.strip, { x: Math.round(to.x), height: Math.round(to.height), depth: Math.round(to.depth) }, merge);
      },
      end() {
        canvas.style.cursor = 'grab';
        if (moved) o.done();
        else if (!isElev && v0.selected && stack.length > 1) {
          const next = stack[(stack.indexOf(v0) + 1) % stack.length];
          if (next) o.choose(next.strip);
        } else o.choose(v0.strip);
      },
      cancel() {
        canvas.style.cursor = 'grab';
        if (moved) { o.place(v0.strip, { x: v0.x, height: v0.height, depth: v0.depth }, merge); o.done(); }
      }
    });
  });

  // ---- Render loop (60 fps translucent 3D glass cube + live orbiting voices + audio pulse)
  function render() {
    if (!canvas.isConnected) return false;
    const rect = stageEl.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return true;
    const nextDpr = Math.min(2, root.devicePixelRatio || 1);
    if (Math.abs(rect.width - cw) > 0.5 || Math.abs(rect.height - ch) > 0.5 || nextDpr !== dpr) {
      cw = rect.width; ch = rect.height; dpr = nextDpr;
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
    }
    // Smooth camera snap interpolation
    CAM.yaw += (CAM.targetYaw - CAM.yaw) * 0.22;
    CAM.pitch += (CAM.targetPitch - CAM.pitch) * 0.22;
    if (Math.abs(CAM.targetYaw - CAM.yaw) < 0.001) CAM.yaw = CAM.targetYaw;
    if (Math.abs(CAM.targetPitch - CAM.pitch) < 0.001) CAM.pitch = CAM.targetPitch;

    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);

    const hx = halfXOf(o.readAspect());
    const earNorm = clamp(o.readEar(), 0, 100) / 100;
    const wallsNorm = clamp(o.readWalls(), 0, 100) / 100;

    // 8 corners of the translucent 3D cube: X in [-hx, hx], Y in [-1, 1], Z in [-1, 1]
    /** @type {[number, number, number][]} */
    const C = [
      [-hx, -1, -1], [hx, -1, -1], [hx, -1, 1], [-hx, -1, 1], // 0..3 floor
      [-hx,  1, -1], [hx,  1, -1], [hx,  1, 1], [-hx,  1, 1], // 4..7 ceiling
    ];
    const P3 = C.map(([x, y, z]) => project(x, y, z));

    // 6 cube faces with outward normals & depth sort
    const FACES = [
      { idx: [0, 1, 2, 3], kind: 'floor',   fill: `rgba(210, 224, 232, ${(0.28 + wallsNorm * 0.14).toFixed(3)})` },
      { idx: [4, 5, 6, 7], kind: 'ceiling', fill: 'rgba(244, 249, 252, 0.10)' },
      { idx: [3, 2, 6, 7], kind: 'back',    fill: `rgba(202, 220, 232, ${(0.14 + wallsNorm * 0.16).toFixed(3)})` },
      { idx: [0, 1, 5, 4], kind: 'front',   fill: 'rgba(232, 244, 252, 0.06)' },
      { idx: [0, 3, 7, 4], kind: 'left',    fill: `rgba(212, 228, 238, ${(0.10 + wallsNorm * 0.12).toFixed(3)})` },
      { idx: [1, 2, 6, 5], kind: 'right',   fill: `rgba(212, 228, 238, ${(0.10 + wallsNorm * 0.12).toFixed(3)})` },
    ].map(f => ({ ...f, cz: f.idx.reduce((s, i) => s + (P3[i]?.cz ?? 0), 0) / 4 }))
     .sort((a, b) => b.cz - a.cz);

    const drawFace = (/** @type {typeof FACES[0] | undefined} */ f, /** @type {number} */ alphaScale) => {
      if (!f) return;
      ctx.beginPath();
      f.idx.forEach((ci, k) => {
        const pt = P3[ci];
        if (!pt) return;
        if (k === 0) ctx.moveTo(pt.sx, pt.sy); else ctx.lineTo(pt.sx, pt.sy);
      });
      ctx.closePath();
      ctx.save();
      ctx.globalAlpha = alphaScale;
      ctx.fillStyle = f.fill;
      ctx.fill();
      ctx.restore();
    };

    // 1. Draw back 3 faces of the translucent cube
    for (let i = 0; i < 3; ++i) drawFace(FACES[i], 1);

    // 2. Floor acoustic grid + center cross + ear-level horizon ring (Y = 0)
    const cols = Math.max(4, Math.round(hx * 4));
    ctx.save();
    ctx.strokeStyle = 'rgba(72, 102, 118, 0.16)';
    ctx.lineWidth = 1;
    for (let i = 1; i < cols; ++i) {
      const x = -hx + (2 * hx * i) / cols;
      const a = project(x, -1, -1), b = project(x, -1, 1);
      ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
    }
    for (let j = 1; j < 4; ++j) {
      const z = -1 + (2 * j) / 4;
      const a = project(-hx, -1, z), b = project(hx, -1, z);
      ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
    }
    // Center axis hairline on floor (pan = 0)
    ctx.strokeStyle = 'rgba(29, 91, 255, 0.22)';
    const c0 = project(0, -1, -1), c1 = project(0, -1, 1);
    ctx.beginPath(); ctx.moveTo(c0.sx, c0.sy); ctx.lineTo(c1.sx, c1.sy); ctx.stroke();

    // Ear-level translucent horizon ring (Y = 0) etched around all 4 walls
    /** @type {[number, number, number][]} */
    const HCoords = [[-hx, 0, -1], [hx, 0, -1], [hx, 0, 1], [-hx, 0, 1]];
    const H0 = HCoords.map(([x, y, z]) => project(x, y, z));
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(72, 102, 118, 0.24)';
    ctx.beginPath();
    H0.forEach((pt, k) => { if (k === 0) ctx.moveTo(pt.sx, pt.sy); else ctx.lineTo(pt.sx, pt.sy); });
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 3. Front Listener marker just outside Z = -1 front glass
    const earZ = -1.22 - earNorm * 0.45;
    const earPt = project(0, -0.35, earZ);
    const earFloor = project(0, -1, earZ);
    ctx.save();
    ctx.strokeStyle = 'rgba(29, 91, 255, 0.35)';
    ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.moveTo(earFloor.sx, earFloor.sy); ctx.lineTo(earPt.sx, earPt.sy); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.strokeStyle = '#1d5bff';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(earPt.sx, earPt.sy, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();

    // 4. Project & draw all voices inside the translucent cube (back-to-front!)
    const projected = buildProjected();
    const nowMs = performance.now();

    for (const p of projected) {
      const { v, anchor, live, floor, r } = p;
      const col = v.color;
      const isSel = v.selected;
      const isHov = hoverKey === v.key;
      const dimmed = v.mute || !o.stageOn();
      const meter = clamp(o.meter(v.strip) || 0, 0, 1);

      ctx.save();
      if (dimmed && !isSel) ctx.globalAlpha = 0.42;

      // 4a. 3D LFO Trajectory Ribbon around this voice
      if (v.lfo && v.lfo.shape > 0 && v.lfo.size > 0) {
        const steps = 72;
        const cycle = v.lfo.sync ? (LFO_DIVS[clamp(Math.round((v.lfo.rate ?? 32) / 100 * 8), 0, 8)] || 4) : 1;
        const hz = v.lfo.sync ? 1 : 0.03 * Math.pow(133.333333, clamp(v.lfo.rate ?? 32, 0, 100) / 100);
        const span = v.lfo.shape === 5 || v.lfo.shape === 6 ? 2.5 : (v.lfo.shape === 3 ? 2 : 1);
        ctx.beginPath();
        for (let i = 0; i <= steps; ++i) {
          const u = (i / steps) * span;
          const [dx, dy, dz] = spaceLfoAt(v.lfo, u * cycle, u / Math.max(0.01, hz));
          const [tx, ty, tz] = toWorld(clamp(v.x + dx, -100, 100), clamp(v.height + dy, -100, 100), clamp(v.depth + dz, 0, 100));
          const pt = project(tx, ty, tz);
          if (i === 0) ctx.moveTo(pt.sx, pt.sy); else ctx.lineTo(pt.sx, pt.sy);
        }
        ctx.strokeStyle = rgba(col, isSel ? 0.72 : 0.30);
        ctx.lineWidth = isSel ? 2.2 : 1.3;
        ctx.stroke();

        // Anchor pin when LFO is moving the voice away from home
        ctx.beginPath();
        ctx.arc(anchor.sx, anchor.sy, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // 4b. Plumb line from live orb down to floor shadow ring (unmistakable 3D depth & height cue!)
      ctx.beginPath();
      ctx.moveTo(live.sx, live.sy);
      ctx.lineTo(floor.sx, floor.sy);
      ctx.strokeStyle = rgba(col, isSel ? 0.65 : 0.32);
      ctx.lineWidth = isSel ? 1.6 : 1;
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Ear-level tick on plumb line
      const earTick = project(p.wx, 0, p.wz);
      ctx.beginPath();
      ctx.moveTo(earTick.sx - 4, earTick.sy);
      ctx.lineTo(earTick.sx + 4, earTick.sy);
      ctx.strokeStyle = rgba(col, isSel ? 0.65 : 0.28);
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Floor shadow ellipse
      ctx.beginPath();
      ctx.ellipse(floor.sx, floor.sy, r * 0.72, r * 0.34, 0, 0, Math.PI * 2);
      ctx.fillStyle = rgba(col, isSel ? 0.32 : 0.16);
      ctx.fill();
      ctx.strokeStyle = rgba(col, isSel ? 0.75 : 0.38);
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 4c. Real-time Audio Energy Pulse Halo + Ping ring on voice selection
      if (meter > 0.04) {
        ctx.beginPath();
        ctx.arc(live.sx, live.sy, r + 4 + meter * 14, 0, Math.PI * 2);
        ctx.fillStyle = rgba(col, 0.12 + meter * 0.24);
        ctx.fill();
      }
      if (pingKey === v.key && nowMs - pingAt < 600) {
        const u = (nowMs - pingAt) / 600;
        ctx.beginPath();
        ctx.arc(live.sx, live.sy, r + u * 26, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(col, (1 - u) * 0.85);
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Keep the individual paths and floor pins behind a shared orb.
      if (!p.stack.length) { ctx.restore(); continue; }

      // 4d. Translucent Luminous Voice Orb
      const grad = ctx.createRadialGradient(live.sx - r * 0.32, live.sy - r * 0.35, r * 0.15, live.sx, live.sy, r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.28, rgba(col, 0.92));
      grad.addColorStop(1, col);
      ctx.beginPath();
      ctx.arc(live.sx, live.sy, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = isSel ? 2.5 : isHov ? 2 : 1.5;
      ctx.strokeStyle = isSel ? '#ffffff' : 'rgba(255,255,255,0.88)';
      ctx.stroke();
      if (isSel) {
        ctx.beginPath();
        ctx.arc(live.sx, live.sy, r + 3.5, 0, Math.PI * 2);
        ctx.strokeStyle = '#1d5bff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // 4e. Crisp Instrument / Voice Glyph inside the orb + Numbered Voice Badge when split into individual voices!
      const path2d = iconPath(v.sign);
      if (path2d) {
        const icScale = (r * 1.12) / 24;
        ctx.save();
        ctx.translate(live.sx - 12 * icScale, live.sy - 12 * icScale);
        ctx.scale(icScale, icScale);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke(path2d);
        ctx.restore();
      }
      if (v.voiceIndex != null) {
        const bx = live.sx + r * 0.72, by = live.sy - r * 0.72;
        ctx.beginPath();
        ctx.arc(bx, by, 7.5, 0, Math.PI * 2);
        ctx.fillStyle = isSel ? '#1d5bff' : '#1c1e21';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 9.5px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(v.voiceIndex + 1), bx, by + 0.5);
      }

      // 4f. Direct Vertical Elevation Handle (▲/▼) on selected orb (zero hidden modifier needed!)
      if (p.elevBtn) {
        const ex = p.elevBtn.sx, ey = p.elevBtn.sy;
        ctx.beginPath();
        ctx.moveTo(anchor.sx, anchor.sy - r);
        ctx.lineTo(ex, ey + 9);
        ctx.strokeStyle = '#1d5bff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(ex, ey, 9, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#1d5bff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        // Up/down chevrons inside handle
        ctx.beginPath();
        ctx.moveTo(ex - 3.5, ey - 1.5); ctx.lineTo(ex, ey - 5); ctx.lineTo(ex + 3.5, ey - 1.5);
        ctx.moveTo(ex - 3.5, ey + 1.5); ctx.lineTo(ex, ey + 5); ctx.lineTo(ex + 3.5, ey + 1.5);
        ctx.strokeStyle = '#1d5bff';
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
      }

      ctx.restore();
    }

    // 5. Draw front 3 translucent glass faces + crisp beveled acrylic wireframe edges!
    for (let i = 3; i < 6; ++i) drawFace(FACES[i], 0.55);

    /** @type {[number, number][]} */
    const EDGES = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
    ctx.save();
    for (const [a, b] of EDGES) {
      const pa = P3[a], pb = P3[b];
      if (!pa || !pb) continue;
      const frontEdge = (pa.cz + pb.cz) * 0.5 < 4.2;
      ctx.beginPath();
      ctx.moveTo(pa.sx, pa.sy);
      ctx.lineTo(pb.sx, pb.sy);
      ctx.strokeStyle = frontEdge ? 'rgba(64, 103, 121, 0.52)' : 'rgba(64, 103, 121, 0.24)';
      ctx.lineWidth = frontEdge ? 1.5 : 1;
      ctx.stroke();
    }
    ctx.restore();

    // Give the chosen name first pick of clear space, above the glass.
    // The listener and other names yield if no whole label fits.
    const fronts = projected.filter(p => p.stack.length).reverse();
    const occupied = fronts.flatMap(p => [
      { x: p.live.sx, y: p.live.sy, w: p.r + 5, h: p.r + 5 },
      ...(p.elevBtn ? [{ x: p.elevBtn.sx, y: p.elevBtn.sy, w: 11, h: 11 }] : [])
    ]);
    occupied.push({ x: earPt.sx, y: earPt.sy, w: 10, h: 10 });
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    /** @param {ProjPt} point @param {number} radius @param {string} text
     * @param {boolean} selected @param {number} [extra] */
    function caption(point, radius, text, selected, extra = 0) {
      if (!ctx) return undefined;
      ctx.font = '600 12px "Avenir Next", system-ui, sans-serif';
      const limit = Math.max(24, Math.min(selected ? 240 : 108, cw - (o.small ? 120 : 66)));
      const chars = Array.from(text);
      const format = (/** @type {string} */ name) => extra ? msg('cube-stack', { name, count: extra }) : name;
      if (chars.length > 64) chars.length = 64;
      let label = format(chars.join('') === text ? text : chars.join('') + '…');
      while (chars.length && ctx.measureText(label).width > limit) {
        chars.pop();
        label = format(chars.join('') + '…');
      }
      const w = ctx.measureText(label).width / 2 + 6, h = 10;
      const margin = (o.small ? 54 : 27) + w;
      const spots = [[0, radius + 17], [w + radius + 8, 0], [-w - radius - 8, 0], [0, -radius - 17]];
      const options = spots.map(([dx, dy]) => ({
        x: clamp(point.sx + (dx ?? 0), margin, cw - margin),
        y: clamp(point.sy + (dy ?? 0), o.small ? 69 : 48, ch - 12), w, h
      }));
      // On a crowded stage, look further from the chosen orb.
      if (selected) {
        for (let y = ch - 12; y >= (o.small ? 69 : 48); y -= 22) {
          for (const x of [cw / 2, margin, cw - margin]) options.push({ x, y, w, h });
        }
      }
      const spot = options.find(q => !occupied.some(b => Math.abs(b.x - q.x) < b.w + w + 1 && Math.abs(b.y - q.y) < b.h + h + 1));
      if (!spot) return undefined;
      occupied.push(spot);
      ctx.fillStyle = selected ? '#1c1e21' : 'rgba(248,250,251,.96)';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(spot.x - w, spot.y - h, w * 2, h * 2, 5);
      else ctx.rect(spot.x - w, spot.y - h, w * 2, h * 2);
      ctx.fill();
      ctx.fillStyle = selected ? '#ffffff' : '#1c1e21';
      ctx.fillText(label, spot.x, spot.y);
      return spot;
    }
    for (const p of fronts) {
      const badge = caption(p.live, p.r, p.v.name, p.v.selected, p.stack.length - 1);
      if (badge && p.stack.length > 1) p.badge = badge;
    }
    caption(earPt, 9, msg('stage-ear'), false);
    ctx.restore();

    syncA11y();
    told();
    return true;
  }

  root.S88Frames?.on(stageEl, render);

  // ---- Per-Voice Identity & 3D LFO Sculptor Strip (below the translucent cube)
  const sel = o.selected();
  const lfoPanel = h('div', { class: 'sc-lfo' });
  const coords = h('span', { class: 'sc-coords' });
  /** @type {RangeControl | null} */
  let heightBar = null;
  let said = '';
  /** the numbers of the chosen one go with the hand */
  const saysPlace = () => {
    const v = o.selected();
    if (!v || v.key !== sel?.key) return;
    const text = `X ${Math.round(v.x)} · Y ${Math.round(v.height)} · Z ${Math.round(v.depth)}`;
    if (text === said) return;
    said = coords.textContent = text;
    if (heightBar && heightBar.stands?.() !== v.height) heightBar.sees?.(v.height);
  };
  told = saysPlace;
  saysPlace();
  if (sel) {
    const lfo = sel.lfo;
    const splitCtrl = o.split && sel.strip.t != null && sel.strip.pad == null && (sel.canSplit || sel.voiceIndex != null)
      ? (sel.voiceIndex != null
        ? [
            h('button', { type: 'button', class: 'pl-b sc-mini', 'data-k': 'cube.vless', disabled: (sel.voiceCount || 2) <= 2, title: msg('cube-voices-less'), onclick: () => { if (sel.strip.t != null) o.split?.(sel.strip.t, Math.max(2, (sel.voiceCount || 4) - 1)); } }, '−'),
            h('button', { type: 'button', class: 'pl-b sc-mini', 'data-k': 'cube.vmore', disabled: (sel.voiceCount || 2) >= 8, title: msg('cube-voices-more'), onclick: () => { if (sel.strip.t != null) o.split?.(sel.strip.t, Math.min(8, (sel.voiceCount || 4) + 1)); } }, '+'),
            h('button', { type: 'button', class: 'pl-b sc-mini sc-split', 'data-k': 'cube.combine', title: msg('cube-combine-tip'), onclick: () => { selectedVoiceKey = ''; if (sel.strip.t != null) o.split?.(sel.strip.t, 0); } }, msg('cube-combine'))
          ]
        : [
            h('button', { type: 'button', class: 'pl-b sc-mini sc-split', 'data-k': 'cube.split', title: msg('stage-split-tip'), onclick: () => { if (sel.strip.t != null) { selectedVoiceKey = `t${sel.strip.t}.v0`; o.split?.(sel.strip.t, -1); } } }, msg('stage-split'))
          ])
      : [];
    const head = h('div', { class: 'sc-lfo-head', style: { '--c': sel.color } },
      h('span', { class: 'sc-dot' }, icon(sel.sign, 15)),
      h('b', { class: 'sc-vname' }, sel.name),
      coords,
      h('div', { class: 'sc-vacts' },
        ...splitCtrl,
        o.solo && h('button', { type: 'button', class: 'pl-b sc-mini', 'data-k': 'cube.solo', 'aria-pressed': String(!!sel.solo), title: msg('daw-solo-button', { name: sel.name }), onclick: () => o.solo?.(sel.strip) }, msg('daw-solo-short')),
        o.mute && h('button', { type: 'button', class: 'pl-b sc-mini', 'data-k': 'cube.mute', 'aria-pressed': String(!!sel.mute), title: msg('daw-mute-button', { name: sel.name }), onclick: () => o.mute?.(sel.strip) }, msg('daw-mute-short')),
        sel.voiceIndex == null && h('button', { type: 'button', class: 'pl-b sc-mini', 'data-k': 'cube.leave', title: msg('stage-leave'), onclick: () => o.leave(sel.strip) }, icon('close', 12))
      )
    );

    const shapes = Wd?.choiceGroup ? Wd.choiceGroup({
      label: msg('cube-lfo-shape'),
      items: LFO_SHAPES.map(s => ({ value: s.v, label: msg(s.key), key: 'cube.lfo.' + s.id })),
      read: () => lfo.shape,
      choose: v => { o.setLfo(sel.strip, { shape: Number(v) }); o.done(); }
    }) : null;

    const lfoKnobs = h('div', { class: 'sc-lfo-knobs' });
    const fmtRate = (/** @type {number} */ v) => lfo.sync
      ? division(v)
      : msg('cube-lfo-hertz', { rate: (0.03 * Math.pow(133.333333, clamp(v, 0, 100) / 100)).toFixed(2) });

    // Always show Height bar + LFO controls when LFO is active
    lfoKnobs.append(
      heightBar = range({
        id: 'cube.height.' + sel.key, label: msg('stage-height'), about: msg('stage-height-tip', { name: sel.name }),
        min: -100, max: 100, def: 0, mid: true, value: sel.height, color: sel.color,
        format: (/** @type {number} */ v) => (v > 0 ? '+' : '') + Math.round(v),
        set: (/** @type {number} */ v, /** @type {string} */ drag) => o.place(sel.strip, { height: Math.round(v) }, drag),
        done: o.done
      })
    );
    if (lfo.shape > 0) {
      lfoKnobs.append(
        h('button', {
          type: 'button', class: 'pl-b sc-sync', 'data-k': 'cube.lfo.sync',
          'aria-pressed': String(!!lfo.sync), title: msg('cube-lfo-sync-tip'),
          onclick: () => { o.setLfo(sel.strip, { sync: lfo.sync ? 0 : 1 }); o.done(); }
        }, lfo.sync ? msg('cube-lfo-sync') : msg('cube-lfo-free')),
        range({
          id: 'cube.lfo.rate.' + sel.key, label: msg('cube-lfo-rate'), about: msg('cube-lfo-rate-tip'),
          min: 0, max: 100, def: 32, value: lfo.rate, color: sel.color, format: fmtRate,
          set: (/** @type {number} */ v, /** @type {string} */ drag) => o.setLfo(sel.strip, { rate: Math.round(v) }, drag), done: o.done
        }),
        range({
          id: 'cube.lfo.size.' + sel.key, label: msg('cube-lfo-size'), about: msg('cube-lfo-size-tip'),
          min: 0, max: 100, def: 40, value: lfo.size, color: sel.color, format: (/** @type {number} */ v) => Math.round(v) + '%',
          set: (/** @type {number} */ v, /** @type {string} */ drag) => o.setLfo(sel.strip, { size: Math.round(v) }, drag), done: o.done
        }),
        range({
          id: 'cube.lfo.tilt.' + sel.key, label: msg('cube-lfo-tilt'), about: msg('cube-lfo-tilt-tip'),
          min: -90, max: 90, def: 20, mid: true, value: lfo.tilt, color: sel.color, format: (/** @type {number} */ v) => Math.round(v) + '°',
          set: (/** @type {number} */ v, /** @type {string} */ drag) => o.setLfo(sel.strip, { tilt: Math.round(v) }, drag), done: o.done
        }),
        range({
          id: 'cube.lfo.phase.' + sel.key, label: msg('cube-lfo-phase'), about: msg('cube-lfo-phase-tip'),
          min: 0, max: 360, def: 0, value: lfo.phase, color: sel.color, format: (/** @type {number} */ v) => Math.round(v) + '°',
          set: (/** @type {number} */ v, /** @type {string} */ drag) => o.setLfo(sel.strip, { phase: Math.round(v) }, drag), done: o.done
        })
      );
    }

    const lfoRow = h('div', { class: 'sc-lfo-row' },
      h('span', { class: 'sc-lfo-tag' }, msg('cube-lfo-title')),
      shapes,
      h('button', {
        type: 'button', class: 'pl-b sc-canon', 'data-k': 'cube.canon',
        title: o.inCanon(sel.strip).tip, 'aria-pressed': String(o.inCanon(sel.strip).on), disabled: !o.inCanon(sel.strip).can,
        onclick: () => o.canon(sel.strip)
      }, msg('stage-canon'))
    );
    lfoPanel.append(head, lfoRow, lfoKnobs);
  } else {
    lfoPanel.append(h('div', { class: 'sc-empty' }, msg('cube-pick-voice')));
  }

  // ---- Voice Roster & Wings Bar (instant voice identification + click to focus/ping or add into cube)
  const roster = h('div', { class: 'sc-roster' });
  for (const v of o.voices()) {
    const chip = h('button', {
      type: 'button',
      class: 'pl-b sc-chip in' + (v.selected ? ' on' : '') + (v.lfo.shape > 0 ? ' moving' : ''),
      'data-k': 'cube.chip.' + v.key,
      style: { '--c': v.color },
      title: msg('cube-chip-tip', { name: v.name }),
      onclick: () => { pingKey = v.key; pingAt = performance.now(); o.choose(v.strip); }
    }, h('span', { class: 'sc-dot' }, icon(v.sign, 14)), h('span', null, v.name), v.lfo.shape > 0 && h('i', { class: 'sc-orb-mark', 'aria-hidden': 'true' }));
    roster.append(chip);
  }
  for (const w of o.wings()) {
    const chip = h('button', {
      type: 'button',
      class: 'pl-b sc-chip out',
      'data-k': 'cube.wing.' + w.key,
      style: { '--c': w.color },
      title: msg('cube-add-tip', { name: w.name }),
      onclick: () => o.enter(w.strip)
    }, h('span', { class: 'sc-dot' }, icon(w.sign, 14)), h('span', null, w.name), icon('plus', 11));
    roster.append(chip);
  }

  box.append(stageEl, lfoPanel, roster);
  return box;
}

/** Mount the 3D Space Cube wired directly to Stage helpers (keeps daw-stage.js lean).
 * @param {SpaceCubeStageMount} m */
function mountStage(m) {
  const { small, each, song, act, paint, St, keyOf, nameOf, signOf, hueOf, chosen, choose, isMute, put, once, side, clock, meter } = m;
  if (side) {
    const sizeBar = side.querySelector('[data-k="stage.size"], .rg');
    const aspBar = root.S88Plain.range({
      id: 'stage.aspect', song: 'stage.aspect', label: msg('stage-aspect'), about: msg('stage-aspect-tip'),
      min: 0, max: 100, def: 50, mid: true, value: St.of().aspect ?? 50, color: '#1c1e21', disabled: !song().stage,
      format: (/** @type {number} */ v) => msg('cube-width-readout', { value: Math.pow(2, (v - 50) / 50).toFixed(1) }),
      set: (/** @type {number} */ v, /** @type {string} */ drag) => { act('stage.aspect', { value: Math.round(v) }, drag); },
      done: paint
    });
    if (sizeBar?.parentElement === side) sizeBar.after(aspBar); else side.append(aspBar);
  }
  const whereIs3d = (/** @type {StageStrip} */ a) => {
    const q = St.at3d(a, song());
    if (q) return q;
    if (St.standing(song()).length || a.pad != null) return null;
    const raw = a.g != null ? song().buses?.[a.g] : song().tracks[a.t ?? 0];
    if (!raw) return null;
    return { x: raw.pan || 0, depth: St.FRONT, height: raw.height || 0, lfo: St.lfoOf(raw.spaceLfo) };
  };
  const isSolo = (/** @type {StageStrip} */ a) => {
    if (a.g != null) return !!song().buses?.[a.g]?.solo;
    const tr = song().tracks[a.t ?? 0];
    if (!tr) return false;
    return a.pad != null ? !!((tr.padSolo || 0) & (1 << a.pad)) : !!tr.solo;
  };
  /** @param {StageStrip} a @returns {number} */
  const meterOf = a => (meter ? meter(a) : 0);
  const voiceKey = (/** @type {StageStrip} */ a) => a.v != null ? `t${a.t}.v${a.v}` : keyOf(a);
  const voiceList = () => {
    /** @type {SpaceCubeVoice[]} */
    const out = [];
    for (const a of each) {
      if (a.t != null && a.pad == null) {
        const trk = a.t;
        const tr = song().tracks[trk];
        const vps = tr?.voicePlaces;
        if (vps && vps.length > 0 && whereIs3d(a)) {
          const baseName = nameOf(a), sign = signOf(a), col = hueOf(a), mute = !!isMute(a), solo = isSolo(a);
          vps.forEach((vp, vi) => {
            const strip = { t: trk, v: vi };
            const k = voiceKey(strip);
            out.push({
              key: k, strip, name: `${baseName} ${vi + 1}`, sign, color: col,
              x: clamp(vp.x || 0, -100, 100), height: clamp(vp.height || 0, -100, 100), depth: clamp(vp.depth ?? St.FRONT, 0, 100),
              lfo: St.lfoOf(vp.lfo), selected: chosen(a) && selectedVoiceKey === k,
              mute, solo, drum: false, voiceIndex: vi, voiceCount: vps.length
            });
          });
          continue;
        }
      }
      const q = whereIs3d(a);
      if (!q) continue;
      const tr = a.t != null ? song().tracks[a.t] : null;
      const k = voiceKey(a);
      out.push({
        key: k, strip: a, name: nameOf(a), sign: signOf(a), color: hueOf(a),
        x: q.x, height: q.height, depth: q.depth, lfo: q.lfo,
        selected: chosen(a),
        mute: !!isMute(a), solo: isSolo(a), drum: a.pad != null,
        canSplit: a.t != null && a.pad == null && !!tr && tr.mode !== 3
      });
    }
    if (out.length && !out.some(v => v.selected)) {
      const fallback = out.find(v => chosen(v.strip.v != null && v.strip.t != null ? { t: v.strip.t } : v.strip)) || out[0];
      if (fallback) fallback.selected = true;
    }
    return out;
  };
  const toWing = (/** @type {StageStrip} */ a) => ({ key: keyOf(a), strip: a, name: nameOf(a), sign: signOf(a), color: hueOf(a) });
  const el = create({
    small: !!small,
    voices: voiceList,
    wings: () => each.filter(a => !whereIs3d(a)).map(toWing),
    selected: () => {
      const list = voiceList();
      return list.find(v => v.selected) || list[0] || null;
    },
    stageOn: () => St.on(),
    readAspect: () => St.of().aspect ?? 50,
    setAspect: (value, merge) => { if (!St.on()) act('stage.on', {}, merge); act('stage.aspect', { value }, merge); },
    readEar: () => St.of().ear ?? 30,
    readWalls: () => St.of().walls ?? 40,
    clock: clock || (() => ({ playing: false, bpm: song()?.bpm || 120, pos16: 0 })),
    meter: meterOf,
    place: (a, to, merge) => put(a, to, merge),
    enter: a => { put(a, { depth: St.FRONT, height: 0 }, once()); paint(); },
    leave: a => { act('stage.leave', { ...a }); paint(); },
    choose: a => { selectedVoiceKey = a.v == null ? '' : voiceKey(a); choose(a.v != null && a.t != null ? { t: a.t } : a); paint(); },
    solo: a => {
      if (a.g != null) act('bus.solo', { g: a.g });
      else if (a.pad != null) act('pad.solo', { t: a.t, pad: a.pad });
      else act('track.solo', { t: a.t });
      paint();
    },
    mute: a => {
      if (a.g != null) act('bus.mute', { g: a.g });
      else if (a.pad != null) act('pad.mute', { t: a.t, pad: a.pad });
      else act('track.mute', { t: a.t });
      paint();
    },
    setLfo: (a, patch, merge) => { if (!St.on()) act('stage.on', {}, merge); act('stage.lfo', { ...a, ...patch }, merge); },
    split: (t, count) => { act('stage.split', count < 0 ? { t } : { t, count }); paint(); },
    canon: a => { act('stage.canon', { ...a }); paint(); },
    inCanon: a => {
      const no = root.S88C.can('stage.canon', { ...a }) ? '' : root.S88C.whyNot('stage.canon', { ...a });
      return { can: !no, on: !no && St.inCanon({ ...a }, song()), tip: no || msg('stage-canon-tip') };
    },
    done: paint
  });
  return side ? root.S88Plain.h('div', { class: 'sg sg-cube' + (small ? ' small' : '') + (St.on() ? '' : ' off') }, root.S88Plain.h('div', { class: 'sg-main' }, el), side) : el;
}

root.S88SpaceCube = { create, mountStage, spaceLfoAt };
})();
