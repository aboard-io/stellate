// @ts-check
// A LIST OF MARKS ON WEBGL 2: one buffer of marks, sent once a frame, and one call that draws them in their order. Only a large
// picture is a call of its own, and a list of more marks than the buffer holds is more than one. Where there is no graphics
// processor and software draws, what has colors of its own is apart from the rest (shader.js says why). MIT
import { COLORED, KIND, LETTERS, PAGE, letters } from './letters.js';
import { CLIPS, VERTEX, fragment } from './shader.js';
import { ACROSS, DOWN, paints } from './paints.js';
import { SMALL, pictures, smaller, whole } from './pictures.js';

/** @typedef {import('./ops.js').Mark} Mark */
const EACH = 32, FIRST = 1 << 12, MOST = 1 << 16;
/** a picture of up to so many px goes with the letters */ const SIGN = 64;
const NONE = 0x7fff;
/** Lines of so many numbers or more are of a picture that is kept, and so is how they bend */ const LONG = 32;
/** how many ms of a frame may go into sending pictures. The rest come in the next ones */ const SENDING = 8;
/** a small picture is made for its size when it has had it for so many ms, and until then one so much larger or smaller does */
/** a box over so much of the window is looked at: with nothing but its own color under it, it is not drawn */ const WIDE = 0.02;
/** so many marks are looked at together */ const SOME = 64;
const STILL = 120, NEAR = 0.15;
const bits = new Uint32Array(1), asFloat = new Float32Array(bits.buffer);
/** the bits of a number, for a place where whole numbers go @param {number} n */
const bitsOf = n => { asFloat[0] = n; return /** @type {number} */ (bits[0]); };

/** The marks from `from` on, which are drawn at once: its large picture, and whether it has pictures or lines at all
 * @typedef {{ from: number, tex: WebGLTexture | null, rich: boolean }} Call */

/** @param {HTMLCanvasElement} canvas @param {WebGL2RenderingContext} g
 * @param {{ stats: import('./ops.js').Stats, type: import('./measure.js').Measurer, woke: () => void, late: () => void,
 *   named: Readonly<Record<string, string>>, size: (w: number, h: number) => number }} o */
function webgl(canvas, g, o) {
  const { stats } = o, colors = paints(o.named), pics = pictures(o.woke);
  const type = letters(o.type, { full: () => flush(), late: o.late });
  /** what is on the graphics processor. null: it was lost @type {ReturnType<typeof setup> | null} */ let there = null;
  let room = FIRST, floats = new Float32Array(FIRST * 8), ints = new Uint32Array(floats.buffer);
  /** the marks that wait @type {Call[]} */
  let calls = [];
  let n = 0, w = 0, h = 0, dpr = 1, flushes = 0, ground = '';
  /** what cuts, in window units: x, y, x1, y1. Number 0 is the whole window */
  const clips = new Float32Array(CLIPS * 4), /** @type {number[]} */ stack = [];
  let clipped = 0, sent = 0, clip = 0;
  /** where the marks that come now are from, how large, and how much of them is seen: for what a pen drew */
  let left = 0, top = 0, unit = 1, share = 1;

  /** how the pieces of a line meet, by its points: that is so wherever it is and however large. least: its shortest piece
   * @type {WeakMap<readonly number[], { turns: Uint16Array, least: number }>} */ const bends = new WeakMap();
  /** what the processor was told last, which need not be said again
   * @type {{ program: ReturnType<typeof build> | null, tex: WebGLTexture | null, w: number, h: number, dpr?: number }} */ let told = { program: null, tex: null, w: 0, h: 0 };
  /** The first marks of a list that is drawn again and again with others over them, as a picture of the window
   * @type {{ tex: WebGLTexture, frame: WebGLFramebuffer | null, w: number, h: number, good: boolean } | null} */ let sheet = null;
  /** since when a small picture has been asked for at a size, and in which frame it last was @type {Map<string, { since: number, frame: number }>} */ const asks = new Map();
  /** the size that a small picture was last made in @type {Map<string, [w: number, h: number]>} */ const fits = new Map();
  /** Where the picture has one color: a box, its color, and how many marks there were then
   * @type {{ x: number, y: number, x1: number, y1: number, color: number, from: number }[]} */ let plains = [];
  /** the boxes that each 64 of the marks are in, and of how many it is known */ let areas = new Float32Array(0), summed = 0;
  const one = new Float32Array(4);
  let frame = 0, sending = 0, short = false, later = 0;

  const about = g.getExtension('WEBGL_debug_renderer_info');
  const soft = /swiftshader|llvmpipe|softpipe|basic render|software/i.test(String(about ? g.getParameter(about.UNMASKED_RENDERER_WEBGL) : ''));

  /** @param {boolean} rich */
  function build(rich) {
    const program = /** @type {WebGLProgram} */ (g.createProgram());
    for (const [kind, text] of /** @type {[number, string][]} */ ([[g.VERTEX_SHADER, VERTEX], [g.FRAGMENT_SHADER, fragment(rich)]])) {
      const s = /** @type {WebGLShader} */ (g.createShader(kind));
      g.shaderSource(s, text);
      g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS) && !g.isContextLost()) throw Error('atlas: ' + g.getShaderInfoLog(s));
      g.attachShader(program, s);
    }
    g.linkProgram(program);
    if (!g.getProgramParameter(program, g.LINK_STATUS) && !g.isContextLost())
      throw Error('atlas: ' + g.getProgramInfoLog(program));
    g.useProgram(program);
    ['letters', 'colored', 'paints', 'clips', 'picture'].forEach((name, i) => g.uniform1i(g.getUniformLocation(program, name), i));
    return { program, win: g.getUniformLocation(program, 'win'), dpr: g.getUniformLocation(program, 'dpr') };
  }
  function setup() {
    const plain = build(false), rich = build(true);
    const buffer = g.createBuffer();
    g.bindVertexArray(g.createVertexArray());
    g.bindBuffer(g.ARRAY_BUFFER, buffer);
    for (const i of [0, 1]) { g.enableVertexAttribArray(i); g.vertexAttribDivisor(i, 1); }
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    g.disable(g.SCISSOR_TEST);
    told = { program: null, tex: null, w: 0, h: 0 };
    const table = texture(2, g.TEXTURE_2D, g.NEAREST), cuts = texture(3, g.TEXTURE_2D, g.NEAREST);
    g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA32F, 256, CLIPS / 256);
    g.activeTexture(g.TEXTURE2);
    g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, ACROSS, DOWN);
    g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
    // (nothing may be unbound that the shader could look at)
    const blank = texture(4, g.TEXTURE_2D, g.NEAREST);
    g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, 1, 1);
    colors.all();
    return { table, cuts, blank, plain, rich,
      letters: pagesOf(0, g.R8, g.RED, 1, LETTERS),
      colored: pagesOf(1, g.RGBA8, g.RGBA, 4, COLORED) };
  }
  /** a new texture, on a unit of its own @param {number} unit @param {number} target @param {number} filter */
  function texture(unit, target, filter) {
    const t = /** @type {WebGLTexture} */ (g.createTexture());
    g.activeTexture(g.TEXTURE0 + unit);
    g.bindTexture(target, t);
    g.texParameteri(target, g.TEXTURE_MIN_FILTER, filter);
    g.texParameteri(target, g.TEXTURE_MAG_FILTER, filter);
    g.texParameteri(target, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
    g.texParameteri(target, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    return t;
  }
  /** Pages of one sort. There are twice as many when there are not enough, and what was on them is kept
   * @param {number} unit @param {number} inside @param {number} format @param {number} each bytes a pixel
   * @param {number} most */
  function pagesOf(unit, inside, format, each, most) {
    let deep = 0, tex = texture(unit, g.TEXTURE_2D_ARRAY, g.LINEAR);
    g.texStorage3D(g.TEXTURE_2D_ARRAY, 1, inside, 1, 1, 1);
    return {
      get bytes() { return deep * PAGE * PAGE * each; },
      /** @param {import('./letters.js').Fresh[]} fresh @param {number} need how many pages there are */
      send(fresh, need) {
        if (!fresh.length) return;
        if (need > deep) {
          const was = tex, had = deep;
          deep = Math.min(most, Math.max(need, 2 * deep));
          tex = texture(unit, g.TEXTURE_2D_ARRAY, g.LINEAR);
          g.texStorage3D(g.TEXTURE_2D_ARRAY, 1, inside, PAGE, PAGE, deep);
          const frame = had ? g.createFramebuffer() : null;
          g.bindFramebuffer(g.READ_FRAMEBUFFER, frame);
          for (let i = 0; i < had; ++i) {
            g.framebufferTextureLayer(g.READ_FRAMEBUFFER, g.COLOR_ATTACHMENT0, was, 0, i);
            g.copyTexSubImage3D(g.TEXTURE_2D_ARRAY, 0, 0, 0, i, 0, 0, PAGE, PAGE);
          }
          g.bindFramebuffer(g.READ_FRAMEBUFFER, null);
          if (frame) g.deleteFramebuffer(frame);
          g.deleteTexture(was);
        }
        g.activeTexture(g.TEXTURE0 + unit);
        for (const f of fresh) {
          g.texSubImage3D(g.TEXTURE_2D_ARRAY, 0, f.x, f.y, f.page, f.w, f.h, 1, format, g.UNSIGNED_BYTE, f.data);
          stats.bytes.letters += f.data.length;
        }
      },
    };
  }

  // ---- marks
  /** a place for so many more marks @param {number} more */
  function need(more) {
    if (n + more <= room) return;
    if (room < MOST) {
      room = Math.min(MOST, Math.max(2 * room, n + more));
      const was = floats;
      floats = new Float32Array(room * 8);
      floats.set(was.subarray(0, n * 8));
      ints = new Uint32Array(floats.buffer);
    }
    if (n + more > room) flush();
  }
  /** says what sort the next mark is, when there is a place for it @param {boolean} rich */
  function sort(rich) {
    const last = /** @type {Call} */ (calls[calls.length - 1]);
    if (last.rich === rich) return;
    if (soft && n > last.from) calls.push({ from: n, tex: null, rich });
    else if (soft || rich) last.rich = rich;
  }
  /** @param {string} color */
  function paint(color) {
    let k = colors.number(color);
    if (k < 0) { flush(); colors.clear(); k = colors.number(color); }
    return k;
  }
  /** how much of a mark is seen, and what cuts it @param {number} a */
  const seen = a => (a >= 1 ? 65535 : Math.round(a * 65535)) | clip << 16;
  /** @param {number} x @param {number} y @param {number} bw @param {number} bh @param {number} one @param {number} two
   * @param {number} what @param {number} a */
  function put(x, y, bw, bh, one, two, what, a) {
    need(1);
    const sorted = what >> 12 & 7;
    if (sorted !== KIND.picture) sort(sorted > KIND.letter);
    const i = n++ * 8;
    floats[i] = x;
    floats[i + 1] = y;
    floats[i + 2] = bw;
    floats[i + 3] = bh;
    ints[i + 4] = one;
    ints[i + 5] = two;
    ints[i + 6] = what;
    ints[i + 7] = seen(a);
  }
  /** @param {Extract<Mark, { op: 'rect' }>} q */
  function rect(q) {
    const x = left + q.x * unit, y = top + q.y * unit, bw = q.w * unit, bh = q.h * unit;
    if (hidden(x - 1, y - 1, x + bw + 1, y + bh + 1)) return;
    const half = Math.max(0, Math.min(bw, bh) / 2), line = (q.line ?? (q.r < 0 ? -q.r : 0)) * unit, round = q.r * unit;
    const r = q.line === undefined && q.r < 0 ? Math.min(-round, half) + 4 * unit : Math.min(Math.max(0, round), half);
    if (!line && !clip && q.a * share >= 1 && covers(x, y, bw, bh, q.color, r)) { n = 0; calls = [{ from: 0, tex: null, rich: false }]; stats.rects = stats.glyphs = plains.length = summed = 0; }
    const color = paint(q.color);
    if (!line && q.a * share >= 1 && bw * bh > WIDE * w * h && alike(x, y, x + bw, y + bh, color, r)) return;
    put(x, y, bw, bh, bitsOf(r), bitsOf(line), color | (line ? KIND.line : KIND.box) << 12, q.a * share);
    ++stats.rects;
  }
  /** nothing of it is in what cuts now, which is never more than the window
   * @param {number} x @param {number} y @param {number} x1 @param {number} y1 */
  function hidden(x, y, x1, y1) {
    const c = 4 * clip;
    return x >= /** @type {number} */ (clips[c + 2]) || y >= /** @type {number} */ (clips[c + 3])
      || x1 <= /** @type {number} */ (clips[c]) || y1 <= /** @type {number} */ (clips[c + 1]);
  }
  /** There is only its own color under a box, so nothing would change: places in each other are often of one paper. If not, what
   * comes after it may have only this one's under it
   * @param {number} x @param {number} y @param {number} x1 @param {number} y1 @param {number} color @param {number} r */
  function alike(x, y, x1, y1, color, r) {
    if (colors.table[color * 4 + 3] !== 255) return false;
    const c = 4 * clip, in_ = 0.3 * r + 0.5, cx = /** @type {number} */ (clips[c]), cy = /** @type {number} */ (clips[c + 1]);
    const cx1 = /** @type {number} */ (clips[c + 2]), cy1 = /** @type {number} */ (clips[c + 3]);
    const a = Math.max(x, cx), b = Math.max(y, cy), a1 = Math.min(x1, cx1), b1 = Math.min(y1, cy1);
    for (let k = plains.length - 1; k >= 0; --k) {
      const p = /** @type {typeof plains[number]} */ (plains[k]);
      if (p.color !== color || a < p.x || b < p.y || a1 > p.x1 || b1 > p.y1) continue;
      if (!touched(p.from, a - 1, b - 1, a1 + 1, b1 + 1)) return true;
      break;
    }
    plains.push({ x: Math.max(x + in_, cx), y: Math.max(y + in_, cy), x1: Math.min(x1 - in_, cx1), y1: Math.min(y1 - in_, cy1),
      color, from: n + 1 });
    return false;
  }
  /** the box that some marks are in, in `area` @param {number} from @param {number} to @param {Float32Array} area @param {number} at */
  function around(from, to, area, at) {
    let x = Infinity, y = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = from * 8, end = to * 8; i < end; i += 8) {
      const a = /** @type {number} */ (floats[i]), b = /** @type {number} */ (floats[i + 1]);
      const c = /** @type {number} */ (floats[i + 2]), d = /** @type {number} */ (floats[i + 3]);
      // (a piece of a line: its ends, and half its width)
      const line = (/** @type {number} */ (ints[i + 6]) >> 12 & 7) === KIND.stroke, by = line ? /** @type {number} */ (floats[i + 4]) + 1 : 0;
      const a1 = line ? c : a + c, b1 = line ? d : b + d;
      x = Math.min(x, a - by, a1 - by);
      y = Math.min(y, b - by, b1 - by);
      x1 = Math.max(x1, a + by, a1 + by);
      y1 = Math.max(y1, b + by, b1 + by);
    }
    area[at] = x;
    area[at + 1] = y;
    area[at + 2] = x1;
    area[at + 3] = y1;
  }
  /** A mark since then is in this box. The marks are looked at some at a time, by the box that those are in, which is kept
   * @param {number} from @param {number} x @param {number} y @param {number} x1 @param {number} y1 */
  function touched(from, x, y, x1, y1) {
    const into = (/** @type {Float32Array} */ q, /** @type {number} */ i) => /** @type {number} */ (q[i]) < x1
      && /** @type {number} */ (q[i + 1]) < y1 && /** @type {number} */ (q[i + 2]) > x && /** @type {number} */ (q[i + 3]) > y;
    if (areas.length < room / SOME * 4) { areas = new Float32Array(room / SOME * 4 + 4); summed = 0; }
    for (; (summed + 1) * SOME <= n; ++summed) around(summed * SOME, (summed + 1) * SOME, areas, summed * 4);
    for (let i = from; i < n;) {
      const k = Math.floor(i / SOME), whole = i === k * SOME && k < summed;
      if (whole && !into(areas, k * 4)) { i += SOME; continue; }
      around(i, i + 1, one, 0);
      if (into(one, 0)) return true;
      ++i;
      // (in the middle of some that are not all in it, or of those that are not summed yet)
      while (i < n && (i % SOME || Math.floor(i / SOME) >= summed)) {
        around(i, i + 1, one, 0);
        if (into(one, 0)) return true;
        ++i;
      }
    }
    return false;
  }
  /** what is under a box that hides all of the window is not drawn
   * @param {number} x @param {number} y @param {number} bw @param {number} bh @param {string} color @param {number} r */
  function covers(x, y, bw, bh, color, r) {
    const in_ = 0.3 * r + 0.5;
    return n > 0 && x + in_ <= 0 && y + in_ <= 0 && x + bw - in_ >= w && y + bh - in_ >= h
      && colors.table[paint(color) * 4 + 3] === 255;
  }
  /** @param {Extract<Mark, { op: 'text' }>} q */
  function text(q) {
    const x = left + q.x * unit, y = top + q.y * unit, size = q.size * unit;
    if (x > /** @type {number} */ (clips[4 * clip + 2]) || y - 2 * size > /** @type {number} */ (clips[4 * clip + 3])
      || y + 2 * size < /** @type {number} */ (clips[4 * clip + 1])) return;
    const r = type.run(q.text, q.weight);
    if (!r) return;
    type.hold(r.pages);
    const { glyphs, at } = r, many = glyphs.length;
    need(many);
    const ink = paint(q.color) | KIND.letter << 12;
    sort(false);
    const a = seen(q.a * share);
    for (let k = 0, i = n * 8; k < many; ++k, i += 8) {
      const e = /** @type {import('./letters.js').Glyph} */ (glyphs[k]);
      floats[i] = x + (/** @type {number} */ (at[k]) + e.x) * size;
      floats[i + 1] = y + e.y * size;
      floats[i + 2] = e.w * size;
      floats[i + 3] = e.h * size;
      ints[i + 4] = e.at;
      ints[i + 5] = e.size;
      ints[i + 6] = ink | e.page << 15;
      ints[i + 7] = a;
    }
    n += many;
    for (const c of r.colored) {
      const e = type.emoji(c.text, q.weight, size * dpr);
      if (e) letter(e, x + c.x * size, y, size, 0, q.a * share);
    }
    type.hold(0);
    stats.glyphs += many + r.colored.length;
  }
  /** @param {import('./letters.js').Glyph} e @param {number} x @param {number} y @param {number} size @param {number} ink
   * @param {number} a */
  function letter(e, x, y, size, ink, a) {
    put(x + e.x * size, y + e.y * size, e.w * size, e.h * size, e.at, e.size,
      ink | (e.colored ? KIND.colored : KIND.letter) << 12 | e.page << 15, a);
  }
  /** @param {Extract<Mark, { op: 'image' }>} q */
  function image(q) {
    let { src } = q, p = pics.get(src);
    if (!p.ok && q.until) p = pics.get(src = q.until);
    const { img } = p;
    if (!p.ok || !img || q.w <= 0 || q.h <= 0) return;
    const [x, y, bw, bh] = whole({ x: left + q.x * unit, y: top + q.y * unit, w: q.w * unit, h: q.h * unit }, img);
    const W = Math.round(bw * dpr), H = Math.round(bh * dpr), long = Math.max(W, H);
    if (hidden(x, y, x + bw, y + bh)) return;
    try {
      if (long <= SIGN) {
        const e = W && H ? small(src, img, W, H) : null;
        if (e) put(x, y, bw, bh, e.at, e.size, KIND.colored << 12 | e.page << 15, q.a * share);
        return;
      }
      const large = Math.max(img.naturalWidth, img.naturalHeight) > SMALL, key = large && long > SMALL ? 'big' : 'small';
      let tex = p[key];
      if (!tex && sending > SENDING) {
        // (one that is there in another size does until its turn comes)
        short = true;
        tex = p.small || p.big || q.until && old(q.until) || null;
        if (!tex) return;
      }
      if (!tex) {
        const from = performance.now();
        tex = p[key] = send(p, large && key === 'small' ? smaller(img) : img);
        sending += performance.now() - from;
      }
      need(1);
      sort(true);
      const last = /** @type {Call} */ (calls[calls.length - 1]);
      if (!last.tex) last.tex = tex;
      else if (last.tex !== tex) calls.push({ from: n, tex, rich: true });
      put(x, y, bw, bh, 0, 0, KIND.picture << 12, q.a * share);
    } catch (e) {
      // (its pixels may not be used: it is from elsewhere)
      if (/** @type {{ name?: unknown }} */ (e).name !== 'SecurityError') throw e;
      p.ok = false;
    }
  }
  /** what the processor has of another picture @param {string} src */
  function old(src) { const p = pics.get(src); return p.ok ? p.small || p.big : null; }
  /** A small picture for a size. To make one is slow, for its pixels are read back, so while the map is zoomed one that is
   * nearly as large is drawn, and its own is made when it stands still
   * @param {string} src @param {HTMLImageElement} img @param {number} W @param {number} H */
  function small(src, img, W, H) {
    const key = `${W} ${H} ${src}`, was = fits.get(src);
    if (was && (was[0] !== W || was[1] !== H) && !type.has(key)
      && Math.abs(was[0] / W - 1) < NEAR && Math.abs(was[1] / H - 1) < NEAR) {
      const t = performance.now();
      let q = asks.get(key);
      if (!q || q.frame < frame - 1) {
        if (asks.size > 1000) asks.clear();
        asks.set(key, q = { since: t, frame });
      }
      q.frame = frame;
      if (t - q.since < STILL) {
        later ||= +setTimeout(() => { later = 0; o.woke(); }, STILL + 10);
        return type.picture(src, img, was[0], was[1]);
      }
    }
    if (!was || was[0] !== W || was[1] !== H) {
      if (fits.size > 2000) fits.clear();
      fits.set(src, [W, H]);
    }
    return type.picture(src, img, W, H);
  }
  /** @param {import('./pictures.js').Picture} p @param {HTMLImageElement | HTMLCanvasElement} from */
  function send(p, from) {
    const t = texture(4, g.TEXTURE_2D, g.LINEAR);
    told.tex = null;
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    try { g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, from); }
    catch (e) { g.deleteTexture(t); throw e; }
    finally { g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }
    g.generateMipmap(g.TEXTURE_2D);
    pics.took(p, Math.round(('naturalWidth' in from ? from.naturalWidth * from.naturalHeight : from.width * from.height) * 5.33));
    return t;
  }
  /** how a line bends at each of its points, in the 16 bits that the shader reads. It is reckoned once for each line
   * @param {readonly number[]} l */
  function bendsOf(l) {
    const n = l.length >> 1, turns = new Uint16Array(n).fill(NONE);
    let least = Infinity, was = 0;
    for (let i = 0; i + 1 < n; ++i) {
      const x = /** @type {number} */ (l[2 * i + 2]) - /** @type {number} */ (l[2 * i]);
      const y = /** @type {number} */ (l[2 * i + 3]) - /** @type {number} */ (l[2 * i + 1]), way = Math.atan2(y, x);
      least = Math.min(least, Math.hypot(x, y));
      if (i) turns[i] = bend(way - was);
      was = way;
    }
    const b = { turns, least };
    bends.set(l, b);
    return b;
  }
  /** @param {number} t from the way of one piece to that of the next */
  function bend(t) {
    if (t > Math.PI) t -= 2 * Math.PI;
    else if (t < -Math.PI) t += 2 * Math.PI;
    return Math.round(Math.max(-0.4999, Math.min(0.4999, t / 2 / Math.PI)) * 32767) & 0xffff;
  }
  /** @param {Extract<Mark, { op: 'line' }>} q */
  function line(q) {
    const thick = Math.max(0.5 / dpr, q.width * unit / 2);
    if (q.points.length >= LONG) {
      const b = bends.get(q.points) || bendsOf(q.points);
      if (b.least * unit > 0.01) {
        const { turns } = b, l = q.points, last = turns.length - 1, half = bitsOf(thick), what = paint(q.color) | KIND.stroke << 12, a = q.a * share;
        let x = left + /** @type {number} */ (l[0]) * unit, y = top + /** @type {number} */ (l[1]) * unit;
        for (let i = 0; i < last; ++i) {
          const x1 = left + /** @type {number} */ (l[2 * i + 2]) * unit, y1 = top + /** @type {number} */ (l[2 * i + 3]) * unit;
          // (what is not in sight is not sent)
          if (!hidden(Math.min(x, x1) - thick - 1, Math.min(y, y1) - thick - 1, Math.max(x, x1) + thick + 1, Math.max(y, y1) + thick + 1)) {
            put(x, y, x1, y1, half, (/** @type {number} */ (turns[i]) | /** @type {number} */ (turns[i + 1]) << 16) >>> 0, what, a);
            ++stats.rects;
          }
          x = x1;
          y = y1;
        }
        return;
      }
    }
    /** @typedef {[x: number, y: number]} Spot */
    /** @type {Spot[]} */ const l = [];
    for (let i = 0; i + 1 < q.points.length; i += 2) {
      const x = left + /** @type {number} */ (q.points[i]) * unit, y = top + /** @type {number} */ (q.points[i + 1]) * unit, was = l[l.length - 1];
      if (!was || Math.hypot(x - was[0], y - was[1]) > 0.01) l.push([x, y]);
    }
    const half = bitsOf(thick), what = paint(q.color) | KIND.stroke << 12;
    const [first] = l;
    if (first && l.length === 1) l.push(first);
    const turn = (/** @type {number} */ i) => {
      if (i <= 0 || i >= l.length - 1) return NONE;
      const [a, b, c] = /** @type {[Spot, Spot, Spot]} */ ([l[i - 1], l[i], l[i + 1]]);
      return bend(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]));
    };
    for (let i = 0; i + 1 < l.length; ++i) {
      const a = /** @type {Spot} */ (l[i]), b = /** @type {Spot} */ (l[i + 1]);
      put(a[0], a[1], b[0], b[1], half, (turn(i) | turn(i + 1) << 16) >>> 0, what, q.a * share);
    }
    stats.rects += l.length - 1;
  }
  /** what cuts is on whole pixels, as the pixels that are cut are
   * @param {number} qx @param {number} qy @param {number} qw @param {number} qh */
  function cutTo(qx, qy, qw, qh) {
    stack.push(clip);
    if (clipped === CLIPS) flush();
    const on = (/** @type {number} */ v) => Math.round(v * dpr) / dpr;
    const x = Math.max(on(left + qx * unit), /** @type {number} */ (clips[4 * clip]));
    const y = Math.max(on(top + qy * unit), /** @type {number} */ (clips[4 * clip + 1]));
    const x1 = Math.min(on(left + (qx + qw) * unit), /** @type {number} */ (clips[4 * clip + 2]));
    const y1 = Math.min(on(top + (qy + qh) * unit), /** @type {number} */ (clips[4 * clip + 3]));
    clip = clipped++;
    clips.set([x, y, Math.max(x, x1), Math.max(y, y1)], 4 * clip);
  }

  // ---- a frame
  /** draws what waits */
  function flush() {
    if (!there) return;
    const t = there, all = type.pages, fresh = type.take(), rows = colors.take();
    t.letters.send(fresh.letters, all.letters);
    t.colored.send(fresh.colored, all.colored);
    if (rows) {
      g.activeTexture(g.TEXTURE2);
      g.texSubImage2D(g.TEXTURE_2D, 0, 0, rows[0], ACROSS, rows[1], g.RGBA, g.UNSIGNED_BYTE, colors.table, rows[0] * ACROSS * 4);
      stats.bytes.paints += rows[1] * ACROSS * 4;
    }
    if (clipped > sent) {
      const from = sent >> 8, count = (clipped + 255 >> 8) - from;
      g.activeTexture(g.TEXTURE3);
      g.texSubImage2D(g.TEXTURE_2D, 0, 0, from, 256, count, g.RGBA, g.FLOAT, clips, from * 1024);
      stats.bytes.marks += count * 4096;
      sent = clipped;
    }
    if (n) {
      // (a buffer of its own for each frame: the last one may still be drawn from)
      g.bufferData(g.ARRAY_BUFFER, floats, g.STREAM_DRAW, 0, n * 8);
      stats.bytes.marks += n * EACH;
      drawAll(t);
      plains.length = summed = 0;
    }
    ++flushes;
    const all4 = stack.map(i => clips.slice(4 * i, 4 * i + 4)), now = clips.slice(4 * clip, 4 * clip + 4);
    if (clipped === CLIPS) {
      // (those that still cut are the first of the new ones)
      clipped = 1;
      sent = 0;
      stack.forEach((i, k) => { if (i) { clips.set(/** @type {Float32Array} */ (all4[k]), 4 * clipped); stack[k] = clipped++; } });
      if (clip) { clips.set(now, 4 * clipped); clip = clipped++; }
    }
    n = 0;
    calls = [{ from: 0, tex: null, rich: false }];
  }
  /** @param {NonNullable<typeof there>} t */
  function drawAll(t) {
    calls.forEach((c, i) => {
      const to = calls[i + 1]?.from ?? n;
      if (to === c.from) return;
      const p = c.rich ? t.rich : t.plain;
      if (told.program !== p) {
        g.useProgram(p.program);
        g.uniform2f(p.win, w, h);
        g.uniform1f(p.dpr, dpr);
        told.program = p;
      }
      g.vertexAttribPointer(0, 4, g.FLOAT, false, EACH, c.from * EACH);
      g.vertexAttribIPointer(1, 4, g.UNSIGNED_INT, EACH, c.from * EACH + 16);
      // (a call with no picture of its own looks at none, whichever is there)
      if (c.tex && c.tex !== told.tex) {
        g.activeTexture(g.TEXTURE4);
        g.bindTexture(g.TEXTURE_2D, told.tex = c.tex);
      }
      g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, to - c.from);
      ++stats.calls;
    });
  }
  /** the window, empty */
  function clear() {
    const k = colors.number(colors.colorOf(ground)) * 4, { table } = colors;
    g.viewport(0, 0, canvas.width, canvas.height);
    g.clearColor(/** @type {number} */ (table[k]) / 255, /** @type {number} */ (table[k + 1]) / 255, /** @type {number} */ (table[k + 2]) / 255, 1);
    g.clear(g.COLOR_BUFFER_BIT);
  }
  const zero = () => {
    stats.calls = 0;
    stats.bytes.marks = stats.bytes.letters = stats.bytes.paints = 0;
  };
  /** @param {readonly Mark[]} list @param {number} [from] @param {number} [to] */
  function marks(list, from = 0, to = list.length) {
    for (let i = from; i < to; ++i) {
      const q = /** @type {Mark} */ (list[i]);
      if (q.op === 'clip') cutTo(q.x, q.y, q.w, q.h);
      else if (q.op === 'unclip') clip = stack.pop() || 0;
      else if (q.a * share < 0.004) continue;
      else if (q.op === 'rect') rect(q);
      else if (q.op === 'text') text(q);
      else if (q.op === 'image') image(q);
      else if (q.op === 'line') line(q);
      else if (q.op === 'drawing') drawing(q);
      else {
        const e = type.sign(q.path);
        if (e) letter(e, left + q.x * unit, top + q.y * unit, q.size * unit, paint(q.color), q.a * share);
      }
    }
  }
  /** @param {Extract<Mark, { op: 'drawing' }>} q */
  function drawing(q) {
    const was = /** @type {const} */ ([left, top, unit, share]), x = left + q.x * unit, y = top + q.y * unit;
    // (its sides are in its own measure, as its marks are)
    const wide = q.w * q.unit, high = q.h * q.unit;
    if (hidden(x, y, x + wide * unit, y + high * unit)) return;
    const deep = stack.length;
    cutTo(q.x, q.y, wide, high);
    [left, top, unit, share] = [x, y, unit * q.unit, share * q.a];
    marks(q.marks);
    while (stack.length > deep) clip = stack.pop() || 0;
    [left, top, unit, share] = was;
  }
  /** a picture of the window to draw on, as large as that is now */
  function sheetOf() {
    const { width, height } = canvas;
    if (sheet && (sheet.w !== width || sheet.h !== height)) unsheet();
    if (!sheet) {
      const tex = texture(4, g.TEXTURE_2D, g.NEAREST);
      told.tex = null;
      g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, width, height);
      sheet = { tex, frame: g.createFramebuffer(), w: width, h: height, good: false };
      g.bindFramebuffer(g.FRAMEBUFFER, sheet.frame);
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tex, 0);
    } else g.bindFramebuffer(g.FRAMEBUFFER, sheet.frame);
    return sheet;
  }
  function unsheet() {
    if (sheet && there && !g.isContextLost()) { g.deleteFramebuffer(sheet.frame); g.deleteTexture(sheet.tex); }
    sheet = null;
    stats.memory.sheet = 0;
  }
  /** what is on the sheet, in the window */
  function lay() {
    if (!sheet) return;
    const { frame: from, w: x, h: y } = sheet;
    g.bindFramebuffer(g.DRAW_FRAMEBUFFER, null);
    // (cleared first: on Metal, what is copied into a window nothing has drawn in yet is black again at the next mark)
    if (there) clear();
    g.bindFramebuffer(g.READ_FRAMEBUFFER, from);
    g.blitFramebuffer(0, 0, x, y, 0, 0, x, y, g.COLOR_BUFFER_BIT, g.NEAREST);
    g.bindFramebuffer(g.READ_FRAMEBUFFER, null);
  }
  /** @param {readonly Mark[]} list @param {number} wide @param {number} high @param {string} under
   * @param {number} [same] so many of the first marks are those of the last time: they are drawn once, on a sheet, and laid
   *   under the others as long as it is so */
  function draw(list, wide, high, under, same = 0) {
    if (!there || g.isContextLost()) return;
    ++frame;
    sending = 0;
    short = false;
    w = wide;
    h = high;
    ground = under;
    dpr = o.size(w, h);
    if (told.w !== w || told.h !== h || told.dpr !== dpr) told = { ...told, program: null, w, h, dpr };
    if (!same && sheet) sheet.good = false;
    if (colors.number(ground) < 0) colors.clear();
    zero();
    stats.rects = stats.glyphs = n = flushes = clip = stack.length = 0;
    clips.set([0, 0, w, h]);
    clipped = 1;
    sent = 1; // (the window itself cuts by itself)
    calls = [{ from: 0, tex: null, rich: false }];
    type.begin();
    pics.begin();
    left = top = 0;
    unit = share = 1;
    plains = [{ x: 0, y: 0, x1: w, y1: h, color: paint(ground), from: 0 }];
    summed = 0;
    if (!same) { clear(); marks(list, 0, list.length); }
    else {
      if (!sheet?.good || sheet.w !== canvas.width || sheet.h !== canvas.height) {
        const s = sheetOf();
        clear();
        marks(list, 0, same);
        flush();
        // (words or pictures that are still to come are not on it)
        s.good = !type.short && !short && !later;
        stats.memory.sheet = 4 * s.w * s.h;
      }
      lay();
      marks(list, same, list.length);
    }
    const kept = n, was = calls;
    flush();
    // (the marks stay as they are, for other colors)
    if (flushes === 1 && !same) { n = kept; calls = was; }
    pics.trim(t => { g.deleteTexture(t); n = 0; });
    if (type.end() || short) o.woke();
    memory();
  }
  function memory() {
    if (!there) return;
    Object.assign(stats.memory, { letters: there.letters.bytes, colored: there.colored.bytes, pictures: pics.bytes,
      marks: 2 * room * EACH });
  }

  there = setup();
  return {
    draw,
    /** Other colors for the names: the table is sent, and the marks that are there are drawn with it
     * @param {Readonly<Record<string, string>>} named */
    paints(named) {
      colors.name(named);
      if (sheet) sheet.good = false;
      if (!there || g.isContextLost() || !w) return;
      if (flushes !== 1 || !n) return o.woke();
      zero();
      clear();
      const rows = colors.take();
      if (rows) {
        g.activeTexture(g.TEXTURE2);
        g.texSubImage2D(g.TEXTURE_2D, 0, 0, rows[0], ACROSS, rows[1], g.RGBA, g.UNSIGNED_BYTE, colors.table,
          rows[0] * ACROSS * 4);
        stats.bytes.paints = rows[1] * ACROSS * 4;
      }
      drawAll(there);
    },
    /** other fonts: every letter is made again */
    letters() { type.reset(); if (sheet) sheet.good = false; },
    /** the picture of what stays is not needed for a while */ unsheet,
    lost() { there = null; sheet = null; },
    back() {
      type.reset();
      pics.forget();
      colors.clear();
      n = 0;
      there = setup();
    },
    rest() { unsheet(); pics.rest(t => { if (there && !g.isContextLost()) g.deleteTexture(t); n = 0; }); },
    close() {
      clearTimeout(later);
      unsheet();
      pics.close(t => { if (there && !g.isContextLost()) g.deleteTexture(t); });
      type.close();
      there = null;
    },
  };
}
export { webgl };
