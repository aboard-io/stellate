// The easel of Stoats: what puts its pictures on the screen (docs/STOATS.md). A picture is kept in the graphics memory alone, one byte
// to a dot, and the colours beside it in a table of 256 for each light there is: by day, and at six distances from a lamp. So twice
// the dots each way take no more room than the old pictures did, and the same stoat walks out of the light and into it again.
// Without WebGL the same pictures are canvases, all in the light of day.
(function (root) {
'use strict';
const Art = root.S88StoatsArt, LIGHTS = 8, PAGE = 512, QUADS = 1024, EACH = 6;
const VERTEX = `#version 300 es
in vec2 a_at; in vec2 a_uv; in vec2 a_ink; uniform vec2 u_size; out vec2 v_uv; flat out vec2 v_ink;
void main() { gl_Position = vec4(a_at.x / u_size.x * 2.0 - 1.0, 1.0 - a_at.y / u_size.y * 2.0, 0.0, 1.0); v_uv = a_uv; v_ink = a_ink; }`;
// (a picture smaller than its place is laid again beside itself: the sky is eight dots wide)
const FRAGMENT = `#version 300 es
precision highp float; uniform highp sampler2D u_dots; uniform highp sampler2D u_inks; in vec2 v_uv; flat in vec2 v_ink; out vec4 color;
void main() { int n = int(v_ink.y); if (n == 0) { ivec2 s = textureSize(u_dots, 0); n = int(texelFetch(u_dots, ivec2(floor(v_uv)) % s, 0).r * 255.0 + 0.5); } if (n == 0) discard; color = vec4(texelFetch(u_inks, ivec2(n, int(v_ink.x)), 0).rgb, 1.0); }`;

/** @param {any} ex the engine's module @param {any} game */
function easel(ex, game) {
  const ctx = game.graphicsContext, deep = ctx instanceof ex.ExcaliburGraphicsContextWebGL; let gl = null, size = { w: 1, h: 1 }, program = null, corners = null, order = null, layout = null, places = null, count = 0, page = null;
  const data = deep ? new Float32Array(QUADS * 4 * EACH) : null, books = new Set();
  const compile = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(s)); return s; };
  const pen = {
    type: 'stoats.dots', priority: 0, get hasPendingDraws() { return count > 0; },
    initialize(g) {
      gl = g; count = 0; page = null; program = gl.createProgram(); const parts = [compile(gl.VERTEX_SHADER, VERTEX), compile(gl.FRAGMENT_SHADER, FRAGMENT)]; for (const s of parts) gl.attachShader(program, s);
      ['a_at', 'a_uv', 'a_ink'].forEach((n, i) => gl.bindAttribLocation(program, i, n)); gl.linkProgram(program); for (const s of parts) gl.deleteShader(s);
      places = Object.fromEntries(['u_size', 'u_dots', 'u_inks'].map(n => [n, gl.getUniformLocation(program, n)]));
      const ids = new Uint16Array(QUADS * 6); for (let i = 0; i < QUADS; ++i) ids.set([0, 1, 2, 2, 1, 3].map(k => i * 4 + k), i * 6);
      layout = gl.createVertexArray(); gl.bindVertexArray(layout); corners = gl.createBuffer(); order = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ids, gl.STATIC_DRAW);
      for (let i = 0; i < 3; ++i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 2, gl.FLOAT, false, EACH * 4, i * 8); } gl.bindVertexArray(null);
    },
    /** a picture (or a plain box of one ink) with its corner at x, y */
    draw(pic, x, y, w, h, light, solid = 0) {
      if (page !== pic.page && !solid && page || count === QUADS) this.flush(); if (!solid) page = pic.page; else if (!page) page = pic.page;
      const at = ctx.getTransform().data; x = Math.floor(x + at[4] + 0.5); y = Math.floor(y + at[5] + 0.5); let k = count++ * 4 * EACH; const u = solid ? 0 : pic.x, v = solid ? 0 : pic.y;
      for (let i = 0; i < 4; ++i) { const a = i & 1, b = i >> 1; data[k++] = x + a * w; data[k++] = y + b * h; data[k++] = u + a * w; data[k++] = v + b * h; data[k++] = light; data[k++] = solid; }
    },
    flush() {
      if (!count) return; gl.useProgram(program); gl.uniform2f(places.u_size, size.w, size.h); gl.uniform1i(places.u_dots, 0); gl.uniform1i(places.u_inks, 1); page.book.inks();
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, page.book.table); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, page.dots);
      gl.bindVertexArray(layout); gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * 4 * EACH); gl.drawElements(gl.TRIANGLES, count * 6, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null); count = 0; page = null;
    },
    dispose() { if (!gl) return; for (const b of [...books]) b.free(); gl.deleteProgram(program); gl.deleteBuffer(corners); gl.deleteBuffer(order); gl.deleteVertexArray(layout); gl = null; },
  };
  /** the engine's own brushes hold seven megabytes for twenty thousand pictures at once; here there is one brush, and it is small */
  function equip() { if (!deep) return; for (const type of ['ex.image-v2', 'ex.rectangle', 'ex.circle']) { try { ctx.get(type)?.dispose(); } catch (e) { /* (it had nothing yet) */ } ctx.register({ type, priority: 0, hasPendingDraws: false, initialize() {}, draw() {}, flush() {}, dispose() {} }); } ctx.register(pen); }
  equip();
  const texture = (w, h, form, from, dots) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, form, w, h, 0, from, gl.UNSIGNED_BYTE, dots); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };

  /** the pictures of one pattern, let go together. air: what the light of day does to whoever is out in it */
  function book(air = [1, 1, 1]) {
    const slot = new Uint8Array(4096), rows = new Uint8Array(256 * LIGHTS * 4), pages = []; let used = 1, fresh = true;
    const tone = Array.from({ length: LIGHTS }, (_, i) => { if (!i) return [1, 1, 1]; if (i === 1) return air; const t = (i - 2) / (LIGHTS - 3); return [0.76 + 0.3 * t, 0.66 + 0.33 * t, 0.72 + 0.14 * t]; });
    /** the place of a colour in this book's table. (Were there ever more than 255, the nearest would do) */
    const place = n => { let k = slot[n]; if (k) return k; const c = [1, 3, 5].map(i => parseInt(Art.HEX[n].slice(i, i + 2), 16)); if (used > 255) { let best = 1e9; for (let i = 1; i < 256; ++i) { const d = Math.abs(rows[i * 4] - c[0]) + Math.abs(rows[i * 4 + 1] - c[1]) + Math.abs(rows[i * 4 + 2] - c[2]); if (d < best) { best = d; k = i; } } return slot[n] = k; } k = slot[n] = used++; tone.forEach((t, r) => { for (let i = 0; i < 3; ++i) rows[(r * 256 + k) * 4 + i] = Math.min(255, c[i] * t[i]); rows[(r * 256 + k) * 4 + 3] = 255; }); fresh = true; return k; };
    const own = {
      table: null, get colours() { return used - 1; }, get bytes() { return pages.reduce((s, p) => s + p.w * p.h * (deep ? 1 : 4), 0) + (deep ? rows.length : 0); }, get pages() { return pages.length; },
      inks() { if (!fresh) return; fresh = false; if (own.table) gl.deleteTexture(own.table); own.table = texture(256, LIGHTS, gl.RGBA, gl.RGBA, rows); },
      ink: hex => place(Art.ink(hex)),
      /** a picture: what there is of it, put on a page with others, or by itself when it is large */
      put(px, whole = false) {
        const b = whole ? { x: 0, y: 0, w: px.w, h: px.h } : Art.bounds(px), alone = b.w > PAGE / 2 || b.h > PAGE / 2 || whole, pw = b.w, ph = Math.ceil(b.h / 4) * 4; let at = null;
        if (alone) at = { page: leaf(b.w, b.h), x: 0, y: 0 };
        else { for (const p of pages) if (p.shelves) { const s = p.shelves.filter(q => q.h >= ph && q.h <= ph * 1.4 + 4 && q.x + pw <= PAGE).sort((q, r) => q.h - r.h)[0]; if (s) { at = { page: p, x: s.x, y: s.y }; s.x += pw; break; } if (p.low + ph <= PAGE) { at = { page: p, x: 0, y: p.low }; p.shelves.push({ x: pw, y: p.low, h: ph }); p.low += ph; break; } } if (!at) { const p = leaf(PAGE, PAGE); p.shelves = [{ x: pw, y: 0, h: ph }]; p.low = ph; at = { page: p, x: 0, y: 0 }; } }
        if (deep) { const dots = new Uint8Array(b.w * b.h); for (let y = 0, i = 0; y < b.h; ++y) for (let x = 0, k = (b.y + y) * px.w + b.x; x < b.w; ++x, ++i, ++k) { const n = px.d[k]; if (n) dots[i] = slot[n] || place(n); } gl.bindTexture(gl.TEXTURE_2D, at.page.dots); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, at.x, at.y, b.w, b.h, gl.RED, gl.UNSIGNED_BYTE, dots); }
        else at.page.canvas.getContext('2d').drawImage(Art.canvas(px), b.x, b.y, b.w, b.h, at.x, at.y, b.w, b.h);
        return { ...at, w: b.w, h: b.h, ox: b.x, oy: b.y };
      },
      /** a large picture is let go by itself, when another takes its place */
      drop(pic) { const i = pages.indexOf(pic?.page); if (i < 0 || pic.page.shelves) return; pages.splice(i, 1); shut(pic.page); },
      free() { for (const p of pages.splice(0)) shut(p); if (own.table && gl) gl.deleteTexture(own.table); own.table = null; books.delete(own); },
    };
    const leaf = (w, h) => { const p = { book: own, w, h, dots: null, canvas: null, shelves: null, low: 0 }; if (deep) p.dots = texture(w, h, gl.R8, gl.RED, null); else { p.canvas = document.createElement('canvas'); p.canvas.width = w; p.canvas.height = h; } pages.push(p); return p; };
    const shut = p => { if (p.dots && gl) gl.deleteTexture(p.dots); if (p.canvas) p.canvas.width = p.canvas.height = 0; };
    books.add(own); return own;
  }
  /** draw a picture at x, y, in a light. w: how far along it is laid again beside itself */
  function show(g, pic, x, y, light = 0, w = pic.w) {
    if (deep) g.draw('stoats.dots', pic, Math.round(x), Math.round(y), w, pic.h, light); else for (let i = 0; i < w; i += pic.w) g.drawImage(pic.page.canvas, pic.x, pic.y, Math.min(pic.w, w - i), pic.h, Math.round(x) + i, Math.round(y), Math.min(pic.w, w - i), pic.h);
  }
  const paint = new Map();
  /** a box of one colour. any: a picture of the same book, for its colours */
  function box(g, any, x, y, w, h, hex, light = 0) { if (deep) g.draw('stoats.dots', any, Math.round(x), Math.round(y), w, h, light, any.page.book.ink(hex)); else { let c = paint.get(hex); if (!c) paint.set(hex, c = ex.Color.fromHex(hex)); g.drawRectangle(ex.vec(Math.round(x), Math.round(y)), w, h, c); } }
  return { deep, book, show, box, equip, size(w, h) { size = { w, h }; }, get bytes() { return [...books].reduce((s, b) => s + b.bytes, 0); }, get books() { return [...books]; }, stop() { for (const b of [...books]) b.free(); } };
}
root.S88StoatsEasel = { easel };
})(window);
