// @ts-check
// WHAT DRAWS A LIST OF MARKS ON A CANVAS (docs/ZUI-MATH.md, 12; docs/LIBRARY.md, 4): with WebGL 2, or without it, slower and as
// sharp. Nothing on the map is ever a stretched picture. When WebGL is lost and does not come back, a plain canvas stands in.
//   src/draw/webgl.js     one buffer, one shader, one call      src/draw/canvas.js   the same on a canvas
//   src/draw/letters.js   the letters, on pages                 src/draw/svg.js      the same as SVG
//   src/draw/measure.js   how wide words are                    src/draw/pen.js      what plug-ins draw with
//   src/draw/words.js     whole characters, and both ways       term.js              the same as letters in a terminal
// MIT
import { drawer } from './src/draw/canvas.js';
import { EM, SPREAD, field } from './src/draw/field.js';
import { measurer } from './src/draw/measure.js';
import { colorIn } from './src/draw/paints.js';
import { pictures } from './src/draw/pictures.js';
import { webgl } from './src/draw/webgl.js';

/** @typedef {import('./src/draw/ops.js').Mark} Mark */
const GROUND = '#e9ebea';
/** how long a picture of what stays is kept when nothing moves over it, in ms */ const KEEP = 5000;
/** how many ms WebGL has to come back in */ const WAIT = 3000;

/** @param {HTMLCanvasElement} canvas @param {import('./src/draw/ops.js').DrawerOptions} [o]
 * @returns {import('./src/draw/ops.js').Drawer & { rest(): void, forget(): void }} */
function create(canvas, o = {}) {
  const woke = o.woke || (() => {}), type = measurer(o.look?.type);
  let named = o.look?.paints || {};
  const g = o.plain ? null : /** @type {WebGL2RenderingContext | null} */ (
    canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }));
  /** @type {import('./src/draw/ops.js').Stats} */
  const stats = { kind: g ? 'webgl2' : 'canvas', calls: 0, rects: 0, glyphs: 0, bytes: { marks: 0, letters: 0, paints: 0 },
    memory: { letters: 0, colored: 0, pictures: 0, marks: 0, sheet: 0 }, lost: 0, fonts: 0 };
  // Query limits once per context, never on the drawing path.
  const limit = g?.getParameter(g.MAX_RENDERBUFFER_SIZE) || Infinity;
  const viewport = g?.getParameter(g.MAX_VIEWPORT_DIMS);
  const maxW = Math.min(limit, viewport?.[0] || limit);
  const maxH = Math.min(limit, viewport?.[1] || limit);
  /** the size of a canvas in pixels. It gives how many there are to a unit
   * @param {HTMLCanvasElement} c @param {number} w @param {number} h */
  const size = (c, w, h) => {
    const d = Math.min(2, globalThis.devicePixelRatio || 1, maxW / w, maxH / h);
    const W = Math.round(w * d), H = Math.round(h * d);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    return d;
  };
  /** a font has come, or others were asked for: every letter and every width is another */
  const forget = () => { type.forget(); gl?.letters(); };
  const late = () => {
    forget();
    ++stats.fonts;
    o.measured?.();
    woke();
  };
  /** @param {HTMLCanvasElement} c */
  function onCanvas(c) {
    const cx = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d', { alpha: false })), pics = pictures(woke);
    const draw = drawer(cx, { type, colorOf: color => colorIn(named, color), picture: src => {
      const p = pics.get(src);
      return p.ok ? p.img : null;
    } });
    return (/** @type {readonly Mark[]} */ list, /** @type {number} */ w, /** @type {number} */ h,
      /** @type {string} */ ground) => {
      const d = size(c, w, h);
      cx.setTransform(d, 0, 0, d, 0, 0);
      cx.fillStyle = colorIn(named, ground);
      cx.fillRect(0, 0, w, h);
      Object.assign(stats, draw(list));
      pics.trim(() => {});
    };
  }

  /** @type {ReturnType<typeof webgl> | null} */ let gl = null;
  /** @type {ReturnType<typeof onCanvas> | null} */ let plain = g ? null : onCanvas(canvas);
  /** the canvas in the place of the one that lost WebGL @type {HTMLCanvasElement | null} */ let other = null;
  function standIn() {
    if (other) return;
    other = /** @type {HTMLCanvasElement} */ (canvas.cloneNode());
    canvas.after(other);
    canvas.style.display = 'none';
    plain = onCanvas(other);
    stats.kind = 'canvas';
  }
  function goBack() {
    if (!other) return;
    other.width = other.height = 0;
    other.remove();
    other = plain = null;
    canvas.style.display = '';
    stats.kind = 'webgl2';
  }
  let wait = 0, used = 0, idle = 0;
  /** what stays was laid under what moves: it is let go when that has not been so for a while */
  function lent() {
    used = performance.now();
    idle ||= +setTimeout(function look() {
      idle = 0;
      if (performance.now() - used < KEEP) idle = +setTimeout(look, KEEP); else gl?.unsheet();
    }, KEEP);
  }
  const lost = (/** @type {Event} */ e) => {
    e.preventDefault();
    ++stats.lost;
    gl?.lost();
    clearTimeout(wait);
    wait = +setTimeout(() => { standIn(); woke(); }, WAIT);
  };
  const back = () => {
    clearTimeout(wait);
    try { gl?.back(); goBack(); } catch { standIn(); }
    woke();
  };
  if (g) {
    try {
      gl = webgl(canvas, g, { stats, type, woke, late, named, size: (w, h) => size(canvas, w, h) });
      canvas.addEventListener('webglcontextlost', lost);
      canvas.addEventListener('webglcontextrestored', back);
    } catch (e) {
      // (a graphics processor that says it can, and cannot. Whoever asked is still being made, and draws for the first time after)
      console.warn(e);
      standIn();
    }
  }
  return {
    stats, forget, measure: type.measure,
    draw(list, w, h, ground = GROUND, same = 0) {
      if (plain) { plain(list, w, h, ground); return; }
      gl?.draw(list, w, h, ground, same);
      if (same) lent();
    },
    /** nobody sees it for a while: the pictures are sent again when somebody does */ rest() { gl?.rest?.(); },
    look(look) {
      if (look.paints) named = look.paints;
      if (look.type && type.fonts(look.type)) late();
      if (!look.paints) return;
      if (plain) woke();
      gl?.paints(named);
    },
    close() {
      clearTimeout(wait);
      clearTimeout(idle);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', back);
      goBack();
      gl?.close?.();
      g?.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
export { create, field, EM, SPREAD };
