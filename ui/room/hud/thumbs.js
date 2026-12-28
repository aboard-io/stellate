// On-demand WebGL2 proof-book thumbnail cache for Rooms:
// Renders each ready room ONCE through our own WebGL2 renderer (`room.render`)
// into a crisp page-sized offscreen texture (never the same picture twice),
// keeps an LRU memory cache, and falls back to `kit/shelf/preset-*.webp` on
// phones until the live render arrives.
// Defines window.S88HudThumbs.
(function (root) {
'use strict';

const MAX_CACHED = 48;
const PAGE_W = 280;
const PAGE_H = 196;

/** Compute a natural three-quarter studio camera framing a room's things. */
function framingFor(state, T) {
  const things = (state?.things || []).filter(t => !T?.plain?.(t.kind));
  if (!things.length) {
    return { eye: [180, -220, 155], to: [0, 0, 34], lens: 0.62 };
  }
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, maxH = 38;
  for (const t of things) {
    const z = T?.sizeOf ? T.sizeOf(t) : (T?.kind?.(t.kind)?.size || [40, 40, 40]);
    const r = Math.max(z[0], z[1]) * 0.52;
    minX = Math.min(minX, (t.x || 0) - r);
    maxX = Math.max(maxX, (t.x || 0) + r);
    minY = Math.min(minY, (t.y || 0) - r);
    maxY = Math.max(maxY, (t.y || 0) + r);
    maxH = Math.max(maxH, z[2] || 40);
  }
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const span = Math.max(120, Math.hypot(maxX - minX, maxY - minY));
  const dist = Math.max(145, Math.min(540, span * 0.92 + maxH * 0.55));
  const yaw = 0.62;
  const elev = 0.46;
  const eye = [
    cx + Math.sin(yaw) * Math.cos(elev) * dist,
    cy - Math.cos(yaw) * Math.cos(elev) * dist,
    Math.max(48, maxH * 0.36 + Math.sin(elev) * dist),
  ];
  return { eye, to: [cx, cy, Math.min(52, maxH * 0.32)], lens: 0.58 };
}

/** Create an on-demand proof-book texture cache bound to `room`, `stand`, and `T`. */
function make(room, stand, T, labels) {
  const cache = new Map(); // id -> { tex, fb, rb, w, h, usedAt, rendered }
  const queue = [];
  const queued = new Set();
  const renderedIds = new Set();
  let seq = 0;
  let dirty = false;

  function dropEntry(id) {
    const e = cache.get(id);
    if (!e) return;
    const gl = room?.gl;
    if (gl) {
      if (e.tex) gl.deleteTexture(e.tex);
      if (e.rb) gl.deleteRenderbuffer(e.rb);
      if (e.fb) gl.deleteFramebuffer(e.fb);
    }
    cache.delete(id);
  }

  function evictIfNeeded() {
    while (cache.size >= MAX_CACHED) {
      let oldestKey = null, oldest = Infinity;
      for (const [k, v] of cache) {
        if (v.usedAt < oldest) { oldest = v.usedAt; oldestKey = k; }
      }
      if (!oldestKey) break;
      dropEntry(oldestKey);
    }
  }

  function createTarget(w, h) {
    const gl = room?.gl;
    if (!gl) return null;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);

    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    return { tex, fb, rb, width: w, height: h };
  }

  /** Render one queued room into its own cached offscreen texture (at most 1 per frame). */
  function pump(currentTable) {
    if (!queue.length || !room?.render || !room?.gl || !T?.START) return false;
    const id = queue.shift();
    queued.delete(id);
    if (cache.has(id)) return false;

    const start = T.START.find(p => p.id === id);
    if (!start) return false;

    evictIfNeeded();
    const target = createTarget(PAGE_W, PAGE_H);
    if (!target) return false;

    const state = T.state(start);
    const cam = framingFor(state, T);
    try {
      room.render({ table: state, told: null, secs: 0 }, cam, target);
      // Restore the live room's guests immediately after the offscreen snapshot.
      if (currentTable && stand?.table) stand.table(currentTable);
      cache.set(id, { ...target, usedAt: ++seq, rendered: true });
      renderedIds.add(id);
      dirty = true;
      return true;
    } catch {
      const gl = room.gl;
      gl.deleteTexture(target.tex);
      gl.deleteRenderbuffer(target.rb);
      gl.deleteFramebuffer(target.fb);
      if (currentTable && stand?.table) stand.table(currentTable);
      return false;
    }
  }

  /**
   * Return `{ tex, flipY }` for proof-book room `id`:
   * - If rendered and cached, returns the real WebGL2 FBO texture (`flipY: true`) immediately.
   * - Otherwise queues a lazy offscreen render (never twice for the same room) and
   *   returns the shelf `.webp` backdrop while waiting.
   */
  function get(id, onLoad, preferLive = true) {
    if (!id) return null;
    const hit = cache.get(id);
    if (hit?.tex) {
      hit.usedAt = ++seq;
      return { tex: hit.tex, live: true };
    }
    if (preferLive && !queued.has(id) && T?.START?.some(p => p.id === id)) {
      queued.add(id);
      queue.push(id);
    }
    const webp = labels?.roomThumb?.(id, onLoad);
    return webp?.tex ? { tex: webp.tex, live: false } : null;
  }

  function clear() {
    for (const id of [...cache.keys()]) dropEntry(id);
    queue.length = 0;
    queued.clear();
  }

  return {
    get,
    pump,
    consumeDirty() { const d = dirty; dirty = false; return d; },
    has: id => cache.has(id),
    pending: () => queue.length,
    renderCount: () => renderedIds.size,
    stats: () => ({ cached: cache.size, rendered: renderedIds.size, queued: queue.length }),
    clear,
  };
}

root.S88HudThumbs = { MAX_CACHED, PAGE_W, PAGE_H, framingFor, make };
})(typeof window !== 'undefined' ? window : globalThis);
