// The rendered parts in the browser: the pictures parts.py makes, dyed to a module's colour once, and laid as still and
// turning layers so that the light never moves. Not in the Studio: tools/blender/demo.html shows it. parts.py says how they are made.
//
//   await S88Rendered.load(url => address, [colours])   dyes the pictures and writes the styles (.r3)
//   await S88Rendered.cap(colour), .slide(colour)       one more colour of a knob's cap, of a slider's, any time: nothing is rendered or fetched
//   S88Rendered.dress(el)                               the module's own controls (.hw-knob, .hw-slider, .rk-sw, .mx-slot) in them;
//                                                       data-cap="#rrggbb" on a knob or a slider is its cap's colour, else the module's
//   S88Rendered.turn(knob, degrees)                     a knob at an angle: one transform there, one back, one step of a strip
//   S88Rendered.Shader(canvas)                          the other way: a normal map lit in WebGL, any number in one canvas
(function (root) {
'use strict';
// units are the rack's pixels at 100%; HI is what the pictures have a unit, LO what they are drawn at below 200%
// (a knob's own pictures are finer, for a panel's main knob is drawn two and a half times the size it is rendered at)
const HI = 12, LO = 4, KNOB = { 4: 9, 12: 18 }, TILE = 48, CAP = 12, SLIDE = [18, 8], SHEEN = 0.045, PHASES = 8, FLUTE = 18, REACH = [5.1, 9.7], WIDE = 1.9;
const LINES = ['#d3281f', '#c85a00', '#8f6b00', '#2f7d14', '#007a5e', '#0070a8', '#2b4fd8', '#7a2fd0', '#c01c80', '#14171b'], OFF = '#4b5159', WHITE = '#f4f4f2';
const lin = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const enc = Uint8ClampedArray.from({ length: 4097 }, (_, i) => { const v = i / 4096; return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); });
const rgb = hex => [1, 3, 5].map(i => lin[parseInt(hex.slice(i, i + 2), 16)]);
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('no picture ' + src.slice(0, 80))); i.src = src; });
const address = (c, type = 'image/png') => new Promise(ok => c.toBlob(b => ok(URL.createObjectURL(b)), type));
const id = c => c.slice(1);

/** the picture at PER pixels a unit */
function at(img, per, w = img.width, sx = 0, sy = 0, h = img.height) { const k = per / (img.per || HI), c = canvas(Math.round(w * k), Math.round(h * k)), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, sx, sy, w, h, 0, 0, c.width, c.height); return c; }
/** a part dyed: black + colour x (white - black), light by light. INLAY: [half width, half height, colour] of a flat middle */
function dye(black, white, colour, per, inlay) {
  const g = white.getContext('2d'), a = black && black.getContext('2d').getImageData(0, 0, white.width, white.height).data, out = g.getImageData(0, 0, white.width, white.height), d = out.data, w = white.width, h = white.height, c = rgb(colour), m = inlay && rgb(inlay[2]);
  for (let i = 0, n = 0; i < d.length; i += 4, ++n) {
    if (!d[i + 3]) continue;
    const use = m && Math.abs(n % w - w / 2) < inlay[0] * per && Math.abs(Math.floor(n / w) - h / 2) < inlay[1] * per ? m : c;
    for (let k = 0; k < 3; ++k) { const b = a ? lin[a[i + k]] : 0; d[i + k] = enc[Math.min(4096, Math.round(4096 * (b + use[k] * Math.max(0, lin[d[i + k]] - b))))]; }
  }
  const o = canvas(w, h); o.getContext('2d').putImageData(out, 0, 0); return o;
}

const S = { css: null, pics: {}, bytes: 0, small: 0, ms: 0, caps: new Map() };
async function load(where, colours) {
  const t = performance.now(), names = ['knob-body', 'knob-top', 'knob-paint', 'slider-cap', 'matrix-cap', 'thumb', 'slot-slider', 'slot-matrix', 'slot-switch', 'screw', 'grain', 'field'], pics = S.pics;
  await Promise.all(names.map(async n => { pics[n] = await image(where(n)); if (/^knob/.test(n)) pics[n].per = KNOB[HI]; }));
  const rules = [], jobs = [];
  S.bytes = S.small = 0;
  for (const per of [LO, HI]) {
    const vars = [], shade = at(pics['slider-cap'], per, pics['slider-cap'].width / 2), put = (name, c) => { S.bytes += c.width * c.height * 4; if (per === LO) S.small += c.width * c.height * 4; jobs.push(address(c).then(u => vars.push(`--r3-${name}:url(${u})`))); };
    for (const n of ['knob-body', 'knob-paint', 'slot-slider', 'slot-matrix', 'slot-switch', 'screw']) put(n, at(pics[n], /^knob/.test(n) ? KNOB[per] : per));
    put('slider-shade', shade);
    const pair = n => [at(pics[n], per, pics[n].width / 2, 0), at(pics[n], per, pics[n].width / 2, pics[n].width / 2)], thumb = pair('thumb'), key = pair('matrix-cap');
    for (const c of colours) { put('thumb-' + id(c), dye(thumb[0], thumb[1], c, per)); }
    for (const c of [...LINES, OFF]) { put('out-' + id(c), dye(key[0], key[1], c, per)); put('in-' + id(c), dye(key[0], key[1], c, per, [4.75, 3.55, WHITE])); }
    rules.push([per === LO ? '.r3' : '.r3.is-near', vars, per]);
  }
  await Promise.all(jobs); S.caps.clear(); await Promise.all(colours.flatMap(c => [cap(c), slide(c)]));
  if (!S.css) { S.css = document.createElement('style'); document.head.appendChild(S.css); }
  S.css.textContent = rules.map(([sel, vars, per]) => `${sel}{${vars.join(';')};--r3-cut:${9 * per}}`).join('\n') + `\n.r3{--r3-grain:url(${pics.grain.src});--r3-field:url(${pics.field.src})}`;
  S.ms = Math.round(performance.now() - t); return S;
}

/** the picture NAME in COLOUR, dyed by MAKE(pixels a unit) the first time it is asked for */
function ink(name, colour, make) {
  const key = name + '-' + id(colour);
  if (!S.caps.has(key)) S.caps.set(key, (async () => {
    const css = await Promise.all([LO, HI].map(async per => { const c = make(per); S.bytes += c.width * c.height * 4; if (per === LO) S.small += c.width * c.height * 4; return `${per === LO ? '.r3' : '.r3.is-near'}{--r3-${key}:url(${await address(c)})}`; }));
    const s = document.createElement('style'); s.textContent = css.join('\n'); document.head.appendChild(s);
  })());
  return S.caps.get(key);
}
/** a knob's cap in COLOUR. Only its middle is dyed, so a colour is small; a dark metal keeps a little sheen of its own */
function cap(colour) {
  const l = rgb(colour), sheen = SHEEN * Math.max(0, 1 - Math.max(...l) / 0.2), hex = '#' + l.map(v => enc[Math.round(4096 * (v + sheen))].toString(16).padStart(2, '0')).join('');
  return ink('top', colour, per => dye(null, at(S.pics['knob-top'], KNOB[per], ...[CAP, (TILE - CAP) / 2, (TILE - CAP) / 2, CAP].map(v => v * KNOB[HI])), hex, per));
}
/** a slider's cap in COLOUR, over the shade every slider shares; its line is dark on a light one */
function slide(colour) {
  const l = rgb(colour), light = l[0] * 0.21 + l[1] * 0.72 + l[2] * 0.07 > 0.4, img = S.pics['slider-cap'], w = img.width / 2, cut = (x, per) => at(img, per, SLIDE[0] * HI, x + (w - SLIDE[0] * HI) / 2, (img.height - SLIDE[1] * HI) / 2, SLIDE[1] * HI);
  return ink('cap', colour, per => dye(cut(0, per), cut(w, per), colour, per, [8.5, 0.6, light ? '#17181b' : WHITE]));
}

const LAYERS = '<i class="r3-body"></i><i class="r3-ptr"><i></i></i><i class="r3-top"></i>';
/** a knob's layers, for a place in the page: the still body and its shade, the pointer, the still dyed top */
const knob = colour => `<span class="r3-knob" style="--r3-top:var(--r3-top-${id(colour)})">${LAYERS}</span>`;
function turn(el, deg) { el.style.setProperty('--turn', deg.toFixed(2) + 'deg'); const p = ((deg % FLUTE) + FLUTE) % FLUTE; el.style.setProperty('--phase', String(Math.round(p / FLUTE * PHASES) % PHASES)); }
function dress(el, colour) {
  el.classList.add('r3');
  el.querySelectorAll('.hw-knob').forEach(k => { const g = k.querySelector('.hw-knob-svg'), box = document.createElement('span'); box.className = 'r3-seat'; g.replaceWith(box); box.append(g); box.insertAdjacentHTML('beforeend', knob(k.dataset.cap || colour)); follow(k); });
  el.querySelectorAll('.hw-sl-cap').forEach(c => c.style.setProperty('--r3-cap', `var(--r3-cap-${id(c.closest('.hw-slider').dataset.cap || colour)})`));
  el.querySelectorAll('.rk-sw i').forEach(i => i.style.setProperty('--r3-cap', `var(--r3-thumb-${id(colour)})`));
  el.querySelectorAll('.mx-slot').forEach(seat);
  const mod = el.querySelector('.rk-mod'), w = mod.offsetWidth, h = mod.offsetHeight;
  [[9, 15], [w - 9, 15], [9, h - 11], [w - 9, h - 11]].forEach(([x, y], i) => mod.insertAdjacentHTML('beforeend', `<i class="r3-screw" style="left:${x - 9}px;top:${y - 9}px;--n:${i % 4}"></i>`));
}
/** a knob's layers brought to the value its control says */
function follow(k) { const s = k.dataset, u = root.S88HwControls.normFor(k.getAttribute('aria-valuenow'), s.hwMin, s.hwMax, s.hwCurve), l = k.querySelector('.r3-knob'); if (l) turn(l, -135 + 270 * u); }
/** a matrix switch's cap in its line's colour */
function seat(s) { const n = Number(s.dataset.mxLine), i = s.querySelector('i'); i.style.setProperty('--r3-cap', `var(--r3-${s.classList.contains('is-out') ? 'out' : 'in'}-${id(n ? LINES[n - 1] : OFF)})`); }

// ======================================================================= the shader
const VERT = `#version 300 es
in vec2 q; in vec4 a; in vec3 c; uniform vec2 view; out vec2 p; flat out float t; flat out vec3 col;
void main() { p = q * ${TILE / 2}.; t = a.w; col = c; vec2 at = a.xy + q * a.z * ${TILE / 2}.; gl_Position = vec4(at.x / view.x * 2. - 1., 1. - at.y / view.y * 2., 0, 1); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 p; flat in float t; flat in vec3 col; out vec4 o; uniform sampler2D nrm, ao, cap, body, top;
vec3 L(vec3 s) { return mix(s / 12.92, pow((s + .055) / 1.055, vec3(2.4)), step(.04045, s)); } vec3 E(vec3 l) { return mix(l * 12.92, 1.055 * pow(max(l, 0.), vec3(1. / 2.4)) - .055, step(.0031308, l)); }
void main() {
  float s = sin(t), k = cos(t); vec2 uv = p / ${TILE}. + .5; vec2 r = vec2(p.x * k + p.y * s, -p.x * s + p.y * k), ur = r / ${TILE}. + .5; // (y down the screen, t clockwise)
  vec4 b = texture(body, vec2(uv.x / ${PHASES}., uv.y)), n = texture(nrm, ur), tp = texture(top, uv); vec2 m = n.xy * 2. - 1.; m.y = -m.y; // the normal, y down
  vec2 w = vec2(m.x * k - m.y * s, m.x * s + m.y * k) * .97; float a = texture(ao, ur).r;
  vec2 e = vec2(w.x * .25 + .25, w.y * .5 + .5); vec3 dark = texture(cap, e).rgb, light = texture(cap, e + vec2(.5, 0)).rgb;
  float px = fwidth(r.x), line = (1. - smoothstep(-px, px, abs(r.x) - ${WIDE / 2})) * smoothstep(-px, px, -r.y - ${REACH[0]}) * (1. - smoothstep(-px, px, -r.y - ${REACH[1]}));
  vec3 lit = E(L(mix(dark, light, line)) * mix(1., a, .75));
  vec3 rgb = mix(b.rgb, lit, n.a); float al = max(b.a, n.a); vec3 tc = E(L(tp.rgb) * col); rgb = mix(rgb, tc, tp.a); al = max(al, tp.a); o = vec4(rgb * al, al);
}`;
/** LIST of draw(): [{x, y, size (screen pixels a unit), turn (degrees), colour}] */
async function Shader(cv, where) {
  const g = cv.getContext('webgl2', { premultipliedAlpha: true, antialias: false }); if (!g) return { bytes: 0, draw() {} };
  const names = ['knob-normal', 'knob-ao', 'matcap', 'knob-body', 'knob-top'], pics = await Promise.all(names.map(n => image(where(n))));
  const make = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); return s; };
  const pr = g.createProgram(); g.attachShader(pr, make(g.VERTEX_SHADER, VERT)); g.attachShader(pr, make(g.FRAGMENT_SHADER, FRAG)); ['q', 'a', 'c'].forEach((n, i) => g.bindAttribLocation(pr, i, n)); g.linkProgram(pr); g.useProgram(pr);
  let bytes = 0;
  ['nrm', 'ao', 'cap', 'body', 'top'].forEach((n, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, pics[i]); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.uniform1i(g.getUniformLocation(pr, n), i); bytes += pics[i].width * pics[i].height * 4 * 4 / 3; });
  const quad = g.createBuffer(), inst = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, quad); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
  g.bindBuffer(g.ARRAY_BUFFER, inst); for (const [i, n, at] of [[1, 4, 0], [2, 3, 16]]) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 28, at); g.vertexAttribDivisor(i, 1); }
  g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); const view = g.getUniformLocation(pr, 'view');
  return { bytes, draw(list) {
    g.viewport(0, 0, cv.width, cv.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.uniform2f(view, cv.width, cv.height);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array(list.flatMap(k => [k.x, k.y, k.size, k.turn * Math.PI / 180, ...rgb(k.colour)])), g.DYNAMIC_DRAW); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, list.length);
  } };
}
root.S88Rendered = { load, cap, slide, dress, knob, turn, follow, seat, Shader, LINES, TILE, state: S };
})(window);
