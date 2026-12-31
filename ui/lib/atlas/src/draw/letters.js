// @ts-check
// THE LETTERS THAT WERE MET, each once, on pages. When the pages are full, the one whose letters were not used for longest is
// let go, so a folder in Japanese costs what is in sight and no more. Letters are kept as distances to their edge, and are
// sharp at every size. What has colors of its own (an emoji, a small picture) is kept as it is, at the size it is drawn at.
// How words are set is kept too, so that a word that is seen again costs one look. MIT
import { EM, PAD, field } from './field.js';
import { setFont } from './measure.js';
import { plain } from './words.js';

const PAGE = 1024;
/** pages of letters, of one byte a pixel, and of what is colored, of four */ const LETTERS = 16, COLORED = 8;
/** how many ms of a frame may go into making letters. The rest of the words come in the next one */ const BUDGET = 12;
/** how many words are remembered, twice: those of late, and those before */ const RUNS = 6000;
/** what a mark is, for the shader */ const KIND = { box: 0, line: 1, letter: 2, colored: 3, picture: 4, stroke: 5 };
/** the px that colored letters are made at */ const SIZES = [16, 20, 24, 28, 32, 40, 48, 56, 64, 80, 96, 128, 160, 192, 256];

/** Where a letter is. x, y, w, h: its box round where it stands, at size 1. at, size: its place on the page. colored: only what
 * it is, for it is made for each size @typedef {{ page: number, at: number, size: number, x: number, y: number, w: number,
 *   h: number, colored: boolean }} Glyph */
/** Words as they are set at size 1: the letters, and how far each is from the start. pages: a bit for each that they are on.
 * colored: those with colors of their own
 * @typedef {{ glyphs: Glyph[], at: number[], pages: number, colored: { text: string, x: number }[] }} Run */
/** What waits to be sent @typedef {{ page: number, x: number, y: number, w: number, h: number, data: Uint8Array }} Fresh */

/** Places on pages of one sort: rows of what is about as high
 * @param {number} most @param {number} bit where its pages begin in the bits
 * @param {(page: number, keys: string[]) => void} gone a page is let go, with what was on it */
function shelves(most, bit, gone) {
  /** @typedef {{ x: number, y: number, row: number, seen: number, keys: string[] }} Page */
  /** @type {Page[]} */ let pages = [];
  let now = 0;
  const fits = (/** @type {Page} */ p, /** @type {number} */ w, /** @type {number} */ h) => {
    if (p.x + w + 1 > PAGE) { p.x = 1; p.y += p.row + 1; p.row = 0; }
    return p.y + h + 1 <= PAGE;
  };
  return {
    get count() { return pages.length; },
    /** @param {number} w @param {number} h @param {number} used pages that must stay @param {string} key
     * @returns {{ page: number, x: number, y: number } | null} null: all pages are in use */
    place(w, h, used, key) {
      let k = now;
      /** @type {Page | undefined} */ let p = pages[k];
      if (!p || !fits(p, w, h)) {
        k = pages.length;
        if (k === most) {
          p = undefined;
          for (const [i, q] of pages.entries()) if (!(used >> bit + i & 1) && (!p || q.seen < p.seen)) { p = q; k = i; }
          if (!p) return null;
          gone(k, p.keys);
        }
        p = pages[k] = { x: 1, y: 1, row: 0, seen: 0, keys: [] };
        now = k;
      }
      const at = { page: k, x: p.x, y: p.y };
      p.x += w + 1;
      p.row = Math.max(p.row, h);
      p.keys.push(key);
      return at;
    },
    /** @param {number} used @param {number} frame */
    see(used, frame) { pages.forEach((p, i) => { if (used >> bit + i & 1) p.seen = frame; }); },
    clear() { pages = []; now = 0; },
  };
}

/** full: everything must be drawn now, for there is no page left to write on. late: a font has come
 * @param {import('./measure.js').Measurer} type @param {{ full: () => void, late: () => void }} o */
function letters(type, o) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = EM * 2 + 2 * PAD;
  const cx = /** @type {CanvasRenderingContext2D} */ (cv.getContext('2d', { willReadFrequently: true }));
  /** @type {Map<string, Glyph>} */ const got = new Map();
  /** the first 256 of each weight again, for they are most of all text @type {Map<number, (Glyph | undefined)[]>} */
  const near = new Map();
  /** @type {Map<number, Map<string, Run>>} */ let runs = new Map();
  /** @type {Map<number, Map<string, Run>>} */ let before = new Map();
  const pages = shelves(LETTERS, 0, (page, keys) => {
    for (const k of keys) got.delete(k);
    near.clear();
    for (const by of [runs, before]) for (const l of by.values()) for (const [k, r] of l) if (r.pages >> page & 1) l.delete(k);
  });
  const colors = shelves(COLORED, LETTERS, (_, keys) => { for (const k of keys) got.delete(k); });
  let count = 0, frame = 0, used = 0, held = 0, spent = 0, rush = false, short = false, crowded = false, shut = false;
  /** @type {Fresh[]} */ let fresh = [];
  /** @type {Fresh[]} */ let freshColors = [];

  /** a place that is there whatever it takes @param {ReturnType<typeof shelves>} on @param {number} w @param {number} h
   * @param {string} key */
  function room(on, w, h, key) {
    const at = on.place(w, h, used | held, key);
    if (at) return at;
    crowded = true;
    o.full();
    see();
    return on.place(w, h, held, key);
  }
  function see() {
    pages.see(used, frame);
    colors.see(used, frame);
    used = 0;
  }
  /** The canvas, clean, and at least so large. One that grows forgets its font @param {number} w @param {number} h */
  function sheet(w, h) {
    if (cv.width < w || cv.height < h) { cv.width = Math.max(cv.width, w); cv.height = Math.max(cv.height, h); }
    else cx.clearRect(0, 0, cv.width, cv.height);
  }
  /** what a letter takes, set in a size @param {number} weight @param {string} text @param {number} size */
  function inkOf(weight, text, size) {
    setFont(cx, type.fontOf(weight, size), plain(text));
    const m = cx.measureText(text), left = Math.ceil(m.actualBoundingBoxLeft), up = Math.ceil(m.actualBoundingBoxAscent);
    return { left, up, w: left + Math.ceil(m.actualBoundingBoxRight), h: up + Math.ceil(m.actualBoundingBoxDescent) };
  }
  /** a letter, or a word whose letters join, made when it is met @param {number} weight @param {string} text @returns {Glyph} */
  function glyph(weight, text) {
    const key = weight + text, was = got.get(key);
    if (was) return was;
    const from = performance.now();
    let size = EM, ink = inkOf(weight, text, size);
    /** @type {Glyph} */ const g = { page: -1, at: 0, size: 0, x: 0, y: 0, w: 0, h: 0, colored: false };
    // (a word longer than a page is made smaller)
    const long = Math.max(ink.w, ink.h);
    if (long > PAGE - 2 * PAD - 2) ink = inkOf(weight, text, size = Math.floor(EM * (PAGE - 2 * PAD - 4) / long));
    if (ink.w <= 0 || ink.h <= 0) { got.set(key, g); return g; }
    const w = ink.w + 2 * PAD, h = ink.h + 2 * PAD;
    sheet(w, h);
    setFont(cx, type.fontOf(weight, size), plain(text));
    cx.fillText(text, PAD + ink.left, PAD + ink.up);
    const { data } = cx.getImageData(0, 0, w, h);
    if (!plain(text) && hasColor(data)) { g.colored = true; got.set(key, g); return g; }
    keep(g, key, w, h, field(data, w, h));
    Object.assign(g, { x: -(ink.left + PAD) / size, y: -(ink.up + PAD) / size, w: w / size, h: h / size });
    spent += performance.now() - from;
    return g;
  }
  /** @param {Glyph} g @param {string} key @param {number} w @param {number} h @param {Uint8Array} data */
  function keep(g, key, w, h, data) {
    const at = room(pages, w, h, key);
    if (!at) return;
    held |= 1 << at.page;
    Object.assign(g, { page: at.page, at: at.x | at.y << 16, size: w | h << 16 });
    fresh.push({ ...at, w, h, data });
    got.set(key, g);
  }
  /** Something with its own colors, at a size in px. null: it cannot be made
   * @param {string} key @param {number} w @param {number} h @param {() => void} paint on a clean canvas @returns {Glyph | null} */
  function colored(key, w, h, paint) {
    const was = got.get(key);
    if (was) { if (was.page >= 0) used |= 1 << LETTERS + was.page; return was; }
    if (over()) return null;
    const from = performance.now();
    sheet(w, h);
    cx.save();
    paint();
    cx.restore();
    const { data } = cx.getImageData(0, 0, w, h), at = room(colors, w, h, key);
    if (!at) return null;
    // (as it is laid over what is under it: each color times how much of it there is)
    const out = new Uint8Array(data.length);
    for (let i = 0; i < data.length; i += 4) {
      const a = /** @type {number} */ (data[i + 3]);
      for (let k = 0; k < 3; ++k) out[i + k] = Math.round(/** @type {number} */ (data[i + k]) * a / 255);
      out[i + 3] = a;
    }
    freshColors.push({ ...at, w, h, data: out });
    /** @type {Glyph} */
    const g = { page: at.page, at: at.x | at.y << 16, size: w | h << 16, x: 0, y: 0, w, h, colored: true };
    got.set(key, g);
    used |= 1 << LETTERS + at.page;
    spent += performance.now() - from;
    return g;
  }
  /** no more letters are made in this frame, once some were */
  const over = () => {
    if (rush || spent <= BUDGET) return false;
    short = true;
    return true;
  };
  /** Words, set. null: they come in the next frame @param {string} text @param {number} weight @returns {Run | null} */
  function run(text, weight) {
    let by = runs.get(weight);
    if (!by) runs.set(weight, by = new Map());
    let r = by.get(text);
    if (r) { used |= r.pages; return r; }
    r = before.get(weight)?.get(text) || make(text, weight) || undefined;
    if (!r) return null;
    if (++count > RUNS) {
      count = 0;
      before = runs;
      runs = new Map([[weight, by = new Map()]]);
    }
    by.set(text, r);
    used |= r.pages;
    return r;
  }
  /** @param {string} text @param {number} weight @returns {Run | null} */
  function make(text, weight) {
    /** @type {Run} */ const r = { glyphs: [], at: [], pages: 0, colored: [] };
    fontsFor(text, weight);
    held = 0;
    const all = plain(text) ? setPlain(r, text, weight) : setAny(r, text, weight);
    r.pages = held;
    held = 0;
    return all ? r : null;
  }
  /** Letters that stand alone, one after another. This is where the time goes when much is seen for the first time
   * @param {Run} r @param {string} text @param {number} weight */
  function setPlain(r, text, weight) {
    const face = type.face(weight), { glyphs, at } = r, n = text.length;
    let l = near.get(weight), x = 0;
    if (!l) near.set(weight, l = new Array(256).fill(undefined));
    for (let i = 0; i < n; ++i) {
      const c = text.charCodeAt(i);
      if (c !== 32) {
        let g = c < 256 ? l[c] : undefined;
        if (!g) {
          const t = /** @type {string} */ (text[i]);
          if (!got.has(weight + t) && over()) return false;
          g = glyph(weight, t);
          if (near.get(weight) !== l) near.set(weight, l = new Array(256).fill(undefined));
          if (c < 256) l[c] = g;
        }
        if (g.page >= 0) { glyphs.push(g); at.push(x); held |= 1 << g.page; }
      }
      if (i + 1 < n) x += type.step(face, c, text.charCodeAt(i + 1));
    }
    return true;
  }
  /** @param {Run} r @param {string} text @param {number} weight */
  function setAny(r, text, weight) {
    let all = true;
    type.places(type.face(weight), text, (t, x) => {
      if (!all || t === ' ') return;
      if (!got.has(weight + t) && over()) { all = false; return; }
      const g = glyph(weight, t);
      if (g.colored) r.colored.push({ text: t, x });
      else if (g.page >= 0) { r.glyphs.push(g); r.at.push(x); held |= 1 << g.page; }
    });
    return all;
  }

  // ---- fonts that come late: until one is there its letters are those of the next in the list. When it has come, all letters
  // are changed at once, in one frame
  /** @type {Set<string>} */ const asked = new Set();
  /** @param {string} text @param {number} weight */
  function fontsFor(text, weight) {
    if (!document.fonts?.size) return;
    const font = type.fontOf(weight, EM);
    let there = true;
    try { there = document.fonts.check(font, text); } catch { /* it is not the name of a font */ }
    if (there || asked.has(font + text)) return;
    if (asked.size > 5000) asked.clear();
    asked.add(font + text);
    document.fonts.load(font, text).then(l => { if (!shut && l.length) o.late(); }, () => {});
  }

  return {
    run, over,
    /** some words of this frame are still to come */ get short() { return short; },
    /** a small picture is there in a size @param {string} key its width, its height and its address */ has: key => got.has(key),
    /** @param {number} pages of words that are being drawn, which may not go meanwhile */ hold(pages) { held = pages; },
    /** a letter with colors of its own, for a size in px @param {string} text @param {number} weight @param {number} px */
    emoji(text, weight, px) {
      const size = SIZES.find(s => s >= px - 0.01) || /** @type {number} */ (SIZES[SIZES.length - 1]), key = `${size} ${weight} ${text}`;
      const was = got.get(key);
      if (was) { used |= 1 << LETTERS + was.page; return was; }
      const ink = inkOf(weight, text, size), w = Math.min(PAGE - 2, ink.w + 2), h = Math.min(PAGE - 2, ink.h + 2);
      if (w <= 2 || h <= 2) return null;
      const g = colored(key, w, h, () => { setFont(cx, type.fontOf(weight, size), false); cx.fillText(text, 1 + ink.left, 1 + ink.up); });
      if (g) Object.assign(g, { x: -(1 + ink.left) / size, y: -(1 + ink.up) / size, w: w / size, h: h / size });
      return g;
    },
    /** a small picture, as many px as it is drawn at @param {string} src @param {HTMLImageElement} img @param {number} w
     * @param {number} h */
    picture: (src, img, w, h) => colored(`${w} ${h} ${src}`, w, h, () => {
      cx.imageSmoothingQuality = 'high';
      cx.drawImage(img, 0, 0, w, h);
    }),
    /** a sign: a path in a square of 24, as a line @param {string} path @returns {Glyph | null} */
    sign(path) {
      const key = 'sign ' + path, was = got.get(key), n = EM + 2 * PAD;
      if (was) { used |= 1 << was.page; return was; }
      if (over()) return null;
      const from = performance.now();
      sheet(n, n);
      cx.save();
      cx.translate(PAD, PAD);
      cx.scale(EM / 24, EM / 24);
      Object.assign(cx, { lineWidth: 2, lineCap: 'round', lineJoin: 'round', strokeStyle: '#000' });
      cx.stroke(new Path2D(path));
      cx.restore();
      /** @type {Glyph} */ const g = { page: -1, at: 0, size: 0, x: -PAD / EM, y: -PAD / EM, w: n / EM, h: n / EM, colored: false };
      held = 0;
      keep(g, key, n, n, field(cx.getImageData(0, 0, n, n).data, n, n));
      held = 0;
      if (g.page < 0) return null;
      used |= 1 << g.page;
      spent += performance.now() - from;
      return g;
    },
    begin() { ++frame; spent = 0; short = false; },
    /** what is new, to be sent before the marks that use it */
    take() {
      const out = { letters: fresh, colored: freshColors };
      fresh = [];
      freshColors = [];
      return out;
    },
    /** true: some words are still to come. Where more letters are in sight than there are pages for, the next frame makes all
     * that it needs, however long it takes: by a few at a time it would never end */
    end() {
      see();
      rush = short && crowded;
      crowded = false;
      return short;
    },
    get pages() { return { letters: pages.count, colored: colors.count }; },
    /** all letters are made again, in one frame */
    reset() {
      pages.clear();
      colors.clear();
      got.clear();
      near.clear();
      runs = new Map();
      before = new Map();
      count = used = held = 0;
      fresh = [];
      freshColors = [];
      rush = true;
    },
    close() { shut = true; },
  };
}
/** a letter drawn in black that is not black @param {Uint8ClampedArray} data */
function hasColor(data) {
  for (let i = 0; i < data.length; i += 4) if (/** @type {number} */ (data[i + 3]) > 200
    && Math.max(/** @type {number} */ (data[i]), /** @type {number} */ (data[i + 1]), /** @type {number} */ (data[i + 2])) > 24) return true;
  return false;
}
export { letters, KIND, PAGE, LETTERS, COLORED };
