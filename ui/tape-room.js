// THE TAPE TABLE's picture (docs/TAPE-TABLE.md): a dark floor that goes on for ever, and a loop of tape strung round what stands
// on it, in centimetres: from the ridges of the bark to a loop of half a kilometre in one zoom. Everything seen is what is
// heard: the oxide on the tape is the engine's (tableMap), thick brown where it is whole and clear plastic where it has gone;
// the light on it is the sound recorded there; it runs at its speed; a log turns by its motor and its bark is the height the
// engine wears the tape with (tableBark). WebGL 2, with no library. The view's middle is the origin of all that is drawn, so
// the far end of a long loop is as fine as the near one.
//   const room = S88TapeRoom.make(canvas); room.table(tapeTable), room.now(status), room.bark(kind, side0, side1),
//   room.asks() -> [bins, from, to], what of the tape to ask for next, room.map(bytes, ask); room.select(id), room.draw(seconds)
//   room.pick(x, y, reach) -> {id, d, all}; room.floor(x, y) -> [x, y] on the floor; room.marks() -> what is too small to see
//   the view: room.zoom(x, y, by), room.pan(from, to), room.turn(yaw, pitch), room.all(), room.go(ids), room.follow
//   room.guests(G): what stands there that is not the tape's (the Table's things, ui/table/stand.js), drawn in the same light:
//     G.key: changes when a thing comes or goes; G.all() -> [{ id, x, y, r, h, low, pts, more, aside }], each where it stands and how large (pts: its corners on the floor, for what is not about its middle, and more: other places [x, h, y] it is held by; aside: not counted in what 'everything' shows);
//     G.solids(X, Z, small) -> [[mesh, matrix, material, colour, glow], ...] about the view's middle X, Z; G.spots(X, Z) -> the
//     lights on them, eight numbers each; G.feet(X, Z) -> { floor, near } the solids it stands on, twelve numbers each, for the
//     dark where a thing meets the floor and where two things nearly meet (ui/table/solid.js). room.mesh(shape) makes what they are drawn with. A table with no tape on it has
//     { things: [], heads: [] }; ox, oy: how far the tape has been moved, all of it, from where its own commands say it is
// ids: 'h0'..'h3' the heads, 't0'.. what stands there, any other a guest's. Defines window.S88TapeRoom.
(function (root) {
'use strict';
const Path = root.S88TapePath, TAU = Math.PI * 2, clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), mix = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t) => a + (b - a) * t;
const NO_FEET = { floor: [], near: [] };
const LOW = 2.6, TALL = 5.4; // the tape's lower edge over the table, and how tall it is drawn
const MOVES = { WEIGHT: 1, MARBLE: 1, CAM: 1, HAMMER: 1, ARM: 1, ROLLER: 1, PINCH: 1, HONEY: 1, STONE: 1 };
const BALLS = [[0.10, 0.34, 0.85], [0.85, 0.14, 0.08], [0.9, 0.55, 0.06], [0.08, 0.55, 0.25], [0.55, 0.2, 0.7]]; // marbles
const LIGHTS = { PLAY: [1, 0.66, 0.28], RECORD: [1, 0.16, 0.1], ERASE: [0.55, 0.8, 1], LOSS: [0.72, 0.42, 1], OFF: [0.3, 0.3, 0.3] };

// ---------------------------------------------------------------- a little matrix
/** @param {ArrayLike<number>} a @param {ArrayLike<number>} b */
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; ++c) for (let r = 0; r < 4; ++r) o[c * 4 + r] = (a[r] ?? 0) * (b[c * 4] ?? 0) + (a[4 + r] ?? 0) * (b[c * 4 + 1] ?? 0) + (a[8 + r] ?? 0) * (b[c * 4 + 2] ?? 0) + (a[12 + r] ?? 0) * (b[c * 4 + 3] ?? 0); return o; };
/** @param {readonly number[]} a @param {readonly number[]} b */
const sub = (a, b) => [(a[0] ?? 0) - (b[0] ?? 0), (a[1] ?? 0) - (b[1] ?? 0), (a[2] ?? 0) - (b[2] ?? 0)];
/** @param {readonly number[]} a @param {readonly number[]} b */
const cross = (a, b) => [(a[1] ?? 0) * (b[2] ?? 0) - (a[2] ?? 0) * (b[1] ?? 0), (a[2] ?? 0) * (b[0] ?? 0) - (a[0] ?? 0) * (b[2] ?? 0), (a[0] ?? 0) * (b[1] ?? 0) - (a[1] ?? 0) * (b[0] ?? 0)];
/** @param {readonly number[]} a */
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
/** @param {readonly number[]} a @param {readonly number[]} b */
const dot = (a, b) => (a[0] ?? 0) * (b[0] ?? 0) + (a[1] ?? 0) * (b[1] ?? 0) + (a[2] ?? 0) * (b[2] ?? 0);
/** @param {number} fov @param {number} asp @param {number} n @param {number} f */
const persp = (fov, asp, n, f) => { const k = 1 / Math.tan(fov / 2), o = new Float32Array(16); o[0] = k / asp; o[5] = k; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; };
/** @param {number} s @param {number} n @param {number} f */
const ortho = (s, n, f) => { const o = new Float32Array(16); o[0] = o[5] = 1 / s; o[10] = -2 / (f - n); o[14] = -(f + n) / (f - n); o[15] = 1; return o; };
/** @param {readonly number[]} e @param {readonly number[]} t @param {readonly number[]} up */
const lookAt = (e, t, up) => { const z = unit(sub(e, t)), x = unit(cross(up, z)), y = cross(z, x); return new Float32Array([x[0] ?? 0, y[0] ?? 0, z[0] ?? 0, 0, x[1] ?? 0, y[1] ?? 0, z[1] ?? 0, 0, x[2] ?? 0, y[2] ?? 0, z[2] ?? 0, 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); };
/** put at x, y, z, turned about the upright by a, tipped by b (about the way it faces), each side by sx, sy, sz @param {number} x @param {number} y @param {number} z */
const place = (x, y, z, a = 0, sx = 1, sy = 1, sz = 1) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c * sx, 0, s * sx, 0, 0, sy, 0, 0, -s * sz, 0, c * sz, 0, x, y, z, 1]); };

// ---------------------------------------------------------------- shapes: position, normal, uv
/** @returns {{ v: number[], i: number[] }} */
const shape = () => ({ v: [], i: [] });
/** @param {{ v: number[], i: number[] }} m @param {readonly number[]} p @param {readonly number[]} n */
const push = (m, p, n, u = 0, w = 0) => { m.v.push(p[0] ?? 0, p[1] ?? 0, p[2] ?? 0, n[0] ?? 0, n[1] ?? 0, n[2] ?? 0, u, w); return m.v.length / 8 - 1; };
/** a turned thing: rings of [radius, height], its corners kept sharp */
function lathe(rings, seg = 48) {
  const m = shape();
  for (let k = 0; k + 1 < rings.length; ++k) {
    const [r0, y0] = rings[k], [r1, y1] = rings[k + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l, at = m.v.length / 8;
    for (let i = 0; i <= seg; ++i) { const a = i / seg * TAU, c = Math.cos(a), s = Math.sin(a), n = [c * nr, ny, s * nr]; push(m, [c * r0, y0, s * r0], n, i / seg, y0); push(m, [c * r1, y1, s * r1], n, i / seg, y1); }
    for (let i = 0; i < seg; ++i) { const b = at + i * 2; m.i.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
  }
  return m;
}
/** a box with its edges taken off. w, h, d whole; c the edge */
function box(w, h, d, c = 0.18) {
  const m = shape(), H = [w / 2, h / 2, d / 2], face = (pts, n) => { const at = pts.map((p, i) => push(m, p, n, i & 1, i >> 1)); for (let i = 1; i + 1 < at.length; ++i) m.i.push(at[0], at[i], at[i + 1]); };
  for (let ax = 0; ax < 3; ++ax) for (const s of [-1, 1]) { const [u, v] = [(ax + 1) % 3, (ax + 2) % 3], p = (a, b) => { const q = [0, 0, 0]; q[ax] = s * H[ax]; q[u] = a * (H[u] - c); q[v] = b * (H[v] - c); return q; }, n = [0, 0, 0]; n[ax] = s; face([p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], n); }
  for (let ax = 0; ax < 3; ++ax) { const u = (ax + 1) % 3, v = (ax + 2) % 3; for (const su of [-1, 1]) for (const sv of [-1, 1]) { const p = (e, a) => { const q = [0, 0, 0]; q[ax] = e * (H[ax] - c); q[u] = su * (H[u] - (a ? c : 0)); q[v] = sv * (H[v] - (a ? 0 : c)); return q; }, n = [0, 0, 0]; n[u] = su * 0.7071; n[v] = sv * 0.7071; face([p(-1, 0), p(1, 0), p(1, 1), p(-1, 1)], n); } }
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const e of [-1, 1]) face([[a * H[0], b * (H[1] - c), e * (H[2] - c)], [a * (H[0] - c), b * H[1], e * (H[2] - c)], [a * (H[0] - c), b * (H[1] - c), e * H[2]]], unit([a, b, e]));
  return m;
}
/** a round bar along a line of points [x, y, z], u running along it */
function tube(pts, r, seg = 18) {
  const m = shape(), n = pts.length;
  for (let k = 0; k < n; ++k) { const t = unit(sub(pts[Math.min(n - 1, k + 1)], pts[Math.max(0, k - 1)])), a = unit(cross(t, [0, 0, 1])), b = cross(t, a); for (let i = 0; i <= seg; ++i) { const q = i / seg * TAU, d = [0, 1, 2].map(j => a[j] * Math.cos(q) + b[j] * Math.sin(q)); push(m, pts[k].map((v, j) => v + d[j] * r), d, k / (n - 1), i / seg); } }
  for (let k = 0; k + 1 < n; ++k) for (let i = 0; i < seg; ++i) { const b = k * (seg + 1) + i; m.i.push(b, b + 1, b + seg + 1, b + seg + 1, b + 1, b + seg + 2); }
  for (const [k, s] of [[0, -1], [n - 1, 1]]) { const t = unit(sub(pts[Math.min(n - 1, k + 1)], pts[Math.max(0, k - 1)])).map(v => v * s), c = push(m, pts[k], t, k ? 1 : 0, 0), at = m.v.length / 8; for (let i = 0; i <= seg; ++i) { const o = (k * (seg + 1) + i) * 8; push(m, m.v.slice(o, o + 3), t, k ? 1 : 0, 0); } for (let i = 0; i < seg; ++i) m.i.push(c, at + i, at + i + 1); }
  return m;
}
/** @param {number} x */
const fract = x => x - Math.floor(x);
/** @param {number} x @param {number} y */
const hash = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
/** @param {number} x @param {number} y @param {number} [wrap] */
const noise = (x, y, wrap) => { const X = Math.floor(x), Y = Math.floor(y), f = x - X, g = y - Y, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), h = (/** @type {number} */ i, /** @type {number} */ j) => hash(wrap ? ((i % wrap) + wrap) % wrap : i, j); return mix(mix(h(X, Y), h(X + 1, Y), u), mix(h(X, Y + 1), h(X + 1, Y + 1), u), v); };
// the faces of what is no tree: its height at an angle (0..1) and a height, from what the engine knows of it (h)
const MADE = {
  SANDPAPER: (a, b, h) => h * 0.5 + 0.5 * hash(Math.floor(a * 512), Math.floor(b * 10)), STONE: (a, b, h) => h * 2 + 0.3 * noise(a * 7, b * 0.5, 7) + 0.12 * noise(a * 40, b * 3, 40), GLASS: () => 0.5, FELT: (a, b, h) => h * 0.5 + 0.6 * noise(a * 170, b * 9, 170),
  IRON: (a, b, h) => h * 0.5 + 0.5 * noise(a * 40, b * 2.2, 40) * noise(a * 90 + 7, b * 6, 90) * 1.6, TIN: (a, _b, h) => h, ICE: (a, b, h) => h * 0.55 + 0.4 * noise(a * 12, b * 0.8, 12), HONEY: (a, b, h) => h * 0.6 + 0.8 * Math.pow(noise(a * 13, b * 0.16, 13), 1.6),
};
const DEEP = { BIRCH: 0.05, OAK: 0.14, PINE: 0.17, SANDPAPER: 0.006, STONE: 0.09, GLASS: 0.07, FELT: 0.03, IRON: 0.05, TIN: 0.09, ICE: 0.1, HONEY: 0.16 };
const MATS = { PINE: 2, BIRCH: 4, OAK: 5, SANDPAPER: 11, STONE: 12, GLASS: 13, FELT: 14, IRON: 15, TIN: 16, ICE: 17, HONEY: 18 };
const TREE = 13; // how tall a log is
/** the height of a log's bark over it all, from what the engine knows of it: its two bands, and the grain between */
function relief(kind, bands) {
  const W = 512, H = 128, out = new Float32Array(W * H), n = bands[0].length, look = (s, a) => { const q = fract(a) * n, i = Math.floor(q); return mix(bands[s][i], bands[s][(i + 1) % n], q - i); };
  for (let y = 0; y < H; ++y) for (let x = 0; x < W; ++x) {
    const a = x / W, b = y / H * TREE, s = clamp((b - LOW) / TALL, 0, 1); let v;
    if (MADE[kind]) v = MADE[kind](a, b, look(1, a) * (1 - s) + look(0, a) * s);
    else if (kind === 'BIRCH') { const w = (noise(a * 16, b * 0.5, 16) - 0.5) * 0.012, band = look(1, a + w) * (1 - s) + look(0, a + w) * s, dash = noise(a * 14, b * 2.6, 14) > 0.74 && noise(a * 40, b * 9 + 40, 40) > 0.42 ? 0.35 : 0; v = band * (0.35 + 0.65 * noise(a * 9, b * 0.7 + 9, 9)) + dash * 0.6; }
    else { const lean = kind === 'PINE' ? 0.035 : 0.014, w = (noise(a * 12, b * 0.32, 12) - 0.5) * lean * 2, base = look(1, a + w) * (1 - s) + look(0, a + w) * s, crack = kind === 'PINE' ? Math.pow(noise(a * 22, b * 0.8, 22), 3) * 0.7 : Math.pow(noise(a * 46, b * 0.45, 46), 2) * 0.3; v = clamp(base - crack * (0.5 + 0.5 * noise(a * 30, b * 2, 30)), 0, 1) * 0.86 + 0.14 * noise(a * 90, b * 5, 90); }
    out[y * W + x] = clamp(v, 0, 1);
  }
  return { W, H, out };
}
function log(r, kind, R) {
  const m = shape(), A = 224, B = 40, deep = DEEP[kind] ?? 0.1, waist = j => (kind === 'STONE' ? 1 - 0.55 * Math.pow(Math.abs(clamp(j, 0, B) / B * 2 - 0.82) / 1.18, 3.2) : kind === 'ICE' ? 1 - 0.18 * Math.pow(clamp(j, 0, B) / B, 5) : kind === 'HONEY' ? 1 + 0.42 * Math.exp(-clamp(j, 0, B) / B * 13) - 0.35 * Math.pow(clamp(j, 0, B) / B, 14) : 1), at = (i, j) => R.out[Math.min(R.H - 1, Math.round(j / B * (R.H - 1))) * R.W + (Math.round(i / A * R.W) % R.W)], rad = (i, j) => r * waist(j) * (1 - deep + deep * at((i + A) % A, clamp(j, 0, B)));
  for (let j = 0; j <= B; ++j) for (let i = 0; i <= A; ++i) { const a = i / A * TAU, c = Math.cos(a), s = Math.sin(a), q = rad(i, j), da = (rad(i + 1, j) - rad(i - 1, j)) / (2 * TAU / A * r), dy = (rad(i, j + 1) - rad(i, j - 1)) / (2 * TREE / B), n = unit([c + s * da, -dy, s - c * da]); push(m, [c * q, j / B * TREE, s * q], n, i / A, j / B); }
  for (let j = 0; j < B; ++j) for (let i = 0; i < A; ++i) { const b = j * (A + 1) + i; m.i.push(b, b + A + 1, b + 1, b + 1, b + A + 1, b + A + 2); }
  const top = push(m, [0, TREE, 0], [0, 1, 0], 0, 2), e = m.v.length / 8; for (let i = 0; i <= A; ++i) { const a = i / A * TAU, q = rad(i, B); push(m, [Math.cos(a) * q, TREE, Math.sin(a) * q], [0, 1, 0], q / r, 2); } for (let i = 0; i < A; ++i) m.i.push(top, e + i + 1, e + i);
  return m;
}

// ---------------------------------------------------------------- shaders
const PICTURE = -1; // the number of a material that is a picture: its texture is what it shows
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
`, Studio = root.S88TapeStudio, LIT = Studio.LIT;
const Batch = root.S88TapeBatch, Made = root.S88TapeMaterials, SEEN = LIT.replace(Studio.AROUND, Made.SEEN);
const PRINT = 100, PRINT_ALPHA = 101; // (100: opaque printed face; 101: crisp anti-aliased HUD typography overlay)
const SOLID_V = `${Batch.VERT}${Made.MOVED}uniform mat4 vp, lvp; out vec3 at, nn, gg; out vec4 own; out vec2 q; out vec4 ls; flat out int mat; flat out vec3 col, how, sort;
void main() { readPart(); mat = PART.mat; col = PART.col; sort = vec3(PART.glow, PART.seed, PART.who); how = PART.how; own = vec4(along(p), 0.); q = uv; gg = PART.turn * grain; nn = PART.turn * (n / (PART.size * PART.size)); m0 = m1 = m2 = m3 = vec4(0.);
  if (mat >= ${Made.FIRST} && mat != ${PRINT} && mat != ${PRINT_ALPHA}) { stuffOf(mat); gg = laid(p, n, grain, uv, own); }
  vec4 w = vec4(PART.turn * moved(p, n, mat == ${Made.NUMBER.skin} || int(m0.x) == ${Made.KIND.skin}, how) + PART.at, 1.); at = w.xyz; ls = lvp * w; gl_Position = vp * w; }`;
const PLAIN_V = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 uv; uniform mat4 vp, model, lvp; out vec3 at, nn; out vec2 q; out vec4 ls;
void main() { vec4 w = model * vec4(p, 1.); at = w.xyz; nn = mat3(model) * n; q = uv; ls = lvp * w; gl_Position = vp * w; }`;
const SOLID_F = SEEN + Made.MADE + `in vec3 at, nn, gg; in vec4 own; in vec2 q; in vec4 ls; flat in int mat; flat in vec3 col, how, sort; uniform float flipY, fade; uniform int hideN; uniform vec2 hide[8]; uniform sampler2D bark; out vec4 o;
void main() {
  if (flipY > .5 && at.y < 0.02) discard; float glow = sort.x;
  if (hideN > 0) {
    float fa = 1.;
    for (int i = 0; i < 8; ++i) { if (i < hideN && abs(sort.z - hide[i].x) < .5) { fa = hide[i].y; break; } }
    if (fa < .99) {
      if (fa < .02) discard;
      ivec2 bxy = ivec2(gl_FragCoord.xy) & 3;
      const float B[16] = float[16](1.,9.,3.,11.,13.,5.,15.,7.,4.,12.,2.,10.,16.,8.,14.,6.);
      if (B[bxy.y * 4 + bxy.x] / 17. > fa) discard;
    }
  }
  vec3 n = normalize(nn), v = normalize(eye - at), base = col; float rough = .4, metal = 0., sh = shadowed(ls), a = 1.; vec3 add = vec3(0.);
  if (mat == ${PICTURE}) { // the glass of a television: its picture is light, and the room is seen in it a little
    vec3 c = texture(bark, vec2(q.x, 1. - q.y)).rgb * glow;
    if (style > 0) { o = vec4(c, 0.); return; }
    vec2 raster=q*vec2(384.,216.);
    vec2 fadeGrid=how.x*(1.-smoothstep(vec2(.25),vec2(1.),fwidth(raster)));
    c*=1.-fadeGrid.y*(.105+.105*cos(6.283*raster.y));
    c*=1.-fadeGrid.x*(.07+.07*cos(6.283*(raster.x+vec3(0.,.333,.667))));
    vec2 e = min(q, 1. - q); base = vec3(.008); rough = .07; gloss = 1.6; float f = clamp(-n.y * .5 + .5, 0., 1.); o = vec4(max(tone(light(at, n, v, base, rough, 0., sh) * fade), c * smoothstep(0., .012, min(e.x, e.y))), 1.); o.rgb *= .97 + .03 * f; return; }
  if (mat == 0) { // the table: dark, waxed, long grain
    vec2 W = at.xz + org; float fw = max(length(fwidth(at.xz)) * .7, 1e-4), g = .5 + (ns(vec2(W.x * .22, W.y * 2.6)) - .5) * .5 * clamp(1.4 - 2.6 * fw, 0., 1.) + (ns(vec2(W.x * .9, W.y * 11.)) - .5) * .3 * clamp(1.4 - 11. * fw, 0., 1.) + (ns(vec2(W.x * 4., W.y * 40.)) - .5) * .2 * clamp(1.4 - 40. * fw, 0., 1.);
    float L = log2(fw * 70.), k = exp2(-floor(L)), cloud = mix(ns(W * vec2(.5, 1.) * k), ns(W * vec2(.5, 1.) * k * .5), fract(L)); // (some pattern at every distance)
    base = mix(vec3(.013, .011, .012), vec3(.042, .029, .024), g); rough = .42 + .2 * g; gloss = .12; n = normalize(n + vec3(0., 0., (g - .5) * .03));
    float away = length(at.xz) / glow; vec3 c = light(at, n, v, base, rough, 0., sh) * smoothstep(reach * 1.12, reach * .3, length(at.xz / vec2(1.25, 1.))) * fade + vec3(.0010, .0011, .0017) * (.25 + 1.5 * cloud * cloud) * smoothstep(7., .6, away);
    float f = .90 - .34 * pow(1. - max(dot(n, v), 0.), 2.); o = vec4(tone(c), mix(1., f, smoothstep(reach, reach * .5, length(at.xz)) * crisp)); return; }
  // Easel alpha is the amount of paper to show over the original color.
  if (style > 0 && mat == ${Made.NUMBER.enamel} && (how.z < 0. || luma(col) < .09)) {
    o = vec4(tone(col), 0.);
    return;
  }
  if (style > 0 && (mat == ${Made.NUMBER.rubber} || mat == ${Made.NUMBER.cord}) &&
      max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b)) > .12) {
    float lit = .65 + .35 * max(dot(n, v), 0.);
    o = vec4(tone(col * lit + col * min(glow, 1.)), 0.);
    return;
  }
  if (mat == ${PRINT}) { vec4 p = texture(bark, q);
    if (style > 0) { o = vec4(tone(p.rgb * col), 0.); return; }
    if (glow > 0.) { o = vec4(tone(p.rgb * col * glow + light(at, n, v, vec3(.006), .12, 0., sh) * .045), 1.); return; } o = made(mat, at, n, normalize(gg - n * dot(gg, n) + vec3(1e-4)), v, own.xyz, q, p.rgb * col, 0., how, sort.y, sh, open_(at, n, sort.z)); return; }
  if (mat == ${PRINT_ALPHA}) { vec4 p = texture(bark, q); if (p.a < .02) discard; float lit = glow > 0. ? glow : (.92 + .18 * max(dot(n, normalize(sun - at)), 0.)); o = vec4(tone(p.rgb * col * lit), p.a); return; }
  if (mat >= 20 || mat == 1 || mat == 3) { vec3 g = gg - n * dot(gg, n); g = dot(g, g) > 1e-8 ? normalize(g) : normalize(vec3(n.y, -n.x, 1e-3)); float close = open_(at, n, sort.z); o = mat >= ${Made.FIRST} ? stuff(at, n, g, v, own, q, col, glow, how, sort.y, sh, close) : made(mat, at, n, g, v, own.xyz, q, col, glow, how, sort.y, sh, close); return; } // (ui/tape-materials.js)
  if (mat == 2 || mat == 4 || mat == 5) { // bark: pine, birch, oak
    if (q.y > 1.5) { float r = q.x + (ns(at.xz * .8) - .5) * .05, ring = .5 + .5 * sin(r * 78. + ns(at.xz * 2.) * 2.); base = mix(vec3(.50, .33, .18), vec3(.72, .54, .33), ring * .7 + .3 * ns(at.xz * 9.)) * mix(1., .4, smoothstep(.86, .98, q.x)); rough = .85; }
    else { vec2 e = vec2(1. / 512., 1. / 128.); float h = texture(bark, q).r, hx = texture(bark, q + vec2(e.x, 0.)).r - texture(bark, q - vec2(e.x, 0.)).r, hy = texture(bark, q + vec2(0., e.y)).r - texture(bark, q - vec2(0., e.y)).r; vec3 t = normalize(cross(vec3(0., 1., 0.), n)); n = normalize(n - t * hx * (mat == 4 ? .5 : 1.3) - vec3(0., 1., 0.) * hy * .7); float d = ns(q * vec2(300., 90.));
      if (mat == 2) base = mix(mix(vec3(.045, .022, .015), vec3(.20, .095, .05), smoothstep(.05, .45, h)), mix(vec3(.42, .22, .12), vec3(.40, .29, .22), ns(q * vec2(24., 9.))), smoothstep(.35, .85, h)) * (.75 + .5 * d);
      else if (mat == 4) base = mix(vec3(.74, .70, .62), vec3(.045, .036, .032), smoothstep(.16, .42, h)) * (.82 + .24 * d) * mix(1., .75, ns(q * vec2(9., 5.)));
      else base = mix(vec3(.05, .043, .036), mix(vec3(.30, .25, .19), vec3(.34, .33, .29), ns(q * vec2(18., 7.))), smoothstep(.1, .8, h)) * (.75 + .5 * d);
      rough = .92; sh *= .45 + .55 * smoothstep(.0, .5, h + (mat == 4 ? 1. : 0.)); } }
  if (mat >= 11 && mat < 19) {
    vec2 e = vec2(1. / 512., 1. / 128.); bool top = q.y > 1.5; vec2 w = top ? at.xz * vec2(.05, .16) : q; float h = top ? .5 : texture(bark, q).r, hx = top ? 0. : texture(bark, q + vec2(e.x, 0.)).r - texture(bark, q - vec2(e.x, 0.)).r, hy = top ? 0. : texture(bark, q + vec2(0., e.y)).r - texture(bark, q - vec2(0., e.y)).r, d = ns(top ? at.xz * 9. : q * vec2(300., 90.)), big = ns(top ? at.xz * .7 : q * vec2(9., 4.)), up = 1. - abs(dot(n, v)); vec3 t = normalize(cross(vec3(0., 1., 0.), n) + vec3(1e-4, 0., 0.));
    float bump = mat == 11 ? .5 : mat == 12 ? .5 : mat == 14 ? .35 : mat == 15 ? .9 : mat == 17 ? .7 : mat == 18 ? .25 : 0.; n = normalize(n - t * hx * bump - vec3(0., 1., 0.) * hy * bump);
    if (mat == 11) { float g = step(.55, h1(floor((top ? at.xz * 9. : q * vec2(620., 230.))))); base = mix(vec3(.30, .13, .055), vec3(.62, .34, .17), g * .7 + .3 * d); rough = .95; } // grit
    if (mat == 12) { base = mix(vec3(.17, .185, .19), vec3(.36, .36, .34), big) * (.85 + .3 * d); base = mix(base, vec3(.62, .61, .57), smoothstep(.47, .5, ns(w * vec2(3., 9.) + 4.)) * smoothstep(.55, .51, ns(w * vec2(3., 9.) + 4.)) * .8); rough = .42; } // river stone, a vein in it
    if (mat == 13) { base = vec3(.008, .03, .026); rough = .02; metal = .1; gloss = 3.; float edge = pow(up, 2.); add = vec3(.10, .42, .34) * edge + vec3(.008, .03, .025) + vec3(.55, .8, .72) * (smoothstep(.05, .0, abs(fract(q.x * 3. + .12) - .5) - .012) * .16 * (top ? 0. : 1.)); if (top) add += vec3(.05, .16, .13) * smoothstep(.8, 1., q.x); a = clamp(.30 + .65 * edge + (top ? .12 : 0.), 0., 1.); } // clear, green at its edges where there is most of it
    if (mat == 14) { base = mix(vec3(.10, .17, .13), vec3(.17, .27, .20), d * .7 + big * .3); rough = 1.; add = vec3(.10, .16, .12) * pow(up, 3.) * .5; } // felt, soft at its edge
    if (mat == 15) { float r = smoothstep(.25, .6, ns(w * vec2(40., 14.)) * .6 + h * .5); base = mix(vec3(.13, .125, .13), mix(vec3(.30, .10, .035), vec3(.46, .20, .07), d), r); metal = .8 * (1. - r); rough = mix(.4, .95, r); }
    if (mat == 16) { base = mix(vec3(.56, .59, .60), vec3(.40, .43, .45), big * .8); base = mix(base, vec3(.35, .17, .08), smoothstep(.72, .8, ns(w * vec2(20., 6.) + 9.)) * .6); metal = .9; rough = .3; }
    if (mat == 17) { base = mix(vec3(.26, .38, .46), vec3(.56, .66, .72), smoothstep(.2, .8, h) * (1. - glow)); rough = mix(.5, .05, glow); add = vec3(.12, .22, .28) * (pow(up, 1.8) + .12) + vec3(.3, .36, .4) * smoothstep(.62, .66, ns(w * vec2(26., 5.))) * .06; }
    if (mat == 18) { float thin = top ? .4 : smoothstep(.0, .7, h), glowy = pow(up, 1.6); base = mix(vec3(.10, .026, .001), vec3(.30, .11, .006), thin); rough = .02; gloss = 4.; add = mix(vec3(.13, .032, .001), vec3(.42, .16, .008), thin) * (.22 + .9 * glowy) + vec3(.5, .24, .02) * pow(max(dot(-v, normalize(sun - at)), 0.), 3.) * .35; a = clamp(.74 + .3 * (1. - thin) + .2 * glowy, 0., .97); } // light comes through it, most where it is thin
  }
  if (mat == 19) { float up = 1. - abs(dot(n, v)); base = vec3(.012, .016, .018); rough = .01; gloss = 4.; add = vec3(.16, .21, .24) * pow(up, 3.); a = clamp(.30 + .5 * pow(up, 2.) + .35 * smoothstep(.985, .9, n.y), 0., 1.); } // melted: water
  if (mat == 9) { float w = sin(q.x * 6.28 * 2. + q.y * 5. + 1.5 * sin(q.y * 4.)); base = mix(vec3(.03, .05, .09), col, smoothstep(.1, .45, w)); base = mix(base, vec3(.85, .85, .8), smoothstep(.86, .95, w)); rough = .03; metal = .1; float up = 1. - abs(dot(n, v)); add = col * (.06 + .5 * pow(up, 2.5)); gloss = 2.5; } // a marble
  if (mat == 10) { base = vec3(.52, .23, .03); rough = .12; add = vec3(.20, .08, .01) * pow(1. - abs(dot(n, v)), 2.); } // a roller, tacky
  if (mat == 6) { add = col * glow; base = col * .2; } // a lamp
  if (mat == 7) { bool tip = q.x < .16 || q.x > .84; base = tip ? vec3(.62) : vec3(.62, .035, .025); metal = tip ? 1. : 0.; rough = .25; } // the magnet
  if (mat == 8) { o = vec4(col * glow, 1.); return; }
  o = vec4(tone(light(at, n, v, base, rough, metal, sh) * fade + add), a); }`;
// where a thing stands: the floor under its edge is dark, the softer the higher its underside is over it
const FOOT_V = `layout(location=0) in vec2 e; layout(location=1) in vec4 a; layout(location=2) in vec4 b; uniform mat4 vp; out vec2 q; flat out vec4 box; flat out float soft;
void main() { soft = 1.1 + b.w * .8; box = vec4(b.xy, b.z, b.w); q = e * (b.xy + b.z + soft); vec2 p = vec2(q.x * a.z - q.y * a.w, q.x * a.w + q.y * a.z) + a.xy; gl_Position = vp * vec4(p.x, .02, p.y, 1.); }`;
const FOOT_F = `in vec2 q; flat in vec4 box; flat in float soft; out vec4 o;
void main() { vec2 e = abs(q) - box.xy; float d = length(max(e, 0.)) + min(max(e.x, e.y), 0.) - box.z, k = 1. - smoothstep(-soft * .6, soft, d); o = vec4(vec3(1. - .55 * k * k / (1. + box.w * .16)), 1.); }`;
// the tape. s: how far round; its place on the reel is where it has run to, less s
const LONG = 4096; // (a longer tape's flakes are told from its place in so many centimetres: a float has no more to give)
const TAPE_V = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 uv; layout(location=3) in float cm; uniform mat4 vp, lvp; uniform vec2 org; uniform float swell, len; uniform vec4 bow[8], poke[8]; uniform vec3 src[12], sway[24]; out vec3 at, nn; out vec3 q; out vec4 ls;
// bow: a run of tape with slack in it (from, to, how much, which of its ends gathers it); poke: pushed aside (from, at, to, how far); src: where the tape is on or back (at, cm, taken up)
void main() { vec3 w = p; float x = 0., shift = 0.;
  for (int i = 0; i < 8; ++i) { vec4 b = bow[i]; if (b.z > 0. && uv.x > b.x && uv.x < b.y) { float l = (b.y - b.x) * len, f = (uv.x - b.x) / (b.y - b.x), d = (1. - f) * l, h = min(sqrt(.375 * l * b.z), l * .3), k = min(1., b.z / 2.); x -= h * .5 * sin(3.1416 * f * f) ; x += k * 2.1 * sin(d * 1.25) * exp(-d / 11.) * min(1., d * .7) * min(1., f * 6.); w.y -= min(1., h * .5) * 2.1 * sin(3.1416 * f); } }
  for (int i = 0; i < 8; ++i) { vec4 b = poke[i]; if (b.w != 0. && uv.x > b.x && uv.x < b.z) x += b.w * (uv.x < b.y ? (uv.x - b.x) / max(1e-7, b.y - b.x) : (b.z - uv.x) / max(1e-7, b.z - b.y)); }
  for (int i = 0; i < 24; ++i) { vec3 b = sway[i]; if (b.z != 0. && uv.x > b.x && uv.x < b.y) w += n * b.z * sin(3.1416 * (uv.x - b.x) / (b.y - b.x)); }
  float reach = min(150., .45 * len); for (int i = 0; i < 12; ++i) { float o = (fract(uv.x - src[i].x + .5) - .5) * len, k = 1. - abs(o) / reach; if (k > 0.) shift += k * (src[i].y + (o < 0. ? .5 : -.5) * src[i].z * min(1., abs(o) / 2.)); }
  w.xz += n.xz * x; w.xz -= org; w.y += (uv.y - .5) * swell; at = w; nn = n; q = vec3(uv.x - shift / len, .5 + (uv.y - .5) * (1. + swell / ${TALL.toFixed(2)}), cm); ls = lvp * vec4(w, 1.); gl_Position = vp * vec4(w, 1.); }`;
const READ = `uniform sampler2D map, close; uniform vec3 part0; // part0: the middle of the near map, how far it reaches either way (0: none)
void tapeAt(float u, out vec4 m, out float lev) { m = texture(map, vec2(u, .25)); lev = texture(map, vec2(u, .75)).r; float e = fract(u - part0.x + .5) - .5; if (part0.y > 0. && abs(e) < part0.y) { float x = .5 + e / part0.y * .5, k = smoothstep(1., .9, abs(e) / part0.y); m = mix(m, texture(close, vec2(x, .25)), k); lev = mix(lev, texture(close, vec2(x, .75)).r, k); } }
`;
const TAPE_F = SEEN + READ + `in vec3 at, nn; in vec3 q; in vec4 ls; uniform float pos, splice, len, run, flipY, halo, have, fade; uniform int part; out vec4 o;
void main() {
  if (flipY > .5 && at.y < 0.02) discard;
  float u = fract(pos - q.x + 2.), y = q.y, lev; vec4 m; tapeAt(u, m, lev); lev *= have;
  float side = smoothstep(.32, .68, y), ox = mix(m.g, m.r, side), whole = mix(1., ox, have);
  if (halo > .5) { float d = abs(y - .5) * 2.; o = vec4(vec3(1., .43, .13) * lev * whole * .20 * exp(-d * d * 1.1) * fade, 1.); return; }
  vec3 v = normalize(eye - at), n = normalize(nn); if (dot(n, v) < 0.) n = -n;
  // which flakes are still on: the thin places first, in grains that keep their places on the tape
  float k = len < ${LONG}. ? u * len : mod(run - q.z, ${LONG}.), f = ns(vec2(k * 5., y * 6.)) * .45 + ns(vec2(k * 17., y * 17.)) * .33 + ns(vec2(k * 60., y * 44.)) * .22, on = smoothstep(f * .86 - .05, f * .86 + .07, whole * 1.02 - .06), rub = m.b * have;
  float sh = shadowed(ls), w = min(fwidth(q.z) * 30., 9.);
  vec3 brown = mix(vec3(.17, .066, .026), vec3(.235, .10, .045), ns(vec2(k * 2., y * 3.))) * mix(.62, 1., whole); brown += vec3(.10, .085, .07) * rub * ns(vec2(k * 1.5, y * 60.)); brown *= 1. - .5 * m.a * ns(vec2(k * 30., y * 30.)) * have;
  vec3 c = light(at, n, v, brown, .30 + rub * .5, .25, sh); { float up = 1. - abs(dot(n, v)); c += (.5 + .5 * cos(6.283 * vec3(1.15, 1.38, 1.62) * (2. - up))) * pow(up, 1.6) * .028 * on * (.4 + .6 * sh); } // (a film as thin as light is long)
  float body = lev * .46 + .012, wv = abs(y - .5); c += vec3(1.7, .62, .16) * smoothstep(body, body * .35, wv) * lev * (.55 + .45 * ns(vec2(k * 9., y * 9.))) * 1.5;
  vec3 r = reflect(-v, n); vec3 clear = vec3(.045, .06, .075) + vec3(.55, .62, .7) * pow(1. - abs(dot(n, v)), 2.5) * .5 + vec3(.7, .75, .8) * smoothstep(.82, 1., abs(sin(r.x * 3. + at.y * .12))) * .22;
  float alpha = mix(.24 + .3 * pow(1. - abs(dot(n, v)), 2.), 1., on); c = mix(clear * (.35 + .65 * sh), c, on);
  c = mix(c, vec3(.55, .50, .44) * .35, (1. - smoothstep(.3, .9, w)) * step(.955, y) * step(.5, fract(k * .25)) * .8); // the maker's marks along its edge
  float sp = abs((fract(u + .5) - .5) * len + (y - .5) * 2.2); if (sp < 1.1 && have > .5) { c = light(at, n, v, vec3(.80, .80, .76), .5, 0., sh) ; alpha = 1.; }
  if (y < .012 || y > .988) c *= 1.5;
  if (part == 1 && alpha < .5) discard; if (part == 2 && alpha >= .5) discard; if (part == 1) alpha = 1.; else alpha = mix(alpha, 1., on * .6);
  o = vec4(tone(c * fade), alpha); }`;
// (what is a light, or is seen through, throws no shadow: it is given no size)
const DEPTH_V = `${Batch.VERT}uniform mat4 vp; void main() { readPart(); int m = PART.mat; gl_Position = m == 8 || m == 13 || m >= 19 && (${Made.CLEAR.filter(m => m >= 19).map(m => 'm == ' + m).join(' || ')}) ? vec4(2., 2., 2., 1.) : vp * vec4(PART.turn * p + PART.at, 1.); }`, DEPTH_F = `out vec4 o; void main() { o = vec4(1.); }`;
const SPOT_V = `layout(location=0) in vec4 p; layout(location=1) in vec4 c; uniform mat4 vp; uniform vec3 right, up; uniform vec2 px; out vec2 q; out vec4 k; void main() { vec2 e = vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1) * 2. - 1.; q = e; k = c; gl_Position = vp * vec4(p.xyz + (right * e.x + up * e.y) * p.w, 1.);
  vec4 near = vp * vec4(p.xyz + cross(right, up) * p.w, 1.); if (near.w > .5) gl_Position.z = near.z / near.w * gl_Position.w; }`; // (a glow is round: as near as its front, or what it stands on would cut it)
const SPOT_F = `in vec2 q; in vec4 k; out vec4 o; void main() { float d = dot(q, q); o = vec4(k.rgb * exp(-d * 4.5) * k.a * smoothstep(1., .6, d), 1.); }`;
// the tape seen from far off: a line as wide on the screen however small the tape is, bright with what is on it
const LINE_V = `layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform mat4 vp; uniform vec2 org, size; uniform float wide, tall; out vec2 q; out float seen;
void main() { float e = float(gl_VertexID & 1), s = float((gl_VertexID >> 1) & 1) * 2. - 1.; vec4 A = vp * vec4(a.x - org.x, a.w, a.y - org.y, 1.), B = vp * vec4(b.x - org.x, b.w, b.y - org.y, 1.); float ta = 0., tb = 1., least = 1.;
  if (A.w < least && B.w < least) { gl_Position = vec4(2., 2., 2., 1.); return; } if (A.w < least) ta = (least - A.w) / (B.w - A.w); if (B.w < least) tb = (least - A.w) / (B.w - A.w); vec4 P = mix(A, B, ta), Q = mix(A, B, tb), p = mix(P, Q, e);
  vec2 d = (Q.xy / Q.w - P.xy / P.w) * size; float l = length(d); d = l > 1e-4 ? d / l : vec2(1., 0.); vec2 off = (vec2(-d.y, d.x) * s + d * (e * 2. - 1.) * (wide < 4. ? .4 : 0.)) * wide; p.xy += off / size * p.w; gl_Position = p; q = vec2(mix(a.z, b.z, mix(ta, tb, e)), s); seen = smoothstep(9., 3., tall / p.w); }`;
const LINE_F = READ + `in vec2 q; in float seen; uniform float pos, have, soft; out vec4 o;
void main() { float u = fract(pos - q.x + 2.), lev; vec4 m; tapeAt(u, m, lev); lev *= have; float whole = mix(1., (m.r + m.g) * .5, have), e = abs(q.y); vec3 c = mix(vec3(.22, .27, .34), mix(vec3(.62, .27, .10), vec3(1.25, .74, .28), lev), smoothstep(.02, .6, whole)) * (.75 + .9 * lev * whole); float a = soft > .5 ? exp(-e * e * 5.) * smoothstep(1., .7, e) * .22 * (.5 + 1.3 * lev) : smoothstep(1., .45, e); o = vec4(c * a * seen, a * seen * (1. - soft)); }`;
const RING_V = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 uv; uniform mat4 vp, model, lvp; out float rad; out float ang; out vec3 at;
void main() { rad = length(p.xz); ang = atan(p.z, p.x); vec4 w = model * vec4(p, 1.); at = w.xyz; gl_Position = vp * w; }`;
const RING_F = `in float rad; in float ang; in vec3 at; uniform vec3 col; uniform float glow; uniform float broken; uniform int style; out vec4 o;
void main() {
  if (broken > .5) {
    // Thin broken brass floor inlay catching existing warm studio light (8 arc segments, no neon bloom)
    float band = smoothstep(1.032, 1.006, rad) * smoothstep(.948, .974, rad);
    float seg = smoothstep(.18, .25, fract(ang * 1.2732395 + .5)) * smoothstep(.96, .89, fract(ang * 1.2732395 + .5));
    float sheen = .52 + .48 * pow(max(0., cos(ang - .85)), 2.);
    float a = band * seg * clamp(glow * 1.35, 0., .86);
    if (a < .01) discard;
    if (style >= 3) {
      vec3 stroke = mix(vec3(1., .93, .64), vec3(.05, .04, .14), step(.6, band));
      o = vec4(stroke, band * seg * min(1., glow * 2.7));
      return;
    }
    o = vec4(col * sheen, a);
    return;
  }
  float ring = smoothstep(1.04, 1.00, rad) * smoothstep(.94, .98, rad);
  o = vec4(col * glow * ring, ring * clamp(glow * 2., 0., .45));
}`;
// subtle room darkening behind an open 3D plate or flight case (zero cost when closed)
// the drawn looks' last touch: a line where one thing ends before another, or a face turns. Depth lies flat over a flat face, so what is
// left when a point is held against its neighbors is an edge.
const INK_F = `in vec2 e; uniform bool still; uniform float dot_; uniform sampler2D seen, deep; uniform vec2 px; uniform float wide; uniform int style; out vec4 o;
float d(vec2 q) { return texture(deep, q).r; }
float edge(vec2 q, float w) { vec2 x = vec2(px.x * w, 0.), y = vec2(0., px.y * w); float c = d(q), far = 1. - c + 1e-7;
  float bend = max(abs(d(q + x) + d(q - x) - 2. * c), abs(d(q + y) + d(q - y) - 2. * c)) / far; return smoothstep(.006, .022, bend); }
void main() { vec2 q = e * .5 + .5;
  vec4 face = texture(seen, q);
  if (face.a < .5) { o = vec4(face.rgb, 1.); return; }
  vec3 c = face.rgb; float ink = edge(q, wide);
  if (style == 5) { // (an engraver's lines: the darker, the wider, and crossed where it is darkest; over them faded tints, on old paper)
    vec2 p = gl_FragCoord.xy / dot_; float l = dot(c, vec3(.30, .59, .11)), sway = sin(p.x * .021) * 1.6 + sin(p.y * .017) * 1.3, w = 1. / dot_;
    float a = abs(fract((p.x * .55 + p.y * .84 + sway) / 3.6) - .5) * 2., b = abs(fract((p.x * .86 - p.y * .50 - sway) / 3.6) - .5) * 2., k = .30 + .35 * w;
    float dark = max(smoothstep(-k, k, a - .08 - 1.18 * l), smoothstep(-k, k, b - .42 - 1.45 * l)) * smoothstep(1.02, .86, l);
    if (still) dark = (1. - l) * .7;
    vec3 tint = clamp(c / max(l, .08), .55, 1.6), paper = vec3(.930, .872, .745) - .035 * (fract(sin(dot(floor(p * 1.7), vec2(12.99, 78.23))) * 43758.5) - .5);
    vec2 m = min(q, 1. - q) / px / dot_; paper *= mix(.84, 1., smoothstep(0., 260., min(m.x, m.y)));
    c = paper * mix(vec3(1.), tint, .42) * mix(.80, 1., l); o = vec4(mix(c, vec3(.17, .105, .065), max(dark * .86, ink * .94)), 1.); return; }
  vec3 line = style == 3 ? vec3(.10, .06, .22) : style == 4 ? vec3(.10, .11, .16) : style == 2 ? vec3(.07, .05, .09) : c * .55;
  o = vec4(mix(c, line, ink * (style == 1 ? .6 : .92)), 1.); }`;
const DIM_V = `out vec2 e; void main() { e = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(e, 0., 1.); }`;
const DIM_F = `in vec2 e; uniform float dim; out vec4 o; void main() { float r = clamp(dot(e, e), 0., 2.); o = vec4(0.025, 0.024, 0.028, clamp(dim * (0.28 + 0.16 * r), 0., 0.56)); }`;

const isPhone = () => {
  try {
    if (typeof root.matchMedia === 'function' && root.matchMedia('(pointer: coarse)').matches) return true;
  } catch { /* ignore */ }
  const nav = root.navigator;
  const dm = nav && 'deviceMemory' in nav ? nav.deviceMemory : undefined;
  return typeof dm === 'number' && dm < 4;
};
/** @param {boolean} phone */
const dprCapFor = phone => (phone ? 2 : 3);
/** @param {boolean} phone */
const shadowSizeFor = phone => (phone ? 1024 : 2048);
/** @param {readonly RoomDrawRow[] | null | undefined} list @param {{ slot?: number | null } | null | undefined} q @param {number | null} [targetSlot] */
function cutawaySolids(list, q, targetSlot = null) {
  if (!q || !list?.length) return [];
  const slot = q.slot ?? targetSlot;
  /** @param {RoomDrawRow} row */
  const metaOf = row => {
    const v = row[6];
    if (!v || typeof v !== 'object') return null;
    return {
      one: 'one' in v && typeof v.one === 'number' ? v.one : undefined,
      kind: 'kind' in v && typeof v.kind === 'string' ? v.kind : undefined,
    };
  };
  if (slot != null && slot >= 0) {
    const exact = list.filter(row => { const m = metaOf(row); return m?.one === slot && m?.kind === 'piano'; });
    if (exact.length) return exact;
    const bySlot = list.filter(row => { const m = metaOf(row); return m?.one === slot && m?.kind !== 'room-player'; });
    if (bySlot.length) return bySlot;
  }
  const pianos = list.filter(row => metaOf(row)?.kind === 'piano');
  if (pianos.length) return pianos;
  return list;
}

function make(canvas) {
  // (its edges are smoothed by drawing it larger than it is shown, not by the canvas: with this many small triangles that took ten
  // times as long, 20 ms a frame for 2, measured in Chrome on an M-series Mac)
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
  Batch.count(gl);
  /** @type {{set(rows: RoomDrawRow[], clear: (material: number) => boolean): void, end(): void}} */
  let hudBatch;
  let batch, cutawayBatch = null; const mesh = m => batch.mesh(m);
  const program = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, HEAD + s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } gl.linkProgram(p); const at = {}; return { p, u: n => (n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n))) }; };
  const phone = isPhone(), SIZE = shadowSizeFor(phone), DPR_CAP = dprCapFor(phone);
  /** @type {WebGLTexture | null} */
  let shadeTex = null;
  /** @type {WebGLFramebuffer | null} */
  let shadeFb = null;
  let P, meshes, headMeshes, tapeVao, tapeBuf, tapeN = 0, lineVao, lineBuf, lineN = 0, mapTex, closeTex, spotVao, spotBuf, none, spotMade = 0, seen, footVao, footBuf, dimVao;
  const drawn = m => { const vao = gl.createVertexArray(), b = gl.createBuffer(), e = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.i), gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, n: m.i.length, drop() { gl.deleteVertexArray(vao); gl.deleteBuffer(b); gl.deleteBuffer(e); } }; };
  const texture = (w, h, fmt, type, inner, data, wrap, filter = gl.LINEAR) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, fmt, type, data); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  const BINS = 1024, whole = new Uint8Array(BINS * 8);
  /** @type {TapeRoomInternalState & { focusId: string, focusSel: string, locked: boolean, windowTarget: number | null, fades: Map<string, { who: number, alpha: number }>, hideList: Float32Array, hideN: number }} */
  const S = { focusId: '', focusSel: '', locked: false, windowTarget: null, fades: new Map(), hideList: new Float32Array(16), hideN: 0, table: null, path: null, now: null, at: 0, pos: 0, have: 0, sel: '', over: '', pads: [0, 0, 0, 0], straight: 0, view: { x: 0, y: 0, h: 0, d: 200, yaw: 0, pitch: 0.36 }, goal: null, follow: true, held: false, close: [0, 0, 0], slice: 0, turnAsk: 0, w: 0, h: 0, vp: null, eye: [0, 0, 0], spots: [], dust: [], lamp: [0, 0, 0, 0], turns: [], swings: [], still: false, tapeKey: '', sides: {}, moves: null, moved: null, movedAt: 0, movedIn: 50, hidden: new Set() };
  const barks = {}, logs = new Map(), pictures = new Set();
  /** a canvas as a picture that lies on a solid thing (material PRINT, solids[5]): { tex (null when the room was made anew: ask again), again(canvas), drop() } */
  const picture = c => {
    const q = { tex: gl.createTexture(), again(from) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, q.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, from); gl.generateMipmap(gl.TEXTURE_2D); }, drop() { gl.deleteTexture(q.tex); q.tex = null; pictures.delete(q); } };
    q.again(c); const fine = gl.getExtension('EXT_texture_filter_anisotropic'); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    if (fine) gl.texParameteri(gl.TEXTURE_2D, fine.TEXTURE_MAX_ANISOTROPY_EXT, 8); pictures.add(q); return q;
  };
  const endBatches = () => { batch?.end(); hudBatch?.end(); };
  const makeShadow = () => {
    if (shadeTex && shadeFb) return;
    shadeTex = texture(SIZE, SIZE, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.DEPTH_COMPONENT24, null, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    shadeFb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadeFb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadeTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  const dropShadow = () => {
    if (shadeFb) { gl.deleteFramebuffer(shadeFb); shadeFb = null; }
    if (shadeTex) { gl.deleteTexture(shadeTex); shadeTex = null; }
  };
  const dropCutaway = () => {
    if (cutawayBatch) { cutawayBatch.end(); cutawayBatch = null; }
  };
  const build = () => {
    dropCutaway(); dropShadow(); root.S88RoomOptics?.release(gl); endBatches(); batch = Batch.make(gl); hudBatch = Batch.make(gl); const was = S.studio; S.studio = Studio.make(gl); if (was) S.studio.level = was.level;
    P = { solid: program(SOLID_V, SOLID_F), tape: program(TAPE_V, TAPE_F), under: program(TAPE_V, DEPTH_F), depth: program(DEPTH_V, DEPTH_F), spot: program(SPOT_V, SPOT_F), line: program(LINE_V, LINE_F), ring: program(RING_V, RING_F), foot: program(FOOT_V, FOOT_F), dim: program(DIM_V, DIM_F), ink: program(DIM_V, INK_F) };
    dimVao = gl.createVertexArray();
    const arc = Array.from({ length: 25 }, (_, i) => { const a = Math.PI * i / 24; return [Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0]; });
    const ball = Array.from({ length: 21 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 20; return [Math.max(0.0005, Math.cos(a)), Math.sin(a)]; });
    const lump = (() => { const m = lathe([[0.001, 0.8], [1, 0.8], [1, 9.4], [0.92, 9.6], [0.001, 9.6]], 96); for (let i = 0; i < m.v.length; i += 8) { const a = Math.atan2(m.v[i + 2], m.v[i]), r = Math.hypot(m.v[i], m.v[i + 2]), h = r > 0.5 ? 0.86 + 0.11 * Math.exp(-Math.pow(a / 0.35, 2)) : 1; m.v[i] *= h; m.v[i + 2] *= h; } return m; })();
    const coil = tube(Array.from({ length: 90 }, (_, i) => { const a = i / 89 * TAU * 7; return [i / 89, Math.cos(a) * 0.55, Math.sin(a) * 0.55 + 1e-3]; }), 0.1, 6);
    const spill = () => { const m = lathe([[1, 0.015], [0.985, 0.06], [0.95, 0.10], [0.85, 0.125], [0.001, 0.13]], 96); for (let i = 0; i < m.v.length; i += 8) { const a = Math.atan2(m.v[i + 2], m.v[i]), h = 0.86 + 0.09 * Math.sin(a * 2 + 1) + 0.06 * Math.sin(a * 3 + 2.2) + 0.03 * Math.sin(a * 7); m.v[i] *= h; m.v[i + 2] *= h; } return m; };
    meshes = { ball: mesh(lathe(ball, 40)), cam: mesh(lump), wheel: mesh(lathe([[0.001, 1.4], [0.96, 1.4], [1, 1.5], [1, 9.1], [0.96, 9.2], [0.001, 9.2]])), bar: mesh(box(1, 1, 1, 0.06)), coil: mesh(coil), pin: mesh(lathe([[0.5, 0], [0.5, 10.6], [0.4, 10.8], [0.001, 10.8]], 24)), puddle: mesh(spill()), floor: mesh({ v: [-1, 0, -1, 0, 1, 0, 0, 0, 1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1], i: [0, 2, 1, 1, 2, 3] }),
      post: mesh(lathe([[0, 10], [0.80, 10], [0.93, 9.8], [0.93, 9.1], [1, 9], [1, 8.4], [0.97, 8.3], [0.97, 2.4], [1.12, 2.2], [1.12, 1.6], [1.3, 1.5], [1.34, 0]].reverse().map(([r, y]) => [r, y]))), hub: mesh(lathe([[0.001, 10.02], [0.3, 10.02], [0.3, 10.5], [0.16, 10.7], [0.001, 10.7]])), slot: mesh(box(1.3, 0.12, 0.16, 0.02)),
      body: mesh(box(3.5, 6.6, 2.8, 0.42)), nose: mesh(box(1.7, 6.0, 1.3, 0.3)), gap: mesh(box(0.09, 5.2, 0.05, 0.01)), foot: mesh(lathe([[1.7, 0], [1.7, 0.45], [1.45, 0.65], [0.5, 0.7], [0.42, 0.8], [0.42, 2.2]])), lamp: mesh(lathe([[0.62, 0], [0.62, 0.2], [0.44, 0.46], [0.001, 0.55]], 24)),
      magnet: mesh(tube([[-1.5, -2.4, 0], [-1.5, -1.6, 0], [-1.5, -0.8, 0], ...arc.reverse(), [1.5, -0.8, 0], [1.5, -1.6, 0], [1.5, -2.4, 0]], 0.62)), string: mesh(tube([[0, 0, 0], [0, 1, 0]], 1, 6)), ring: drawn(lathe([[0.001, 0.025], [0.55, 0.025], [0.92, 0.025], [1.0, 0.025], [1.18, 0.025]], 64)) };
    headMeshes = Object.fromEntries(Object.entries(root.S88TapeHeads.shapes()).map(([n, m]) => [n, mesh(m)]));
    logs.clear();
    seen = Made.picture(gl, program, LIT); tapeVao = gl.createVertexArray(); tapeBuf = gl.createBuffer(); gl.bindVertexArray(tapeVao); gl.bindBuffer(gl.ARRAY_BUFFER, tapeBuf); [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 1, 32]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, o); });
    lineVao = gl.createVertexArray(); lineBuf = gl.createBuffer(); gl.bindVertexArray(lineVao); gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf); [[0, 0], [1, 16]].forEach(([i, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(i, 1); });
    mapTex = texture(BINS, 2, gl.RGBA, gl.UNSIGNED_BYTE, gl.RGBA8, whole, gl.REPEAT); closeTex = texture(BINS / 2, 2, gl.RGBA, gl.UNSIGNED_BYTE, gl.RGBA8, null, gl.CLAMP_TO_EDGE); S.close = [0, 0, 0]; none = texture(1, 1, gl.RED, gl.UNSIGNED_BYTE, gl.R8, new Uint8Array([128]), gl.REPEAT);
    makeShadow();
    spotVao = gl.createVertexArray(); spotBuf = gl.createBuffer(); gl.bindVertexArray(spotVao); gl.bindBuffer(gl.ARRAY_BUFFER, spotBuf); [[0, 0], [1, 16]].forEach(([i, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null); spotMade = 0;
    footVao = gl.createVertexArray(); const corner = gl.createBuffer(); footBuf = gl.createBuffer(); gl.bindVertexArray(footVao); gl.bindBuffer(gl.ARRAY_BUFFER, corner); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, footBuf); [[1, 0], [2, 16]].forEach(([i, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);
    for (const k of Object.keys(barks)) barks[k].tex = null; for (const q of pictures) q.tex = null; S.tapeKey = '';
  };
  build();
  const dropTransient = () => { dropEasel(); dropShadow(); dropCutaway(); root.S88RoomOptics?.release(gl); };
  /** @type {Set<() => void>} */
  const renewedFns = new Set();
  const onVisibility = () => { if (typeof document !== 'undefined' && document.hidden) dropTransient(); };
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') document.addEventListener('visibilitychange', onVisibility);
  const lost = (/** @type {Event} */ e) => {
    e.preventDefault();
    solids.length = 0;
    dropTransient();
    endBatches();
    S.guests?.lost?.();
  };
  const back = () => { easel = null; build(); S.renewed?.(); }; canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back);
  const barkOf = kind => { const b = barks[kind] || (barks[kind] = { bands: [Array.from({ length: 256 }, (_, i) => noise(i / 256 * 14, kind.length, 14)), Array.from({ length: 256 }, (_, i) => noise(i / 256 * 14, kind.length + 5, 14))], gen: 0 }); if (!b.relief) b.relief = relief(kind, b.bands); if (!b.tex) { const R = b.relief; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); b.tex = texture(R.W, R.H, gl.RED, gl.UNSIGNED_BYTE, gl.R8, Uint8Array.from(R.out, v => v * 255), gl.REPEAT); } return b; };
  const logOf = t => { const b = barkOf(t.kind), r = Path.radius(t), key = t.kind + r.toFixed(1) + '.' + b.gen; let m = logs.get(key); if (!m) { if (logs.size > 14) { for (const x of logs.values()) x.drop(); logs.clear(); } m = mesh(log(r, t.kind, b.relief)); logs.set(key, m); } return m; };

  /** how each thing that hangs holds the tape: the round its two free lengths go off from (c its middle, out from there to the
   *  tape, along the way it runs, half the bend), and whether the tape lies flat over it or stands on its edge */
  const hangsOf = path => {
    const P_ = path.parts, n = P_.length, out = {}, dir = (q, end) => { const l = q.len, z = q.z1 - q.z0 + (end ? 4 : -4) * (q.sag || 0), x = q.x1 - q.x0, y = q.y1 - q.y0; return unit([x, z, y].map(e => e / l)); };
    P_.forEach((q, i) => {
      if (!q.hang) return; let a = i, b = i; do a = (a + n - 1) % n; while (P_[a].hang || !(P_[a].len > 0)); do b = (b + 1) % n; while (P_[b].hang || !(P_[b].len > 0)); if (P_[a].arc || P_[b].arc) return;
      const t = S.table.things[q.k], t0 = dir(P_[a], true), t1 = dir(P_[b], false), cosb = clamp(dot(t0, t1), -1, 1), half = Math.max(0.004, Math.min(1.38, Math.acos(cosb) / 2)), under = t.kind === 'WEIGHT', bend = sub(t0, t1); let m = Math.hypot(...bend) > 0.01 ? unit(bend) : [0, under ? -1 : 1, 0], mid = [t0[0] + t1[0], t0[1] + t1[1], t0[2] + t1[2]]; mid = Math.hypot(...mid) > 0.05 ? unit(mid) : unit(cross(m, [0, 1, 0]).map(e => e + 1e-6)); m = unit(sub(m, mid.map(e => e * dot(m, mid))));
      const turned = Math.abs(Math.atan2(t0[0] * t1[2] - t0[2] * t1[0], t0[0] * t1[0] + t0[2] * t1[2])), climbs = Math.abs(Math.asin(clamp(t1[1], -1, 1)) - Math.asin(clamp(t0[1], -1, 1))), flat = t.kind !== 'PULLEY' || climbs >= turned * Math.max(0.2, Math.hypot(mid[0], mid[2])), size = t.kind === 'HOOK' ? 0.95 : Path.radius(t), r = Math.min(size, 0.4 * Math.min(P_[a].len, P_[b].len) / Math.tan(half));
      const c = [q.cx + 0, q.z0, q.cy].map((e, j) => e - m[j] * r / Math.cos(half)), h = { k: q.k, c, m, mid, half, r, flat, size, off: q.k }; out[q.k] = h; P_[a].h1 = h; P_[b].h0 = h;
    });
    return out;
  };
  /** the tape at f of a free length: where its middle is, which way it runs, across it (W) and out from its oxide (N) */
  const airAt = (q, f) => {
    const L = q.len, x = q.x1 - q.x0, y = q.y1 - q.y0, sag = q.sag || 0, twist = Math.min(30, L * 0.45); let p = [q.x0 + x * f, q.z0 + (q.z1 - q.z0) * f - 4 * sag * f * (1 - f), q.y0 + y * f], T = unit([x / L, (q.z1 - q.z0 - 4 * sag * (1 - 2 * f)) / L, y / L]), h = null, e = 0;
    for (const [g, d, s] of [[q.h0, f * L, 1], [q.h1, (1 - f) * L, -1]]) { if (!g) continue; const edge = g.r * Math.tan(g.half); if (d < edge) { const a = g.half * d / edge, c = Math.cos(a), n = Math.sin(a) * s; p = g.c.map((v, j) => v + g.r * (g.m[j] * c + g.mid[j] * n)); T = g.mid.map((v, j) => v * c - g.m[j] * n); } if (g.flat && d < twist) { h = g; const k = clamp((d - edge) / Math.max(1, twist - edge), 0, 1); e = 1 - k * k * (3 - 2 * k); } }
    const l = Math.hypot(T[0], T[2]) || 1e-6, U = l > 1e-3 ? [T[0] / l, T[2] / l] : [x / (Math.hypot(x, y) || 1), y / (Math.hypot(x, y) || 1)]; let W = unit([-U[0] * T[1], l, -U[1] * T[1]]);
    if (h) { const o = unit(sub(h.m, T.map(v => v * dot(h.m, T)))), F = cross(T, o), a = Math.atan2(dot(cross(W, F), T), dot(W, F)) * e, V = cross(T, W); W = W.map((v, j) => v * Math.cos(a) + V[j] * Math.sin(a)); }
    return { p, T, W, N: cross(W, T) };
  };
  /** the tape's own shape, made again when what it goes round has moved */
  const string = () => {
    if (!S.table.things.length) { if (S.tapeKey !== 'none') { S.tapeKey = 'none'; S.sides = {}; S.hangs = {}; S.path = { parts: [], rubs: [], length: 1 }; tapeN = lineN = 0; } return; } // (no tape on this table)
    const key = S.table.things.filter(t => MOVES[t.kind]).map(t => t.kind + (Path.wraps(t) || t.kind === 'MARBLE' ? '' : t.at)).join() + JSON.stringify(S.table.things.filter(Path.wraps).map(t => [t.at, t.x, t.y, t.z, t.r, t.side, t.kind])) + S.table.way + S.table.start + Path.pull(S.table.things); if (key === S.tapeKey) return; S.tapeKey = key; S.sides = {}; S.path = Path.solve(S.table); S.hangs = hangsOf(S.path);
    const v = [], line = [], len = S.path.length; let e0 = 0; const at = S.table.things.filter(t => MOVES[t.kind] && t.kind !== 'MARBLE').map(t => t.at * len), ball = S.table.things.some(t => t.kind === 'MARBLE');
    const loose = q => (ball && q.len < 600) || at.some(a => [a, a + len, a - len].some(x => x > q.from - 160 && x < q.from + q.len + 160)); // (where it can bend, it is cut finely)
    /** and up in the air: from its edge to flat and back, round what it goes over */
    const free = q => {
      const L = q.len, out = new Set([0, L]); for (let e = 0; e < Math.min(36, L / 2); e += e < 8 ? 0.5 : 1.5) { if (q.h0) out.add(e); if (q.h1) out.add(L - e); } const step = Math.max(4, L / 40); for (let e = step; e < L - step / 2; e += step) out.add(e);
      let was = null; for (const e of [...out].sort((a, b) => a - b)) { const g = airAt(q, e / L), d = q.from + e; for (const k of [-0.5, 0.5]) v.push(g.p[0] + g.W[0] * k * TALL, g.p[1] + g.W[1] * k * TALL, g.p[2] + g.W[2] * k * TALL, ...g.N, d / len, k + 0.5, d - e0); if (was) line.push(was.p[0], was.p[2], was.s, was.p[1], g.p[0], g.p[2], d / len, g.p[1]); was = { p: g.p, s: d / len }; }
    };
    const cut = (d, f, part) => { const p = Path.point({ parts: [part], length: part.len || 1e-9 }, Math.min(f, 1 - 1e-12)); if (d - e0 > LONG) { for (const y of [0, 1]) v.push(p.x, p.z - Path.MID + LOW + y * TALL, p.y, p.uy, 0, -p.ux, d / len, y, d - e0); e0 = Math.floor(d / LONG) * LONG; } for (const y of [0, 1]) v.push(p.x, p.z - Path.MID + LOW + y * TALL, p.y, p.uy, 0, -p.ux, d / len, y, d - e0); return p; };
    for (const q of S.path.parts) { if (!(q.len > 0)) continue; if (q.h0 || q.h1) { free(q); continue; } const part = { ...q, from: 0 }, n = q.arc ? Math.max(2, Math.ceil(Math.abs(q.turn) / 0.06)) : Math.max(1, Math.ceil(q.len / (loose(q) ? 1.1 : 1500))); let was = null; for (let i = 0; i <= n; ++i) { const p = cut(q.from + q.len * i / n, i / n, part); if (!q.arc ? i === n : i && (i % 4 === 0 || i === n)) line.push(was.x, was.y, was.s, was.z, p.x, p.y, (q.from + q.len * i / n) / len, p.z); if (q.arc ? i % 4 === 0 : i === 0) was = { x: p.x, y: p.y, z: p.z, s: (q.from + q.len * i / n) / len }; } }
    gl.bindBuffer(gl.ARRAY_BUFFER, tapeBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW); tapeN = v.length / 9;
    gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(line), gl.DYNAMIC_DRAW); lineN = line.length / 8;
  };
  /** where head k stands: its place on the tape, and which way it faces (from outside the loop) */
  const headAt = k => { const h = S.table.heads[k], p = Path.point(S.path, h.at), away = h.kind === 'OFF' ? 5.5 : 0; return { p, nx: p.uy, ny: -p.ux, x: p.x + p.uy * (2.0 + away), y: p.y - p.ux * (2.0 + away), a: Math.atan2(p.uy, p.ux), up: p.z - Path.MID, climb: Math.abs(p.climb || 0) > 0.002 ? p.climb : 0 }; };
  /** where a head stands as a frame: at the tape's height, and leaning as it climbs */
  const headFrame = (q, x, y) => { const b = place(x, LOW + TALL / 2 + q.up, y, q.a); if (!q.climb) return b; const c = Math.cos(q.climb), s = Math.sin(q.climb); return mul(b, new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])); };
  const magnetAt = k => { const t = S.table.things[k], p = Path.point(S.path, t.at), w = Math.sin(TAU * (S.swings[k] || 0)) * (t.swing ?? 3) * 1.25; return { p, x: p.x + p.uy * w, z: p.y - p.ux * w, y: p.z - Path.MID + LOW + TALL + 3 + (t.dist ?? 1.5) * 1.1 + w * w * 0.012, w, a: Math.atan2(p.uy, p.ux) }; };

  // what moves the tape, as the engine last said it, gone between its last two words (it speaks some twenty times a second)
  const live = k => { const a = S.moved, b = S.moves, i = 4 * k; if (!b || b[i] === undefined) return [0, 0, 0, 0]; if (!a || a[i] === undefined) return b.slice(i, i + 4); const f = clamp((performance.now() - S.movedAt) / S.movedIn, 0, 1.15); return [0, 1, 2, 3].map(j => { const e = b[i + j] - a[i + j]; return j === 2 && e < -0.5 ? fract(a[i + j] + (e + 1) * f) : j === 3 && e < 0 && S.table.things[k].kind !== 'MARBLE' ? b[i + j] : a[i + j] + e * f; }); };
  const worksOf = k => { const w = S.now && S.now.works; return w && w.length >= k * 4 + 4 ? { caked: [w[k * 4], w[k * 4 + 1]], off: w[k * 4 + 2], valve: w[k * 4 + 3] } : {}; };
  const playing = () => S.now && S.now.state === 'PLAY';
  const ballAt = k => { const t = S.table.things[k], q = playing() ? live(k) : [0, 0]; return q[0] || q[1] ? { x: q[0] + (S.table.ox || 0), y: q[1] + (S.table.oy || 0) } : { x: t.x, y: t.y }; };
  /** where the tape is slack, pushed aside, or on or back, for its shape and for what is seen on it */
  const bend = dt => {
    const T = S.table, L = S.path.length, bows = [], pokes = [], srcs = [], on = playing(), runs = S.path.parts.filter(q => !q.arc); S.bows = new Float32Array(32); S.pokes = new Float32Array(32); S.srcs = new Float32Array(36); S.sways = new Float32Array(72); S.spin = S.spin || {}; S.was = S.was || {};
    const before = at => { let best = null; for (const q of runs) { const a = q.from / L, b = (q.from + q.len) / L, gap = at >= a && at <= b ? 0 : fract(at - b); if (!best || gap < best.gap) best = { a, b: gap === 0 ? at : b, gap }; } return best; }, after = at => { let best = null; for (const q of runs) { const a = q.from / L, b = (q.from + q.len) / L, gap = fract(a - at); if (!best || gap < best.gap) best = { a, b, gap }; } return best; };
    T.things.forEach((t, k) => {
      if (!MOVES[t.kind]) return;
      if (t.kind === 'MARBLE') {
        const m = ballAt(k), r = Path.radius(t), w = S.was[k]; if (w && (w.x !== m.x || w.y !== m.y)) { const dx = m.x - w.x, dy = m.y - w.y, l = Math.hypot(dx, dy); if (l < 20 && l > 1e-6) { const a = l / r, x = dy / l, z = -dx / l, c = Math.cos(a), s = Math.sin(a), u = 1 - c; S.spin[k] = mul(new Float32Array([x * x * u + c, z * s, x * z * u, 0, -z * s, c, x * s, 0, x * z * u, -x * s, z * z * u + c, 0, 0, 0, 0, 1]), S.spin[k] || place(0, 0, 0)); } } S.was[k] = m;
        const kept = S.sides[k] || (S.sides[k] = {}); // (which side of each run it was on when it last stood clear: pushed deep, its middle can pass the tape's own line)
        runs.forEach((q, i) => { const ux = (q.x1 - q.x0) / q.len, uy = (q.y1 - q.y0) / q.len, f = (m.x - q.x0) * ux + (m.y - q.y0) * uy, off = (m.x - q.x0) * uy - (m.y - q.y0) * ux; if (f <= 0 || f >= q.len || Math.abs(off) >= r + 0.12 || !kept[i]) { kept[i] = off > 0 ? 1 : -1; if (!(f > 0 && f < q.len && Math.abs(off) < r + 0.12)) return; } pokes.push(q.from / L, (q.from + f) / L, (q.from + q.len) / L, kept[i] * off - r - 0.12 > 0 ? 0 : kept[i] * (kept[i] * off - r - 0.12)); });
        return;
      }
      if (!on) return; const [d, a] = live(k); srcs.push(t.at, d, a); const out = t.kind === 'ARM' ? clamp(a * 0.55, -2.4, 2.4) : t.kind === 'CAM' ? a * 0.32 : 0, b = before(t.at);
      if (out) { const e = after(t.at), sd = t.side < 0 ? -1 : 1; if (b.a < t.at && e.b > t.at) pokes.push(b.a, t.at, e.b, out * sd); }
      if (d < -0.12 && b) bows.push(b.a, b.b, -d - 0.1, 0);
    });
    if (on && S.now.knocks) for (let i = 0; i + 2 < S.now.knocks.length; i += 3) if (S.now.knocks[i]) srcs.push(S.now.knocks[i], S.now.knocks[i + 1], S.now.knocks[i + 2]);
    if (on && S.now.rubs) S.path.rubs.forEach((r, i) => { const d = S.now.rubs[i]; if (d) srcs.push(r.at, d * 2, 0, r.on, d * 2, 0); });
    if (on && S.now.sways) S.path.parts.forEach(q => { const no = q.hung > 0 ? q.hung : q.low; if (no) S.sways.set([q.from / L, (q.from + q.len) / L, S.now.sways[no - 1] || 0], (no - 1) * 3); });
    S.bows.set(bows.slice(0, 32)); S.pokes.set(pokes.slice(0, 32)); S.srcs.set(srcs.slice(0, 36));
  };

  /** what hangs: a rod from the ceiling's rails (or from a bar across two of them), and on it a hook or a wheel. A weight has none */
  const kits = {}, kit = (key, parts) => kits[key] || (kits[key] = parts().map(m => ({ mesh: mesh(m), mat: m.mat, col: m.col, at: m.at, turns: m.turns })));
  const spun = (a, z) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array(z ? [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] : [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1]); };
  const hanger = (t, k, X, Z, small) => {
    const h = S.hangs[k], z = Path.height(t), r = Path.radius(t), top = Studio.RAILS, w = t.kind === 'WEIGHT', c = h ? h.c.slice() : [t.x, z - (t.kind === 'HOOK' ? 0.95 : w ? -r : r), t.y], a = h ? Math.atan2(h.mid[2], h.mid[0]) : 0; if (w && playing()) c[1] -= clamp((live(k)[1] || 0) * 0.5, -3, 3); if (small(t.x, t.y, 24, z) && small(t.x, t.y, 24, (z + top) / 2) && small(t.x, t.y, 24, top)) return;
    const at = (list, y, skip = 0) => { const M = place(c[0] - X, y, c[2] - Z, a); list.forEach((p, i) => { if (i < skip) return; solids.push([p.mesh, p.turns ? mul(M, mul(place(...p.at), spun((S.roll || 0) * S.path.length / r * (w ? -1 : 1) * -1, p.turns === 'z'))) : M, p.mat, p.col, 0]); }); }, H = Studio.hangers, key = r.toFixed(1);
    if (w) { at(kit('w' + key, () => H.weight(r)), c[1]); return; }
    const flat = !h || h.flat, up = t.kind === 'HOOK' ? c[1] + 9.95 : flat ? c[1] + r + 6 : c[1] + 5.2; if (t.kind === 'HOOK') at(kit('hook', () => H.hook()), up, 2); else if (flat) at(kit('p' + key, () => H.pulley(r, r + 6)), up, 2); else at(kit('u' + key, () => H.wallPulley(r, 0).slice(1)), c[1]);
    const from = up - (t.kind === 'HOOK' || flat ? 2.2 : 0), rail = Math.round((c[2] - 30) / 60) * 60 + 30, off = c[2] - rail, hang = Math.abs(off) > 2.5 ? top - 3.4 : top; solids.push([meshes.string, place(c[0] - X, from, c[2] - Z, 0, 0.4, Math.max(0.1, hang - 1 - from), 0.4), 3, [0.055, 0.057, 0.064], 0]);
    if (Math.abs(off) > 2.5) { const o = rail + (off > 0 ? 60 : -60); solids.push([meshes.bar, place(c[0] - X, top - 3.6, (rail + o) / 2 - Z, 0, 2.2, 1.6, 64), 3, [0.055, 0.057, 0.064], 0]); for (const e of [rail, o]) solids.push([meshes.bar, place(c[0] - X, top - 1.4, e - Z, 0, 4, 3.4, 5), 1, [1, 1, 1], 0]); }
    else at(kit('t', () => H.hook().slice(0, 2)), top);
  };
  const solids = []; // what is drawn this frame: [mesh, model, material, colour, glow, texture]
  const gather = () => {
    solids.length = 0; const T = S.table, len = S.path.length, X = S.view.x, Z = S.view.y, small = (x, y, r, up = 5) => { if (S.guests?.optics) return false; const [a, b, w] = screen([x, up, y]); if (w < 0.5) return Math.hypot(x - X, y - Z) > S.view.d + 40; const p = S.unit / w * r; return p < 1 || a < -p * 4 - 60 || b < -p * 6 - 60 || a > S.w + p * 4 + 60 || b > S.h + p * 6 + 60; };
    T.things.forEach((t, k) => {
      if (Path.hangs(t)) { hanger(t, k, X, Z, small); return; } if (Path.wraps(t) && small(t.x, t.y, Path.radius(t), Path.height(t))) return;
      if (t.kind === 'POST') { const H = Path.height(t) - Path.MID, r = Path.radius(t), a = -(t.side < 0 ? -1 : 1) * 0 + (t.side < 0 ? -1 : 1) * S.roll * len / r; solids.push([meshes.post, place(t.x - X, H, t.y - Z, a, r, 1, r), 1, [1, 1, 1], 0], ...(H > 0.2 ? [[meshes.pin, place(t.x - X, 0, t.y - Z, 0, r * 1.5, (H + 0.2) / 10.8, r * 1.5), 1, [1, 1, 1], 0], [meshes.foot, place(t.x - X, 0, t.y - Z, 0, r * 1.2, 0.8, r * 1.2), 3, [0.05, 0.05, 0.055], 0]] : []), [meshes.hub, place(t.x - X, H, t.y - Z, a, 1.6, 1, 1.6), 3, [0.05, 0.05, 0.055], 0], [meshes.slot, place(t.x - X, 10.72 + H, t.y - Z, a, 0.5, 1, 1), 1, [1, 1, 1], 0]); for (let i = 0; i < 3; ++i) { const q = a + i * TAU / 3; solids.push([meshes.slot, place(t.x - X + Math.cos(q) * r * 0.6, 10.02 + H, t.y - Z + Math.sin(q) * r * 0.6, q, r * 0.38, 1, 1.4), 3, [0.02, 0.02, 0.02], 0]); } }
      else if (t.kind === 'MAGNET') { const m = magnetAt(k); if (small(m.x, m.z, 3)) return; const top = 60 + m.p.z - Path.MID, dx = m.p.x - m.x, dz = m.p.y - m.z, H = top - m.y - 1.9, L = Math.hypot(dx, dz, H), M = new Float32Array([0.05, 0, 0, 0, dx / L * L, H, dz / L * L, 0, 0, 0, 0.05, 0, m.x - X, m.y + 1.9, m.z - Z, 1]); solids.push([meshes.magnet, place(m.x - X, m.y, m.z - Z, m.a), 7, [1, 1, 1], 0], [meshes.string, M, 3, [0.25, 0.23, 0.2], 0]); }
      else if (t.kind === 'MARBLE') { const m = ballAt(k), r = Path.radius(t); if (small(m.x, m.y, r)) return; const q = S.spin[k] || place(0, 0, 0); solids.push([meshes.ball, mul(place(m.x - X, r, m.y - Z, 0, r, r, r), q), 9, BALLS[S.table.things.slice(0, k).filter(o => o.kind === 'MARBLE').length % BALLS.length], 0]); }
      else if (t.kind === 'CAM') { const r = Path.radius(t), p = Path.point(S.path, t.at), a = Math.atan2(p.y - t.y, p.x - t.x) - ((live(k)[2] || 0)) * TAU; solids.push([meshes.cam, place(t.x - X, 0, t.y - Z, a, r, 1, r), 1, [1, 1, 1], 0], [meshes.pin, place(t.x - X, 0, t.y - Z), 3, [0.05, 0.05, 0.055], 0], [meshes.slot, place(t.x - X + Math.cos(a) * r * 0.55, 9.65, t.y - Z + Math.sin(a) * r * 0.55, a, r * 0.6, 1, 2.2), 8, [1, 0.35, 0.08], 0.7]); }
      else if (t.kind === 'ROLLER') { const r = Path.radius(t), a = (t.side < 0 ? -1 : 1) * S.roll * len / r * 0.6; solids.push([meshes.wheel, place(t.x - X, 0, t.y - Z, a, r * 0.96, 1, r * 0.96), 10, [1, 1, 1], 0], [meshes.pin, place(t.x - X, 0, t.y - Z), 1, [1, 1, 1], 0], [meshes.slot, place(t.x - X, 9.25, t.y - Z, a, r * 1.2, 1, 1.6), 3, [0.02, 0.02, 0.02], 0]); }
      else if (t.kind === 'ARM') { // a roller on a lever, and the spring that holds it
        const r = Path.radius(t), p = Path.point(S.path, t.at), nx = (p.x - t.x) / r, ny = (p.y - t.y) / r, out = clamp((live(k)[1] || 0) * 0.55, -2.4, 2.4), x = t.x + nx * out, y = t.y + ny * out, px = t.x - ny * 9 - nx * 5, py = t.y + nx * 9 - ny * 5, dx = x - px, dy = y - py, l = Math.hypot(dx, dy), a = Math.atan2(dy, dx), sx = px - nx * 3 + ny * 5, sy = py - ny * 3 - nx * 5, mx = (x + px) / 2, my = (y + py) / 2, sl = Math.hypot(mx - sx, my - sy);
        solids.push([meshes.post, place(x - X, 0.9, y - Z, S.roll * len / r, r, 0.86, r), 1, [1, 1, 1], 0], [meshes.bar, place((x + px) / 2 - X, 10.3, (y + py) / 2 - Z, a, l + 1.6, 0.6, 1.5), 3, [0.07, 0.07, 0.08], 0], [meshes.pin, place(px - X, 0, py - Z, 0, 1.6, 1, 1.6), 1, [1, 1, 1], 0], [meshes.pin, place(sx - X, 0, sy - Z), 1, [1, 1, 1], 0], [meshes.coil, place(sx - X, 10.4, sy - Z, Math.atan2(my - sy, mx - sx), sl, 1, 1), 1, [1, 1, 1], 0]); }
      else if (t.kind === 'MARK') { const p = Path.point(S.path, t.at), nx = p.uy, ny = -p.ux, a = Math.atan2(p.uy, p.ux), x = p.x + nx * 1.3, y = p.y + ny * 1.3, top = LOW + TALL + 4 + p.z - Path.MID; if (small(x, y, 2)) return; solids.push([meshes.pin, place(x - X, 0, y - Z, 0, 0.35, top / 10.8, 0.35), 1, [1, 1, 1], 0], [meshes.foot, place(x - X, 0, y - Z, 0, 0.5, 0.7, 0.5), 3, [0.05, 0.05, 0.055], 0], [meshes.bar, place(x - X + p.ux * 1.4, top - 1, y - Z + p.uy * 1.4, a, 2.8, 1.8, 0.12), 8, [3.2, 2.2, 0.3], 0.5]); }
      else if (t.kind === 'HAMMER' || t.kind === 'PINCH') {
        const p = Path.point(S.path, t.at), nx = p.uy, ny = -p.ux, a = Math.atan2(p.uy, p.ux), q = live(k), since = q[2] || q[1] || q[3] ? q[3] : 9; if (small(p.x, p.y, 3)) return;
        if (t.kind === 'HAMMER') { const back = 2.6 * clamp((since - 0.05) * 5, 0, 1), o = 0.75 + back, y = LOW + TALL / 2 + p.z - Path.MID; solids.push([meshes.pin, place(p.x + nx * 4.6 - X, 0, p.y + ny * 4.6 - Z, 0, 1, Math.max(0.1, y - 3) / 10.8, 1), 1, [1, 1, 1], 0], [meshes.foot, place(p.x + nx * 4.6 - X, 0, p.y + ny * 4.6 - Z, 0, 1.1, 1, 1.1), 1, [1, 1, 1], 0], [meshes.bar, place(p.x + nx * 4.6 - X, y - 0.6, p.y + ny * 4.6 - Z, a, 2.6, 5.2, 1.8), 3, [0.30, 0.05, 0.035], 0], [meshes.bar, place(p.x + nx * (o + 1.6) - X, y, p.y + ny * (o + 1.6) - Z, a, 0.55, 0.55, 3.2), 1, [1, 1, 1], 0], [meshes.bar, place(p.x + nx * o - X, y, p.y + ny * o - Z, a, 1.7, 2.1, 1.3), 1, [1, 1, 1], 0]); }
        else { const shut = 0.12 + 0.45 * (t.press ?? 40) / 100, gap = since < shut ? 0.12 : 0.12 + 1.5 * clamp((since - shut) * 6, 0, 1), y = LOW + TALL / 2 + p.z - Path.MID; for (const e of [1, -1]) solids.push([meshes.bar, place(p.x + nx * e * (gap + 0.45) - X, y, p.y + ny * e * (gap + 0.45) - Z, a, 2.2, TALL + 1, 0.8), 1, [1, 1, 1], 0], [meshes.bar, place(p.x + nx * e * (gap + 1.4) - X, y, p.y + ny * e * (gap + 1.4) - Z, a, 1.2, 3, 1.4), 3, [0.045, 0.05, 0.075], 0], [meshes.pin, place(p.x + nx * e * 2.9 - X, 0, p.y + ny * e * 2.9 - Z, 0, 0.8, Math.max(0.1, y - 1) / 10.8, 0.8), 1, [1, 1, 1], 0], [meshes.foot, place(p.x + nx * e * 2.9 - X, 0, p.y + ny * e * 2.9 - Z, 0, 0.9, 1, 0.9), 1, [1, 1, 1], 0]); solids.push([meshes.bar, place(p.x - X, y + TALL / 2 + 1.6, p.y - Z, a, 1.1, 0.6, 6.4), 3, [0.045, 0.05, 0.075], 0]); }
      }
      else { const melt = t.kind === 'ICE' ? (S.now && S.now.melt && S.now.melt[k]) || 0 : 0; if (melt > 0.01) { const w = Path.radius(t) * (1 + 0.9 * Math.sqrt(melt)); solids.push([meshes.puddle, place(t.x - X, 0, t.y - Z, 1, w, 1, w * 0.86), 19, [1, 1, 1], 0]); } if (t.kind === 'HONEY') solids.push([meshes.puddle, place(t.x - X, 0, t.y - Z, 2, Path.radius(t) * 1.5, 2, Path.radius(t) * 1.35), 18, [1, 1, 1], 0]); const p = Path.point(S.path, t.at), face = Math.atan2(p.y - t.y, p.x - t.x), turn = (t.turn || 0) / 360 + (t.kind === 'STONE' && playing() ? live(k)[2] : S.turns[k] || 0); solids.push([logOf(t), place(t.x - X, 0, t.y - Z, face - turn * TAU), MATS[t.kind], [1, 1, 1], melt, barkOf(t.kind).tex]); }
    });
    T.heads.forEach((h, k) => {
      const q = headAt(k); if (small(q.x, q.y, 3)) return; q.x -= X; q.y -= Z; const c = LIGHTS[h.kind] || LIGHTS.OFF, on = h.kind !== 'OFF', lit = on ? 0.5 + S.lamp[k] * 5 : 0.12, b = headFrame(q, q.x, q.y), tall_ = q.up > 0.3;
      if (tall_) { const f = mul(b, place(0, -3.6, -0.9)); solids.push([meshes.pin, place(f[12], 0, f[14], 0, 1, Math.max(0.05, f[13] / 10.8), 1), 1, [1, 1, 1], 0], [meshes.foot, place(f[12], 0, f[14], 0, 1.5, 1, 1.5), 1, [1, 1, 1], 0]); }
      for (const [name, m, mat, col, glow] of root.S88TapeHeads.solids(h, { light: c, lamp: on ? S.lamp[k] : 0, secs: S.at, floor: LOW + TALL / 2, ...worksOf(k) }, b)) if (!(tall_ && name === 'foot')) solids.push([headMeshes[name], m, mat, col, glow]);
    });
    if (S.guests) solids.push(...S.guests.solids(X, Z, small));
    if (!S.shot && S.hud?.active?.()) {
      S.hudFrame = S.hud.solids();
      if (S.hudFrame.world?.length) solids.push(...S.hudFrame.world);
    } else S.hudFrame = null;
  };
  /** the view as a camera: where it looks is the origin, five centimetres up, whatever the distance: so a zoom only scales */
  const EYE = 5, tall = () => S.w / S.h < 0.95, baseFov = () => tall() ? 0.86 : 0.72;
  // Lens multiplies the visible span. Keep the eye inside the walls and
  // below the rails even when the user asks to see more than fits there.
  const fov = (v = S.view) => 2 * Math.atan(Math.tan(baseFov()/2) * (v.lens || 1));
  const widest = () => tall() ? 4.2 : 3.6;
  const frameOf = v => { const yaw = v.yaw + (tall() ? Math.PI / 2 : 0), pitch = Math.min(1.5, v.pitch + (tall() ? 0.1 : 0)), dir = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], right = unit(cross([0, 1, 0], dir)); return { dir, right, up: cross(dir, right) }; };
  const camera = () => {
    if (S.shot) { const q = S.shot; S.eye = q.eye; S.dir = q.dir; S.right = q.right; S.up = q.up; S.unit = S.h / (2 * Math.tan(q.fov / 2)); S.vp = q.vp; return; }
    const v = S.view, f = frameOf(v); S.dir = f.dir; S.right = f.right; S.up = f.up; const st = standing(v); S.eye = st.eye; S.unit = S.h / (2 * Math.tan(fov() / 2)); // (S.unit / w: pixels a centimetre takes at a distance w)
    S.vp = mul(persp(fov(v), S.w / S.h, Math.max(0.6, v.d * 0.04), v.d * 30 + 600), lookAt(S.eye, st.look, [0, 1, 0]));
    const T = S.table; if (T.tilt > 0 && v.d < 2500) { // (the table leans, and all that stands on it)
      const wheels = T.rocks > 0 ? T.rocks * 15 / (S.bpm || 120) : T.rock, a = TAU * (S.now && S.now.leans != null && wheels > 0 ? S.now.leans + (S.run > 0 ? (performance.now() - S.nowAt) / 1000 / wheels : 0) : (T.lean || 0) / 360), e = T.tilt * TAU / 360, x = Math.sin(a), z = -Math.cos(a), c = Math.cos(e), s = Math.sin(e), u = 1 - c;
      S.vp = mul(S.vp, new Float32Array([x * x * u + c, z * s, x * z * u, 0, -z * s, c, x * s, 0, x * z * u, -x * s, z * z * u + c, 0, 0, 0, 0, 1])); }
  };
  /** sync room enclosure bounds before computing camera framing so room() is never stale */
  const syncBounds = (extra = null) => {
    if (!S.table || !S.studio) return;
    let b = [1e9, 1e9, -1e9, -1e9];
    S.table.things.forEach(t => { if (Path.wraps(t)) { const r = Path.radius(t); b = [Math.min(b[0], t.x - r), Math.min(b[1], t.y - r), Math.max(b[2], t.x + r), Math.max(b[3], t.y + r)]; } });
    guests().forEach(g => { b = [Math.min(b[0], g.x - g.r), Math.min(b[1], g.y - g.r), Math.max(b[2], g.x + g.r), Math.max(b[3], g.y + g.r)]; });
    const pb = extra || S.hud?.placeBounds?.();
    if (pb) b = [Math.min(b[0], pb[0]), Math.min(b[1], pb[1]), Math.max(b[2], pb[2]), Math.max(b[3], pb[3])];
    if (b[0] > b[2]) b = [-40, -40, 40, 40];
    S.studio.bounds(b, S.guests?.enclosure?.(), !S.guests || !!S.table.things.length, S.guests?.headroom?.());
  };
  /** project a world point [x, h, y] under an arbitrary view `v` */
  const vpOf = v => {
    const st = standing(v);
    return mul(persp(fov(v), Math.max(0.2, S.w / Math.max(1, S.h)), Math.max(0.6, v.d * 0.04), v.d * 30 + 600), lookAt(st.eye, st.look, [0, 1, 0]));
  };
  const projectBox = (pts, v) => {
    const m = vpOf(v);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of pts) {
      const q = project(m, [p[0] - v.x, p[2], p[1] - v.y]);
      if (q[2] > 0.5) {
        const sx = (q[0] * 0.5 + 0.5) * S.w;
        const sy = (0.5 - q[1] * 0.5) * S.h;
        if (sx < minX) minX = sx;
        if (sx > maxX) maxX = sx;
        if (sy < minY) minY = sy;
        if (sy > maxY) maxY = sy;
      }
    }
    return Number.isFinite(minX) ? { minX, maxX, minY, maxY, w: maxX - minX, h: maxY - minY } : null;
  };
  /**
   * keep the camera eye strictly inside the room's sealed walls & ceiling (no floor edge, no blue outside)
   * @param {string | null} [motion]
   */
  const insideRoom = (raw, extra = null, motion = null) => {
    if (!S.guests || !S.studio) return raw;
    syncBounds(extra);
    const Hgoal = S.studio.room();
    const Hcur = (extra || motion === 'fly') ? Hgoal : (S.studio.state.hall || Hgoal);
    // Stay strictly inside BOTH the current walls and the target walls so no wall ever lowers mid-transition
    const H = [Math.max(Hgoal[0], Hcur[0]), Math.max(Hgoal[1], Hcur[1]), Math.min(Hgoal[2], Hcur[2]), Math.min(Hgoal[3], Hcur[3])];
    const roof = S.studio.state.roof || 272;
    const wallPad = Math.min(48, (H[2] - H[0]) * 0.16, (H[3] - H[1]) * 0.16);
    const minX = H[0] + wallPad, maxX = H[2] - wallPad;
    const minZ = H[1] + wallPad, maxZ = H[3] - wallPad;
    const maxY = Math.min(S.studio.state.railY - 16, Math.max(48, roof - 74));
    const tallOff = tall() ? 0.1 : 0;

    const v = { ...raw, h: Math.max(0, raw.h || 0), d: Math.max(LEAST, raw.d) };
    /** @returns {[number, number, number]} */
    const eyeOf = q => {
      const st = standing(q);
      return [q.x + st.eye[0], st.eye[1], q.y + st.eye[2]];
    };
    let E = eyeOf(v);
    const inWalls = E[0] >= minX && E[0] <= maxX && E[2] >= minZ && E[2] <= maxZ && E[1] >= 18 && E[1] <= maxY;

    if (!inWalls) {
      if (motion === 'pan') {
        v.x += clamp(E[0], minX, maxX) - E[0];
        v.y += clamp(E[2], minZ, maxZ) - E[2];
        v.h = Math.max(0, v.h + clamp(E[1], 18, maxY) - E[1]);
        E = eyeOf(v);
      } else {
        // First, if the eye rises through the ceiling, ease pitch down and cap d so E[1] <= maxY
        const effPitch = Math.min(1.5, Math.max(0.10, v.pitch + tallOff));
        if (E[1] > maxY) {
          const maxSin = clamp((maxY - EYE - v.h) / Math.max(1, v.d), 0.10, 0.99);
          if (motion !== 'zoom' && Math.sin(effPitch) > maxSin) {
            v.pitch = Math.max(0.10 - tallOff, Math.asin(maxSin) - tallOff);
          }
          const pAfter = Math.min(1.5, Math.max(0.10, v.pitch + tallOff));
          const dCeil = (maxY - EYE - v.h) / Math.max(0.099, Math.sin(pAfter));
          if (v.d > dCeil) v.d = Math.max(LEAST, dCeil);
          E = eyeOf(v);
        }

        // If the look target lies inside the room, pull distance `d` in along the ray so E lands on the inner boundary
        if (v.x >= minX && v.x <= maxX && v.y >= minZ && v.y <= maxZ) {
          const f = frameOf(v);
          const dx = f.dir[0] ?? 0, dy = f.dir[1] ?? 0, dz = f.dir[2] ?? 0;
          let lim = v.d;
          if (dx > 1e-4) lim = Math.min(lim, (maxX - v.x) / dx);
          else if (dx < -1e-4) lim = Math.min(lim, (minX - v.x) / dx);
          if (dz > 1e-4) lim = Math.min(lim, (maxZ - v.y) / dz);
          else if (dz < -1e-4) lim = Math.min(lim, (minZ - v.y) / dz);
          if (dy > 1e-4) lim = Math.min(lim, (maxY - EYE - v.h) / dy);
          v.d = clamp(v.d, LEAST, Math.max(LEAST, lim));
          E = eyeOf(v);
        }
      }
    }

    // Final guarantee: clamp eye E directly inside [minX..maxX] x [18..maxY] x [minZ..maxZ] AND clear of all bodies/people/thrown objects
    const Safe = root.S88RoomSafe;
    const obstacles = S.guests?.obstacles ? S.guests.obstacles() : [];
    S._obs = obstacles;
    const bounds = { minX, maxX, minZ, maxZ, floorY: 18, maxY };
    const placeEye = (goalEye, zoomStop) => {
      if (zoomStop) {
        const f = frameOf(v);
        const lookPt = [v.x, EYE + (v.h || 0), v.y];
        v.d = Math.max(LEAST, dot([goalEye[0] - lookPt[0], goalEye[1] - lookPt[1], goalEye[2] - lookPt[2]], f.dir));
      }
      for (let iter = 0; iter < 3; ++iter) {
        const st = standing(v);
        const ex = v.x + st.eye[0], ey = st.eye[1], ez = v.y + st.eye[2];
        const dx = goalEye[0] - ex, dy = goalEye[1] - ey, dz = goalEye[2] - ez;
        if (dx * dx + dy * dy + dz * dz < 1e-4) break;
        v.x += dx;
        v.y += dz;
        const nextH = (v.h || 0) + dy;
        if (nextH >= 0) {
          v.h = nextH;
        } else {
          v.h = 0;
          // If h hit 0 while eye must be lower, bring pitch/d down so standing(v).eye[1] matches goalEye[1]
          const effPitch = Math.min(1.5, Math.max(0.10, v.pitch + tallOff));
          const sinP = Math.sin(effPitch);
          if (sinP > 0.05) v.d = Math.max(LEAST, (goalEye[1] - EYE) / sinP);
        }
      }
    };
    if (Safe && obstacles.length) {
      const prevE = S.shown && motion !== 'fly' ? eyeOf(S.view) : E;
      const res = Safe.resolveEye(prevE, E, obstacles, bounds, {
        ...(motion ? { motion } : {}), focusId: focused(), locked: S.locked,
      });
      if (res.eye[0] !== E[0] || res.eye[1] !== E[1] || res.eye[2] !== E[2]) {
        placeEye(res.eye, motion === 'zoom' && !res.slid);
      }
    } else if (E[0] < minX || E[0] > maxX || E[2] < minZ || E[2] > maxZ || E[1] < 18 || E[1] > maxY) {
      placeEye([clamp(E[0], minX, maxX), clamp(E[1], 18, maxY), clamp(E[2], minZ, maxZ)], false);
    }
    return v;
  };
  /** what the view was brought up to, until something else is chosen: that never fades, whatever was chosen before */
  const focused = () => (S.locked || S.focusSel === S.sel ? S.focusId : '') || S.sel || '';
  /** Smoothly ease occluders standing between the camera eye and the chosen/locked thing out of sight. */
  /** @type {Map<string, { who: number; goal: number }>} */
  const _fadeTargets = new Map();
  /** @type {TableVec3} */
  const _fadeEyeW = [0, 0, 0];
  /** @type {TableVec3[]} */
  const _fadeSample = [];
  /** @param {number} dt */
  const updateFades = dt => {
    const Safe = root.S88RoomSafe;
    const targets = _fadeTargets;
    targets.clear();
    const obstacles = S._obs || (S.guests?.obstacles ? S.guests.obstacles() : []);
    /** @param {string} id */
    const whoOf = id => {
      if (id[0] === 'g') return +id.slice(1);
      if (id[0] === 'm') return 100 + +id.slice(1);
      return -1;
    };
    for (const id of S.hidden) {
      const who = whoOf(id);
      if (who >= 0) targets.set(id, { who, goal: 0 });
    }
    const chosenId = focused();
    const closeEnough = S.locked || S.hidden.size > 0 || (S.view.d < 240);
    if (Safe && closeEnough && chosenId && (chosenId[0] === 'g' || chosenId[0] === 'm') && obstacles.length) {
      const pts = corners(chosenId);
      if (pts.length) {
        let cx = 0, cy = 0, ch = 0;
        for (let i = 0; i < pts.length; ++i) { cx += pts[i][0]; cy += pts[i][1]; ch += pts[i][2]; }
        cx /= pts.length; cy /= pts.length; ch /= pts.length;
        // Sample center + representative corners in world [x, height, y] (reusing sample slots)
        let nSample = 0;
        if (!_fadeSample[0]) _fadeSample[0] = [0, 0, 0];
        _fadeSample[0][0] = cx; _fadeSample[0][1] = ch; _fadeSample[0][2] = cy;
        nSample = 1;
        const step = Math.max(1, Math.floor(pts.length / 8));
        for (let i = 0; i < pts.length && nSample < 9; i += step) {
          if (!_fadeSample[nSample]) _fadeSample[nSample] = [0, 0, 0];
          _fadeSample[nSample][0] = pts[i][0];
          _fadeSample[nSample][1] = pts[i][2];
          _fadeSample[nSample][2] = pts[i][1];
          ++nSample;
        }
        _fadeSample.length = nSample;
        const st = standing(S.view);
        _fadeEyeW[0] = S.view.x + st.eye[0];
        _fadeEyeW[1] = st.eye[1];
        _fadeEyeW[2] = S.view.y + st.eye[2];
        const occ = Safe.occludersBetween(_fadeEyeW, _fadeSample, chosenId, obstacles);
        for (let i = 0; i < occ.length; ++i) {
          const o = occ[i];
          if (o.who < 0) continue;
          const prev = targets.get(o.id);
          const goal = S.locked ? 0.0 : (o.fraction >= 0.45 ? 0.06 : 0.16);
          if (!prev || goal < prev.goal) targets.set(o.id, { who: o.who, goal });
        }
      }
    }
    const rate = S.still ? 1 : 1 - Math.exp(-Math.max(0.016, dt || 0.016) * 10);
    for (const [id, { who, goal }] of targets) {
      const cur = S.fades.get(id) || { who, alpha: 1 };
      cur.who = who;
      cur.alpha += (goal - cur.alpha) * rate;
      if (Math.abs(cur.alpha - goal) < 0.015) cur.alpha = goal;
      S.fades.set(id, cur);
    }
    for (const [id, cur] of S.fades) {
      if (targets.has(id)) continue;
      cur.alpha += (1 - cur.alpha) * rate;
      if (cur.alpha > 0.985) S.fades.delete(id);
    }
    let n = 0;
    for (const cur of S.fades.values()) {
      if (n >= 8) break;
      if (cur.alpha < 0.99 && cur.who >= 0) {
        S.hideList[n * 2] = cur.who;
        S.hideList[n * 2 + 1] = cur.alpha;
        ++n;
      }
    }
    S.hideN = n;
  };
  /** the view that holds these points [x, y, height], turned as it is now */
  const holding = (pts, v, room = 0.94, padsOverride = null) => {
    // An empty Room still has a floor to frame.
    if (!pts.length) pts = [[-60,-60,0],[60,-60,0],[60,60,0],[-60,60,0]];
    // every point has to be inside four planes through the eye: how far back the eye must be along its look, and how far aside, exactly
    const f = frameOf({ ...v, pitch: Math.max(v.pitch, 0.2) }), t = Math.tan(baseFov() / 2) * room, a = S.w / S.h, [pl, pt, pr, pb] = padsOverride || S.pads, free = (p, size) => Math.max(0.12, 1 - 2 * p / size);
    const fit = (axis, lo, hi) => { let A = -Infinity, B = -Infinity; for (const p of pts) { const q = [p[0], p[2], p[1]], r = dot(q, axis), z = dot(q, f.dir); A = Math.max(A, r + hi * z); B = Math.max(B, -r + lo * z); } return { A, B, lo, hi, z: (A + B) / (lo + hi) }; };
    const X = fit(f.right, t * a * free(pl, S.w), t * a * free(pr, S.w)), Y = fit(f.up, t * free(pb, S.h), t * free(pt, S.h)), z = Math.max(X.z, Y.z), mid = q => (q.A - q.hi * z + q.lo * z - q.B) / 2, r = mid(X), u = mid(Y);
    const eye = [0, 1, 2].map(i => (f.right[i] ?? 0) * r + (f.up[i] ?? 0) * u + (f.dir[i] ?? 0) * z), low = Math.min(...pts.map(p => p[2])), h = low > 6 ? low + 4 : 0, d = Math.max(LEAST, ((eye[1] ?? 0) - EYE - h) / (f.dir[1] ?? 0)); // (what is up in the air is looked at there)
    return insideRoom({ ...v, lens: 1, pitch: Math.max(v.pitch, 0.2), h, x: (eye[0] ?? 0) - (f.dir[0] ?? 0) * d, y: (eye[2] ?? 0) - (f.dir[2] ?? 0) * d, d: clamp(d, LEAST, MOST) }, null, 'fly');
  };
  const LEAST = 9, MOST = 400000;
  /** what is chosen or under the pointer, if it is up in the air: a line down from it to the floor */
  const aloft = () => [S.sel, S.over].filter((id, i, l) => id && l.indexOf(id) === i).flatMap(id => { const k = +id.slice(1); if (id[0] !== 'h' && id[0] !== 't') return []; if (id[0] === 'h' ? !S.table.heads[k] : !S.table.things[k]) return []; const m = middle(id); return m[1] > 14 ? [[m[0], m[2], m[1] - 3]] : []; });
  /** where on the floor a thing is, wherever it hangs or has rolled */
  const where = k => { const t = S.table.things[k]; return Path.wraps(t) ? t : t.kind === 'MARBLE' ? ballAt(k) : Path.point(S.path, t.at); };
  /** what stands there that is not the tape's, and one of them */
  const guests = () => (S.guests ? S.guests.all() : []), guest = id => (id && id[0] !== 'h' && id[0] !== 't' ? guests().find(g => g.id === id) || null : null);
  const corners = id => { const k = +id.slice(1), g = guest(id), out = [], ring = (x, y, r) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (const h of low ? [low, up] : [0, up]) out.push([x + a * r, y + b * r, h]); }; let low = 0, up = 13; if (g && g.hull) return g.hull; if (g) { low = g.low || 0; up = low + g.h; if (g.pts) for (const [x, y] of g.pts) ring(x, y, 1.5); else ring(g.x, g.y, g.r + 3); } else if (id[0] !== 'h' && id[0] !== 't') return out; else if (id[0] === 'h') { const q = headAt(k); up += q.up; low = q.up > 6 ? q.up - 8 : 0; ring(q.x, q.y, 6); } else { const t = S.table.things[k]; if (!Path.wraps(t)) { const p = where(k); if (p.z > 14) { low = p.z - 14; up = p.z + 14; } ring(p.x, p.y, 8); } else { if (Path.hangs(t)) { low = Path.height(t) - (t.kind === 'WEIGHT' ? 24 : 12); up = Path.height(t) + 14; } else if (t.kind === 'POST') up = Path.height(t) + 8; ring(t.x, t.y, Path.radius(t) + (Path.hangs(t) ? 8 : 4)); } } return out; };
  const everything = () => [...S.table.things.flatMap((t, k) => (Path.wraps(t) ? corners('t' + k) : [])), ...S.table.heads.flatMap((h, k) => (h.kind === 'OFF' ? [] : corners('h' + k))), ...guests().filter(g => !g.aside).flatMap(g => corners(g.id))];
  // Centre the swept volume at its working height. A wall or ceiling can
  // stop the dolly, so fit the lens to the final, safe eye position.
  /** @param {CameraFrame} frame */
  const craneView = ({pts,yaw,pitch,reserve}) => {
    if (!S.w || !S.h || !pts.length) return S.view;
    const mid=(/** @type {0|1|2} */ i)=>{
      let lo=Infinity,hi=-Infinity;
      for(const p of pts) {lo=Math.min(lo,p[i]);hi=Math.max(hi,p[i]);}
      return (lo+hi)/2;
    };
    const x=mid(0), y=mid(1), h=mid(2);
    let radius=0;
    for(const p of pts) radius=Math.max(radius,Math.hypot(p[0]-x,p[1]-y,p[2]-h));
    const d=radius*2.9;
    let v={x,y,h:h-EYE,d,yaw:yaw-(tall()?Math.PI/2:0),pitch:pitch-(tall() ? .1 : 0),lens:1};
    v.yaw-=Math.round((v.yaw-S.view.yaw)/TAU)*TAU;
    const margin=reserve ? Math.min(.24,Math.min(400,S.w*.62)*.48/S.h) : 0;
    for(let i=0;i<4;i++) {
      v=insideRoom(v,null,'fly');
      const box=projectBox(pts,v);
      if(!box) break;
      const fit=Math.max(box.w/(S.w*.86),box.h/(S.h*(.8-margin)));
      if(i===3) { v.lens*=fit; break; }
      const f=frameOf(v), cm=2*Math.tan(fov(v)/2)*v.d/S.h;
      const dx=(box.minX+box.maxX-S.w)*.5, dy=(S.h-box.minY-box.maxY)*.5+S.h*(.025+margin*.5)*fit;
      const shift=(/** @type {number} */ k)=>cm*(dx*(f.right[k]??0)+dy*(f.up[k]??0));
      v={...v,x:v.x+shift(0),y:v.y+shift(2),h:v.h+shift(1),lens:v.lens*fit};
    }
    return v;
  };
  const opening=()=>{
    const frame=S.guests?.crane?.(tall());
    if(!frame || !S.w || !S.h || !S.table) return null;
    for(const g of guests()) if(g && typeof g==='object' && 'id' in g && !('aside' in g) && !('picks' in g)) frame.pts.push(...corners(g.id));
    S.table.things.forEach((t,i)=>{if(Path.wraps?.(t)) frame.pts.push(...corners('t'+i));});
    S.table.heads.forEach((t,i)=>{if(t.kind!=='OFF') frame.pts.push(...corners('h'+i));});
    return craneView(frame);
  };
  const allOf = () => { syncBounds(); return opening() || holding(everything(), S.goal || S.view); };
  /** the whole, from the side that shows it largest */
  const best = () => { syncBounds(); const crane=opening(); if(crane) return crane; const pts = everything(), k = clamp((S.path.length - 700) / 5000, 0, 1), v = { ...S.view, pitch: Math.max(0.42 + 0.4 * k, guests().some(g => g.pts) ? 0.8 : 0, ...guests().map(g => g.steep || 0)) }; /* (a long loop is seen more from above, and wheels that lie flat) */ const sits = guests().find(g => g.sits != null), front = guests().some(g => g.front); if (sits && sits.down != null) v.pitch = sits.down; let b = holding(pts, { ...v, yaw: (sits ? sits.sits : 0) - (tall() && (sits || front) ? Math.PI / 2 : 0) }); if (!sits && !front && (tall() || !S.table?.heads?.length)) for (const yaw of [Math.PI / 2, -Math.PI / 2]) { const g = holding(pts, { ...v, yaw }); if (g.d < b.d * 0.85) b = g; } /* (a loop of tape on a wide picture is seen from its heads' side) */ S.sunYaw = b.yaw; return insideRoom(b); };
  /**
   * no nearer than the log it looks at, no farther than twice the whole, and strictly inside the room
   * @param {string | null} [motion]
   */
  const within = (v, motion = null) => { let least = LEAST; if (S.table) for (const t of S.table.things) if (Path.wraps(t)) least = Math.max(least, LEAST + Path.radius(t) + 1 - Math.hypot(t.x - v.x, t.y - v.y)); return insideRoom({ ...v, d: clamp(v.d, least, S.most || MOST), pitch: clamp(v.pitch, -1.35, 1.5) }, null, motion); };
  /**
   * Frame one thing (`g` + slot) inside a screen free rectangle (`{ left, top, right, bottom }`)
   * while keeping the camera eye strictly inside the room's sealed walls & ceiling.
   * Uses eye-fixed yaw/pitch aiming so offsetting a thing beside a desk plate or above a phone
   * plate NEVER pushes the camera eye into a wall or outside the room.
   */
  const frameSlot = (slot, freeRect, opts = {}) => {
    const pts = corners('g' + slot);
    if (!pts.length || !S.w || !S.h) return null;
    syncBounds();
    const Hgoal = S.studio.room();
    const Hcur = S.studio.state.hall || Hgoal;
    const H = [Math.max(Hgoal[0], Hcur[0]), Math.max(Hgoal[1], Hcur[1]), Math.min(Hgoal[2], Hcur[2]), Math.min(Hgoal[3], Hcur[3])];
    const roof = S.studio.state.roof || 272;
    const wallPad = Math.min(48, (H[2] - H[0]) * 0.16, (H[3] - H[1]) * 0.16);
    const minX = H[0] + wallPad, maxX = H[2] - wallPad;
    const minZ = H[1] + wallPad, maxZ = H[3] - wallPad;
    const maxY = Math.min(S.studio.state.railY - 16, Math.max(48, roof - 74));

    const fl = clamp(freeRect.left ?? 10, 0, S.w - 40);
    const ft = clamp(freeRect.top ?? 54, 0, S.h - 40);
    const fr = clamp(freeRect.right ?? S.w - 10, fl + 40, S.w);
    const fb = clamp(freeRect.bottom ?? S.h - 10, ft + 40, S.h);
    const freeW = fr - fl, freeH = fb - ft;
    const targetCx = (fl + fr) * 0.5, targetCy = (ft + fb) * 0.5;
    const nx = (targetCx / S.w) * 2 - 1;
    const ny = 1 - (targetCy / S.h) * 2;
    const tf = Math.tan(baseFov() / 2);
    const asp = S.w / S.h;
    const tallOff = tall() ? 0.1 : 0;
    const tallYaw = tall() ? Math.PI / 2 : 0;
    const minFill = opts.minFill ?? 0;

    // Centre & radius of the thing's 3D bounding box (x, y-table, height)
    let cx = 0, cy = 0, ch = 0;
    for (const p of pts) { cx += p[0]; cy += p[1]; ch += p[2]; }
    cx /= pts.length; cy /= pts.length; ch /= pts.length;
    let radH = 12, radV = 12;
    for (const p of pts) {
      radH = Math.max(radH, Math.hypot(p[0] - cx, p[1] - cy));
      radV = Math.max(radV, Math.abs(p[2] - ch));
    }

    const viewFromEye = (ex, ey, ez, lookYaw, lookPitch, d) => {
      const lp = clamp(lookPitch, 0.12, 1.38);
      const dir = [Math.sin(lookYaw) * Math.cos(lp), Math.sin(lp), Math.cos(lookYaw) * Math.cos(lp)];
      const h = clamp(ey - EYE - dir[1] * d, 0, Math.max(0, maxY - 20));
      const dEff = dir[1] > 1e-4 ? Math.max(LEAST, (ey - EYE - h) / dir[1]) : d;
      return {
        x: ex - dir[0] * dEff,
        y: ez - dir[2] * dEff,
        h,
        d: dEff,
        yaw: lookYaw - tallYaw,
        pitch: lp - tallOff,
      };
    };

    /** Measure other guest bodies standing closer to eye `E` that cover `targetBox` under view `v`. */
    const checkOccluded = (v, targetBox) => {
      const st = standing(v);
      const ex = v.x + st.eye[0], ey = st.eye[1], ez = v.y + st.eye[2];
      const targetDist = Math.hypot(cx - ex, ch - ey, cy - ez);
      const tArea = Math.max(1, targetBox.w * targetBox.h);
      const list = [];
      let maxCov = 0;
      for (const og of guests()) {
        if (og.id === 'g' + slot) continue;
        const gPts = corners(og.id);
        if (!gPts.length) continue;
        let nearDist = Infinity;
        for (const p of gPts) {
          const dd = Math.hypot(p[0] - ex, p[2] - ey, p[1] - ez);
          if (dd < nearDist) nearDist = dd;
        }
        if (nearDist >= targetDist - 2) continue;
        const ob = projectBox(gPts, v);
        if (!ob) continue;
        const ox = Math.max(0, Math.min(targetBox.maxX, ob.maxX) - Math.max(targetBox.minX, ob.minX));
        const oy = Math.max(0, Math.min(targetBox.maxY, ob.maxY) - Math.max(targetBox.minY, ob.minY));
        const cov = (ox * oy) / tArea;
        if (cov > maxCov) maxCov = cov;
        if (cov > 0.10) list.push(og.id);
      }
      return { maxCov, occluded: list };
    };

    const tryAngle = (effYaw, effPitch) => {
      const p0 = clamp(effPitch, 0.18, 0.72);
      const dir0 = [Math.sin(effYaw) * Math.cos(p0), Math.sin(p0), Math.cos(effYaw) * Math.cos(p0)];
      // Distance from thing centre (cx, ch, cy) to the sealed room interior along dir0
      let dMax = 2400;
      if (dir0[0] > 1e-4) dMax = Math.min(dMax, (maxX - cx) / dir0[0]);
      else if (dir0[0] < -1e-4) dMax = Math.min(dMax, (minX - cx) / dir0[0]);
      if (dir0[2] > 1e-4) dMax = Math.min(dMax, (maxZ - cy) / dir0[2]);
      else if (dir0[2] < -1e-4) dMax = Math.min(dMax, (minZ - cy) / dir0[2]);
      if (dir0[1] > 1e-4) dMax = Math.min(dMax, (maxY - ch) / dir0[1]);
      if (dMax < LEAST + 4) return null;

      // Desired distance so the thing fills ~72% of the free rectangle's tightest dimension
      const wantWFrac = (freeW / S.w) * (opts.fill ?? 0.76);
      const wantHFrac = (freeH / S.h) * (opts.fill ?? 0.76);
      const dWant = Math.max(radH / Math.max(0.08, tf * asp * wantWFrac), radV / Math.max(0.08, tf * wantHFrac)) + radH * 0.45;
      let d = clamp(dWant, LEAST + radH * 0.5, dMax);

      // Fixed eye position strictly inside the room
      const ex = clamp(cx + dir0[0] * d, minX, maxX);
      const ey = clamp(ch + dir0[1] * d, 24, maxY);
      const ez = clamp(cy + dir0[2] * d, minZ, maxZ);

      // Aim from fixed eye E so (cx, ch, cy) lands directly on (targetCx, targetCy)
      const dx = ex - cx, dy = ey - ch, dz = ez - cy;
      const dist = Math.max(LEAST, Math.hypot(dx, dy, dz));
      let lookYaw = Math.atan2(dx, dz) + Math.atan(nx * tf * asp);
      let lookPitch = Math.asin(clamp(dy / dist, -0.95, 0.95)) + Math.atan(ny * tf);

      let g = viewFromEye(ex, ey, ez, lookYaw, lookPitch, dist);
      const plateOnLeft = fl > 40;
      const plateOnRight = S.w - fr > 40;
      for (let pass = 0; pass < 8; ++pass) {
        const b = projectBox(pts, g);
        if (!b) break;
        let errX = (targetCx - (b.minX + b.maxX) * 0.5) / S.w;
        // Never allow centering to push the thing across the plate's inner edge!
        if (plateOnRight) errX = Math.min(errX, (fr - 10 - b.maxX) / S.w);
        if (plateOnLeft) errX = Math.max(errX, (fl + 10 - b.minX) / S.w);
        const errY = (targetCy - (b.minY + b.maxY) * 0.5) / S.h;
        lookYaw += errX * tf * asp * 1.35;
        lookPitch -= errY * tf * 1.35;
        // Refine distance along fixed ray if overflowing freeRect or smaller than minFill
        const overW = b.w > freeW * 0.94;
        const overH = b.h > freeH * 0.94;
        const fill = Math.max(b.w / freeW, b.h / freeH);
        let nextD = d;
        if (overW || overH) nextD = Math.min(dMax, d * Math.max(b.w / (freeW * 0.86), b.h / (freeH * 0.86)));
        else if (minFill > 0 && fill < minFill + 0.08) nextD = clamp(d * (fill / Math.max(minFill + 0.14, 0.76)), LEAST + radH * 0.3, dMax);
        d = nextD;
        const nex = clamp(cx + dir0[0] * d, minX, maxX);
        const ney = clamp(ch + dir0[1] * d, 24, maxY);
        const nez = clamp(cy + dir0[2] * d, minZ, maxZ);
        g = viewFromEye(nex, ney, nez, lookYaw, lookPitch, Math.max(LEAST, Math.hypot(nex - cx, ney - ch, nez - cy)));
      }
      g = insideRoom(g);
      const box = projectBox(pts, g);
      if (!box) return null;
      const outL = Math.max(0, fl - box.minX);
      const outR = Math.max(0, box.maxX - fr);
      const outT = Math.max(0, ft - box.minY);
      const outB = Math.max(0, box.maxY - fb);
      const plateCut = (plateOnLeft ? outL : 0) + (plateOnRight ? outR : 0);
      const fill = Math.max(box.w / freeW, box.h / freeH);
      const occ = checkOccluded(g, box);
      const occPen = occ.maxCov > 0.10 ? occ.maxCov * 1500 : occ.maxCov * 120;
      const penalty = plateCut * 60 + (outL + outR + outT + outB) * 8 + Math.max(0, minFill - fill) * 500 + occPen;
      return { g, box, fill, penalty, occluded: occ.occluded, maxCov: occ.maxCov };
    };

    const baseV = S.goal || S.view;
    const baseEffYaw = baseV.yaw + tallYaw;
    const baseEffPitch = clamp(baseV.pitch + tallOff, 0.22, 0.56);
    const cornerYaws = [
      Math.atan2(minX - cx, minZ - cy),
      Math.atan2(maxX - cx, minZ - cy),
      Math.atan2(minX - cx, maxZ - cy),
      Math.atan2(maxX - cx, maxZ - cy),
    ];
    const candidates = [
      [baseEffYaw, baseEffPitch],
      [baseEffYaw + 0.45, 0.36], [baseEffYaw - 0.45, 0.36],
      [baseEffYaw + 0.95, 0.34], [baseEffYaw - 0.95, 0.34],
      ...cornerYaws.map(a => [a, 0.44]),
      ...cornerYaws.map(a => [a, 0.30]),
      ...cornerYaws.map(a => [a, 0.20]),
      [baseEffYaw + Math.PI * 0.5, 0.32], [baseEffYaw - Math.PI * 0.5, 0.32],
      [baseEffYaw + Math.PI * 0.75, 0.32], [baseEffYaw - Math.PI * 0.75, 0.32],
      [baseEffYaw + Math.PI, 0.32],
    ];
    let bestHit = null;
    for (const [yy, pp] of candidates) {
      const cand = tryAngle(yy, pp);
      if (!cand) continue;
      if (!bestHit || cand.penalty < bestHit.penalty - 0.5) bestHit = cand;
      if (bestHit.penalty < 0.5 && bestHit.maxCov <= 0.10) break;
    }
    if (!bestHit) return null;
    // Any body that still stands between the lens and the framed thing steps aside cleanly while framing.
    S.hidden = new Set(bestHit.occluded);
    S.follow = false;
    S.quick = true;
    if (opts.immediate || S.still) {
      S.view = bestHit.g;
      S.goal = null;
      camera();
    } else {
      S.goal = bestHit.g;
    }
    return bestHit.box;
  };
  const glide = dt => {
    if (S.follow && !S.held) { const key = S.tapeKey + (S.guests ? S.guests.key : '') + S.w + 'x' + S.h, front = guests().some(g => g.front), turned = front !== !!S.front; /* (its picture, which says that it has one, comes a moment after it) */ if (key !== S.fitted || turned) { S.fitted = key; S.front = front; const g = uncut(turned && front || performance.now() < S.straight ? best() : allOf()); S.most = Math.max(400, g.d * 2.5); if (!S.shown) { S.view = uncut(best()); S.goal = null; S.shown = true; } else S.goal = g; } }
    else if (S.table && S.sized !== S.tapeKey) { S.sized = S.tapeKey; S.most = Math.max(400, allOf().d * 2.5); S.fitted = ''; }
    const v = S.view, rawG = S.goal; if (!rawG) return;
    const g = S.guests ? insideRoom(rawG, null, 'fly') : rawG;
    if (g !== rawG) S.goal = g;
    const k = S.still ? 1 : 1 - Math.exp(-dt * (S.quick ? 18 : 5.5)), d = v.d * Math.pow(g.d / v.d, k), f = Math.abs(g.d - v.d) > v.d * 1e-4 ? (d - v.d) / (g.d - v.d) : k; // (the middle goes with the distance, so what is under the pointer stays there)
    S.view = { lens: mix(v.lens || 1, g.lens || 1, k), x: mix(v.x, g.x, f), y: mix(v.y, g.y, f), h: mix(v.h || 0, g.h || 0, f), d, yaw: mix(v.yaw, g.yaw, k), pitch: mix(v.pitch, g.pitch, k) };
    if (Math.abs((g.lens || 1) - S.view.lens) < .001 && Math.abs(Math.log(g.d / d)) < 1e-3 && Math.hypot(g.x - S.view.x, g.y - S.view.y, (g.h || 0) - S.view.h) < d * 5e-4 && Math.abs(g.yaw - S.view.yaw) + Math.abs(g.pitch - S.view.pitch) < 1e-3) { S.view = g; S.goal = null; }
    if (S.guests) {
      S.view = insideRoom(S.view);
      if (S.goal && Math.abs(S.view.lens - (v.lens || 1)) < 1e-5 && Math.abs(S.view.d - v.d) < 1e-3 && Math.hypot(S.view.x - v.x, S.view.y - v.y, (S.view.h || 0) - (v.h || 0)) < 1e-3 && Math.abs(S.view.yaw - v.yaw) + Math.abs(S.view.pitch - v.pitch) < 1e-4) S.goal = null;
    }
  };
  const screen = p => { if (!S.vp) return [0, 0, -1]; /* (nothing is drawn yet: behind the eye) */ const q = project(S.vp, [p[0] - S.view.x, p[1], p[2] - S.view.y]); return [(q[0] * 0.5 + 0.5) * S.w, (0.5 - q[1] * 0.5) * S.h, q[2]]; };
  const project = (m, p) => { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, w]; };

  const SUN = [-26, 92, 38]; let lvp = null, sun = SUN, big = '';
  /** the lamp over the table hangs over what is looked at, and is as large as that */
  const hang = () => { ({ sun, lvp } = S.studio.sun(S.view.d + 1.6 * (S.view.h || 0), S.sunYaw || 0)); S.crisp = S.view.d < 1500; S.reach = Math.max(82, S.view.d * 0.42); };
  const common = (pr, vp, flip) => { gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.u('vp'), false, vp); gl.uniformMatrix4fv(pr.u('lvp'), false, lvp); S.studio.light(pr); if (pr === P.solid || pr === P.tape) seen.bind(pr); if (flip) gl.uniform3f(pr.u('eye'), S.eye[0], -S.eye[1], S.eye[2]); else if (S.eye2) gl.uniform3fv(pr.u('eye'), S.eye2); gl.uniform1f(pr.u('flipY'), flip ? 1 : 0); gl.uniform1f(pr.u('fade'), 1); 
    };
  const maps = pr => { gl.uniform1i(pr.u('map'), 0); gl.uniform1i(pr.u('close'), 2); gl.uniform3fv(pr.u('part0'), S.close); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, closeTex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, mapTex); gl.uniform1f(pr.u('pos'), S.pos); gl.uniform1f(pr.u('have'), S.have); };
  const drawLine = () => { const pr = P.line; gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.u('vp'), false, S.vp); gl.uniform2f(pr.u('org'), S.view.x, S.view.y); gl.uniform2f(pr.u('size'), S.w / 2, S.h / 2); gl.uniform1f(pr.u('tall'), S.unit * TALL * 0.8); maps(pr); gl.bindVertexArray(lineVao); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const [soft, wide] of [[1, 11], [0, 1.5]]) { gl.uniform1f(pr.u('soft'), soft); gl.uniform1f(pr.u('wide'), wide); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lineN); } gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); };
  const { CLEAR } = Made;
  const isClear = m => CLEAR.includes(m) || m === PRINT_ALPHA;
  const drawBatch = (b, vp, flip, clear = false) => {
    const pr = P.solid; common(pr, vp, flip); gl.uniform1i(pr.u('bark'), 0);
    gl.uniform1i(pr.u('hideN'), S.shot ? 0 : (S.hideN || 0));
    if (!S.shot && S.hideN) gl.uniform2fv(pr.u('hide[0]'), S.hideList);
    const m = (S.feet || NO_FEET).near, n = flip ? 0 : m.length; gl.uniform1i(pr.u('nearN'), n); if (n) { const pick = (...k) => new Float32Array(m.flatMap(q => k.map(i => q[i]))); gl.uniform4fv(pr.u('nearAt[0]'), pick(0, 1, 2, 3)); gl.uniform4fv(pr.u('nearIs[0]'), pick(4, 5, 6, 9)); gl.uniform2fv(pr.u('nearUp[0]'), pick(7, 8)); }
    b.each(clear, pr, (go, tex) => {
      gl.bindTexture(gl.TEXTURE_2D, tex || none); if (!clear) { go(); return; }
      // (what is clear is drawn last, its nearest face only, over what is behind it)
      gl.colorMask(false, false, false, false); gl.disable(gl.BLEND); go(); gl.colorMask(true, true, true, true);
      gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); if (S.studio.style) gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
      else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      go(); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND);
    });
  };
  const drawHudBatch = (b, vp, clear = false) => {
    const pr = P.solid; common(pr, vp, false); gl.uniform1i(pr.u('bark'), 0); gl.uniform1i(pr.u('nearN'), 0); gl.uniform1i(pr.u('hideN'), 0);
    // Dedicated warm studio key lamp from front-top-left of the camera, unclamped so
    // steep/elevated phone cameras still illuminate plates as warm champagne aluminium.
    const E = S.eye, R = S.right || [1, 0, 0], U = S.up || [0, 1, 0], D = S.dir || [0, 0, 1];
    const hudSun = [
      E[0] - R[0] * 42 + U[0] * 48 + D[0] * 56,
      E[1] - R[1] * 42 + U[1] * 48 + D[1] * 56,
      E[2] - R[2] * 42 + U[2] * 48 + D[2] * 56,
    ];
    const hudFill = [
      E[0] - D[0] * 30 + U[0] * 24 + R[0] * 14,
      E[1] - D[1] * 30 + U[1] * 24 + R[1] * 14,
      E[2] - D[2] * 30 + U[2] * 24 + R[2] * 14,
    ];
    gl.uniform3fv(pr.u('sun'), hudSun);
    gl.uniform3f(pr.u('sunCol'), 1.85, 1.66, 1.38);
    gl.uniform1f(pr.u('crisp'), 0);
    gl.uniform4f(pr.u('loop'), E[0], E[2], 2400, 2400);
    gl.uniform4f(pr.u('hall'), E[0] - 2400, E[2] - 2400, E[0] + 2400, E[2] + 2400);
    gl.uniform1f(pr.u('roof'), Math.max(272, E[1] + 240, hudSun[1] + 80));
    gl.uniform3f(pr.u('glows'), 0.36, 0.44, 0.24);
    gl.uniform3fv(pr.u('lampAt[0]'), new Float32Array([hudFill[0], hudFill[1], hudFill[2], 0, 0, 0, 0, 0, 0, 0, 0, 0]));
    gl.uniform3fv(pr.u('lampCol[0]'), new Float32Array([1.45, 1.22, 0.90, 0, 0, 0, 0, 0, 0, 0, 0, 0]));
    b.each(clear, pr, (go, tex) => {
      gl.bindTexture(gl.TEXTURE_2D, tex || none);
      if (!clear) { go(); return; }
      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      go();
      gl.depthMask(true); gl.disable(gl.BLEND);
    });
  };
  const drawSolids = (vp, flip, clear = false) => drawBatch(batch, vp, flip, clear);
  const bent = pr => { gl.uniform4fv(pr.u('bow[0]'), S.bows); gl.uniform4fv(pr.u('poke[0]'), S.pokes); gl.uniform3fv(pr.u('src[0]'), S.srcs); gl.uniform3fv(pr.u('sway[0]'), S.sways); };
  const drawTape = (vp, flip, halo) => {
    const pr = P.tape; common(pr, vp, flip); maps(pr); bent(pr); gl.uniform1f(pr.u('run'), (S.pos * S.path.length) % LONG); gl.uniform1f(pr.u('len'), S.path.length); gl.uniform1f(pr.u('halo'), halo ? 1 : 0); gl.uniform1f(pr.u('swell'), halo ? 11 : 0);
    gl.bindVertexArray(tapeVao); if (halo) { gl.uniform1i(pr.u('part'), 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, tapeN); return; }
    // the oxide, then over it the clear plastic
    gl.uniform1i(pr.u('part'), 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, tapeN); gl.uniform1i(pr.u('part'), 2); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.drawArrays(gl.TRIANGLE_STRIP, 0, tapeN); gl.depthMask(true); gl.disable(gl.BLEND);
  };
  /** the dark under what stands there, over the floor and its shine */
  const drawFeet = () => {
    const l = S.feet.floor; if (!l.length || !S.crisp) return; const pr = P.foot; gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.u('vp'), false, S.vp); gl.bindVertexArray(footVao); gl.bindBuffer(gl.ARRAY_BUFFER, footBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(l.flatMap(q => q.slice(0, 8))), gl.DYNAMIC_DRAW);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); gl.depthMask(false); gl.disable(gl.DEPTH_TEST); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, l.length); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  };
  const drawSpots = (vp, list, right, up) => { const n = list.length / 8; if (!n) return; const pr = P.spot; gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.u('vp'), false, vp); gl.uniform3fv(pr.u('right'), right); gl.uniform3fv(pr.u('up'), up); gl.bindVertexArray(spotVao); gl.bindBuffer(gl.ARRAY_BUFFER, spotBuf); if (spotMade < list.length) { spotMade = Math.max(4096, list.length); gl.bufferData(gl.ARRAY_BUFFER, spotMade * 4, gl.DYNAMIC_DRAW); } gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(list)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); };

  // how fine it is drawn, by how long the frames have really taken: sharp, less sharp, and then with no shine under things. Down
  // when the middle one of forty is slow. If that did not make it quicker, the picture was not what was slow (a telephone saving its
  // battery shows thirty a second whatever is drawn): it goes back, and stays. Up again after half a minute that was quick, and
  // never to where it has been slow twice
  const FINE = [1, 0.75, 0.5], pace = { list: [], level: 0, since: 0, slow: [0, 0, 0], was: 0, stay: false };
  const paced = (dt, t) => {
    if (dt < 0.004 || dt >= 0.1) { pace.list.length = 0; return; } // (a pause is no slow frame)
    pace.list.push(dt); if (pace.list.length < 40) return;
    const mid = pace.list.sort((a, b) => a - b)[20], was = pace.was; pace.list.length = 0; pace.was = 0;
    if (pace.stay) return;
    if (was && mid > was * 0.9) { --pace.level; pace.stay = true; return; }
    if (mid > 0.024 && pace.level < FINE.length - 1) { ++pace.slow[pace.level++]; pace.since = t; pace.was = mid; }
    else if (pace.level && mid < 0.0175 && t - pace.since > 30 && pace.slow[pace.level - 1] < 2) { --pace.level; pace.since = t; }
  };

  /** the picture as it is now. t: seconds, always going up */
  function draw(t) {
    if (!S.table || gl.isContextLost()) return; S.calls = gl.calls; gl.calls = 0; const dt = clamp(t - S.at, 0, 0.1); paced(t - S.at, t); S.fine = pace.level; S.at = t;
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const dpr = root.devicePixelRatio || 1, d = Math.min(dpr * (dpr < 1.5 ? 2 : 1.5), DPR_CAP) * FINE[pace.level], W = Math.round(w * d), H = Math.round(h * d); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } S.w = w; S.h = h;
    string(); glide(dt);
    // Keep the eye strictly outside bodies even when something moves or is thrown at the camera.
    S._obs = null;
    if (S.guests && S.shown) S.view = insideRoom(S.view);
    camera(); updateFades(dt); hang();
    // the engine says how it is some twenty times a second: between, it goes on as it was going
    const n = S.now, turns = n && (n.state === 'PLAY' || n.state === 'REC') ? n.speed / S.path.length : 0; S.run = turns * dt;
    if (n) { S.pos += turns * dt; let e = n.pos + turns * clamp((n.age || 0) / 1000, 0, 0.3) - S.pos; e -= Math.round(e); S.pos = fract(S.pos + (Math.abs(e) > 0.02 ? e : e * Math.min(1, dt * 6))); }
    S.roll = (S.roll || 0) + turns * dt;
    S.table.things.forEach((x, k) => { const ease = (is, to) => { let e = to - is; e -= Math.round(e); return is + (Math.abs(e) > 0.15 ? e : e * Math.min(1, dt * 14)); }, live = n && n.state !== 'EMPTY'; if (live) { S.turns[k] = ease(S.turns[k] || 0, n.turns[k] || 0); S.swings[k] = ease(S.swings[k] || 0, n.swings[k] || 0); } });
    S.table.heads.forEach((x, k) => { const p = n && n.heads ? Math.min(1, (n.heads[k] || 0) * 2.6) : 0; S.lamp[k] += (p - S.lamp[k]) * Math.min(1, dt * (p > S.lamp[k] ? 18 : 5)); });
    bend(dt); paint(dt, null, canvas.width, canvas.height);
  }
  /** where a drawn look is made before its lines are put on: a picture and its depth */
  let easel = null;
  function dropEasel() {
    if (!easel) return;
    gl.deleteFramebuffer(easel.fb);
    gl.deleteTexture(easel.seen);
    gl.deleteTexture(easel.deep);
    easel = null;
  }
  function onEasel(W, H) {
    if (easel && easel.W === W && easel.H === H) return easel;
    dropEasel();
    const [inside, format, type, where] = root.S88RoomOptics?.depthOf(gl) ||
      [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.DEPTH_ATTACHMENT];
    const seenTex = texture(W, H, gl.RGBA, gl.UNSIGNED_BYTE, gl.RGBA8, null, gl.CLAMP_TO_EDGE);
    const deep = texture(W, H, format, type, inside, null, gl.CLAMP_TO_EDGE, gl.NEAREST);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, seenTex, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, where, gl.TEXTURE_2D, deep, 0);
    return easel = { fb, seen: seenTex, deep, W, H };
  }
  function ink(from, fb, W, H) {
    const pr = P.ink; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(pr.p);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, from.deep); gl.uniform1i(pr.u('deep'), 1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, from.seen); gl.uniform1i(pr.u('seen'), 0);
    gl.uniform1i(pr.u('still'), S.still ? 1 : 0);
    gl.uniform2f(pr.u('px'), 1 / W, 1 / H); gl.uniform1i(pr.u('style'), S.studio.style); gl.uniform1f(pr.u('dot_'), W / S.w); gl.uniform1f(pr.u('wide'), Math.max(1, W / S.w * (S.studio.style === 1 ? 0.7 : 1.1)));
    gl.bindVertexArray(dimVao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
  }
  /** all of it once, into fb (null: the canvas), W by H */
  function paint(dt, onto, W, H) {
    S.studio.style = Math.max(0, (root.S88Tabletop?.STYLES || []).indexOf(S.table.style));
    if (!S.studio.style) dropEasel();
    const easelOf = S.studio.style ? onEasel(W, H) : null, fb = easelOf ? easelOf.fb : onto;
    gather(); batch.set(solids, isClear); const { w, h } = S, X = S.view.x, Z = S.view.y; S.feet = S.guests && S.guests.feet && S.view.d < 700 ? S.guests.feet(X, Z) : NO_FEET;
    S.lampAt = []; S.lampCol = []; S.spots = [];
    if (S.view.d < 900) S.table.heads.forEach((x, k) => { const q = headAt(k), g = root.S88TapeHeads.shine(x, { secs: S.at, ...worksOf(k) }, headFrame(q, q.x - X, q.y - Z)); if (g) S.spots.push(...g); });
    S.table.heads.forEach((x, k) => { const q = headAt(k), c = LIGHTS[x.kind], l = x.kind === 'OFF' ? 0 : S.lamp[k]; S.lampAt.push(q.p.x + q.nx * 0.4 - X, LOW + TALL / 2 + q.up, q.p.y + q.ny * 0.4 - Z); S.lampCol.push(...c.map(v => v * l * 1.5)); if (l > 0.01) { S.spots.push(q.p.x - X, LOW + TALL / 2 + q.up, q.p.y - Z, 6 + l * 5, ...c, l * 0.55, q.x + q.nx * 0.9 - X, LOW + TALL / 2 + 3.6 + q.up, q.y + q.ny * 0.9 - Z, 2.2, ...c, 0.35 + l * 0.6); } });
    while (S.lampAt.length < 12) { S.lampAt.push(0, 0, 0); S.lampCol.push(0, 0, 0); }
    if (S.guests && S.guests.spots) S.spots.push(...S.guests.spots(X, Z));
    if (!S.shot) dust(dt);
    // the pools of light on the floor where heads and logs stand: never smaller on the screen than can be seen from far off
    const pools = [], pool = (x, y, r, px, c, a) => { const [, , w] = screen([x, 0, y]); if (w < 0.5) return; pools.push(x - X, 0.03, y - Z, Math.max(r, px * w / S.unit), ...c, a * 0.4); }, far = clamp((S.view.d - 260) / 500, 0, 1);
    if (far > 0) { S.table.things.forEach((t, k) => { if (!Path.wraps(t)) { const p = where(k); pool(p.x, p.y, 40, 44, t.kind === 'MAGNET' ? [0.9, 0.16, 0.12] : [0.4, 0.6, 1], 0.26 * far); } else if (t.kind !== 'POST') pool(t.x, t.y, 60, 90, [1, 0.72, 0.42], 0.30 * far); else pool(t.x, t.y, 14, 26, [0.65, 0.72, 0.85], 0.10 * far); }); S.table.heads.forEach((x, k) => { if (x.kind === 'OFF') return; const q = headAt(k); pool(q.x, q.y, 55, 80, LIGHTS[x.kind], (0.24 + S.lamp[k] * 0.7) * far); }); guests().forEach(g => pool(g.x, g.y, 55, 80, [1, 0.72, 0.42], (0.22 + (g.loud || 0) * 0.8) * far)); }
    { let b = [1e9, 1e9, -1e9, -1e9]; S.table.things.forEach(t => { if (Path.wraps(t)) { const r = Path.radius(t); b = [Math.min(b[0], t.x - r), Math.min(b[1], t.y - r), Math.max(b[2], t.x + r), Math.max(b[3], t.y + r)]; } }); guests().forEach(g => { b = [Math.min(b[0], g.x - g.r), Math.min(b[1], g.y - g.r), Math.max(b[2], g.x + g.r), Math.max(b[3], g.y + g.r)]; }); S.studio.bounds(b, S.guests?.enclosure?.(), !S.guests || !!S.table.things.length, S.guests?.headroom?.()); }
    S.studio.still = S.still; S.studio.level = (S.table.light ?? 80) / 100;
    if (!shadeFb || !shadeTex) makeShadow();
    S.studio.begin({ vp: S.vp, eye: S.eye, org: [X, Z], d: S.view.d, w, h, unit: S.unit, crisp: S.crisp, shade: shadeTex, lampAt: S.lampAt, lampCol: S.lampCol, rails: S.table.things.filter(t => Path.hangs(t) && t.kind !== 'WEIGHT').flatMap(t => { const r = Math.round((t.y - 30) / 60) * 60 + 30, o = t.y - r; return Math.abs(o) > 2.5 ? [[t.x, r], [t.x, r + (o > 0 ? 60 : -60)]] : [[t.x, r]]; }), hung: aloft() }, dt);
    seen.take(pr => S.studio.light(pr), S.studio.like());
    // ---- the shadows
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.bindFramebuffer(gl.FRAMEBUFFER, shadeFb); gl.viewport(0, 0, SIZE, SIZE); gl.clear(gl.DEPTH_BUFFER_BIT); if (S.crisp) { gl.useProgram(P.depth.p); gl.uniformMatrix4fv(P.depth.u('vp'), false, lvp); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4);
    for (const clear of [false, true]) if (!clear || solids.some(q => q[2] === 18)) batch.each(clear, P.depth, go => go()); // (of what is clear only honey throws one)
    gl.useProgram(P.under.p); gl.uniformMatrix4fv(P.under.u('vp'), false, lvp); gl.uniform2f(P.under.u('org'), X, Z); gl.uniform1f(P.under.u('len'), S.path.length); gl.uniform1f(P.under.u('swell'), 0); bent(P.under); gl.bindVertexArray(tapeVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, tapeN); gl.disable(gl.POLYGON_OFFSET_FILL); }
    // ---- under the table's shine, the room upside down; then the table over it; then the room
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, W, H); gl.clearColor(...S.studio.clear, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const under = mul(S.vp, new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])); if (S.crisp && pace.level < 2 && S.studio.style < 2) { drawSolids(under, true); drawTape(under, true, false); drawSolids(under, true, true); gl.clear(gl.DEPTH_BUFFER_BIT); }
    S.studio.floor(S.crisp && pace.level < 2 && S.studio.style < 2); drawFeet(); S.studio.draw(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.disable(gl.DEPTH_TEST); drawSpots(S.vp, pools, [1, 0, 0], [0, 0, 1]); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); if (S.view.d > 120) drawLine(); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); { const pr = P.ring; gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.u('vp'), false, S.vp); gl.uniformMatrix4fv(pr.u('lvp'), false, lvp); gl.depthMask(false); const on = S.table.dish > 0 ? S.table.things.filter(Path.wraps) : []; if (on.length) { const cx = on.reduce((m, t) => m + t.x, 0) / on.length, cy = on.reduce((m, t) => m + t.y, 0) / on.length; gl.uniform1f(pr.u('broken'), 0); for (let i = 1; i < 7; ++i) { const r = 60 * Math.sqrt(i / 7); gl.uniformMatrix4fv(pr.u('model'), false, place(cx - X, 0.015, cy - Z, 0, r, 1, r)); gl.uniform3fv(pr.u('col'), [0.4, 0.6, 1]); gl.uniform1f(pr.u('glow'), 0.02 + 0.07 * S.table.dish / 100); gl.bindVertexArray(meshes.ring.vao); gl.drawElements(gl.TRIANGLES, meshes.ring.n, gl.UNSIGNED_INT, 0); } } // (hollowed: its lines, closer where it is steeper)
      gl.uniform1i(pr.u('style'), S.studio.style);
      if (easelOf) gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1f(pr.u('broken'), 1);
      for (const [id, g] of [[S.over, 0.34], [S.sel, 0.62]]) { const q = id && spot(id); if (!q) continue; { const w = screen([q.x, 0, q.z])[2]; if (w < 0.5) continue; q.r = Math.max(q.r, 11 * w / S.unit); } gl.uniformMatrix4fv(pr.u('model'), false, place(q.x - X, 0.03, q.z - Z, 0, q.r, 1, q.r)); gl.uniform3fv(pr.u('col'), [0.80, 0.62, 0.30]); gl.uniform1f(pr.u('glow'), g); gl.bindVertexArray(meshes.ring.vao); gl.drawElements(gl.TRIANGLES, meshes.ring.n, gl.UNSIGNED_INT, 0); } gl.depthMask(true); }
    gl.disable(gl.BLEND); const ribbon = S.unit * TALL / S.view.d > 3.2; drawSolids(S.vp, false); if (ribbon) drawTape(S.vp, false, false); drawSolids(S.vp, false, true);
    if (S.guests?.optics) root.S88RoomOptics.draw(gl, {
      eye: S.eye, to: standing(S.view).look, lens: { vp: S.vp, fov: S.shot ? S.shot.fov : fov() }, size: [W,H],
      lights: { sun, level: S.studio.level, glass: S.guests.optics }, scene,
    });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); if (ribbon) drawTape(S.vp, false, true); drawSpots(S.vp, S.spots, S.right, S.up); gl.depthMask(true); gl.disable(gl.BLEND);
    if (!S.shot) second();
    if (easelOf) {
      ink(easelOf, onto, W, H);
      if (S.shot && onto) {
        // Keep the lens's depth of field after the full-screen color pass.
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, easelOf.fb);
        gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.DEPTH_BUFFER_BIT,gl.NEAREST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, onto);
      } else gl.clear(gl.DEPTH_BUFFER_BIT);
    }
    const look = S.studio.style; S.studio.style = 0; // (what one presses is not drawn by hand)
    if (!S.shot && S.hudFrame) {
      const d = S.hud.dim ? S.hud.dim() : 0;
      if (d > 0.01) {
        gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(P.dim.p); gl.uniform1f(P.dim.u('dim'), d); gl.bindVertexArray(dimVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
      }
      if (S.hudFrame.front?.length) {
        gl.clear(gl.DEPTH_BUFFER_BIT);
        hudBatch.set(S.hudFrame.front, isClear);
        drawHudBatch(hudBatch, S.vp, false);
        drawHudBatch(hudBatch, S.vp, true);
      }
    }
    S.studio.style = look;
    gl.bindVertexArray(null);
  }
  /** WHAT THE CAMERAS ASK FOR: all that stands here as a snapshot says it stood (ui/room/camera.js), seen from anywhere, with that eye's own
   *  culling and no marks of choosing. eye: { eye, to: [x, y, how high], lens: how far it sees up and down, in radians }. target: { fb, width, height } */
  function render(snapshot, { eye, to, lens = 0.6, up = [0, 1, 0] }, target) {
    if (!S.table || gl.isContextLost()) return null; S.guests?.take?.(snapshot); string(); if (!S.bows) bend(0);
    const was = { ...S }, kept = { lvp, sun }, w = target.width, h = target.height, from = [eye[0] - to[0], eye[2], eye[1] - to[1]], at = [0, to[2], 0], dir = unit(sub(from, at)), right = unit(cross(up, dir)), far = Math.max(1, Math.hypot(...sub(from, at)));
    const near = Math.max(0.5, far * 0.02), end = far * 30 + 900, vp = mul(persp(lens, w / h, near, end), lookAt(from, at, up));
    try {
      Object.assign(S, { shot: { eye: from, dir, right, up: cross(dir, right), fov: lens, vp }, view: { x: to[0], y: to[1], h: 0, d: clamp(far * 1.3, 90, 1200), yaw: 0, pitch: 0.4 }, w, h, at: snapshot.secs, sel: '', over: '', sunYaw: 0 });
      camera(); hang(); S.reach = 200; paint(0, target.fb, w, h);
    } finally { for (const k of Object.keys(S)) if (!(k in was)) delete S[k]; Object.assign(S, was); ({ lvp, sun } = kept); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    return { near, end, far };
  }
  // A solid view shares this frame's batch, lights and shadows. No selection marks, no recursive glass.
  function scene(eye, to, lens, target, depthOnly = false) {
    const studio = S.studio, was = studio.state.f;
    const vp = lens.vp || mul(persp(lens.fov, target.width / target.height, .1, 6000), lookAt(eye, to, [0,1,0]));
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb); gl.viewport(0, 0, target.width, target.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    studio.state.f = { ...was, eye, vp, hung: [] };
    studio.floor(); studio.draw();
    if (depthOnly) {
      // The lamp samples depth alone. Keep walls, floor and opaque blockers.
      gl.useProgram(P.depth.p);
      gl.uniformMatrix4fv(P.depth.u('vp'), false, vp);
      batch.each(false, P.depth, go => go());
      if (tapeN) drawTape(vp, false, false);
      studio.state.f = was;
      return;
    }
    drawSolids(vp, false);
    if (tapeN) drawTape(vp, false, false);
    drawSolids(vp, false, true);
    studio.state.f = was;
  }
  /** a second look, in a part of the picture: renders only the active piano/works object(s) rather than the full scene */
  function second() {
    const q = S.window; if (!q) { dropCutaway(); return; }
    const only = cutawaySolids(solids, q, S.windowTarget);
    if (!only.length) return;
    if (!cutawayBatch) cutawayBatch = Batch.make(gl);
    cutawayBatch.set(only.map(r => (r.fixed || r.joint ? r.slice() : r)), isClear);
    const [l, t, w, h] = q.rect, k = canvas.width / S.w, F = 0.3, far = q.wide / 2 / (Math.tan(F / 2) * w / h), to = [q.at[0] - S.view.x, q.at[2], q.at[1] - S.view.y];
    const from = [to[0] + Math.sin(q.yaw) * Math.cos(q.pitch) * far, to[1] + Math.sin(q.pitch) * far, to[2] + Math.cos(q.yaw) * Math.cos(q.pitch) * far], vp = mul(persp(F, w / h, far * 0.3, far * 4), lookAt(from, to, [0, 1, 0]));
    const box = [Math.round(l * k), Math.round(canvas.height - (t + h) * k), Math.round(w * k), Math.round(h * k)]; gl.viewport(...box); gl.scissor(...box); gl.enable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    S.eye2 = from; drawBatch(cutawayBatch, vp, false); drawBatch(cutawayBatch, vp, true); S.eye2 = null; gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, canvas.width, canvas.height); gl.bindVertexArray(null);
  }
  /** what comes off the tape at a log: flakes, falling, and gone */
  function dust(dt) {
    const T = S.table, n = S.now; if (!S.still && n && S.view.d < 900) T.things.forEach((t, k) => { if (!Path.LOGS.includes(t.kind)) return; const much = Math.min(1, (n.taking[k] || 0) * 9) * (S.run > 0 ? 1 : 0); if (Math.random() < much * dt * 70 && S.dust.length < 260) { const p = Path.point(S.path, t.at + (Math.random() - 0.5) * 0.012), v = 3 + Math.random() * 5; S.dust.push({ x: p.x, y: LOW + Math.random() * TALL, z: p.y, vx: p.ux * v + (Math.random() - 0.5) * 3, vy: 1 + Math.random() * 3, vz: p.uy * v + (Math.random() - 0.5) * 3, a: 1, r: 0.1 + Math.random() * 0.22 }); } });
    // where the tape lies on itself, flakes from between the two, thrown the way each runs
    if (!S.still && n && n.rubbing && S.view.d < 900 && S.run > 0) S.path.rubs.forEach((r, i) => { const much = Math.min(1, (n.rubbing[i] || 0) * 14); if (much <= 0) return; for (let go = much * dt * 90; go > 0 && S.dust.length < 320; --go) { if (Math.random() > go) break; const e = Math.random() < 0.5, p = Path.point(S.path, (e ? r.at : r.on) + (Math.random() - 0.5) * (r.len + 0.8) / S.path.length), v = 5 + Math.random() * 9; S.dust.push({ x: p.x, y: p.z - Path.MID + LOW + (0.55 + Math.random() * 0.45) * TALL, z: p.y, vx: p.ux * v + (Math.random() - 0.5) * 5, vy: 3 + Math.random() * 5, vz: p.uy * v + (Math.random() - 0.5) * 5, a: 1, r: 0.09 + Math.random() * 0.2 }); } });
    S.dust = S.dust.filter(q => { q.vy -= 9 * dt; q.vx *= 1 - dt; q.vz *= 1 - dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < 0.08) { q.y = 0.08; q.vx = q.vz = q.vy = 0; q.a -= dt * 0.35; } S.spots.push(q.x - S.view.x, q.y, q.z - S.view.y, q.r * 2.4, 1, 0.52, 0.2, q.a * 0.9); return q.a > 0; });
  }
  /** the ring on the table under a thing */
  function spot(id) { const k = +id.slice(1), g = guest(id); if (g) return { x: g.x, z: g.y, r: g.r * 1.12 + 1 }; if (id[0] !== 'h' && id[0] !== 't') return null; if (id[0] === 'h') { if (!S.table.heads[k]) return null; const q = headAt(k); return { x: q.x + q.nx * 0.9, z: q.y + q.ny * 0.9, r: 3.1 }; } const t = S.table.things[k]; if (!t) return null; if (!Path.wraps(t)) { const p = where(k); return { x: p.x, z: p.y, r: t.kind === 'MARBLE' ? Path.radius(t) + 1 : 3.4 }; } return { x: t.x, z: t.y, r: Path.radius(t) * (t.kind === 'POST' ? 1.35 : 1) + 1.1 }; }
  const middle = id => { const k = +id.slice(1), g = guest(id); if (g) return g.middle || [g.x, (g.low || 0) + g.h * 0.55, g.y, g.r]; if (id[0] !== 'h' && id[0] !== 't') return null; if (id[0] === 'h') { const q = headAt(k); return [q.x + q.nx * 0.6, LOW + 3 + q.up, q.y + q.ny * 0.6, 1.9]; } const t = S.table.things[k]; if (!t) return null; if (t.kind === 'MAGNET') { const m = magnetAt(k); return [m.x, m.y, m.z, 2.2]; } if (!Path.wraps(t)) { const p = where(k); return t.kind === 'MARBLE' ? [p.x, Path.radius(t), p.y, Path.radius(t)] : [p.x + p.uy * 2, p.z - 2, p.y - p.ux * 2, 2]; } if (Path.hangs(t)) { const h = S.hangs[k]; return h ? [h.c[0], h.c[1], h.c[2], Path.radius(t) + 1] : [t.x, Path.height(t), t.y, 3]; } return [t.x, t.kind === 'POST' ? Path.height(t) + 0.7 : 6, t.y, Path.radius(t)]; };
  /** the thing under a point of the canvas, within `reach` pixels of it. all: those that stand too close together there to be told apart */
  function pick(x, y, reach = 26) {
    if (!S.vp || !S.table) return null; let best = null;
    const near = (id, pts, r, front, room) => { for (const p of pts) { const [a, b, w] = screen(p); if (w < 0.5) continue; const off = Math.max(0, Math.hypot(a - x, b - y) - r * S.unit / w), d = off - Math.min(front, front * S.unit / w / 4); if (room && best && best.on && !best.room && w > best.w) continue; /* (a thing behind the log that is pressed is not what is pressed) */ if (d < reach && (!best || d < best.d)) best = { id, d, w, on: !off, room }; } };
    S.table.heads.forEach((h, k) => { const q = headAt(k); near('h' + k, [[q.x + q.nx * 0.6, LOW + 5 + q.up, q.y + q.ny * 0.6], [q.x + q.nx * 0.6, LOW + 1 + q.up, q.y + q.ny * 0.6]], 1.9, 8); });
    S.table.things.forEach((t, k) => { if (t.kind === 'MAGNET') { const m = magnetAt(k); near('t' + k, [[m.x, m.y, m.z]], 2.2, 10); } else if (!Path.wraps(t)) { const [a, b, c, r] = middle('t' + k); near('t' + k, [[a, b, c]], r, 12); } else if (Path.hangs(t)) { const [a, b, c, r] = middle('t' + k); near('t' + k, t.kind === 'WEIGHT' ? [[a, b, c], [a, b - 12, c]] : [[a, b, c], [a, b + 8, c]], r, 6); } else { const r = Path.radius(t), H = t.kind === 'POST' ? Path.height(t) - Path.MID : 0; near('t' + k, [...(H > 4 ? [0.25, 0.5, 0.75].map(f => [t.x, H * f, t.y]) : []), [t.x, 2 + H, t.y], [t.x, 6 + H, t.y], [t.x, 10 + H, t.y]], r * 0.95, 0); } });
    for (const g of guests()) {
      if(g.picks) {
        for(const p of g.picks) near(g.id,[p],p[3],7,true);
        continue;
      }
      near(g.id, [0.15, 0.4, 0.65, 0.9].map(f => [g.x, (g.low || 0) + g.h * f, g.y]).concat(g.more || []), g.r * 0.72, 6, true);
    }
    if (best) { const [a, b, w] = screen(middle(best.id)), tiny = middle(best.id)[3] * S.unit / w < 5; best.all = tiny ? ids().filter(id => { const [c, d, e] = screen(middle(id)); return e > 0.5 && Math.hypot(a - c, b - d) < 13; }) : [best.id]; if (!best.all.length) best.all = [best.id]; }
    return best;
  }
  const ids = () => [...S.table.heads.map((_, k) => 'h' + k), ...S.table.things.map((_, k) => 't' + k), ...guests().map(g => g.id)];
  /** what is too small to be seen for itself, for a mark on it of one size: [{ id, x, y, all }], those too close to tell apart as one */
  function marks() {
    if (!S.vp || !S.table || S.view.d < 200) return []; const out = [], rank = id => (id === S.sel ? 0 : guest(id) ? 1 : id[0] === 'h' ? (S.table.heads[+id[1]].kind === 'OFF' ? 4 : 1) : S.table.things[+id.slice(1)].kind === 'POST' ? 5 : 2);
    for (const id of ids().sort((a, b) => rank(a) - rank(b))) { const m = middle(id), [x, y, w] = screen(m); if (w < 0.5 || x < 4 || y < 4 || x > S.w - 4 || y > S.h - 4 || m[3] * S.unit / w > 7) continue; const by = out.find(o => Math.hypot(o.x - x, o.y - y) < 13); if (by) by.all.push(id); else out.push({ id, x, y, all: [id], post: rank(id) > 3 }); }
    return out;
  }
  /** where a point of the canvas is on the floor, `up` over it; null over the horizon */
  const standing = v => { const s = Studio.stand({ ...v, yaw: v.yaw + (tall() ? Math.PI / 2 : 0), pitch: Math.min(1.5, v.pitch + (tall() ? 0.1 : 0)) }, S.studio.room()), h = v.h || 0; if (h) { s.eye[1] += h; s.look[1] += h; } return s; };
  /** the line of sight through a point of the canvas: { from, dir }, from the view's middle */
  const sight = (x, y, v = S.view) => { const f = frameOf(v), k = Math.tan(fov(v) / 2), a = (x / S.w * 2 - 1) * k * S.w / S.h, b = (1 - y / S.h * 2) * k; return { from: standing(v).eye, dir: [0, 1, 2].map(i => -f.dir[i] + f.right[i] * a + f.up[i] * b) }; };
  function floor(x, y, up = 0, v = S.view) {
    const { from, dir } = sight(x, y, v), t = (up - from[1]) / dir[1]; if (Math.abs(dir[1]) < 0.02 || !(t > 0)) return null; return [v.x + from[0] + dir[0] * t, v.y + from[2] + dir[2] * t];
  }
  // Zoom the lens only after a dolly reaches a wall. On the way back,
  // restore the normal field of view before moving closer.
  const zoomed = (v, by) => {
    if (!S.guests) return within({ ...v, d: v.d / by });
    const span = v.d * (v.lens || 1) / by;
    const g = within({ ...v, d: Math.min(span, by > 1 || v.lens > 1 ? v.d : MOST) }, by > 1 ? 'zoom' : 'fly');
    g.lens = clamp(span/g.d, 1, widest());
    return g;
  };
  // An overview aims at the instrument bodies instead of the floor under
  // them. Solve for the lens using the actual constrained eye position.
  const overviewOf = () => {
    syncBounds();
    const pts = everything();
    if (!pts.length) return null;
    const mid = i => (Math.min(...pts.map(p => p[i])) + Math.max(...pts.map(p => p[i]))) / 2;
    const v = best();
    const g = insideRoom({ ...v, x: mid(0), y: mid(1), h: Math.max(0,mid(2)-EYE),
      pitch: .75 - (tall() ? .1 : 0), d: Math.max(240,v.d), lens: 1 }, null, 'fly');
    const box = projectBox(pts,g);
    if (box) {
      const u = Math.max(1 - 2*box.minX/S.w, 2*box.maxX/S.w - 1);
      const w = Math.max(1 - 2*box.minY/S.h, 2*box.maxY/S.h - 1);
      g.lens = clamp(Math.max(u/.82,w/.72,1.35),1,widest());
    }
    return g;
  };
  const overview = () => {
    const g = overviewOf();
    if (!g) return;
    S.hidden.clear(); S.follow = false; S.quick = false; S.goal = g;
  };
  // The walls can stop the eye before the whole room is in the picture.
  // Then the overview shows it, and not a view that cuts heads off.
  const uncut = v => {
    if (!S.guests) return v;
    const box = projectBox(everything(), v);
    const cut = !box || box.minX < 0 || box.maxX > S.w || box.minY < 0 || box.maxY > S.h;
    return cut && overviewOf() || v;
  };
  // Translate parallel to the picture. Floor intersections flip or disappear
  // at the horizon, and make a drag on a raised instrument run away.
  const panRoom = (v, from, to) => {
    const f = frameOf(v), cm = 2*v.d*Math.tan(fov(v)/2)/S.h;
    const dx = from[0]-to[0], dy = to[1]-from[1];
    const delta = i => cm*(dx*f.right[i]+dy*f.up[i]);
    const h = Math.max(0,(v.h||0)+delta(1));
    return insideRoom({ ...v, h, x:v.x+delta(0), y:v.y+delta(2) }, null, 'pan');
  };
  const look = (g, quick) => { S.follow = false; S.quick = !!quick; S.goal = within(g, 'fly'); };
  return {
    /** close to these places, [[x, y, how high], ...], seen from there: soon there, for a hand is waiting */
    crane: (/** @type {CameraFrame} */ frame,/** @type {boolean} */ slowly) => look(craneView(frame),!slowly),
    near: (pts, yaw, pitch, slowly) => look(holding(pts, { ...S.view, yaw: yaw - (tall() ? Math.PI / 2 : 0), pitch }, 1, S.locked ? [4, S.w < 700 ? 108 : 60, 4, 72] : null), !slowly),
    /** closer by so much about a place [x, how high, y], which comes to stand at this point of the canvas */
    about: (p, x, y, by) => {
      const v = S.goal || S.view, g = { ...within({ ...v, d: v.d / by }), h: 0 }, f = frameOf(v), e = standing(v).eye, q = [v.x + e[0] - p[0], e[1] - p[1], v.y + e[2] - p[2]];
      const { from, dir } = sight(x, y, g), far = Math.max(LEAST / 2, dot(q, f.dir) * g.d / v.d), eye = p.map((a, i) => a - dir[i] * far); look({ ...g, x: eye[0] - from[0], h: eye[1] - from[1], y: eye[2] - from[2] }, true);
    },
    /** a second look, or null: { rect: [left, top, wide, high] px of the canvas, at: [x, y, how high], yaw, pitch, wide: cm across, slot? } */
    window: (/** @type {{ rect: [number, number, number, number], at: TableVec3, yaw: number, pitch: number, wide: number, slot?: number } | null} */ q) => { S.window = q; if (!q) dropCutaway(); },
    windowTarget: (/** @type {number | null | undefined} */ slot) => { S.windowTarget = slot != null && slot >= 0 ? slot : null; },
    shadowSize: SIZE,
    dprCap: DPR_CAP,
    releaseTransient: dropTransient,
    /** where it is all seen from: [x, how high, y] */
    eye: () => { const e = standing(S.view).eye; return [S.view.x + e[0], e[1], S.view.y + e[2]]; },
    /** camera eye position [x, h, y] for any candidate view `v` */
    eyeAt: v => { const vv = v || S.goal || S.view, e = standing(vv).eye; return [vv.x + e[0], e[1], vv.y + e[2]]; },
    /** project world point [x, h, y] into screen [sx, sy, depth] under any candidate view `v` */
    projectAt: (p, v) => {
      const vv = v || S.goal || S.view;
      const m = v ? vpOf(vv) : S.vp;
      if (!m) return [0, 0, -1];
      const q = project(m, [p[0] - vv.x, p[1], p[2] - vv.y]);
      return [(q[0] * 0.5 + 0.5) * S.w, (0.5 - q[1] * 0.5) * S.h, q[2]];
    },
    /** clamp any candidate view strictly inside the room's sealed walls & ceiling */
    clampView: (v, extra = null) => insideRoom(v, extra),
    /** gently glide the camera to view `v` and leave it there */
    setView: (v, quick) => { S.hidden.clear(); look(v, quick); },
    /** the line of sight through a point of the canvas: { from: [x, h, y], dir } */ ray: (x, y) => { const q = sight(x, y); return { from: [S.view.x + q.from[0], q.from[1], S.view.y + q.from[2]], dir: q.dir }; },
    draw, render, pick, floor, marks, picture, state: S, gl,
    // Photograph a single miniature on the Room ground. Fit all transformed
    // vertices, including long necks and off-centre parts, in the shelf frame.
    /** @param {RoomDrawRow[]} rows */
    portrait(rows) {
      const w = Math.min(gl.drawingBufferWidth, Math.floor(gl.drawingBufferHeight * 1.6));
      const h = Math.floor(w / 1.6);
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
      for (const [{ v }, m] of rows) {
        const [xx=0,yx=0,zx=0,, xy=0,yy=0,zy=0,, xz=0,yz=0,zz=0,, tx=0,ty=0,tz=0] = m;
        for (let i = 0; i < v.length; i += 8) {
          const a = v[i] ?? 0, b = v[i+1] ?? 0, c = v[i+2] ?? 0;
          const x = xx*a + xy*b + xz*c + tx;
          const y = yx*a + yy*b + yz*c + ty;
          const z = zx*a + zy*b + zz*c + tz;
          x0 = Math.min(x0, x); x1 = Math.max(x1, x);
          y0 = Math.min(y0, y); y1 = Math.max(y1, y);
          z0 = Math.min(z0, z); z1 = Math.max(z1, z);
        }
      }
      if (!(x1 > x0 && y1 > y0 && w && h)) throw Error('Empty miniature');
      const scale = .9 * Math.min(w / (x1 - x0), h / (y1 - y0));
      const sx = 2 * scale / w, sy = 2 * scale / h, sz = -1.8 / Math.max(1, z1 - z0);
      const vp = new Float32Array([sx,0,0,0, 0,sy,0,0, 0,0,sz,0,
        -sx*(x1+x0)/2, -sy*(y1+y0)/2, -sz*(z1+z0)/2, 1]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      if (!S.studio) throw Error("Room is not ready");
      gl.clearColor(...S.studio.clear, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      hudBatch.set(rows, isClear);
      drawHudBatch(hudBatch, vp);
      drawHudBatch(hudBatch, vp, true);
      const photo = document.createElement('canvas');
      photo.width = w; photo.height = h;
      photo.getContext('2d')?.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h);
      return Object.assign(photo, { projection: vp });
    },
    table: t => { S.table = t; }, guests: G => { S.guests = G; }, hud: H => { S.hud = H; }, mesh, select: id => { S.sel = id || ''; }, hover: id => { S.over = id || ''; }, still: on => { S.still = !!on; }, pads: (...p) => { if (p.join() !== S.pads.join()) { S.pads = p; S.fitted = ''; } }, held: on => { S.held = !!on; },
    now: n => { if (n && n !== S.now && n.moves) { const t = performance.now(); if (!S.moves || n.moves.some((v, i) => v !== S.moves[i]) || n.moves.length !== S.moves.length) { S.moved = S.moves && S.moves.length === n.moves.length && t - S.movedAt < 400 ? S.moves : null; S.movedIn = clamp(t - S.movedAt, 16, 120) || 50; S.movedAt = t; S.moves = n.moves.slice(); } } S.now = n; S.nowAt = performance.now(); if (!n || (n.state !== 'PLAY' && n.state !== 'REC')) S.have = n && n.state === 'ARMED' && S.have ? 1 : 0; else S.have = 1; },
    /** closer (by > 1) or farther about a point of the canvas */
    overview,
    /** as far off as it goes */
    get farthest() { return S.guests ? (S.goal || S.view).lens >= widest() : (S.goal || S.view).d >= (S.most || MOST) * 0.99; },
    zoom: (x, y, by, manual = true) => {
      if (manual) S.hidden.clear();
      const v = S.goal || S.view, g = zoomed(v,by), k = g.d / v.d, up = v.h || 0;
      if (S.guests && (g.lens > 1 || v.lens > 1)) {
        const ratio = k*g.lens/(v.lens || 1);
        const centre = [S.w/2,S.h/2];
        look(panRoom(g, [x,y], [x+(x-centre[0])*(ratio-1)/ratio,y+(y-centre[1])*(ratio-1)/ratio]),true);
        return;
      }
      let w = floor(x, y, EYE + up, v);
      const tall_ = guests().filter(q => q.h > 120); if (S.path && (tall_.length || S.path.parts.some(q => q.hung))) { // (or about the tape, or what holds it, or a tall thing, up in the air under the pointer)
        let best = null, d = 30; const see = (p, r = 0) => { const [a, b, z] = screen(p), l = z > 0.5 ? Math.hypot(a - x, b - y) - r * S.unit / z : 1e9; if (l < d) { d = l; best = p; } }; for (const q of S.path.parts) if (q.hung) for (let i = 0; i <= 24; ++i) { const p = airAt(q, i / 24).p; see(p); } S.table.things.forEach((t, i) => { if (Path.hangs(t)) { const m = middle('t' + i); see(m.slice(0, 3), m[3]); } }); for (const q of tall_) for (let i = 1; i <= 24; ++i) see([q.x, q.h * i / 24, q.y], q.r);
        if (best) { look({ ...g, x: best[0] - k * (best[0] - v.x), y: best[2] - k * (best[2] - v.y), h: Math.max(0, best[1] - EYE - k * (best[1] - EYE - up)) }, true); return; } if (up) g.h = Math.max(0, up * Math.min(1, k)); }
      look(w && Math.hypot(w[0] - v.x, w[1] - v.y) < v.d * 4 ? { ...g, x: w[0] - k * (w[0] - v.x), y: w[1] - k * (w[1] - v.y) } : g, true); },
    /** the floor drawn along from one point of the canvas to another */
    pan: (from, to) => {
      S.hidden.clear();
      if (S.guests) { S.follow = false; S.goal = null; S.view = panRoom(S.view,from,to); return; }
      const v = S.view, a = floor(from[0], from[1], EYE + (S.view.h || 0)), b = floor(to[0], to[1], EYE + (S.view.h || 0)); if (!a || !b) return; const l = Math.hypot(a[0] - b[0], a[1] - b[1]), k = l > v.d * 1.5 ? v.d * 1.5 / l : 1; S.follow = false; S.goal = null; S.view = insideRoom({ ...v, x: v.x + (a[0] - b[0]) * k, y: v.y + (a[1] - b[1]) * k }); },
    /** two fingers: closer by so much about where they are, and turned with them */
    pinch: (x, y, by, twist) => { S.hidden.clear(); const v = S.view, w = floor(x, y, EYE + (S.view.h || 0)), g = zoomed({ ...v, yaw: v.yaw + twist },by); S.follow = false; S.goal = null; S.view = g; const n = w && floor(x, y, EYE + (S.view.h || 0)); if (n && Math.hypot(n[0] - w[0], n[1] - w[1]) < v.d * 2) S.view = insideRoom({ ...g, x: g.x + w[0] - n[0], y: g.y + w[1] - n[1] }); },
    frameSlot,
    clearFraming: () => { S.hidden.clear(); },
    hidden: () => [...S.hidden],
    /** @param {string} id */
    isHidden: id => S.hidden.has(id) || (S.fades.get(id)?.alpha ?? 1) < 0.02,
    fading: () => [...S.fades.entries()].map(([id, q]) => ({ id, alpha: q.alpha })),
    /** @param {string} id */
    setFocus: (id, locked = false) => { S.focusId = id || ''; S.focusSel = S.sel; S.locked = !!locked; },
    projectBox: (slot, v) => projectBox(corners(typeof slot === 'string' ? slot : 'g' + slot), v || S.goal || S.view),
    visibleOcclusion: (slot, v) => {
      const vv = v || S.goal || S.view;
      const pts = corners('g' + slot);
      if (!pts.length) return [];
      const tb = projectBox(pts, vv);
      if (!tb) return [];
      let cx = 0, cy = 0, ch = 0;
      for (const p of pts) { cx += p[0]; cy += p[1]; ch += p[2]; }
      cx /= pts.length; cy /= pts.length; ch /= pts.length;
      const st = standing(vv), ex = vv.x + st.eye[0], ey = st.eye[1], ez = vv.y + st.eye[2];
      const tDist = Math.hypot(cx - ex, ch - ey, cy - ez);
      const tArea = Math.max(1, tb.w * tb.h);
      const hits = [];
      for (const og of guests()) {
        if (og.id === 'g' + slot || S.hidden.has(og.id)) continue;
        const gPts = corners(og.id);
        if (!gPts.length) continue;
        let nearDist = Infinity;
        for (const p of gPts) {
          const dd = Math.hypot(p[0] - ex, p[2] - ey, p[1] - ez);
          if (dd < nearDist) nearDist = dd;
        }
        if (nearDist >= tDist - 2) continue;
        const ob = projectBox(gPts, vv);
        if (!ob) continue;
        const ox = Math.max(0, Math.min(tb.maxX, ob.maxX) - Math.max(tb.minX, ob.minX));
        const oy = Math.max(0, Math.min(tb.maxY, ob.maxY) - Math.max(tb.minY, ob.minY));
        const cov = (ox * oy) / tArea;
        if (cov > 0) hits.push({ id: og.id, coverage: cov });
      }
      return hits;
    },
    step: (x, y) => { const v = S.goal || S.view, f = frameOf(v), l = Math.hypot(f.up[0], f.up[2]) || 1, s = v.d * 0.12; look({ ...v, x: v.x + (f.right[0] * x + f.up[0] / l * y) * s, y: v.y + (f.right[2] * x + f.up[2] / l * y) * s }, true); },
    turn: (yaw, pitch) => { S.hidden.clear(); const v = S.goal || S.view; S.follow = false; S.goal = null; S.view = within({ ...v, yaw, pitch }); },
    all: straight => { S.hidden.clear(); S.quick = false; S.follow = true; S.straight = straight ? performance.now() + 700 : 0; /* (a table just chosen is strung a moment after) */ if (S.table) { string(); S.goal = straight ? best() : allOf(); S.most = Math.max(400, S.goal.d * 2.5); S.fitted = S.tapeKey + (S.guests ? S.guests.key : '') + S.w + 'x' + S.h; } },
    go: list => { S.hidden.clear(); S.quick = false; if (!S.path) return; S.follow = false; S.goal = within(holding(list.flatMap(corners), S.goal || S.view, list.length > 1 ? 0.7 : guest(list[0])?.pts || guest(list[0])?.h > 120 ? 0.9 : 0.34)); },
    /** what to ask the engine for next: the whole tape, a long one in eight parts, and what of it is by the view's middle */
    asks: () => {
      const len = S.path ? S.path.length : 1; if (len < 1200) { S.close[1] = 0; return [BINS, 0, 1, 0]; }
      if (S.turnAsk++ % 2) { const k = S.slice++ % 8; return [BINS / 8, k / 8, (k + 1) / 8, k * BINS / 8]; }
      const half = Math.min(0.45, Math.max(150, S.view.d * 1.2) / len), u = fract(S.pos - Path.nearest(S.path, S.view.x, S.view.y).s + 2); return [BINS / 2, u - half, u + half, -1];
    },
    map: (u, ask) => {
      const n = ask[0], to = ask[3] < 0 ? new Uint8Array(n * 8) : whole, W = ask[3] < 0 ? n : BINS, at = Math.max(0, ask[3]);
      for (let i = 0; i < n; ++i) { const o = i * 5, q = at + i; to[q * 4] = u[o]; to[q * 4 + 1] = u[o + 1]; to[q * 4 + 2] = u[o + 2]; to[q * 4 + 3] = u[o + 3]; to[(W + q) * 4] = Math.min(255, Math.sqrt(u[o + 4] / 255) * 255); }
      if (ask[3] < 0) S.close = [fract((ask[1] + ask[2]) / 2 + 1), (ask[2] - ask[1]) / 2, 0];
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ask[3] < 0 ? closeTex : mapTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, 2, gl.RGBA, gl.UNSIGNED_BYTE, to);
    },
    /** a moving picture for a part to show: { tex, put(canvas), end() } */
    film: () => { const p = { tex: texture(1, 1, gl.RGBA, gl.UNSIGNED_BYTE, gl.RGBA8, new Uint8Array([4, 4, 6, 255]), gl.CLAMP_TO_EDGE), put: canvas => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas); }, end: () => gl.deleteTexture(p.tex) }; return p; },
    bark: (kind, a, b) => { const q = barks[kind] || (barks[kind] = { gen: 0 }); q.bands = [a, b]; q.relief = null; if (q.tex) gl.deleteTexture(q.tex); q.tex = null; ++q.gen; q.real = true; }, barked: kind => !!(barks[kind] && barks[kind].real),
    /** what is to be made again by others when the picture's context has come back */
    renewed: (/** @type {() => void} */ fn) => {
      renewedFns.add(fn);
      S.renewed = () => { for (const f of [...renewedFns]) f(); };
      return () => { renewedFns.delete(fn); };
    },
    end: () => {
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') document.removeEventListener('visibilitychange', onVisibility);
      dropTransient();
      solids.length = 0;
      S.guests?.end?.();
      if (S.guests?.video) root.S88Host?.pictures()?.release(gl);
      canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', back); endBatches(); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); },
    BINS, where: k => where(k), middle: id => (S.table && S.vp ? middle(id) : null), at: p => screen(p),
  };
}
/** what a room is told of the tape by the engine, on whichever page it is: the picture of it, some seven times a second, and the
 *  bark of its logs once. w: the page the song is in */
function feed(room, w) {
  const { S88: M, S88App: A } = w, bytes = s => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; ++i) u[i] = t.charCodeAt(i); return u; }; let asked = false, at = 0, live = true;
  return {
    barks() { for (const kind of A.tapeKinds.logs) Promise.resolve(M.call('tableBark', kind, 512)).then(l => { if (live && Array.isArray(l) && l.length === 1024) room.bark(kind, l.slice(0, 512), l.slice(512)); }).catch(() => {}); },
    now() { const n = A.tapeNow() || {}; n.rate = M.sampleRate(); n.age = w.performance.now() - (n.when || 0); return n; },
    map(t, n) { if (!n.state || n.state === 'EMPTY' || asked || t - at <= 140) return; asked = true; at = t; const ask = room.asks(); Promise.resolve(M.call('tableMap', ask[0], ask[1], ask[2])).then(s => { if (live && typeof s === 'string') { const u = bytes(s); if (u.length === ask[0] * 5) room.map(u, ask); } }).catch(() => {}).then(() => { asked = false; }); },
    end() { live = false; },
  };
}
root.S88TapeRoom = {
  feed, make, isPhone, dprCapFor, shadowSizeFor, cutawaySolids, LIGHTS, PICTURE, shapes: { shape, push, lathe, box, tube }, place, mul };
})(window);
