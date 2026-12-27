// A PAGE WITH NO BROWSER, that counts what the map does to it: the calls of WebGL and what they draw, the words that are
// measured, the pictures that are sent, and the pixels that are filled. What is filled is read out of the very bytes that
// were sent, as the shader reads them. Time goes only when `step` says so.
//   const page = recorder({ w: 1440, h: 900, dpr: 2 });  const map = Atlas.create(page.el, {...});  page.step(5);  page.take()
import { KIND } from '../../ui/lib/atlas/src/draw/letters.js';

const NONE = { frames: 0, calls: 0, draws: 0, marks: 0, filled: 0, blits: 0, sent: 0, pictures: 0, measured: 0, read: 0, layouts: 0, asked: 0 };

class Classes extends Set { remove(...l) { for (const c of l) this.delete(c); } contains(c) { return this.has(c); } add(...l) { for (const c of l) super.add(c); return this; } toggle(c, on) { if (on) this.add(c); else this.delete(c); } }

/** @param {{ w?: number, h?: number, dpr?: number }} [q] */
export function recorder({ w = 1440, h = 900, dpr = 2 } = {}) {
  const now = { ...NONE }, tick = { at: 0 }, due = new Map(), timers = new Map(), sizes = new Set();
  let named = 0, room = { w, h };

  // ---- a canvas: its 2D side knows how wide words are, and nothing else
  function plain() {
    const cx = new Proxy({ font: '' }, { get(q, k) {
      if (k in q) return q[k];
      if (k === 'measureText') return t => { ++now.measured; const size = Number(/([\d.]+)px/.exec(q.font)?.[1] || 10), wide = t.length * .56 * size; return { width: wide, actualBoundingBoxLeft: 0, actualBoundingBoxRight: wide, actualBoundingBoxAscent: .7 * size, actualBoundingBoxDescent: 0 }; };
      if (k === 'getImageData') return (x, y, w1, h1) => { ++now.read; return { data: new Uint8ClampedArray(4 * w1 * h1), width: w1, height: h1 }; };
      return () => {};
    } });
    return cx;
  }
  // ---- WebGL: what is asked for is counted, and what is drawn is looked at
  function gl(canvas) {
    let bytes = new Float32Array(0), whole = new Uint32Array(0), from = 0, clips = new Float32Array(4 * 4096), cut = null;
    const count = { bufferData(_, data, __, at, n) { bytes = data.slice(at, at + n); whole = new Uint32Array(bytes.buffer); now.sent += n * 4; },
      vertexAttribPointer(i, _, __, ___, ____, at) { if (!i) from = at / 4; },
      scissor(x, y, w1, h1) { cut = [x, y, w1, h1]; },
      clear() { now.filled += cut && on.has('SCISSOR_TEST') ? cut[2] * cut[3] : canvas.width * canvas.height; },
      blitFramebuffer(x, y, x1, y1) { ++now.blits; now.filled += Math.abs((x1 - x) * (y1 - y)); },
      enable(k) { on.add(k); }, disable(k) { on.delete(k); },
      texImage2D() { ++now.pictures; },
      texSubImage2D(_, __, x, y, w1, h1, format, type, data, at) {
        if (type === 'FLOAT') clips.set(data.subarray(at, at + w1 * h1 * 4), y * w1 * 4); },
      readPixels() { ++now.read; },
      drawArraysInstanced(_, __, ___, n) {
        ++now.draws;
        now.marks += n;
        for (let i = 0; i < n; ++i) {
          const k = from + i * 8, kind = whole[k + 6] >> 12 & 7, c = (whole[k + 7] >>> 16) * 4;
          let [x, y, x1, y1] = bytes.subarray(k, k + 4);
          if (kind === KIND.stroke) {
            // (as long as it is, by as wide: of its corners only what is inside is drawn, but they are filled)
            const half = new Float32Array(new Uint32Array([whole[k + 4]]).buffer)[0] + 1;
            [x, y, x1, y1] = [Math.min(x, x1) - half, Math.min(y, y1) - half, Math.max(x, x1) + half, Math.max(y, y1) + half];
          } else { x1 += x; y1 += y; }
          const [a, b, a1, b1] = c ? clips.subarray(c, c + 4) : [0, 0, room.w, room.h];
          now.filled += Math.max(0, Math.min(x1, a1, room.w) - Math.max(x, a, 0)) * Math.max(0, Math.min(y1, b1, room.h) - Math.max(y, b, 0)) * dpr * dpr;
        }
      } };
    const on = new Set(), out = { getShaderParameter: () => true, getProgramParameter: () => true, isContextLost: () => false,
      getExtension: () => null, getParameter: () => '', createTexture: () => ({}), checkFramebufferStatus: () => 'FRAMEBUFFER_COMPLETE' };
    // (a name in capitals is a number of WebGL's: here it is its own name)
    return new Proxy({}, { get: (_, k) => typeof k === 'string' && /^[A-Z][A-Z0-9_]+$/.test(k) ? (/^TEXTURE\d$/.test(k) ? Number(k.slice(7)) : k)
      : (...q) => { ++now.calls; count[k]?.(...q); return out[k] ? out[k](...q) : {}; } });
  }

  class Element extends EventTarget {
    constructor(tag) {
      super();
      Object.assign(this, { tag, children: [], attributes: new Map(), classList: new Classes(), style: {}, dataset: {}, hidden: false, textContent: '' });
      this.style.setProperty = (k, v) => { this.style[k] = v; };
    }
    set className(c) { this.classList = new Classes(c.split(' ')); }
    setAttribute(k, v) { this.attributes.set(k, String(v)); }
    getAttribute(k) { return this.attributes.get(k) ?? null; }
    append(...l) { for (const q of l) { q.parent = this; this.children.push(q); } }
    appendChild(q) { this.append(q); return q; }
    replaceChildren(...l) { this.children = []; this.append(...l); }
    remove() {} after() {} focus() {} setPointerCapture() {}
    closest() { return null; }
    contains() { return false; }
    get clientWidth() { ++now.asked; return room.w; }
    get clientHeight() { ++now.asked; return room.h; }
    getBoundingClientRect() { ++now.layouts; return { left: 0, top: 0, x: 0, y: 0, width: room.w, height: room.h }; }
    getContext(kind) { return this.cx ||= kind === '2d' ? plain() : gl(this); }
  }
  class Picture { constructor() { this.naturalWidth = this.naturalHeight = 0; }
    set src(s) { const [, a, b] = /(\d+)x(\d+)/.exec(s) || [0, 64, 64]; queueMicrotask(() => { this.naturalWidth = +a; this.naturalHeight = +b; this.onload?.(); }); } }
  const el = new Element('div'), g = /** @type {any} */ (globalThis);
  Object.assign(g, { devicePixelRatio: dpr, Image: Picture, HTMLButtonElement: class {}, HTMLElement: Element, Path2D: class {},
    document: Object.assign(new EventTarget(), { createElement: t => new Element(t), activeElement: null, fonts: { size: 0 } }),
    location: { hash: '', origin: 'http://here', pathname: '/', search: '' }, matchMedia: () => Object.assign(new EventTarget(), { matches: false }),
    ResizeObserver: class { constructor(f) { this.f = f; } observe() { sizes.add(this.f); } disconnect() { sizes.delete(this.f); } },
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame: f => { due.set(++named, f); return named; }, cancelAnimationFrame: n => due.delete(n) });
  const wait = g.setTimeout, stop = g.clearTimeout;
  // (the clock goes with the frames: how fast the machine is that counts them makes no difference)
  const clock = performance.now;
  performance.now = () => tick.at;
  g.setTimeout = (f, ms = 0, ...a) => { timers.set(++named, { f: () => f(...a), at: tick.at + ms }); return named; };
  g.clearTimeout = n => { timers.delete(n); };
  const event = (type, q) => Object.assign(new Event(type, { bubbles: true, cancelable: true }), { ctrlKey: false, metaKey: false, deltaMode: 0, deltaX: 0, deltaY: 0, clientX: room.w / 2, clientY: room.h / 2 }, q);
  Object.defineProperty(Event.prototype, 'target', { get() { return el; }, configurable: true });
  return {
    el,
    /** frames of 60 a second. each: what a hand does before each of them @param {number} n @param {(i: number) => void} [each] */
    async step(n, each) {
      for (let i = 0; i < n; ++i) {
        tick.at += 1000 / 60;
        each?.(i);
        for (const [k, q] of [...timers]) if (q.at <= tick.at) { timers.delete(k); q.f(); }
        const now1 = [...due.values()];
        due.clear();
        for (const f of now1) f(tick.at);
        // (what is asked for comes between frames)
        for (let k = 0; k < 4; ++k) await new Promise(r => setImmediate(r));
      }
    },
    /** @param {string} type @param {any} q */ hand(type, q) { el.dispatchEvent(event(type, q)); },
    /** another window @param {number} w1 @param {number} h1 */ resize(w1, h1) { room = { w: w1, h: h1 }; for (const f of sizes) f(); },
    /** what was done since this was last asked. filled: how often each pixel of the window was, on average */
    take() { const { filled, ...q } = now, full = room.w * room.h * dpr * dpr; Object.assign(now, NONE); return { ...q, filled: Math.round(100 * filled / full) / 100 }; },
    close() { g.setTimeout = wait; g.clearTimeout = stop; performance.now = clock; },
  };
}
