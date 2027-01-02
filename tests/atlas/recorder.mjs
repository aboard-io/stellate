// A PAGE WITH NO BROWSER, that counts what the map does to it: the calls of WebGL and what they draw, the words that are
// measured, the pictures that are sent, and the pixels that are filled. What is filled is read out of the very bytes that
// were sent, as the shader reads them. Time goes only when `step` says so.
//   const page = recorder({ w: 1440, h: 900, dpr: 2 });  const map = Atlas.create(page.el, {...});  page.step(5);  page.take()
import { KIND } from '../../ui/lib/atlas/src/draw/letters.js';

const NONE = { frames: 0, calls: 0, draws: 0, marks: 0, filled: 0, blits: 0, sent: 0, pictures: 0, measured: 0, read: 0, layouts: 0, asked: 0 };

/** @extends {Set<string>} */
class Classes extends Set {
  /** @param {string[]} l */ remove(...l) { for (const c of l) this.delete(c); }
  /** @param {string} c */ contains(c) { return this.has(c); }
  /** @override @param {string[]} l */ add(...l) { for (const c of l) super.add(c); return this; }
  /** @param {string} c @param {boolean} [on] */ toggle(c, on) { if (on) this.add(c); else this.delete(c); }
}

/** @param {{ w?: number, h?: number, dpr?: number }} [q] */
export function recorder({ w = 1440, h = 900, dpr = 2 } = {}) {
  const now = { ...NONE }, tick = { at: 0 }, /** @type {Map<number, (at: number) => void>} */ due = new Map(), /** @type {Map<number, { f: () => void, at: number }>} */ timers = new Map(), /** @type {Set<() => void>} */ sizes = new Set();
  let named = 0, room = { w, h };

  // ---- a canvas: its 2D side knows how wide words are, and nothing else
  function plain() {
    const cx = new Proxy({ font: '' }, { get(q, k) {
      if (k in q) return Reflect.get(q, k);
      if (k === 'measureText') return (/** @type {string} */ t) => { ++now.measured; const size = Number(/([\d.]+)px/.exec(q.font)?.[1] || 10), wide = t.length * .56 * size; return { width: wide, actualBoundingBoxLeft: 0, actualBoundingBoxRight: wide, actualBoundingBoxAscent: .7 * size, actualBoundingBoxDescent: 0 }; };
      if (k === 'getImageData') return (/** @type {number} */ _, /** @type {number} */ __, /** @type {number} */ w1, /** @type {number} */ h1) => { ++now.read; return { data: new Uint8ClampedArray(4 * w1 * h1), width: w1, height: h1 }; };
      return () => {};
    } });
    return cx;
  }
  // ---- WebGL: what is asked for is counted, and what is drawn is looked at
  function gl(/** @type {{ width: number, height: number }} */ canvas) {
    let bytes = new Float32Array(0), whole = new Uint32Array(0), from = 0, clips = new Float32Array(4 * 4096), /** @type {[x: number, y: number, w: number, h: number] | null} */ cut = null;
    const num = (/** @type {ArrayLike<number>} */ l, /** @type {number} */ i) => { const v = l[i]; if (v === undefined) throw Error('nothing was sent at ' + i); return v; };
    const count = {
      /** @param {string} _ @param {Float32Array<ArrayBuffer>} data @param {string} __ @param {number} at @param {number} n */
      bufferData(_, data, __, at, n) { bytes = data.slice(at, at + n); whole = new Uint32Array(bytes.buffer); now.sent += n * 4; },
      /** @param {number} i @param {number} _ @param {string} __ @param {boolean} ___ @param {number} ____ @param {number} at */
      vertexAttribPointer(i, _, __, ___, ____, at) { if (!i) from = at / 4; },
      /** @param {number} x @param {number} y @param {number} w1 @param {number} h1 */
      scissor(x, y, w1, h1) { cut = [x, y, w1, h1]; },
      clear() { now.filled += cut && on.has('SCISSOR_TEST') ? cut[2] * cut[3] : canvas.width * canvas.height; },
      /** @param {number} x @param {number} y @param {number} x1 @param {number} y1 */
      blitFramebuffer(x, y, x1, y1) { ++now.blits; now.filled += Math.abs((x1 - x) * (y1 - y)); },
      /** @param {string} k */ enable(k) { on.add(k); },
      /** @param {string} k */ disable(k) { on.delete(k); },
      texImage2D() { ++now.pictures; },
      /** @param {string} _ @param {number} __ @param {number} _x @param {number} y @param {number} w1 @param {number} h1
       * @param {string} _format @param {string} type @param {Float32Array} data @param {number} at */
      texSubImage2D(_, __, _x, y, w1, h1, _format, type, data, at) {
        if (type === 'FLOAT') clips.set(data.subarray(at, at + w1 * h1 * 4), y * w1 * 4); },
      readPixels() { ++now.read; },
      /** @param {string} _ @param {number} __ @param {number} ___ @param {number} n */
      drawArraysInstanced(_, __, ___, n) {
        ++now.draws;
        now.marks += n;
        for (let i = 0; i < n; ++i) {
          const k = from + i * 8, kind = num(whole, k + 6) >> 12 & 7, c = (num(whole, k + 7) >>> 16) * 4;
          let x = num(bytes, k), y = num(bytes, k + 1), x1 = num(bytes, k + 2), y1 = num(bytes, k + 3);
          if (kind === KIND.stroke) {
            // (as long as it is, by as wide: of its corners only what is inside is drawn, but they are filled)
            const half = num(new Float32Array(new Uint32Array([num(whole, k + 4)]).buffer), 0) + 1;
            [x, y, x1, y1] = [Math.min(x, x1) - half, Math.min(y, y1) - half, Math.max(x, x1) + half, Math.max(y, y1) + half];
          } else { x1 += x; y1 += y; }
          const [a, b, a1, b1] = c ? [num(clips, c), num(clips, c + 1), num(clips, c + 2), num(clips, c + 3)] : [0, 0, room.w, room.h];
          now.filled += Math.max(0, Math.min(x1, a1, room.w) - Math.max(x, a, 0)) * Math.max(0, Math.min(y1, b1, room.h) - Math.max(y, b, 0)) * dpr * dpr;
        }
      } };
    const /** @type {Set<string>} */ on = new Set(), out = { getShaderParameter: () => true, getProgramParameter: () => true, isContextLost: () => false,
      getExtension: () => null, getParameter: () => '', createTexture: () => ({}), checkFramebufferStatus: () => 'FRAMEBUFFER_COMPLETE' };
    /** what is called, by its name, if it is there @param {object} of @param {string | symbol} k @param {unknown[]} q @param {unknown} [none] */
    const call = (of, k, q, none) => { const f = Reflect.get(of, k); return f ? f(...q) : none; };
    // (a name in capitals is a number of WebGL's: here it is its own name)
    return new Proxy({}, { get: (_, k) => typeof k === 'string' && /^[A-Z][A-Z0-9_]+$/.test(k) ? (/^TEXTURE\d$/.test(k) ? Number(k.slice(7)) : k)
      : (/** @type {unknown[]} */ ...q) => { ++now.calls; call(count, k, q); return call(out, k, q, {}); } });
  }

  class Element extends EventTarget {
    /** @type {Element[]} */ children = [];
    /** @type {Map<string, string>} */ attributes = new Map(); classList = new Classes();
    /** @type {string} */ tag;
    /** @type {Record<string, string | ((k: string, v: string) => void)>} */ style = {};
    /** @type {Record<string, string>} */ dataset = {}; hidden = false; textContent = '';
    /** @type {Element | undefined} */ parent; width = 0; height = 0;
    /** @type {object | undefined} */ cx;
    /** @param {string} tag */
    constructor(tag) {
      super();
      this.tag = tag;
      this.style['setProperty'] = (/** @type {string} */ k, /** @type {string} */ v) => { this.style[k] = v; };
    }
    /** @param {string} c */
    set className(c) { this.classList = new Classes(c.split(' ')); }
    /** @param {string} k @param {unknown} v */ setAttribute(k, v) { this.attributes.set(k, String(v)); }
    /** @param {string} k */ getAttribute(k) { return this.attributes.get(k) ?? null; }
    /** @param {Element[]} l */ append(...l) { for (const q of l) { q.parent = this; this.children.push(q); } }
    /** @param {Element} q */ appendChild(q) { this.append(q); return q; }
    /** @param {Element[]} l */ replaceChildren(...l) { this.children = []; this.append(...l); }
    remove() {} after() {} focus() {} setPointerCapture() {}
    closest() { return null; }
    contains() { return false; }
    get clientWidth() { ++now.asked; return room.w; }
    get clientHeight() { ++now.asked; return room.h; }
    getBoundingClientRect() { ++now.layouts; return { left: 0, top: 0, x: 0, y: 0, width: room.w, height: room.h }; }
    /** @param {string} kind */ getContext(kind) { return this.cx ||= kind === '2d' ? plain() : gl(this); }
  }
  class Picture {
    naturalWidth = 0; naturalHeight = 0;
    /** @type {(() => void) | undefined} */ onload;
    /** @param {string} s */ set src(s) { const [, a = 64, b = 64] = /(\d+)x(\d+)/.exec(s) || []; queueMicrotask(() => { this.naturalWidth = +a; this.naturalHeight = +b; this.onload?.(); }); } }
  const el = new Element('div'), { setTimeout: wait, clearTimeout: stop } = globalThis;
  Object.assign(globalThis, { devicePixelRatio: dpr, Image: Picture, HTMLButtonElement: class {}, HTMLElement: Element, Path2D: class {},
    document: Object.assign(new EventTarget(), { createElement: (/** @type {string} */ t) => new Element(t), activeElement: null, fonts: { size: 0 } }),
    location: { hash: '', origin: 'http://here', pathname: '/', search: '' }, matchMedia: () => Object.assign(new EventTarget(), { matches: false }),
    ResizeObserver: class {
      /** @type {() => void} */ f;
      /** @param {() => void} f */ constructor(f) { this.f = f; } observe() { sizes.add(this.f); } disconnect() { sizes.delete(this.f); } },
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame: (/** @type {(at: number) => void} */ f) => { due.set(++named, f); return named; }, cancelAnimationFrame: (/** @type {number} */ n) => due.delete(n) });
  // (the clock goes with the frames: how fast the machine is that counts them makes no difference)
  const clock = performance.now;
  performance.now = () => tick.at;
  Object.assign(globalThis, {
    setTimeout: (/** @type {(...a: unknown[]) => void} */ f, ms = 0, /** @type {unknown[]} */ ...a) => { timers.set(++named, { f: () => f(...a), at: tick.at + ms }); return named; },
    clearTimeout: (/** @type {number} */ n) => { timers.delete(n); } });
  const event = (/** @type {string} */ type, /** @type {object} */ q) => Object.assign(new Event(type, { bubbles: true, cancelable: true }), { ctrlKey: false, metaKey: false, deltaMode: 0, deltaX: 0, deltaY: 0, clientX: room.w / 2, clientY: room.h / 2 }, q);
  Object.defineProperty(Event.prototype, 'target', { get() { return el; }, configurable: true });
  // (a stand-in: HTMLElement is the Element above, since there is no other here. It has what the map asks of one, and no more)
  if (!(el instanceof HTMLElement)) throw Error('the page is not made');
  /** @type {HTMLElement} */ const seen = el;
  return {
    el: seen,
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
    /** @param {string} type @param {object} q */ hand(type, q) { el.dispatchEvent(event(type, q)); },
    /** another window @param {number} w1 @param {number} h1 */ resize(w1, h1) { room = { w: w1, h: h1 }; for (const f of sizes) f(); },
    /** what was done since this was last asked. filled: how often each pixel of the window was, on average */
    take() { const { filled, ...q } = now, full = room.w * room.h * dpr * dpr; Object.assign(now, NONE); return { ...q, filled: Math.round(100 * filled / full) / 100 }; },
    close() { Object.assign(globalThis, { setTimeout: wait, clearTimeout: stop }); performance.now = clock; },
  };
}
