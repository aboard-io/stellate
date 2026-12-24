// Stellate 88 — Standalone Semantic Zooming Stage (GPL-3.0-or-later)
// Zero-dependency 2D zoomable UI engine built on camera.js (van Wijk & Nuij trajectories,
// wheel/trackpad discrimination, viewport culling, auto-fitted scaled DOM boxes).
import './camera.js';

const core = globalThis.S88SurfaceCore;

/**
 * Semantic zooming canvas + DOM stage.
 * Renders far marks on a high-DPI 2D canvas and mounts DOM cards only when visible and close enough.
 */
export class ZoomStage {
  /**
   * @param {HTMLElement} container
   * @param {import('./index').ZoomStageOptions} options
   */
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.items = [];
    this.byId = new Map();
    this.mounted = new Map();
    this.fitCache = new Map();
    this.selectedId = null;
    this.stack = [];
    this.view = { x: 0, y: 0, z: 1 };
    this.flightId = 0;
    this.dirty = true;
    this.rafId = 0;
    this.width = 1;
    this.height = 1;
    this.wheel = core.createWheelClassifier();
    this.reducedMotion =
      typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

    this.root = document.createElement('div');
    this.root.className = 's88z-stage';
    this.root.tabIndex = 0;

    this.canvas = document.createElement('canvas');
    this.canvas.className = 's88z-canvas';
    this.ctx = this.canvas.getContext('2d');

    this.layer = document.createElement('div');
    this.layer.className = 's88z-layer';
    this.root.append(this.canvas, this.layer);

    if (options.controls !== false) {
      this.hud = document.createElement('div');
      this.hud.className = 's88z-hud';
      this.hud.innerHTML =
        '<button type="button" data-z="out" aria-label="Zoom out">&minus;</button>' +
        '<button type="button" data-z="fit" aria-label="Fit all">Fit</button>' +
        '<button type="button" data-z="in" aria-label="Zoom in">+</button>';
      this.hud.addEventListener('click', ev => {
        const btn = ev.target.closest('button[data-z]');
        if (!btn) return;
        const act = btn.dataset.z;
        if (act === 'fit') this.flyHome();
        else if (act === 'in') this.zoomBy(1.45);
        else if (act === 'out') this.zoomBy(1 / 1.45);
      });
      this.root.append(this.hud);
    }

    if (options.minimap !== false) {
      this.mini = document.createElement('canvas');
      this.mini.className = 's88z-mini';
      this.mini.setAttribute('aria-label', 'Overview map');
      this.miniCtx = this.mini.getContext('2d');
      this._bindMinimap();
      this.root.append(this.mini);
    }

    container.append(this.root);
    this._bindEvents();
    this._measure();

    if (typeof ResizeObserver === 'function') {
      this.ro = new ResizeObserver(() => this._measure());
      this.ro.observe(this.root);
    }
    this._onResize = () => this._measure();
    addEventListener('resize', this._onResize);

    if (options.items) this.setItems(options.items);
    if (options.hashRouting) this._readHash();
    this._onHash = () => {
      if (this.options.hashRouting) this._readHash();
    };
    if (options.hashRouting) addEventListener('hashchange', this._onHash);

    if (!options.hashRouting || !location.hash.slice(1)) {
      const home = this._homeView();
      this.view = home;
    }
    this._schedule();
  }

  /** Replace the items displayed on the plane. */
  setItems(items) {
    this.items = Array.isArray(items) ? items : [];
    this.byId.clear();
    for (const it of this.items) this.byId.set(it.id, it);
    for (const [id, entry] of this.mounted) {
      if (!this.byId.has(id)) {
        entry.wrap.remove();
        this.mounted.delete(id);
      }
    }
    this.bounds = this._computeBounds();
    this.dirty = true;
    this._schedule();
  }

  /** Compute the bounding box covering all world items. */
  _computeBounds() {
    if (!this.items.length) return { x: 0, y: 0, w: 1000, h: 700 };
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity;
    for (const it of this.items) {
      x0 = Math.min(x0, it.x);
      y0 = Math.min(y0, it.y);
      x1 = Math.max(x1, it.x + it.w);
      y1 = Math.max(y1, it.y + it.h);
    }
    return { x: x0, y: y0, w: Math.max(10, x1 - x0), h: Math.max(10, y1 - y0) };
  }

  _minZoom() {
    if (this.options.minZoom != null) return this.options.minZoom;
    const b = this.bounds || { w: 1000, h: 700 };
    return Math.min(this.width / (b.w * 1.4), this.height / (b.h * 1.4), 0.5);
  }

  _maxZoom() {
    return this.options.maxZoom == null ? 24 : this.options.maxZoom;
  }

  _homeView() {
    const b = this.bounds || this._computeBounds();
    return core.holdRect(b, { width: this.width, height: this.height }, {
      pad: this.options.pad == null ? 0.9 : this.options.pad,
      minZoom: this._minZoom(),
      maxZoom: this._maxZoom(),
    });
  }

  _clampView(v) {
    const b = this.bounds || { x: 0, y: 0, w: 1000, h: 700 };
    const z = core.clamp(v.z, this._minZoom(), this._maxZoom());
    const x = core.clamp(v.x, b.x - (this.width / z) * 0.75, b.x + b.w - (this.width / z) * 0.25);
    const y = core.clamp(v.y, b.y - (this.height / z) * 0.75, b.y + b.h - (this.height / z) * 0.25);
    return { x, y, z };
  }

  /** Set the camera directly without animation. */
  setView(view) {
    this.flightId++;
    this.view = this._clampView(view);
    this.dirty = true;
    this._schedule();
  }

  /** Smoothly fly the camera to frame an item (or item ID) using van Wijk & Nuij trajectories. */
  flyTo(target, opts = {}) {
    const item = typeof target === 'string' ? this.byId.get(target) : target;
    if (!item) return false;
    if (opts.pushStack !== false && this.selectedId !== item.id) {
      this.stack.push(this.selectedId);
    }
    this.selectedId = item.id;
    const to = core.holdRect(item, { width: this.width, height: this.height }, {
      pad: opts.pad == null ? 0.86 : opts.pad,
      minZoom: this._minZoom(),
      maxZoom: this._maxZoom(),
    });
    if (this.options.onSelect) this.options.onSelect(item);
    if (this.options.hashRouting) this._writeHash(item.id);
    this._fly(to, opts);
    return true;
  }

  /** Fly back out to fit the whole world. */
  flyHome(opts = {}) {
    this.stack.length = 0;
    this.selectedId = null;
    if (this.options.onSelect) this.options.onSelect(null);
    if (this.options.hashRouting) this._writeHash('');
    this._fly(this._homeView(), opts);
  }

  /** Zoom out one step along the selection/history stack (Escape behavior). */
  back() {
    while (this.stack.length) {
      const prevId = this.stack.pop();
      if (!prevId) {
        this.flyHome();
        return;
      }
      const prev = this.byId.get(prevId);
      if (prev) {
        this.flyTo(prev, { pushStack: false });
        return;
      }
    }
    this.flyHome();
  }

  /** Zoom relative to a screen pixel (defaults to stage center). */
  zoomBy(factor, px = this.width / 2, py = this.height / 2, opts = {}) {
    const next = core.zoomAtPoint(this.view, factor, px, py, {
      minZoom: this._minZoom(),
      maxZoom: this._maxZoom(),
    });
    if (opts.animate === false) this.setView(next);
    else this._fly(next, { durationMs: opts.durationMs || 150 });
  }

  _fly(toView, opts = {}) {
    const id = ++this.flightId;
    const target = this._clampView(toView);
    const traj = core.flyTrajectory(this.view, target, { width: this.width, height: this.height }, {
      durationMs: opts.durationMs,
      reducedMotion: this.reducedMotion.matches,
    });
    if (traj.durationMs === 0) {
      this.view = target;
      this.dirty = true;
      this._schedule();
      if (opts.onDone) opts.onDone();
      return;
    }
    const t0 = performance.now();
    const tick = now => {
      if (id !== this.flightId) return;
      const t = core.clamp((now - t0) / traj.durationMs, 0, 1);
      this.view = this._clampView(traj.sample(t));
      this.dirty = true;
      this._renderNow();
      if (t < 1) requestAnimationFrame(tick);
      else if (opts.onDone) opts.onDone();
    };
    requestAnimationFrame(tick);
  }

  _levelOf(item, curLevel = 0) {
    if (this.options.levelOf) return this.options.levelOf(item, this.view, curLevel);
    if (item.kind === 'folder') return 0;
    const pxW = item.w * this.view.z;
    const pxH = item.h * this.view.z;
    const hy = curLevel > 0 ? 0.86 : 1;
    if (pxW < 90 * hy || pxH < 46 * hy) return 0;
    if (pxW < 230 * hy) return 1;
    if (pxW < 420 * hy) return 2;
    return 3;
  }

  _hitAt(clientX, clientY) {
    const rect = this.root.getBoundingClientRect();
    const wx = this.view.x + (clientX - rect.left) / this.view.z;
    const wy = this.view.y + (clientY - rect.top) / this.view.z;
    let best = null;
    for (const it of this.items) {
      if (wx >= it.x && wx <= it.x + it.w && wy >= it.y && wy <= it.y + it.h) {
        if (!best || it.w * it.h <= best.w * best.h) best = it;
      }
    }
    return best;
  }

  _measure() {
    const r = this.root.getBoundingClientRect();
    this.width = Math.max(1, r.width || this.container.clientWidth || 800);
    this.height = Math.max(1, r.height || this.container.clientHeight || 500);
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    if (this.ctx) this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.mini) {
      const mr = this.mini.getBoundingClientRect();
      const mw = Math.max(1, Math.round(mr.width || 176));
      const mh = Math.max(1, Math.round(mr.height || 112));
      this.mini.width = Math.round(mw * dpr);
      this.mini.height = Math.round(mh * dpr);
      if (this.miniCtx) this.miniCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.miniW = mw;
      this.miniH = mh;
    }
    this.dirty = true;
    this._schedule();
  }

  _schedule() {
    if (this.rafId || this.destroyed) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = 0;
      if (this.dirty && !this.destroyed) this._renderNow();
    });
  }

  _renderNow() {
    this.dirty = false;
    this._drawCanvas();
    this._syncDom();
    if (this.mini) this._drawMinimap();
  }

  _drawCanvas() {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.clearRect(0, 0, this.width, this.height);
    const vp = { width: this.width, height: this.height };
    const v = this.view;

    for (const it of this.items) {
      if (!core.isVisible(it, v, vp, 40)) continue;
      const sx = (it.x - v.x) * v.z;
      const sy = (it.y - v.y) * v.z;
      const sw = it.w * v.z;
      const sh = it.h * v.z;
      if (this.options.drawFar) {
        this.options.drawFar(ctx, it, sx, sy, sw, sh, v);
        continue;
      }
      if (it.kind === 'folder') {
        const color = it.color || '#4d5358';
        ctx.fillStyle = color + '18';
        ctx.strokeStyle = color + '66';
        ctx.lineWidth = Math.max(1, Math.min(2, v.z * 2));
        this._roundRect(ctx, sx, sy, sw, sh, Math.min(14, sw * 0.04));
        ctx.fill();
        ctx.stroke();
        const headPx = Math.max(11, Math.min(26, (it.head || 48) * v.z * 0.56));
        if (sw > 46 && sh > 24) {
          ctx.fillStyle = color;
          ctx.font = `700 ${headPx}px "Avenir Next", system-ui, sans-serif`;
          ctx.fillText(it.name || it.id, sx + 10, sy + headPx + 6, Math.max(8, sw - 20));
        }
      } else {
        const color = it.color || '#3566bf';
        ctx.fillStyle = this.selectedId === it.id ? '#ffffff' : '#f4f6f6';
        ctx.strokeStyle = this.selectedId === it.id ? color : 'rgba(28,30,33,0.18)';
        ctx.lineWidth = this.selectedId === it.id ? 2 : 1;
        this._roundRect(ctx, sx, sy, sw, sh, Math.min(10, Math.min(sw, sh) * 0.12));
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.fillRect(sx, sy, Math.min(sw, Math.max(3, 4 * v.z)), sh);
        if (sw > 28 && sh > 16) {
          ctx.fillStyle = '#1c1e21';
          const fs = core.clamp(sh * 0.24, 10, 18);
          ctx.font = `600 ${fs}px "Avenir Next", system-ui, sans-serif`;
          ctx.fillText(it.name || it.id, sx + 9, sy + fs + 7, Math.max(8, sw - 16));
        }
      }
    }
  }

  _roundRect(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  _syncDom() {
    const vp = { width: this.width, height: this.height };
    const v = this.view;
    const live = new Set();
    const toFit = [];

    for (const it of this.items) {
      if (!core.isVisible(it, v, vp, 60)) continue;
      const cur = this.mounted.get(it.id);
      const level = this._levelOf(it, cur ? cur.level : 0);
      if (level <= 0) continue;
      live.add(it.id);
      const sig = it.sig ? it.sig() : '';
      let entry = cur;
      if (!entry || entry.level !== level || entry.sig !== sig) {
        if (entry) entry.wrap.remove();
        const wrap = document.createElement('div');
        wrap.className = 's88z-item';
        wrap.dataset.id = it.id;
        wrap.dataset.level = String(level);
        const node = this._buildNode(it, level);
        wrap.append(node);
        this.layer.append(wrap);
        entry = { wrap, node, level, sig, item: it };
        this.mounted.set(it.id, entry);
        if (level === 3 && node.classList.contains('s88z-card')) {
          toFit.push([it, node, node.querySelector('[data-fit-inner]') || node]);
        }
      }
      entry.wrap.classList.toggle('is-selected', this.selectedId === it.id);
      const sx = (it.x - v.x) * v.z;
      const sy = (it.y - v.y) * v.z;
      entry.wrap.style.transform = `translate3d(${sx}px, ${sy}px, 0) scale(${v.z})`;
      entry.wrap.style.width = it.w + 'px';
      entry.wrap.style.height = it.h + 'px';
    }

    for (const [id, entry] of this.mounted) {
      if (!live.has(id)) {
        entry.wrap.remove();
        this.mounted.delete(id);
      }
    }
    for (const [it, box, inner] of toFit) {
      core.fitScaledBox(it, box, inner, {
        cache: this.fitCache,
        cacheKey: `${it.id}|${it.sig ? it.sig() : ''}`,
        minWidth: Math.max(320, it.w * 1.1),
      });
    }
  }

  _buildNode(item, level) {
    if (this.options.render) {
      const custom = this.options.render(item, level, this);
      if (custom) {
        const D = level === 1 ? Math.max(180, item.w * 0.72) : level === 2 ? Math.max(300, item.w) : item.d3 || Math.max(420, item.w * 1.25);
        custom.style.width = D + 'px';
        custom.style.height = (D * item.h) / item.w + 'px';
        custom.style.transform = `scale(${item.w / D})`;
        return custom;
      }
    }
    const card = document.createElement('div');
    card.className = 's88z-card s88z-card-far';
    const D = Math.max(200, item.w);
    card.style.width = D + 'px';
    card.style.height = (D * item.h) / item.w + 'px';
    card.style.transform = `scale(${item.w / D})`;
    const b = document.createElement('b');
    b.textContent = item.name || item.id;
    card.append(b);
    if (item.subtitle) {
      const s = document.createElement('small');
      s.textContent = item.subtitle;
      card.append(s);
    }
    return card;
  }

  _miniTransform() {
    const b = this.bounds || this._computeBounds();
    const mw = this.miniW || 176;
    const mh = this.miniH || 112;
    const pad = 8;
    const scale = Math.min((mw - pad * 2) / b.w, (mh - pad * 2) / b.h);
    const ox = b.x - (mw / scale - b.w) / 2;
    const oy = b.y - (mh / scale - b.h) / 2;
    return { scale, ox, oy, mw, mh };
  }

  _drawMinimap() {
    const ctx = this.miniCtx;
    if (!ctx) return;
    const { scale, ox, oy, mw, mh } = this._miniTransform();
    ctx.clearRect(0, 0, mw, mh);
    for (const it of this.items) {
      const color = it.color || '#4d5358';
      ctx.fillStyle = it.kind === 'folder' ? color + '24' : color + 'bb';
      ctx.fillRect((it.x - ox) * scale, (it.y - oy) * scale, Math.max(1.5, it.w * scale), Math.max(1.5, it.h * scale));
    }
    const rx = (this.view.x - ox) * scale;
    const ry = (this.view.y - oy) * scale;
    const rw = (this.width / this.view.z) * scale;
    const rh = (this.height / this.view.z) * scale;
    ctx.strokeStyle = '#1c1e21';
    ctx.lineWidth = 1.5;
    ctx.fillStyle = 'rgba(28,30,33,0.08)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeRect(rx, ry, rw, rh);
  }

  _bindMinimap() {
    let down = false;
    const jump = (ev, instant) => {
      const r = this.mini.getBoundingClientRect();
      const { scale, ox, oy } = this._miniTransform();
      const wx = ox + (ev.clientX - r.left) / scale;
      const wy = oy + (ev.clientY - r.top) / scale;
      const to = {
        z: this.view.z,
        x: wx - this.width / 2 / this.view.z,
        y: wy - this.height / 2 / this.view.z,
      };
      if (instant) this.setView(to);
      else this._fly(to);
    };
    this.mini.addEventListener('pointerdown', ev => {
      ev.stopPropagation();
      down = true;
      this.mini.setPointerCapture(ev.pointerId);
      jump(ev, false);
    });
    this.mini.addEventListener('pointermove', ev => {
      if (down) jump(ev, true);
    });
    const end = () => {
      down = false;
    };
    this.mini.addEventListener('pointerup', end);
    this.mini.addEventListener('pointercancel', end);
  }

  _bindEvents() {
    const pointers = new Map();
    let panned = false;

    this._onWheel = ev => {
      if (ev.target.closest && ev.target.closest('.s88z-hud, .s88z-mini, [data-s88z-scroll]')) return;
      ev.preventDefault();
      this.flightId++;
      const rect = this.root.getBoundingClientRect();
      const px = ev.clientX - rect.left;
      const py = ev.clientY - rect.top;
      const isMouse = this.wheel.isMouseWheel(ev);
      const k = ev.deltaMode === 1 ? 16 : 1;
      if (ev.ctrlKey || ev.metaKey || isMouse) {
        const factor = Math.exp(-core.clamp(ev.deltaY * k, -160, 160) * (isMouse ? 0.0024 : 0.011));
        this.view = this._clampView(core.zoomAtPoint(this.view, factor, px, py, {
          minZoom: this._minZoom(),
          maxZoom: this._maxZoom(),
        }));
      } else {
        this.view = this._clampView({
          z: this.view.z,
          x: this.view.x + (ev.deltaX * k) / this.view.z,
          y: this.view.y + (ev.deltaY * k) / this.view.z,
        });
      }
      this.dirty = true;
      this._schedule();
    };
    this.root.addEventListener('wheel', this._onWheel, { passive: false });

    this.root.addEventListener('pointerdown', ev => {
      if (ev.button > 1) return;
      if (ev.target.closest && ev.target.closest('button, input, select, textarea, a, .s88z-mini, .s88z-hud')) return;
      this.flightId++;
      panned = false;
      pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY });
      this.root.focus({ preventScroll: true });
    });

    this.root.addEventListener('pointermove', ev => {
      const p = pointers.get(ev.pointerId);
      if (!p) return;
      if (Math.hypot(ev.clientX - p.x0, ev.clientY - p.y0) > 5) {
        if (!panned && this.root.setPointerCapture) {
          try {
            this.root.setPointerCapture(ev.pointerId);
          } catch {}
        }
        panned = true;
      }
      const list = [...pointers.values()];
      if (list.length === 2) {
        const other = list.find(q => q !== p);
        const was = Math.hypot(p.x - other.x, p.y - other.y);
        const now = Math.hypot(ev.clientX - other.x, ev.clientY - other.y);
        const rect = this.root.getBoundingClientRect();
        const mx = (ev.clientX + other.x) / 2 - rect.left;
        const my = (ev.clientY + other.y) / 2 - rect.top;
        this.view = this._clampView({
          z: this.view.z,
          x: this.view.x - (ev.clientX - p.x) / 2 / this.view.z,
          y: this.view.y - (ev.clientY - p.y) / 2 / this.view.z,
        });
        if (was > 10) {
          this.view = this._clampView(core.zoomAtPoint(this.view, now / was, mx, my, {
            minZoom: this._minZoom(),
            maxZoom: this._maxZoom(),
          }));
        }
        this.dirty = true;
        this._schedule();
      } else if (panned) {
        this.view = this._clampView({
          z: this.view.z,
          x: this.view.x - (ev.clientX - p.x) / this.view.z,
          y: this.view.y - (ev.clientY - p.y) / this.view.z,
        });
        this.dirty = true;
        this._schedule();
      }
      p.x = ev.clientX;
      p.y = ev.clientY;
    });

    const onUp = ev => {
      const p = pointers.get(ev.pointerId);
      if (!p) return;
      pointers.delete(ev.pointerId);
      if (panned || pointers.size || ev.type === 'pointercancel') return;
      const hit = this._hitAt(ev.clientX, ev.clientY);
      if (!hit) {
        this.selectedId = null;
        if (this.options.onSelect) this.options.onSelect(null);
        this.dirty = true;
        this._schedule();
        return;
      }
      this.flyTo(hit);
    };
    this.root.addEventListener('pointerup', onUp);
    this.root.addEventListener('pointercancel', onUp);

    this.root.addEventListener('dblclick', ev => {
      if (ev.target.closest && ev.target.closest('button, input, select, textarea, a, .s88z-mini, .s88z-hud')) return;
      const hit = this._hitAt(ev.clientX, ev.clientY);
      if (hit && this.options.onOpen) this.options.onOpen(hit);
    });

    this.root.addEventListener('keydown', ev => {
      if (ev.target.closest && ev.target.closest('input, textarea, select')) return;
      const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (dirs[ev.key]) {
        ev.preventDefault();
        this._step(dirs[ev.key][0], dirs[ev.key][1]);
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        this.back();
      } else if (ev.key === '0') {
        ev.preventDefault();
        this.flyHome();
      } else if (ev.key === '+' || ev.key === '=') {
        ev.preventDefault();
        this.zoomBy(1.4);
      } else if (ev.key === '-') {
        ev.preventDefault();
        this.zoomBy(1 / 1.4);
      } else if (ev.key.toLowerCase() === 'f' && this.selectedId) {
        ev.preventDefault();
        this.flyTo(this.selectedId, { pushStack: false });
      } else if (ev.key === 'Enter' && this.selectedId && !ev.target.closest('button, a')) {
        const it = this.byId.get(this.selectedId);
        if (it && this.options.onOpen) this.options.onOpen(it);
      }
    });
  }

  _step(dx, dy) {
    const cx = this.view.x + this.width / 2 / this.view.z;
    const cy = this.view.y + this.height / 2 / this.view.z;
    const cur = this.selectedId ? this.byId.get(this.selectedId) : null;
    const ox = cur ? cur.x + cur.w / 2 : cx;
    const oy = cur ? cur.y + cur.h / 2 : cy;
    let best = null;
    let bestScore = Infinity;
    for (const it of this.items) {
      if (it === cur || it.kind === 'folder') continue;
      const ex = it.x + it.w / 2 - ox;
      const ey = it.y + it.h / 2 - oy;
      const along = ex * dx + ey * dy;
      const off = Math.abs(ex * dy) + Math.abs(ey * dx);
      if (along <= 1) continue;
      const score = along + off * 3;
      if (score < bestScore) {
        bestScore = score;
        best = it;
      }
    }
    if (best) this.flyTo(best);
  }

  _readHash() {
    const id = decodeURIComponent(location.hash.replace(/^#/, ''));
    if (!id) {
      this.view = this._homeView();
      this.dirty = true;
      this._schedule();
      return;
    }
    const item = this.byId.get(id);
    if (item) this.flyTo(item, { durationMs: 0, pushStack: false });
  }

  _writeHash(id) {
    try {
      const next = id ? '#' + encodeURIComponent(id) : location.pathname + location.search;
      history.replaceState(null, '', next);
    } catch {}
  }

  /** Clean up listeners, observers, timers, and DOM nodes. */
  destroy() {
    this.destroyed = true;
    this.flightId++;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this.ro) this.ro.disconnect();
    removeEventListener('resize', this._onResize);
    if (this._onHash) removeEventListener('hashchange', this._onHash);
    this.root.remove();
    this.mounted.clear();
  }
}
