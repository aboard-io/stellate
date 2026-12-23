// THE TAPE MOUNTAIN's picture (docs/TAPE-MOUNTAIN.md): a picture book stood up in three dimensions. A mountain on a meadow and
// the rabbits that carry a loop of tape over it, seen by one camera in true perspective: the rabbits by you are large, the
// summit is far and small, and the tape draws in to a line as it climbs. What is printed on it is what is heard: the tape is as
// worn as the engine says, the gold on it is its sound, a rabbit's ears are its head's level and the rings are the speaker's.
// The ground is ui/os/core/tape-ground.js's own, written again in the shader; the ink is drawn where one thing ends in front of
// another. WebGL 2, with no library; the rabbits are ui/tape-rabbits.js's cards.
//   const scene = S88TapeHill.make(canvas); scene.table(tapeTable), .now(status), .select(id), .draw(seconds), .ready
//   scene.asks() -> [bins, from, to] of the tape to ask the engine for, scene.map(bytes, ask)
//   scene.pick(x, y, reach) -> { id, d }; scene.floor(x, y, up) -> [x, y] on the ground; scene.marks() -> what is too small to see
//   the view: scene.zoom(x, y, by), .pan(from, to), .pinch(x, y, by, twist), .turn(yaw, pitch), .step(x, y), .all(), .go(id)
// ids: 'h0'.. the heads, 't0'.. what the tape goes round, 's0'.. loudspeakers, 'm0'.. microphones. Defines window.S88TapeHill.
(function (root) {
'use strict';
const Path = root.S88TapePath, G = root.S88TapeGround, Cards = root.S88TapeRabbits, TAU = Math.PI * 2, LIFT = G.LIFT, TALL = 7, U = Cards.UNIT;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), mix = (a, b, t) => a + (b - a) * t, fract = x => x - Math.floor(x), hash = (a, b = 0) => fract(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), INK = root.S88TapeInk.C;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const place = (x, y, z, a = 0, sx = 1, sy = 1, sz = 1) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c * sx, 0, s * sx, 0, 0, sy, 0, 0, -s * sz, 0, c * sz, 0, x, y, z, 1]); };

// ---------------------------------------------------------------- turned things and boxes: position, normal, uv
/** rings of [radius, along], turned about the upright, or lying along x */
function lathe(rings, seg = 40, lying = false) {
  const v = [], i = [], put = (r, y, a, nr, ny, u, w) => { const c = Math.cos(a), s = Math.sin(a); if (lying) v.push(y, c * r, s * r, ny, c * nr, s * nr, u, w); else v.push(c * r, y, s * r, c * nr, ny, s * nr, u, w); };
  for (let k = 0; k + 1 < rings.length; ++k) { const [r0, y0] = rings[k], [r1, y1] = rings[k + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l, at = v.length / 8; for (let j = 0; j <= seg; ++j) { const a = j / seg * TAU; put(r0, y0, a, nr, ny, j / seg, r0); put(r1, y1, a, nr, ny, j / seg, r1); } for (let j = 0; j < seg; ++j) { const b = at + j * 2; i.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } }
  return { v, i };
}
function box(x0, x1, y0, y1, z0, z1) {
  const v = [], i = [], lo = [x0, y0, z0], hi = [x1, y1, z1];
  for (let ax = 0; ax < 3; ++ax) for (const s of [0, 1]) { const b = (ax + 1) % 3, c = (ax + 2) % 3, at = v.length / 8, n = [0, 0, 0]; n[ax] = s ? 1 : -1; for (const [p, q] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const e = [0, 0, 0]; e[ax] = s ? hi[ax] : lo[ax]; e[b] = p ? hi[b] : lo[b]; e[c] = q ? hi[c] : lo[c]; v.push(...e, ...n, p, q); } i.push(at, at + 1, at + 2, at, at + 2, at + 3); }
  return { v, i };
}

// ---------------------------------------------------------------- shaders
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
`, NOISE = `
float h1(vec2 p) { p = fract(mod(p, 2039.) * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
`, GROUND = ` // (ui/os/core/tape-ground.js, line for line)
uniform vec4 hill; uniform float seed;
float st(float a, float b, float v) { float t = clamp((v - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
float ground(vec2 p) {
  float s = seed; vec2 e = p - hill.xy; float d = length(e), a = d > 1e-3 ? atan(e.y, e.x) : 0., near = st(${(G.NEAR * 0.6).toFixed(1)}, ${(G.NEAR * 4).toFixed(1)}, length(p));
  float q0 = d / hill.w, ridge = 1. + st(0., .35, q0) * (.17 * sin(3. * a + s * 1.7) + .10 * sin(5. * a + s * 2.9) + .05 * sin(9. * a + s * 4.3 + 2. * q0)), q = sqrt(q0 * q0 / (ridge * ridge) + .0009) - .03;
  float z = q < 1. ? pow(1. - q, 1.5) * (1. + .05 * sin(q * 17. + s + 2. * sin(a * 2. + s)) * st(.02, .2, q) * (1. - st(.7, 1., q))) : 0.;
  for (int k = 0; k < 2; ++k) { float b = s * 2.4 + 2.2 + float(k) * 2.6; vec2 u = (e - vec2(cos(b), sin(b)) * hill.w * .46) / (hill.w * .17); float w = dot(u, u); if (w < 14.) z += (k == 1 ? .13 : .2) * exp(-w); }
  float roll = min(90., 14. + hill.z * .012), far = 1. + 2. * st(4000., 30000., length(p));
  return near * (z * hill.z + roll * far * (sin(p.x / 700. + s) * sin(p.y / 560. + s * 2.) + .4 * sin(p.x / 260. + p.y / 330. + s)));
}
`;
const LAND_V = GROUND + `layout(location=0) in vec2 g; uniform mat4 vp; uniform vec3 eye, mid; uniform vec2 reach; out vec3 at, nn; out float away;
void main() { float r = g.y <= 0. ? 0. : reach.x * pow(reach.y / reach.x, g.y); vec2 p = mid.xy + vec2(cos(g.x), sin(g.x)) * r; float z = ground(p), e = max(4., r * .012); vec3 w = vec3(p.x, z, p.y);
  nn = normalize(vec3(z - ground(p + vec2(e, 0.)), e, z - ground(p + vec2(0., e)))); at = w; away = length(w - eye); gl_Position = vp * vec4(w - eye, 1.); }`;
const LAND_F = NOISE + `uniform vec4 hill; uniform float seed; uniform vec3 eye, mid; uniform vec3 inks[8]; in vec3 at, nn; in float away; layout(location=0) out vec4 o; layout(location=1) out vec4 id;
void main() {
  vec3 n = normalize(nn); float px = max(length(fwidth(at)), 1e-3), high = at.y / hill.z, wob = ns(at.xz / hill.w * 9. + seed) - .5, fine = ns(at.xz / hill.w * 60.) - .5, slope = 1. - n.y;
  vec2 e = at.xz - hill.xy; float d = length(e);
  float tree = high + wob * .16 + fine * .05, snow = high + wob * .2 + fine * .08 - slope * .25;
  vec3 c = inks[0]; if (ns(at.xz / 420. + 7.) > .56) c = inks[1];
  if (tree > .07) c = inks[2]; if (tree > .30) c = inks[3]; if (tree > .46) c = inks[4]; if (snow > .60) c = inks[5];
  float rock = step(.46, tree) * step(snow, .60), lum = dot(n, normalize(vec3(-.62, .5, .45))) + (fine + (ns(at.xz / hill.w * 230.) - .5) * .5) * .22, dark = smoothstep(.30, .27, lum);
  c = mix(c, snow > .60 ? inks[6] : c * vec3(.80, .79, .84), dark * step(.05, high));
  // hachures: lines that run down from the top, closer drawn where it is dark, and never finer than a pen
  float want = px * 9., a = atan(e.y, e.x), arc = max(d, 1.), k = exp2(floor(log2(6.2832 * arc / want))), l1 = abs(fract(a / 6.2832 * k + wob * .5) - .5) * 2., gone = fract(log2(6.2832 * arc / want));
  float pen = (dark * .26 + smoothstep(.34, .6, slope) * .10) * (.55 + .8 * ns(vec2(a / 6.2832 * k, d / (want * 5.)))), on = smoothstep(1. - pen - .12, 1. - pen, l1) * step(.42, ns(vec2(floor(a / 6.2832 * k), d / (want * 7.)))) * step(.10, high) * mix(1., .72, gone);
  c = mix(c, vec3(.16, .12, .10), on * .72);
  float haze = clamp(away / (length(vec3(hill.x, hill.z, hill.y)) * 4. + 20000.), 0., 1.); haze = floor(haze * 5. + wob) / 5.; c = mix(c, inks[7], clamp(haze * 1.15, 0., .9) * step(at.y, hill.z * .3));
  o = vec4(c, 1.); id = vec4(1.); }`;
const SOLID_V = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 uv; uniform mat4 vp, model; uniform vec3 eye; out vec3 nn; out vec2 q; void main() { vec4 w = model * vec4(p, 1.); nn = mat3(model) * n; q = uv; gl_Position = vp * vec4(w.xyz - eye, 1.); }`;
const SOLID_F = NOISE + `in vec3 nn; in vec2 q; uniform vec3 col, col2; uniform int mat; layout(location=0) out vec4 o; layout(location=1) out vec4 id;
void main() { vec3 n = normalize(nn), c = col; float l = dot(n, normalize(vec3(-.62, .5, .45)));
  if (mat == 1 && n.y > .5) { float a = q.x * 5.; c = abs(fract(a) - .5) > .36 || q.y > .82 || q.y < .22 ? col : col2; } // (a wheel's spokes)
  if (mat == 2) { if (n.y > .5) { c = col2; if (abs(fract(q.y * 5.) - .5) > .40) c = vec3(.55, .30, .17); } else { float s = ns(vec2(q.x * 26., 1.)); if (s > .62) c *= .45; } } // (a log)
  if (l < .05) c *= vec3(.76, .74, .80); o = vec4(c, 1.); id = vec4(1.); }`;
// the tape: a ribbon, never thinner on the page than a pen's line
const TAPE_V = `layout(location=0) in vec3 p; layout(location=1) in vec3 wide; layout(location=2) in vec3 dir; layout(location=3) in vec3 q; uniform mat4 vp; uniform vec3 eye; uniform vec2 size; uniform float least; out vec3 u; out float px;
void main() { vec4 a = vp * vec4(p - eye, 1.), b = vp * vec4(p + wide * ${(TALL / 2).toFixed(2)} - eye, 1.), c = vp * vec4(p + dir * a.w * .02 - eye, 1.); vec2 s = a.xy / a.w * size, h = b.xy / b.w * size - s, t = c.xy / c.w * size - s; float w = max(a.w, 1.);
  vec2 n = length(t) > 1e-5 ? normalize(vec2(-t.y, t.x)) : vec2(0., 1.); if (dot(h, n) < 0.) n = -n; float r = abs(dot(h, n)); if (a.w > 1. && r < least) { h = n * least; r = least; }
  px = r; u = q; vec4 e = b.w > 1. && a.w > 1. ? vec4((s + h * q.z) / size * a.w, a.z, a.w) : mix(a, b, q.z); if (r <= least * 1.01 && a.w > 1.) e = vec4((s + h * q.z) / size * a.w, a.z, a.w); else e = a + (b - a) * q.z;
  float near = e.w * .986 - 1.; if (near > 1.) { vec4 m = vp * vec4(0., 0., 0., 1.); float B = m.z, A = (e.z - B) / e.w; e.z = (A + B / near) * e.w; } gl_Position = e; }`; // (drawn a little nearer than it is: the ground's own mesh is not to swallow it)
const TAPE_F = NOISE + `in vec3 u; in float px; uniform sampler2D map, close; uniform vec3 part0; uniform float pos, have, run, len, dpr; uniform vec3 brown, gold, cream; layout(location=0) out vec4 o; layout(location=1) out vec4 id;
void tapeAt(float s, out vec4 m, out float lev) { m = texture(map, vec2(s, .25)); lev = texture(map, vec2(s, .75)).r; float e = fract(s - part0.x + .5) - .5; if (part0.y > 0. && abs(e) < part0.y) { float x = .5 + e / part0.y * .5, k = smoothstep(1., .9, abs(e) / part0.y); m = mix(m, texture(close, vec2(x, .25)), k); lev = mix(lev, texture(close, vec2(x, .75)).r, k); } }
void main() { float s = fract(pos - u.x + 2.), lev; vec4 m; tapeAt(s, m, lev); lev *= have; float v = u.z, k = mod(run - u.y, 4096.), left = mix(1., v > 0. ? m.r : m.g, have), fine = smoothstep(3., 9., px / dpr);
  float rag = ns(vec2(k * .7, v * 3.)) * .6 + ns(vec2(k * 2.6, v * 9.)) * .4; vec3 c = mix(cream * .93, brown, smoothstep(rag * .9 - .06, rag * .9 + .06, left * 1.05 - .04));
  c = mix(c, gold, smoothstep(lev * .66 + .02, lev * .66 - .05, abs(v) * (1.1 + .5 * ns(vec2(k * .9, 3.)))) * step(.02, lev) * fine);
  c = mix(c, cream, step(fract(k / 40.), .05) * step(abs(v), .72) * step(.42, abs(v)) * fine); // (its maker's marks, to see it run)
  float sp = abs((fract(s + .5) - .5) * len); if (sp < 1.4 && have > .5) c = cream;
  c = mix(c, vec3(.16, .12, .10), smoothstep(1. - 3.2 * dpr / max(px, 1.), 1. - 1.6 * dpr / max(px, 1.), abs(v)) * fine);
  c = mix(mix(vec3(.22, .11, .07), gold, lev * .45), c, max(fine, smoothstep(1.5, 5., px / dpr) * .8)); o = vec4(c, 1.); id = vec4(0.); }`;
// cards: rabbits, trees, and what lies on the ground (a shadow, a ring)
const CARD_V = `layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform mat4 vp; uniform vec3 eye, right, up; out vec2 q; flat out vec4 k;
void main() { vec2 e = vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1); k = b; vec3 w = a.xyz - eye; if (b.x < 0.) { q = e * 2. - 1.; w += vec3(q.x, 0., q.y) * a.w; } else { q = vec2(b.y < 0. ? 1. - e.x : e.x, 1. - e.y); w += (right * (e.x - .5) + up * (e.y - ${(12 / Cards.CARD).toFixed(4)})) * a.w; w -= normalize(w) * b.z; } gl_Position = vp * vec4(w, 1.); }`;
const CARD_F = NOISE + `in vec2 q; flat in vec4 k; uniform sampler2DArray cards; uniform vec3 gold; layout(location=0) out vec4 o; layout(location=1) out vec4 id;
void main() { float a; vec3 c; if (k.x >= 0.) { vec4 t = texture(cards, vec3(q, k.x)); a = t.a; c = t.rgb / max(t.a, .01); a = clamp(a * 1.5 - .12, 0., 1.); }
  else { float d = length(q), w = fwidth(d) + 1e-4, n = h1(gl_FragCoord.xy); c = vec3(.16, .12, .10); if (k.x > -1.5) a = smoothstep(1., .8, d) * .34 + (n - .5) * .2 * step(d, 1.);
    else if (k.x > -2.5) { float e = abs(d - .93), t = max(.024, w * 1.3), turn = cos(atan(q.y, q.x) - k.z); a = smoothstep(t, t * .5, e) * smoothstep(-.1, .5, turn) * smoothstep(0., .5, k.w); c = gold * vec3(.97, .72, .5); }
    else { a = smoothstep(max(.05, w * 1.8), max(.03, w), abs(d - .92)); c = gold; } }
  if (a < .1) discard; o = vec4(c, a); id = vec4(0.); }`;
const PAGE_V = `out vec2 uv; void main() { vec2 e = vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1) * 2.; uv = e; gl_Position = vec4(e * 2. - 1., 0., 1.); }`;
const PAGE_F = NOISE + `in vec2 uv; uniform sampler2D pic, ids, deep; uniform vec2 size; uniform float dpr, near0, reach; uniform vec3 dir, right, up, sky, cream, gold, ink; uniform vec3 lens; out vec4 o;
float D(vec2 p) { return 1. - texture(deep, p).r; }
float blob(vec2 p, vec2 c, vec2 r) { return length((p - c) / r) + (ns(p * 26.) - .5) * .12; }
void main() {
  vec2 px = dpr / size, p = uv + (vec2(ns(uv * size / dpr * .045), ns(uv * size / dpr * .045 + 31.)) - .5) * px * 1.7, off = vec2(1.1, -.9) * px;
  vec3 c = texture(pic, uv).rgb; float far = texture(deep, uv).r;
  if (far >= 1.) { vec3 r = normalize(-dir + right * (uv.x * 2. - 1.) * lens.x + up * ((uv.y * 2. - 1.) * lens.y + lens.z)); vec2 a = vec2(atan(r.x, -r.z), asin(clamp(r.y, -1., 1.))); c = sky;
    if (length((a - vec2(-.44, .50)) * vec2(cos(a.y), 1.)) + (ns(a * 40.) - .5) * .006 < .052) c = gold;
    for (int k = 0; k < 7; ++k) { float f = float(k), x = f * .9 - 2.7 + .3 * sin(f * 5.1), y = .30 + .16 * sin(f * 2.3 + 1.); vec2 q = vec2(fract((a.x - x) / 6.2832 + .5) * 6.2832 - 3.1416, a.y - y); if (min(min(blob(q, vec2(0.), vec2(.11, .030)), blob(q, vec2(.05, .022), vec2(.055, .034))), blob(q, vec2(-.045, .015), vec2(.04, .026))) < 1. && q.y > -.018) c = cream; }
    if (a.y < .012 + .012 * sin(a.x * 7.) + .008 * sin(a.x * 17. + 2.)) c = mix(sky, vec3(.62, .72, .58), .75); }
  float w = 1.25, e = 0., mid = D(p), l, r2, clear = min(texture(ids, uv).r, texture(ids, p).r); // the ink: where the distance breaks, not where it only slopes
  for (int k = 0; k < 4; ++k) { vec2 v = (k == 0 ? vec2(1., 0.) : k == 1 ? vec2(0., 1.) : k == 2 ? vec2(.7, .7) : vec2(.7, -.7)) * px * w; l = D(p - v); r2 = D(p + v); e = max(e, abs(l + r2 - 2. * mid) / max(max(l, r2), max(mid, 1e-7))); clear = min(clear, min(min(texture(ids, uv - v * 1.4).r, texture(ids, uv + v * 1.4).r), min(texture(ids, p - v * 1.7).r, texture(ids, p + v * 1.7).r))); }
  float land = max(mid, max(D(p + vec2(0., -px.y * 2.)), 1e-7)), dist = near0 / land, faint = 1. - smoothstep(.95, 1.25, dist / reach); if (far >= 1.) clear = 1.; // (the country beyond the mountain has no ink)
  if (clear > .99) { vec3 under = texture(pic, uv + off).rgb; if (far < 1. && texture(deep, uv + off).r < 1. && texture(ids, uv + off).r > .99) c = under; c = mix(c, ink, smoothstep(.030, .075, e) * faint * smoothstep(0., .1, ns(uv * size / dpr * .11) + .05)); }
  float g = h1(floor(uv * size / dpr * 1.4)), g2 = ns(uv * size / dpr * .35); c *= 1. - .05 * g2 - .07 * step(.93, g); c += .07 * step(g, .06);
  vec2 b = abs(uv - .5) * 2.; o = vec4(c * vec3(1., .985, .95), 1.); }`;

const LAYER = { shadow: -1, ring: -2, chosen: -3 };

function make(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const program = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, HEAD + s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } gl.linkProgram(p); const at = {}; return { p, u: n => (n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n))) }; };
  const BINS = 1024, whole = new Uint8Array(BINS * 8).fill(255, 0, BINS * 4), S = { table: null, W: null, path: null, now: null, at: 0, pos: 0, have: 0, sel: '', over: '', pads: [0, 0, 0, 0], view: { x: 0, y: 30, d: 700, yaw: 0, pitch: 0.2 }, goal: null, follow: true, held: false, close: [0, 0, 0], slice: 0, turnAsk: 0, w: 0, h: 0, vp: null, eye: [0, 0, 0], lamp: [0, 0, 0, 0], spk: [0, 0, 0, 0], mic: [0, 0], turns: [], still: false, key: '', rings: [], sides: new Map(), roll: 0 };
  let P, M = {}, land, tape, cardVao, cardBuf, cardRoom = 0, mapTex, closeTex, cardTex, names = null, fb = null, W = 0, H = 0, blank;
  const mesh = m => { const vao = gl.createVertexArray(), b = gl.createBuffer(), e = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.i), gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, n: m.i.length }; };
  const texture = (w, h, data, wrap) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  const small = Math.min(root.screen ? root.screen.width : 1000, root.innerWidth || 1000) < 600;
  const upload = got => { names = got.names; const n = got.layers.length, size = got.layers[0].width; cardTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, cardTex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(size)) + 1, gl.RGBA8, size, size, n); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    got.layers.forEach((c, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, c)); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
  const NA = small ? 384 : 720, NR = small ? 150 : 230;
  const build = () => {
    P = { land: program(LAND_V, LAND_F), solid: program(SOLID_V, SOLID_F), tape: program(TAPE_V, TAPE_F), card: program(CARD_V, CARD_F), page: program(PAGE_V, PAGE_F) };
    const v = [], e = []; for (let j = 0; j <= NR; ++j) for (let i = 0; i <= NA; ++i) v.push(i / NA * TAU, j / NR); for (let j = 0; j < NR; ++j) for (let i = 0; i < NA; ++i) { const b = j * (NA + 1) + i; e.push(b, b + 1, b + NA + 1, b + NA + 1, b + 1, b + NA + 2); }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(e), gl.STATIC_DRAW); land = { vao, n: e.length };
    M = { wheel: mesh(lathe([[1, -5], [1, 5], [0.001, 5]], 48)), pole: mesh(lathe([[1.1, 0], [1.1, 1], [0.001, 1]], 14)), log: mesh(lathe([[1, 0], [1, 1], [0.001, 1]], 40)), hub: mesh(lathe([[2.4, 0], [2.4, 3], [0.001, 3]], 18)), box: mesh(box(-13, 9, 20, 78, -19, 19)), leg: mesh(box(-1.6, 1.6, 0, 20, -1.6, 1.6)), cone: mesh(lathe([[16, 9], [15, 10.5], [13.5, 9.6], [5, 6], [4, 8], [0.001, 9]], 36, true)), tweeter: mesh(lathe([[6, 9], [5.4, 10.4], [2, 8.5], [0.001, 9.4]], 24, true)) };
    tape = { vao: gl.createVertexArray(), buf: gl.createBuffer(), n: 0 }; gl.bindVertexArray(tape.vao); gl.bindBuffer(gl.ARRAY_BUFFER, tape.buf); [0, 1, 2, 3].forEach(i => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 48, i * 12); });
    cardVao = gl.createVertexArray(); cardBuf = gl.createBuffer(); cardRoom = 0; gl.bindVertexArray(cardVao); gl.bindBuffer(gl.ARRAY_BUFFER, cardBuf); [0, 1].forEach(i => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); });
    blank = gl.createVertexArray(); gl.bindVertexArray(null); mapTex = texture(BINS, 2, whole, gl.REPEAT); closeTex = texture(BINS / 2, 2, null, gl.CLAMP_TO_EDGE); S.close = [0, 0, 0]; fb = null; W = H = 0; S.key = ''; cardTex = null; names = null;
    return Cards.draw(small ? 256 : 512).then(got => { if (!gl.isContextLost()) upload(got); });
  };
  const ready = build(), lost = e => e.preventDefault(), back = () => { build(); }; canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back);
  /** the sheet it is drawn on first: colour, what draws its own ink, distance */
  const sheets = () => {
    if (fb) { for (const t of fb.tex) gl.deleteTexture(t); for (const r of fb.rb) gl.deleteRenderbuffer(r); gl.deleteFramebuffer(fb.many); gl.deleteFramebuffer(fb.one); }
    const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), rb = [gl.RGBA8, gl.RGBA8, gl.DEPTH_COMPONENT24].map(f => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, W, H); return r; }), many = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, many);
    [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.DEPTH_ATTACHMENT].forEach((a, i) => gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, rb[i])); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    const tex = [[gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT]].map(([f, g, t], i) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, f, W, H, 0, g, t, null); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, i === 2 ? gl.NEAREST : gl.LINEAR); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); return x; }), one = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, one);
    [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.DEPTH_ATTACHMENT].forEach((a, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, a, gl.TEXTURE_2D, tex[i], 0)); fb = { many, one, rb, tex };
  };

  // ------------------------------------------------------------------ what the tape does, made again when something has moved
  const hillOf = () => S.table.hill || { x: 0, y: -1e6, h: 1, w: 1, seed: 0 }, high = (x, y) => (S.table.hill ? G.ground(S.table.hill, x, y) : 0);
  const string = () => {
    const T = S.table, key = JSON.stringify([T.hill || 0, T.things.filter(Path.wraps).map(t => [t.at, t.x, t.y, t.r, t.side, t.kind])]); if (key === S.key) return; const other = JSON.stringify(T.hill || 0) !== S.hillKey; S.key = key; S.hillKey = JSON.stringify(T.hill || 0); S.W = G.on(T.hill); S.path = S.W.solve(T.things);
    const v = [], p = S.path, len = p.length; let e0 = 0, d0 = 0;
    const cut = (d, twist) => { const q = S.W.point(p, Math.min(d / len, 1 - 1e-9)), dir = unit([q.ux, q.uz || 0, q.uy]), side = unit([q.uy, 0, -q.ux]), up = [0, 1, 0], a = twist * Math.PI / 2, w = [0, 1, 2].map(i => up[i] * Math.cos(a) + side[i] * Math.sin(a)); if (d - e0 > 4096) { for (const s of [-1, 1]) v.push(q.x, q.z ?? LIFT, q.y, ...w, ...dir, d / len, d - e0, s); e0 = Math.floor(d / 4096) * 4096; } for (const s of [-1, 1]) v.push(q.x, q.z ?? LIFT, q.y, ...w, ...dir, d / len, d - e0, s); };
    // upright round the wheels and past the heads, and flat over the rabbits' paws on the long way up
    p.parts.forEach((part, i) => { const a = d0, end = p.flat ? S.W.up(p, Math.min(1 - 1e-9, (part.from + part.len) / p.flat.length)) * len : part.from + part.len, b = i === p.parts.length - 1 ? len : end, l = b - a; d0 = b; const n = part.arc ? Math.max(2, Math.ceil(Math.abs(part.turn) / 0.1)) : Math.max(1, Math.min(400, Math.ceil(l / 40))), long = !part.arc && l > 900;
      for (let k = 0; k <= n; ++k) { const d = a + l * k / n, from = Math.min(d - a, b - d), t = clamp((from - 60) / 260, 0, 1); cut(d, long ? t * t * (3 - 2 * t) : 0); } });
    gl.bindBuffer(gl.ARRAY_BUFFER, tape.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW); tape.n = v.length / 12;
    if (other || !S.wild) plant(); porters();
  };
  /** the rabbits on the way, a few metres apart, but not where a wheel or a head is */
  const porters = () => { const p = S.path, gap = Math.max(210, p.length / 180), n = Math.floor(p.length / gap), busy = [...S.table.things.filter(Path.wraps).map(t => [t.x, t.y, 60]), ...S.table.heads.map(h => { const q = S.W.point(p, h.at); return [q.x, q.y, 52]; })]; S.porters = []; for (let i = 0; i < n; ++i) { const s = (i + 0.5 + (hash(i, 3) - 0.5) * 0.3) / n, q = S.W.point(p, s); if (busy.every(b => Math.hypot(b[0] - q.x, b[1] - q.y) > b[2])) S.porters.push({ i, s, x: q.x, y: q.y, z: high(q.x, q.y), nx: q.uy, ny: -q.ux }); } S.busy = S.table.heads.map(h => h.at).join(); };
  /** trees on the slopes, flowers and grass by the start: always the same ones on the same mountain */
  const plant = () => {
    const h = S.table.hill, l = S.wild = []; if (!h) return; const free = (x, y, d) => S.W.nearest(S.path, x, y).d > d, size = clamp(h.h * 0.075, 70, 420), n = small ? 260 : 520;
    for (let i = 0; i < n; ++i) { const a = hash(i, 11) * TAU, d = Math.sqrt(hash(i, 12)) * h.w * 1.5, x = h.x + Math.cos(a) * d, y = h.y + Math.sin(a) * d, z = high(x, y), e = z / h.h; if (e > 0.42 || (e < 0.02 && hash(i, 13) > 0.4) || Math.hypot(x, y) < 560 || !free(x, y, 90 + size * 0.45)) continue; const k = size * (0.7 + 0.6 * hash(i, 14)); l.push([x, z, y, k * 1.12, e > 0.06 || hash(i, 15) > 0.5 ? (hash(i, 16) > 0.3 ? 'fir0' : 'fir1') : hash(i, 16) > 0.4 ? 'tree0' : 'tree1', hash(i, 17) > 0.5 ? 1 : -1]); }
    for (let i = 0; i < 90; ++i) { const a = hash(i, 21) * TAU, d = h.w * (0.25 + 0.7 * hash(i, 22)), x = h.x + Math.cos(a) * d, y = h.y + Math.sin(a) * d; if (free(x, y, 60)) l.push([x, high(x, y), y, clamp(h.h * 0.02, 30, 160) * (0.5 + hash(i, 23)), 'rock', 1]); }
    for (let i = 0; i < 210; ++i) { const a = hash(i, 31) * TAU, d = 110 + 900 * hash(i, 32) ** 1.3, x = Math.cos(a) * d, y = Math.sin(a) * d; if (free(x, y, 26)) l.push([x, high(x, y), y, i % 3 ? 22 + 12 * hash(i, 33) : 24 + 14 * hash(i, 33), i % 3 ? 'grass' : 'flower', hash(i, 34) > 0.5 ? 1 : -1]); }
  };
  const headAt = k => { const p = S.W.point(S.path, S.table.heads[k].at); return { ...p, g: high(p.x, p.y) }; };

  // ------------------------------------------------------------------ the camera
  const tall = () => S.w / S.h < 0.95, fov = () => (tall() ? 1.18 : 1.12), EYE = d => 34 * Math.min(1, d / 260);
  const cameraOf = v => {
    const f = Math.tan(fov() / 2); let pitch = v.pitch; const ty = high(v.x, v.y) + EYE(v.d); let dir, eye;
    for (let i = 0; i < 40; ++i) { dir = [Math.sin(v.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(v.yaw) * Math.cos(pitch)]; eye = [v.x + dir[0] * v.d, ty + dir[1] * v.d, v.y + dir[2] * v.d]; if (pitch > 1.45 || eye[1] > high(eye[0], eye[2]) + 16 + Math.min(200, v.d * 0.02)) break; pitch += 0.04; } // (never under the ground)
    const right = unit(cross([0, 1, 0], dir)), up = cross(dir, right), k = 1 - clamp((pitch - 0.3) / 0.5, 0, 1), lift = Math.min(0.42, Math.tan(Math.min(pitch, 1)) / f) * k; // (looking along the ground the page is raised, as a painter does, and the trees stay upright)
    const n = Math.max(6, v.d * 0.03), far = 400000, kx = 1 / (f * S.w / S.h), ky = 1 / f, a = (far + n) / (n - far), b = 2 * far * n / (n - far);
    // clip = proj * [right; up; dir] (p - eye)
    const vp = new Float32Array(16); for (let c = 0; c < 3; ++c) { vp[c * 4] = right[c] * kx; vp[c * 4 + 1] = up[c] * ky + dir[c] * lift; vp[c * 4 + 2] = dir[c] * a; vp[c * 4 + 3] = -dir[c]; } vp[14] = b;
    return { vp, eye, dir, right, up, f, lift, n };
  };
  const seen = (c, p) => { const q = sub(p, c.eye), w = -dot(q, c.dir); return [(0.5 + 0.5 * dot(q, c.right) / (w * c.f * S.w / S.h)) * S.w, (0.5 - 0.5 * (dot(q, c.up) / (w * c.f) - c.lift)) * S.h, w]; };
  const screen = p => seen(S.cam, p), sizeAt = w => S.h / (2 * S.cam.f * w);
  /** where a point of the canvas meets the ground, or the height `up` over it: the ray walked down to it */
  function hit(x, y, up = 0, c = S.cam) {
    if (!c) return null; const a = (x / S.w * 2 - 1) * c.f * S.w / S.h, b = (1 - y / S.h * 2 + c.lift) * c.f, dir = unit([0, 1, 2].map(i => -c.dir[i] + c.right[i] * a + c.up[i] * b)), over = t => c.eye[1] + dir[1] * t - high(c.eye[0] + dir[0] * t, c.eye[2] + dir[2] * t) - up;
    let t = 0, d = over(0), was = 0; for (let i = 0; i < 400 && t < 250000; ++i) { if (d < 0) break; was = t; t += Math.max(2, d * 0.45, t * 0.004); d = over(t); } if (d >= 0) return null; let lo = was, hi = t; for (let i = 0; i < 24; ++i) { const m = (lo + hi) / 2; if (over(m) < 0) hi = m; else lo = m; } return [c.eye[0] + dir[0] * hi, c.eye[2] + dir[2] * hi];
  }
  const floor = (x, y, up = 0) => hit(x, y, up);
  const LEAST = 70, corner = id => { const k = +id.slice(1), l = S.table, a = l.air || { speakers: [], mics: [] }; const q = id[0] === 'h' ? headAt(k) : id[0] === 's' ? a.speakers[k] : id[0] === 'm' ? a.mics[k] : l.things[k]; if (!q) return null; if (q.kind === 'MAGNET') { const p = S.W.point(S.path, q.at); return { x: p.x, y: p.y, g: high(p.x, p.y) }; } return { x: q.x, y: q.y, g: high(q.x, q.y) }; };
  const near = q => !S.table.hill || !G.high(S.table.hill, q);
  /** the view from the start: everything that stands there, and over it the whole of the mountain */
  const home = () => {
    const T = S.table, h = T.hill, ids = everyone().map(corner).filter(q => q && near(q)), cx = (Math.min(...ids.map(q => q.x)) + Math.max(...ids.map(q => q.x))) / 2, yaw = h ? Math.atan2(cx - h.x, -h.y) : 0, pts = ids.flatMap(q => [[q.x, q.g, q.y], [q.x, q.g + 62, q.y]]), [pl, pt, pr, pb] = S.pads; let v = null; // (as near as it can be, and as high up as that allows)
    for (let d = 260; d < 30000; d *= 1.045) for (let pitch = 0.42; pitch > 0.17; pitch -= 0.03) { v = { x: cx, y: 20, d, yaw, pitch }; const c = cameraOf(v), fits = p => { const [x, y, w] = seen(c, p); return w > c.n && x > pl + 26 && x < S.w - pr - 26 && y > pt + 4 && y < S.h - pb - 6; }; if (pts.every(fits) && (!h || fits([h.x, G.ground(h, h.x, h.y) + 60, h.y]))) return v; }
    return v;
  };
  const everyone = () => { const T = S.table, a = T.air || { speakers: [], mics: [] }; return [...T.heads.map((_, k) => 'h' + k), ...a.speakers.map((_, k) => 's' + k), ...a.mics.map((_, k) => 'm' + k), ...T.things.map((_, k) => 't' + k)]; };
  const within = v => ({ ...v, d: clamp(v.d, LEAST, Math.max(4000, (S.path ? S.path.length : 0) * 1.5)), pitch: clamp(v.pitch, 0.06, 1.5) });
  const glide = dt => {
    if (S.follow && !S.held) { const key = S.hillKey + S.w + 'x' + S.h + S.pads.join() + everyone().length; if (key !== S.fitted) { S.fitted = key; const g = home(); if (!S.shown) { S.view = g; S.goal = null; S.shown = true; } else S.goal = g; } }
    const v = S.view, g = S.goal; if (!g) return; const k = S.still ? 1 : 1 - Math.exp(-dt * (S.quick ? 16 : 4)), d = v.d * Math.pow(g.d / v.d, k), f = Math.abs(g.d - v.d) > v.d * 1e-4 ? (d - v.d) / (g.d - v.d) : k; S.view = { x: mix(v.x, g.x, f), y: mix(v.y, g.y, f), d, yaw: mix(v.yaw, g.yaw, k), pitch: mix(v.pitch, g.pitch, k) };
    if (Math.abs(Math.log(g.d / d)) < 1e-3 && Math.hypot(g.x - S.view.x, g.y - S.view.y) < d * 5e-4 && Math.abs(g.yaw - S.view.yaw) + Math.abs(g.pitch - S.view.pitch) < 1e-3) { S.view = g; S.goal = null; }
  };

  // ------------------------------------------------------------------ what is drawn this frame
  let solids = [], cards = [];
  const card = (x, g, y, size, name, flip = 1, bias = 0) => { const n = typeof name === 'number' ? name : names[name]; if (n != null) cards.push(x, g, y, size, n, flip, bias, 1); }, flat = (x, g, y, r, what, param = 0, a = 1) => cards.push(x, g + 1.5, y, r, LAYER[what], 1, param, a), FULL = Cards.CARD * U;
  /** a rabbit stands on the far side of the tape from the one who looks, and hops over when that changes */
  const farSide = (id, x, y, nx, ny, dt) => { const v = (S.cam.eye[0] - x) * nx + (S.cam.eye[2] - y) * ny, l = Math.hypot(S.cam.eye[0] - x, S.cam.eye[2] - y) || 1; let q = S.sides.get(id); if (!q) S.sides.set(id, q = { to: v > 0 ? -1 : 1, is: v > 0 ? -1 : 1 }); if (Math.abs(v / l) > 0.12) q.to = v > 0 ? -1 : 1; q.is += clamp(q.to - q.is, -dt * 5, dt * 5); return q.is; };
  const gather = (t, dt) => {
    solids = []; cards = []; const T = S.table, n = S.now, runs = S.run > 0, beat = S.still ? 0 : t * 1.9, c = S.cam, X = c.eye[0], Z = c.eye[2], shows = (x, g, y, r) => { const w = -dot(sub([x, g, y], c.eye), c.dir); return w > -r && r * sizeAt(Math.max(w, 1)) > 0.7; };
    for (const [x, g, y, k, name, flip] of S.wild || []) if (shows(x, g, y, k)) card(x, g, y, k, name, flip);
    if (T.heads.map(h => h.at).join() !== S.busy) porters();
    for (const q of S.porters) { if (!shows(q.x, q.z, q.y, 40)) continue; const side = farSide('p' + q.i, q.x, q.y, q.nx, q.ny, dt), x = q.x + q.nx * side * 7, y = q.y + q.ny * side * 7, step = runs ? Math.floor(beat + hash(q.i, 5) * 9) % 2 : 0, hop = (1 - side * side) * 14 + (step ? 1.6 : 0), g = high(x, y); card(x, g + hop, y, FULL, 'carry' + (q.i % Cards.PORTERS * 2 + step), hash(q.i, 7) > 0.5 ? 1 : -1); card(x, g + hop, y, FULL, 'paws', 1, 14); if (Math.hypot(x - X, y - Z) < 3000) flat(x, g, y, 17, 'shadow'); }
    T.things.forEach((o, k) => {
      if (o.kind === 'MAGNET') { const p = S.W.point(S.path, o.at), g = high(p.x, p.y), side = farSide('t' + k, p.x, p.y, p.uy, -p.ux, dt), x = p.x + p.uy * side * 9, y = p.y - p.ux * side * 9, w = Math.sin(TAU * (S.swings?.[k] || 0)) * (o.swing ?? 3) * 1.5; card(x, g, y, FULL, 'stand'); card(p.x + p.ux * w, g, p.y + p.uy * w, FULL, 'MAGNET', 1, 14); flat(x, g, y, 17, 'shadow'); return; }
      const r = Path.radius(o), g = high(o.x, o.y), y0 = g + LIFT; if (!shows(o.x, g, o.y, 40)) return; const a = (o.side < 0 ? -1 : 1) * S.roll * S.path.length / r, back = Math.atan2(o.y - Z, o.x - X), away = r + 17, bx = o.x + Math.cos(back) * away, by = o.y + Math.sin(back) * away;
      if (o.kind === 'POST') { solids.push([M.wheel, place(o.x, y0, o.y, a, r, 1, r), hex(INK.gold), hex(INK.cream), 1], [M.hub, place(o.x, y0 + 5, o.y), hex(INK.red), hex(INK.red), 0], [M.pole, place(o.x, g - 6, o.y, 0, 1.6, y0 - g, 1.6), hex(INK.wood), hex(INK.wood), 0]); card(bx, high(bx, by), by, FULL, 'stand', k % 2 ? 1 : -1); }
      else { const col = { PINE: INK.bark, BIRCH: '#e9e1d0', OAK: '#5f4a3c' }[o.kind], turn = ((o.turn || 0) / 360 + (S.turns[k] || 0)) * TAU; solids.push([M.log, place(o.x, g - 5, o.y, -turn, r, LIFT + 21, r), hex(col), hex(INK.wood), 2]); card(bx, high(bx, by), by, FULL, 'log', 1); }
      flat(bx, high(bx, by), by, 17, 'shadow'); flat(o.x, g, o.y, r + 7, 'shadow');
    });
    T.heads.forEach((h, k) => {
      const p = headAt(k), side = farSide('h' + k, p.x, p.y, p.uy, -p.ux, dt), x = p.x + p.uy * side * 8, y = p.y - p.ux * side * 8, g = high(x, y), hop = (1 - side * side) * 14; if (!shows(x, g, y, 40)) return; flat(x, g, y, 17, 'shadow');
      if (h.kind === 'OFF') { const q = 24; card(p.x + p.uy * side * q, high(p.x + p.uy * side * q, p.y - p.ux * side * q), p.y - p.ux * side * q, FULL, 'asleep'); return; }
      const loud = h.kind === 'PLAY' || h.kind === 'LOSS' ? S.lamp[k] : runs && !T.hold ? 0.4 + Math.max(S.mic[0], S.mic[1]) : 0; card(x, g + hop, y, FULL, 'head' + k + (loud > 0.42 ? 2 : loud > 0.1 ? 1 : 0)); card(x, g + hop, y, FULL, h.kind, 1, 15);
    });
    const air = T.air; if (air) {
      air.speakers.forEach((q, k) => { const g = high(q.x, q.y); if (!shows(q.x, g, q.y, 60)) return; const a = (q.turn || 0) / 360 * TAU, puff = 1 + Math.min(0.35, S.spk[k] * 0.35) * (S.still ? 0 : 0.5 + 0.5 * Math.sin(t * 40)), at = place(q.x, g, q.y, a), on = [INK.red, INK.teal, INK.moss, INK.plum][k];
        solids.push([M.box, at, hex(on), hex(on), 0], [M.cone, moved(at, 0, 42, 0, puff), hex(INK.cream), hex(INK.cream), 0], [M.tweeter, moved(at, 0, 67, 0, 1), hex(INK.gold), hex(INK.gold), 0]); for (const [lx, lz] of [[-10, -15], [-10, 15], [6, -15], [6, 15]]) solids.push([M.leg, moved(at, lx, 0, lz, 1), hex(INK.wood), hex(INK.wood), 0]);
        const back = Math.atan2(q.y - Z, q.x - X), side = Math.cos(a - back - Math.PI / 2) > 0 ? -1 : 1, bx = q.x + Math.cos(back + side * Math.PI / 2) * 40 + Math.cos(back) * 14, by = q.y + Math.sin(back + side * Math.PI / 2) * 40 + Math.sin(back) * 14; card(bx, high(bx, by), by, FULL, S.spk[k] > 0.42 ? 'dj1' : 'dj0', side); flat(bx, high(bx, by), by, 17, 'shadow'); flat(q.x, g, q.y, 28, 'shadow'); });
      for (const r of S.rings) { const q = air.speakers[r.k]; if (q) flat(q.x, high(q.x, q.y) + 2, q.y, 34 + r.t * 170, 'ring', (q.turn || 0) / 360 * TAU, r.a * (1 - r.t / 1.5)); }
      air.mics.forEach((q, k) => { const g = high(q.x, q.y); if (!shows(q.x, g, q.y, 60)) return; card(q.x, g, q.y, FULL, S.mic[k] > 0.35 ? 'mic1' : 'mic0', k ? -1 : 1); flat(q.x, g, q.y, 20, 'shadow'); });
    }
    for (const id of [S.over, S.sel]) { const q = id && corner(id); if (q) { const w = screen([q.x, q.g, q.y])[2]; if (w > 1) flat(q.x, q.g + 1, q.y, Math.max(id[0] === 's' ? 46 : 30, 13 / sizeAt(w)), 'chosen'); } }
  };
  const moved = (m, x, y, z, k) => { const o = new Float32Array(m); o[12] += m[0] * x + m[8] * z; o[13] += y; o[14] += m[2] * x + m[10] * z; for (let i = 0; i < 12; ++i) o[i] *= k; return o; };
  const cam = (pr) => { gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.u('vp'), false, S.cam.vp); gl.uniform3fv(pr.u('eye'), S.cam.eye); };

  function draw(t) {
    if (!S.table || gl.isContextLost()) return; const dt = clamp(t - S.at, 0, 0.1); S.at = t; const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const dpr = Math.min(root.devicePixelRatio || 1, 2);
    if (Math.round(w * dpr) !== W || Math.round(h * dpr) !== H) { W = canvas.width = Math.round(w * dpr); H = canvas.height = Math.round(h * dpr); sheets(); } S.w = w; S.h = h;
    string(); glide(dt); S.cam = cameraOf(S.view); const n = S.now, live = n && n.state !== 'EMPTY', turns = n && (n.state === 'PLAY' || n.state === 'REC') ? n.speed / S.path.length : 0; S.run = turns; S.pos += turns * dt; S.roll += turns * dt;
    if (n) { let e = n.pos + turns * clamp((n.age || 0) / 1000, 0, 0.3) - S.pos; e -= Math.round(e); S.pos = fract(S.pos + (Math.abs(e) > 0.02 ? e : e * Math.min(1, dt * 6))); } if (live) { S.turns = n.turns || []; S.swings = n.swings || []; }
    const ease = (l, k, v) => { l[k] += (v - l[k]) * Math.min(1, dt * (v > l[k] ? 18 : 4)); }; for (let k = 0; k < 4; ++k) { ease(S.lamp, k, n && n.heads ? Math.min(1, (n.heads[k] || 0) * 2.6) : 0); ease(S.spk, k, n && n.speakers ? n.speakers[k] || 0 : 0); } for (let k = 0; k < 2; ++k) ease(S.mic, k, n && n.mics ? n.mics[k] || 0 : 0);
    S.rings = S.rings.filter(r => (r.t += dt) < 1.5); if (!S.still) (S.table.air?.speakers || []).forEach((_, k) => { if (S.spk[k] > 0.015 && fract(t * 1.7 + k * 0.4) < fract((t - dt) * 1.7 + k * 0.4)) S.rings.push({ k, t: 0, a: clamp(0.35 + S.spk[k] * 1.6, 0, 1) }); });
    if (names) gather(t, dt); else { solids = []; cards = []; }
    const T = S.table, hl = hillOf(), c = S.cam;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb.many); gl.viewport(0, 0, W, H); gl.clearDepth(1); gl.clearBufferfv(gl.COLOR, 0, [0.7, 0.8, 0.78, 1]); gl.clearBufferfv(gl.COLOR, 1, [1, 1, 1, 1]); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    { const pr = P.land; cam(pr); gl.uniform4f(pr.u('hill'), hl.x, hl.y, hl.h, hl.w); gl.uniform1f(pr.u('seed'), hl.seed || 0); const e = c.eye; gl.uniform3f(pr.u('mid'), mix(S.view.x, e[0], 0.6), mix(S.view.y, e[2], 0.6), 0); gl.uniform2f(pr.u('reach'), Math.max(3, S.view.d * 0.02), Math.max(60000, S.path.length * 2.5)); gl.uniform3fv(pr.u('inks[0]'), ['#b9c070', '#c6c97f', '#8fa152', '#6f8b4c', '#c9a284', '#f7efdd', '#c4d3d2', '#bfd0b4'].flatMap(hex)); gl.bindVertexArray(land.vao); gl.drawElements(gl.TRIANGLES, land.n, gl.UNSIGNED_INT, 0); }
    { const pr = P.solid; cam(pr); for (const [m, at, a, b, mat] of solids) { gl.uniformMatrix4fv(pr.u('model'), false, at); gl.uniform3fv(pr.u('col'), a); gl.uniform3fv(pr.u('col2'), b); gl.uniform1i(pr.u('mat'), mat); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); } }
    if (tape.n) { const pr = P.tape; cam(pr); gl.uniform2f(pr.u('size'), W / 2, H / 2); gl.uniform1f(pr.u('least'), 1.05 * dpr); gl.uniform1f(pr.u('dpr'), dpr); gl.uniform1i(pr.u('map'), 0); gl.uniform1i(pr.u('close'), 1); gl.uniform3fv(pr.u('part0'), S.close); gl.uniform1f(pr.u('pos'), S.pos); gl.uniform1f(pr.u('have'), S.have); gl.uniform1f(pr.u('run'), (S.pos * S.path.length) % 4096); gl.uniform1f(pr.u('len'), S.path.length); gl.uniform3fv(pr.u('brown'), hex(INK.tape)); gl.uniform3fv(pr.u('gold'), hex(INK.gold)); gl.uniform3fv(pr.u('cream'), hex(INK.cream));
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, closeTex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, mapTex); gl.bindVertexArray(tape.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, tape.n); }
    if (cards.length) { const pr = P.card, f = Math.min(1, Math.max(0, c.dir[1] * 1.1 - 0.05)); cam(pr); gl.uniform3fv(pr.u('right'), c.right); gl.uniform3fv(pr.u('up'), unit([0, 1, 2].map(i => mix(i === 1 ? 1 : 0, c.up[i], f)))); gl.uniform3fv(pr.u('gold'), hex(INK.gold)); gl.uniform1i(pr.u('cards'), 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, cardTex); gl.bindVertexArray(cardVao); gl.bindBuffer(gl.ARRAY_BUFFER, cardBuf); if (cardRoom < cards.length) { cardRoom = Math.max(8192, cards.length * 2); gl.bufferData(gl.ARRAY_BUFFER, cardRoom * 4, gl.DYNAMIC_DRAW); } gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(cards)); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cards.length / 8); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb.many); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb.one); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.drawBuffers([gl.NONE, gl.COLOR_ATTACHMENT1]); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST); { const pr = P.page; gl.useProgram(pr.p); [['pic', 0], ['ids', 1], ['deep', 2]].forEach(([k, i]) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, fb.tex[i]); gl.uniform1i(pr.u(k), i); }); gl.uniform2f(pr.u('size'), W, H); gl.uniform1f(pr.u('dpr'), dpr); gl.uniform1f(pr.u('near0'), c.n); gl.uniform1f(pr.u('reach'), Math.hypot(hl.x - c.eye[0], hl.h / 2 - c.eye[1], hl.y - c.eye[2]) + hl.w * 0.3); gl.uniform3fv(pr.u('dir'), c.dir); gl.uniform3fv(pr.u('right'), c.right); gl.uniform3fv(pr.u('up'), c.up); gl.uniform3f(pr.u('lens'), c.f * S.w / S.h, c.f, c.lift * c.f); gl.uniform3fv(pr.u('sky'), hex(INK.sky)); gl.uniform3fv(pr.u('cream'), hex(INK.cream)); gl.uniform3fv(pr.u('gold'), hex(INK.gold)); gl.uniform3fv(pr.u('ink'), hex(root.S88TapeInk.INK)); gl.bindVertexArray(blank); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3); gl.activeTexture(gl.TEXTURE0); }
    gl.bindVertexArray(null); void T;
  }

  // ------------------------------------------------------------------ the hand's side
  const middle = id => { const q = corner(id), k = +id.slice(1); if (!q) return null; if (id[0] === 's') return [q.x, q.g + 48, q.y, 27]; if (id[0] === 'm') return [q.x, q.g + 34, q.y, 24]; if (id[0] === 't' && S.table.things[k].kind !== 'MAGNET') return [q.x, q.g + LIFT, q.y, Math.max(9, Path.radius(S.table.things[k]) + 2)]; return [q.x, q.g + 30, q.y, 20]; };
  function pick(x, y, reach = 14) { if (!S.cam || !S.table) return null; let best = null; for (const id of everyone()) { const m = middle(id); if (!m) continue; const [a, b, w] = screen(m); if (w < 1) continue; const d = Math.hypot(a - x, b - y) - m[3] * sizeAt(w); if (d < reach && (!best || d < best.d)) best = { id, d }; } return best; }
  function marks() {
    if (!S.cam || !S.table) return []; const out = [], rank = id => (id === S.sel ? 0 : id[0] === 't' ? 3 : 1);
    for (const id of everyone().sort((a, b) => rank(a) - rank(b))) { const m = middle(id); if (!m) continue; const [x, y, w] = screen(m); if (w < 1 || x < 4 || y < 4 || x > S.w - 4 || y > S.h - 4 || m[3] * sizeAt(w) > 6) continue; const g = hit(x, y); if (g && w > 100 && Math.hypot(g[0] - S.cam.eye[0], g[1] - S.cam.eye[2]) < Math.hypot(m[0] - S.cam.eye[0], m[2] - S.cam.eye[2]) * 0.93 - 60) continue; const by = out.find(o => Math.hypot(o.x - x, o.y - y) < 13); if (by) by.all.push(id); else out.push({ id, x, y, all: [id] }); }
    return out;
  }
  const look = (g, quick) => { S.follow = false; S.quick = !!quick; S.goal = within(g); }, reachOf = v => v.d * 6 + 400;
  return {
    draw, pick, floor, marks, state: S, gl, ready, BINS, where: id => { const m = middle(id); return m && S.cam ? screen(m) : null; },
    table: t => { S.table = t; }, select: id => { S.sel = id || ''; }, hover: id => { S.over = id || ''; }, still: on => { S.still = !!on; }, pads: (...p) => { S.pads = p; }, held: on => { S.held = !!on; },
    now: n => { S.now = n; if (!n || (n.state !== 'PLAY' && n.state !== 'REC')) S.have = n && n.state === 'ARMED' && S.have ? 1 : 0; else S.have = 1; },
    zoom: (x, y, by) => { if (!S.cam) return; const v = S.goal || S.view, g = within({ ...v, d: v.d / by }), w = hit(x, y, 0, cameraOf(v)), k = g.d / v.d; look(w && Math.hypot(w[0] - v.x, w[1] - v.y) < reachOf(v) ? { ...g, x: w[0] - k * (w[0] - v.x), y: w[1] - k * (w[1] - v.y) } : g, true); },
    pan: (from, to) => { const v = S.view, a = hit(from[0], from[1]), b = hit(to[0], to[1]); S.follow = false; S.goal = null; let dx, dy; if (a && b && Math.hypot(a[0] - b[0], a[1] - b[1]) < v.d * 0.7) { dx = a[0] - b[0]; dy = a[1] - b[1]; } else { const k = 2 * S.cam.f * v.d / S.h, r = S.cam.right, x = (from[0] - to[0]) * k, y = (from[1] - to[1]) * k * 1.6; dx = r[0] * x + Math.sin(v.yaw) * y; dy = r[2] * x + Math.cos(v.yaw) * y; } S.view = { ...v, x: clamp(v.x + dx, -90000, 90000), y: clamp(v.y + dy, -90000, 90000) }; },
    pinch: (x, y, by, twist) => { const v = S.view, w = hit(x, y), g = within({ ...v, d: v.d / by, yaw: v.yaw + twist }), k = g.d / v.d; S.follow = false; S.goal = null; S.view = w && Math.hypot(w[0] - v.x, w[1] - v.y) < reachOf(v) ? { ...g, x: w[0] - k * (w[0] - v.x), y: w[1] - k * (w[1] - v.y) } : g; },
    step: (x, y) => { const v = S.goal || S.view, s = v.d * 0.14, c = Math.cos(v.yaw), q = Math.sin(v.yaw); look({ ...v, x: v.x + (c * x - q * y) * s, y: v.y + (-q * x - c * y) * s }, true); },
    turn: (yaw, pitch) => { const v = S.goal || S.view; S.follow = false; S.goal = null; S.view = within({ ...v, yaw, pitch }); },
    all: () => { S.quick = false; S.follow = true; S.fitted = ''; },
    go: id => { if (!S.path) return; const q = corner(id); if (!q) return; S.quick = false; S.follow = false; const v = S.goal || S.view; S.goal = within({ ...v, x: q.x, y: q.y, d: 230, pitch: Math.min(v.pitch, 0.3) }); },
    asks: () => { const len = S.path ? S.path.length : 1; if (len < 1200) { S.close[1] = 0; return [BINS, 0, 1, 0]; } if (S.turnAsk++ % 2) { const k = S.slice++ % 8; return [BINS / 8, k / 8, (k + 1) / 8, k * BINS / 8]; } const half = Math.min(0.45, Math.max(150, S.view.d * 1.2) / len), u = fract(S.pos - S.W.nearest(S.path, S.view.x, S.view.y).s + 2); return [BINS / 2, u - half, u + half, -1]; },
    map: (u, ask) => { const n = ask[0], to = ask[3] < 0 ? new Uint8Array(n * 8) : whole, L = ask[3] < 0 ? n : BINS, at = Math.max(0, ask[3]); for (let i = 0; i < n; ++i) { const o = i * 5, q = at + i; for (let k = 0; k < 4; ++k) to[q * 4 + k] = u[o + k]; to[(L + q) * 4] = Math.min(255, Math.sqrt(u[o + 4] / 255) * 255); } if (ask[3] < 0) S.close = [fract((ask[1] + ask[2]) / 2 + 1), (ask[2] - ask[1]) / 2, 0]; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ask[3] < 0 ? closeTex : mapTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, L, 2, gl.RGBA, gl.UNSIGNED_BYTE, to); },
    end: () => { canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', back); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); },
  };
}
root.S88TapeHill = { make };
})(window);
