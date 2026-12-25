// @ts-check
// A DISPLAY LIST ON WEBGL 2 (docs/ZUI-MATH.md, 12). Rectangles are one instanced call and letters another, taken from a distance field, so
// words are sharp at every size and nothing on the map is ever a stretched picture. The order of the list is kept: a run of one kind is a call.
// Where there is no WebGL 2 the same list is drawn on a canvas, which is slower and as sharp. MIT
(function (root) {
'use strict';
/** @typedef {import('./index').Op} Op */
const SANS = '"Avenir Next", system-ui, sans-serif', MONO = 'ui-monospace, "SF Mono", Menlo, monospace', EM = 48, PAD = 8, SHEET = 2048, SPREAD = 8;
const face = (/** @type {number} */ w) => w === 0 ? `500 ${EM}px ${MONO}` : `${w} ${EM}px ${SANS}`;
const rgbs = new Map(), rgb = (/** @type {string} */ c) => { let v = rgbs.get(c); if (!v) { v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255); if (rgbs.size > 9000) rgbs.clear(); rgbs.set(c, v); } return v; };

/** the distance to the edge of a letter, from its picture (Felzenszwalb and Huttenlocher's exact transform, both ways)
 * @param {Uint8ClampedArray} data @param {number} w @param {number} h @returns {Uint8Array} */
function field(data, w, h) {
  const INF = 1e20, n = w * h, out = new Float64Array(n), inn = new Float64Array(n), m = Math.max(w, h), f = new Float64Array(m), z = new Float64Array(m + 1), v = new Uint16Array(m);
  for (let i = 0; i < n; ++i) { const a = data[4 * i + 3] / 255; out[i] = a === 1 ? 0 : a === 0 ? INF : Math.max(0, 0.5 - a) ** 2; inn[i] = a === 1 ? INF : a === 0 ? 0 : Math.max(0, a - 0.5) ** 2; }
  const line = (/** @type {Float64Array} */ g, /** @type {number} */ o, /** @type {number} */ s, /** @type {number} */ len) => { v[0] = 0; z[0] = -INF; z[1] = INF; f[0] = g[o]; for (let q = 1, k = 0; q < len; ++q) { f[q] = g[o + q * s]; let x = 0; do { const r = v[k]; x = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (x <= z[k] && --k > -1); ++k; v[k] = q; z[k] = x; z[k + 1] = INF; } for (let q = 0, k = 0; q < len; ++q) { while (z[k + 1] < q) ++k; const r = v[k]; g[o + q * s] = f[r] + (q - r) * (q - r); } };
  for (const g of [out, inn]) { for (let x = 0; x < w; ++x) line(g, x, w, h); for (let y = 0; y < h; ++y) line(g, y * w, 1, w); }
  const r = new Uint8Array(n); for (let i = 0; i < n; ++i) r[i] = Math.max(0, Math.min(255, Math.round(255 * (0.5 - (Math.sqrt(out[i]) - Math.sqrt(inn[i])) / (2 * SPREAD))))); return r;
}
/** the letters met so far, each once, on a sheet */
function letters() {
  const cv = document.createElement('canvas'); cv.width = cv.height = EM * 2 + 2 * PAD; const cx = /** @type {CanvasRenderingContext2D} */ (cv.getContext('2d', { willReadFrequently: true }));
  /** @typedef {{ u: number, v: number, w: number, h: number, dx: number, dy: number, adv: number, page: number }} Glyph */
  /** @type {Map<string, Glyph>} */ const got = new Map(), adv = new Map(); let x = 1, y = 1, row = 0; /** @type {Array<[number, number, number, number, Uint8Array]>} */ let fresh = [];
  const measure = (/** @type {string} */ t, /** @type {number} */ w) => { if (w === 0) return t.length * 0.6; let s = 0; for (const c of t) { const k = w + c; let a = adv.get(k); if (a == null) { cx.font = face(w); a = cx.measureText(c).width / EM; adv.set(k, a); } s += a; } return s; };
  return { measure, reset() { got.clear(); x = y = 1; row = 0; fresh = []; }, take() { const f = fresh; fresh = []; return f; },
    /** @param {string} c @param {number} w @returns {Glyph | null} null when the sheet is full */
    get(c, w) { const k = w + c; let q = got.get(k); if (q) return q; cx.font = face(w); cx.textBaseline = 'alphabetic'; const m = cx.measureText(c), l = Math.ceil(m.actualBoundingBoxLeft), a = Math.ceil(m.actualBoundingBoxAscent), gw = Math.min(cv.width - 2 * PAD, l + Math.ceil(m.actualBoundingBoxRight)), gh = Math.min(cv.height - 2 * PAD, a + Math.ceil(m.actualBoundingBoxDescent));
      if (gw <= 0 || gh <= 0) { q = { u: 0, v: 0, w: 0, h: 0, dx: 0, dy: 0, adv: measure(c, w), page: 0 }; got.set(k, q); return q; } const W = gw + 2 * PAD, H = gh + 2 * PAD; if (x + W + 1 > SHEET) { x = 1; y += row + 1; row = 0; } if (y + H + 1 > SHEET) return null;
      cx.clearRect(0, 0, cv.width, cv.height); cx.fillText(c, PAD + l, PAD + a); fresh.push([x, y, W, H, field(cx.getImageData(0, 0, W, H).data, W, H)]); q = { u: x, v: y, w: W, h: H, dx: -(l + PAD) / EM, dy: -(a + PAD) / EM, adv: measure(c, w), page: 0 }; x += W + 1; row = Math.max(row, H); got.set(k, q); return q; } };
}
const VR = `#version 300 es
layout(location=0) in vec4 box; layout(location=1) in vec4 col; layout(location=2) in float rad; uniform vec2 win; out vec2 p; flat out vec2 half_; flat out vec4 c; flat out float r;
void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); half_ = box.zw * .5; vec2 g = half_ + 1.; p = (q * 2. - 1.) * g; vec2 s = box.xy + half_ + p; c = col; r = rad; gl_Position = vec4(s.x / win.x * 2. - 1., 1. - s.y / win.y * 2., 0, 1); }`;
const FR = `#version 300 es
precision highp float; in vec2 p; flat in vec2 half_; flat in vec4 c; flat in float r; uniform float dpr; out vec4 o;
void main(){ float R = min(abs(r), min(half_.x, half_.y)); if (r < 0.) R = R + 4.; vec2 d = abs(p) - half_ + R; float s = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - R; float a = clamp(.5 - s * dpr, 0., 1.); if (r < 0.) a *= clamp(.5 + (s - r) * dpr, 0., 1.); o = vec4(c.rgb * c.a * a, c.a * a); }`;
const VT = `#version 300 es
layout(location=0) in vec4 box; layout(location=1) in vec4 col; layout(location=2) in vec4 uv; uniform vec2 win; out vec2 t; flat out vec4 c; flat out float k;
void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec2 s = box.xy + q * box.zw; t = (uv.xy + q * uv.zw) / ${SHEET}.; c = col; k = box.z / uv.z; gl_Position = vec4(s.x / win.x * 2. - 1., 1. - s.y / win.y * 2., 0, 1); }`;
const FT = `#version 300 es
precision highp float; in vec2 t; flat in vec4 c; flat in float k; uniform sampler2D sheet; uniform float dpr; out vec4 o;
void main(){ float d = texture(sheet, t).r - .5, px = max(1., ${2 * SPREAD}. * k * dpr), a = clamp(d * px + .5 + .06, 0., 1.); o = vec4(c.rgb * c.a * a, c.a * a); }`;
const VI = `#version 300 es
uniform vec4 box; uniform vec2 win; out vec2 t; void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1), s = box.xy + q * box.zw; t = q; gl_Position = vec4(s.x / win.x * 2. - 1., 1. - s.y / win.y * 2., 0, 1); }`;
const FI = `#version 300 es
precision highp float; in vec2 t; uniform sampler2D sheet; uniform float a; out vec4 o; void main(){ o = texture(sheet, t) * a; }`;

/** pictures by address: asked for once, there when they are there, and the ones used longest ago let go @param {() => void} woke */
function pictures(woke) { /** @type {Map<string, { img: HTMLImageElement, ok: boolean, tex: any, big: any, seen: number }>} */ const l = new Map(); let n = 0; return { get(/** @type {string} */ src) { let p = l.get(src); if (!p) { const img = new Image(); p = { img, ok: false, tex: null, big: null, seen: 0 }; const q = p; img.onload = () => { q.ok = img.naturalWidth > 0; woke(); }; img.src = src; l.set(src, p); } p.seen = ++n; return p; }, trim(/** @type {(t: any) => void} */ free, most = 120) { if (l.size <= most) return; for (const [k, p] of [...l].sort((a, b) => a[1].seen - b[1].seen).slice(0, l.size - most)) { if (p.tex) free(p.tex); if (p.big) free(p.big); l.delete(k); } }, forget() { for (const p of l.values()) p.tex = p.big = null; } }; }
const SMALL = 512;
function smaller(/** @type {HTMLImageElement} */ i) { const k = SMALL / Math.max(i.naturalWidth, i.naturalHeight), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k)); const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); return c; }
/** the whole picture inside a box, in its middle @param {{ x: number, y: number, w: number, h: number }} o @param {HTMLImageElement} i */
const whole = (o, i) => { const k = Math.min(o.w / i.naturalWidth, o.h / i.naturalHeight), w = i.naturalWidth * k, h = i.naturalHeight * k; return [o.x + (o.w - w) / 2, o.y + (o.h - h) / 2, w, h]; };

/** @param {HTMLCanvasElement} canvas @param {{ woke?: () => void, plain?: boolean }} [o] plain: the canvas one, for a test or an old machine */
function create(canvas, o = {}) {
  const woke = o.woke || (() => {}), pics = pictures(woke), type = letters(), gl = o.plain ? null : /** @type {WebGL2RenderingContext | null} */ (canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }));
  const stats = { calls: 0, rects: 0, glyphs: 0, kind: gl ? 'webgl2' : 'canvas', lost: 0 };
  const size = (/** @type {number} */ w, /** @type {number} */ h) => { const d = root.devicePixelRatio || 1, W = Math.round(w * d), H = Math.round(h * d); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } return d; };
  if (!gl) { const cx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d', { alpha: false }));
    return { stats, measure: type.measure, close() {}, /** @param {Op[]} list @param {number} w @param {number} h @param {string} [ground] */ draw(list, w, h, ground = '#e9ebea') { const d = size(w, h); cx.setTransform(d, 0, 0, d, 0, 0); cx.globalAlpha = 1; cx.fillStyle = ground; cx.fillRect(0, 0, w, h); let n = 0; for (const q of list) { if (q.op === 'clip') { cx.save(); cx.beginPath(); cx.rect(q.x, q.y, q.w, q.h); cx.clip(); ++n; continue; } if (q.op === 'unclip') { if (n) { cx.restore(); --n; } continue; } cx.globalAlpha = q.a; if (q.op === 'rect') { cx.beginPath(); if (q.r) cx.roundRect(q.x, q.y, q.w, q.h, Math.min(Math.abs(q.r) + (q.r < 0 ? 4 : 0), q.w / 2, q.h / 2)); else cx.rect(q.x, q.y, q.w, q.h); if (q.r < 0) { cx.strokeStyle = q.color; cx.lineWidth = -q.r; cx.stroke(); } else { cx.fillStyle = q.color; cx.fill(); } } else if (q.op === 'text') { cx.fillStyle = q.color; cx.font = face(q.weight).replace(EM + 'px', q.size + 'px'); cx.fillText(q.text, q.x, q.y); } else { const p = pics.get(q.src); if (p.ok) cx.drawImage(p.img, .../** @type {[number, number, number, number]} */ (whole(q, p.img))); } } while (n--) cx.restore(); pics.trim(() => {}); } }; }
  const g = gl; /** @type {any} */ let R = null;
  const CAP = 1 << 15, rd = new Float32Array(CAP * 9), td = new Float32Array(CAP * 12);
  function setup() {
    const prog = (/** @type {string} */ v, /** @type {string} */ f) => { const p = /** @type {WebGLProgram} */ (g.createProgram()); for (const [t, s] of /** @type {Array<[number, string]>} */ ([[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]])) { const q = /** @type {WebGLShader} */ (g.createShader(t)); g.shaderSource(q, s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error('atlas: ' + g.getShaderInfoLog(q)); g.attachShader(p, q); } g.linkProgram(p); return { p, u: (/** @type {string} */ n) => g.getUniformLocation(p, n) }; };
    const vao = (/** @type {number[]} */ parts, /** @type {number} */ floats) => { const a = g.createVertexArray(), b = g.createBuffer(); g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, CAP * floats * 4, g.DYNAMIC_DRAW); let at = 0; parts.forEach((n, i) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, floats * 4, at * 4); g.vertexAttribDivisor(i, 1); at += n; }); return { a, b }; };
    const r = prog(VR, FR), t = prog(VT, FT), i = prog(VI, FI), sheet = g.createTexture(); g.bindTexture(g.TEXTURE_2D, sheet); g.texStorage2D(g.TEXTURE_2D, 1, g.R8, SHEET, SHEET); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
    R = { r, t, i, sheet, rv: vao([4, 4, 1], 9), tv: vao([4, 4, 4], 12), iv: g.createVertexArray(), ru: [r.u('win'), r.u('dpr')], tu: [t.u('win'), t.u('dpr')], iu: [i.u('win'), i.u('box'), i.u('a')] };
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
  }
  setup(); const lost = (/** @type {Event} */ e) => { e.preventDefault(); ++stats.lost; R = null; }, back = () => { type.reset(); pics.forget(); setup(); woke(); }; canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back);
  /** @param {Op[]} list @param {number} w @param {number} h @param {string} [ground] */
  function draw(list, w, h, ground = '#e9ebea') {
    if (!R || g.isContextLost()) return; const d = size(w, h), bg = rgb(ground); stats.calls = stats.rects = stats.glyphs = 0; g.viewport(0, 0, canvas.width, canvas.height); g.disable(g.SCISSOR_TEST); g.clearColor(bg[0], bg[1], bg[2], 1); g.clear(g.COLOR_BUFFER_BIT);
    let rn = 0, tn = 0, full = false; const clips = /** @type {number[][]} */ ([]);
    const flushR = () => { if (!rn) return; g.useProgram(R.r.p); g.uniform2f(R.ru[0], w, h); g.uniform1f(R.ru[1], d); g.bindVertexArray(R.rv.a); g.bindBuffer(g.ARRAY_BUFFER, R.rv.b); g.bufferSubData(g.ARRAY_BUFFER, 0, rd, 0, rn * 9); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, rn); ++stats.calls; stats.rects += rn; rn = 0; };
    const flushT = () => { if (!tn) return; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, R.sheet); for (const [x, y, gw, gh, data] of type.take()) g.texSubImage2D(g.TEXTURE_2D, 0, x, y, gw, gh, g.RED, g.UNSIGNED_BYTE, data); g.useProgram(R.t.p); g.uniform2f(R.tu[0], w, h); g.uniform1f(R.tu[1], d); g.bindVertexArray(R.tv.a); g.bindBuffer(g.ARRAY_BUFFER, R.tv.b); g.bufferSubData(g.ARRAY_BUFFER, 0, td, 0, tn * 12); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, tn); ++stats.calls; stats.glyphs += tn; tn = 0; };
    // (words wait for the rectangles after them that they do not touch, so that a map of a thousand names is a few calls and not a thousand)
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity; const clear = () => { bx0 = by0 = Infinity; bx1 = by1 = -Infinity; cells.clear(); }, cells = new Set(), CELL = 64;
    const touches = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ x1, /** @type {number} */ y1) => { if (x >= bx1 || x1 <= bx0 || y >= by1 || y1 <= by0) return false; const c0 = Math.max(0, Math.floor(x / CELL)), c1 = Math.min(200, Math.floor(x1 / CELL)), r0 = Math.max(0, Math.floor(y / CELL)), r1 = Math.min(200, Math.floor(y1 / CELL)); if ((c1 - c0 + 1) * (r1 - r0 + 1) > cells.size) return true; for (let r = r0; r <= r1; ++r) for (let c = c0; c <= c1; ++c) if (cells.has(r * 256 + c)) return true; return false; };
    const all = () => { flushR(); flushT(); clear(); }, scissor = () => { const c = clips[clips.length - 1]; if (!c) return g.disable(g.SCISSOR_TEST); g.enable(g.SCISSOR_TEST); g.scissor(Math.round(c[0] * d), Math.round((h - c[1] - c[3]) * d), Math.max(0, Math.round(c[2] * d)), Math.max(0, Math.round(c[3] * d))); };
    for (const q of list) {
      if (q.op === 'rect') { if (q.a < 0.004) continue; if (tn && touches(q.x, q.y, q.x + q.w, q.y + q.h)) all(); if (rn === CAP) all(); const c = rgb(q.color), i = rn++ * 9; rd[i] = q.x; rd[i + 1] = q.y; rd[i + 2] = q.w; rd[i + 3] = q.h; rd[i + 4] = c[0]; rd[i + 5] = c[1]; rd[i + 6] = c[2]; rd[i + 7] = q.a; rd[i + 8] = q.r; }
      else if (q.op === 'text') { if (q.a < 0.004) continue; const c = rgb(q.color); let x = q.x; for (const ch of q.text) { const m = type.get(ch, q.weight); if (!m) { full = true; continue; } if (m.w) { if (tn === CAP) all(); const i = tn++ * 12, s = q.size / EM; td[i] = x + m.dx * q.size; td[i + 1] = q.y + m.dy * q.size; td[i + 2] = m.w * s; td[i + 3] = m.h * s; td[i + 4] = c[0]; td[i + 5] = c[1]; td[i + 6] = c[2]; td[i + 7] = q.a; td[i + 8] = m.u; td[i + 9] = m.v; td[i + 10] = m.w; td[i + 11] = m.h; } x += m.adv * q.size; }
        const y0 = q.y - q.size, y1 = q.y + q.size * 0.3; bx0 = Math.min(bx0, q.x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y0); by1 = Math.max(by1, y1); for (let r = Math.max(0, Math.floor(y0 / CELL)); r <= Math.min(200, Math.floor(y1 / CELL)); ++r) for (let c1 = Math.max(0, Math.floor(q.x / CELL)); c1 <= Math.min(200, Math.floor(x / CELL)); ++c1) cells.add(r * 256 + c1); }
      else if (q.op === 'image') { all(); const p = pics.get(q.src); if (!p.ok) continue; g.activeTexture(g.TEXTURE0); /* (a large picture shown small is kept small: a folder of them would fill a phone) */ const large = Math.max(p.img.naturalWidth, p.img.naturalHeight) > SMALL, key = large && Math.max(q.w, q.h) * (root.devicePixelRatio || 1) > SMALL ? 'big' : 'tex'; if (!p[key]) { const tex = p[key] = g.createTexture(); g.bindTexture(g.TEXTURE_2D, tex); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, large && key === 'tex' ? smaller(p.img) : p.img); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); } else g.bindTexture(g.TEXTURE_2D, p[key]); g.useProgram(R.i.p); g.bindVertexArray(R.iv); g.uniform2f(R.iu[0], w, h); g.uniform4fv(R.iu[1], whole(q, p.img)); g.uniform1f(R.iu[2], q.a); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); ++stats.calls; }
      else { all(); if (q.op === 'clip') { const l = clips[clips.length - 1], x0 = Math.max(q.x, l ? l[0] : 0), y0 = Math.max(q.y, l ? l[1] : 0); clips.push([x0, y0, Math.min(q.x + q.w, l ? l[0] + l[2] : w) - x0, Math.min(q.y + q.h, l ? l[1] + l[3] : h) - y0]); } else clips.pop(); scissor(); }
    }
    all(); g.disable(g.SCISSOR_TEST); pics.trim(t => g.deleteTexture(t)); if (full) { type.reset(); woke(); } // (the sheet is full: begin it again with what is in sight)
  }
  return { stats, measure: type.measure, draw, close() { canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', back); const e = g.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } };
}
/** @type {any} */ (root).S88AtlasGL = { create, field, EM, SPREAD };
})(typeof globalThis !== 'undefined' ? globalThis : this);
