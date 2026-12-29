// @ts-check
// PICTURES BY ADDRESS: each is asked for once, is there when it is there, and those used longest ago are let go. MIT

/** a picture shown small is kept small: a folder of large ones would fill a phone */ const SMALL = 512;
/** so many bytes of them the graphics processor holds, and more only while more are in sight */ const BYTES = 96 * 2 ** 20;
/** ok: it can be drawn. img: null when its address is none of a picture. small, big: what the graphics processor has of it
 * @typedef {{ img: HTMLImageElement | null, ok: boolean, small: WebGLTexture | null, big: WebGLTexture | null, bytes: number,
 *   seen: number }} Picture */

/** only pictures: an address of another sort would be something to run @param {unknown} src */
function pictured(src) {
  if (typeof src !== 'string') return false;
  const s = src.trim();
  if (!s || /[\u0000-\u001f\u007f]/.test(s)) return false;
  if (/^data:/i.test(s)) return /^data:image\/(?:png|jpe?g|gif|webp|avif|bmp|x-icon|vnd\.microsoft\.icon)[;,]/i.test(s);
  return /^(?:https?:|blob:|\.{0,2}\/)/i.test(s) || !/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^[^/?#]*:/i.test(s);
}

/** @param {() => void} woke */
function pictures(woke) {
  /** @type {Map<string, Picture & { img: HTMLImageElement, failed?: number }>} */ const all = new Map();
  let n = 0, shut = false, held = 0, first = 0;
  const nothing = (/** @type {Picture} */ p) => { p.small = p.big = null; held -= p.bytes; p.bytes = 0; };
  return {
    /** a frame begins: what is asked for from now on is in sight */ begin() { first = n + 1; },
    /** the graphics processor has so many bytes more of one @param {Picture} p @param {number} bytes */ took(p, bytes) { p.bytes += bytes; held += bytes; },
    /** @param {string} src @returns {Picture} */
    get(src) {
      if (shut || !pictured(src)) return { img: null, ok: false, small: null, big: null, bytes: 0, seen: ++n };
      const key = src.trim();
      let p = all.get(key);
      if (p?.failed && Date.now() - p.failed > 30000) { all.delete(key); p = undefined; }
      if (!p) {
        const img = new Image();
        p = { img, ok: false, small: null, big: null, bytes: 0, seen: 0 };
        const q = p;
        img.onload = () => { if (shut || all.get(key) !== q) return; q.ok = img.naturalWidth > 0; woke(); };
        img.onerror = () => { if (shut || all.get(key) !== q) return; q.ok = false; q.failed = Date.now(); };
        // (pixels from elsewhere can only be used when that place allows it)
        if (/^https?:/i.test(key) && !key.startsWith(location.origin + '/')) img.crossOrigin = 'anonymous';
        img.src = key;
        all.set(key, p);
      }
      p.seen = ++n;
      return p;
    },
    /** Those that were seen longest ago are let go, but none that is in sight: that would come again in the next frame
     * @param {(t: WebGLTexture) => void} free @param {number} [most] @param {number} [bytes] */
    trim(free, most = 120, bytes = BYTES) {
      if (all.size <= most && held <= bytes) return;
      const old = [...all].filter(([, p]) => p.failed || p.seen < first)
        .sort((a, b) => (b[1].failed ? 1 : 0) - (a[1].failed ? 1 : 0) || a[1].seen - b[1].seen);
      for (const [src, p] of old) {
        if (all.size <= most && held <= bytes) break;
        // (where there is only too much of them, one that the processor has nothing of may stay)
        if (all.size <= most && !p.bytes) continue;
        p.img.onload = p.img.onerror = null;
        if (p.small) free(p.small);
        if (p.big) free(p.big);
        nothing(p);
        all.delete(src);
      }
    },
    /** what the graphics processor has of them is given back, and they are sent again when they are drawn @param {(t: WebGLTexture) => void} free */
    rest(free) {
      for (const p of all.values()) {
        for (const t of [p.small, p.big]) if (t) free(t);
        nothing(p);
      }
    },
    /** what the graphics processor had is gone */
    forget() { for (const p of all.values()) nothing(p); },
    /** @param {(t: WebGLTexture) => void} [free] */
    close(free) {
      shut = true;
      for (const p of all.values()) {
        p.img.onload = p.img.onerror = null;
        if (p.small) free?.(p.small);
        if (p.big) free?.(p.big);
      }
      all.clear();
      held = 0;
    },
    get bytes() { return held; },
  };
}
/** @param {HTMLImageElement} img @returns {HTMLCanvasElement} */
function smaller(img) {
  const k = SMALL / Math.max(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * k));
  c.height = Math.max(1, Math.round(img.naturalHeight * k));
  const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, 0, 0, c.width, c.height);
  return c;
}
/** the whole picture inside a box, in its middle
 * @param {{ x: number, y: number, w: number, h: number }} o @param {HTMLImageElement} img
 * @returns {[x: number, y: number, w: number, h: number]} */
function whole(o, img) {
  const k = Math.min(o.w / img.naturalWidth, o.h / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
  return [o.x + (o.w - w) / 2, o.y + (o.h - h) / 2, w, h];
}
export { pictured, pictures, smaller, whole, SMALL };
