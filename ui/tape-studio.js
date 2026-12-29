// THE TAPE TABLE's studio: the room its tape stands in, and the light in it. Centimetres, true to scale: walls of foam wedges,
// oak slats and perforated panels, a boarded floor, a control room's window, and a ceiling with rails to hang tape from. Plain
// WebGL 2, drawn by the page it is given to (ui/tape-room.js); no library, and every pattern is made in the shader.
//
// HOW IT HOLDS BOTH A HAND'S BREADTH AND 340 METRES. All of it stands on one lattice of 120 cm bays that is fixed to the floor.
//   The room is the loop's bounds and some air, out to the next bay on each side: a longer loop uncovers more bays and moves none.
//   The ceiling is always at one height, so what hangs from it never changes length when the room grows.
//   Nothing stands between the eye and the tape. A wall sinks to a sill as the eye goes out through it, and the ceiling draws up
//   as the eye passes it, each while it is behind the eye or edge on; the rails that hold something stay. From outside it is a
//   model of a room with the near walls off, from inside it is a room.
//   Far off, wedges flatten to a pattern, the pattern to a tone, and the lamps' pools on the floor are what is left: a lamp every
//   240 cm, so the pools are the scale of a long hall.
// THE LIGHT. A warm lamp over the tape that throws the shadows, small warm lamps in the ceiling, and a cooler light from
//   everywhere. The room is kept cool and even so that what sounds, orange, stands out by its colour and not by darkness round it.
//   Aimed for at level 0.8, as mean brightness of the picture out of 255: the floor by the tape 95 to 130, the walls 80 to 130,
//   no more than one part in a hundred under 20; the tape's own light 200 and over at its brightest.
//
// THE INTERFACE
//   S88TapeStudio.LIT                 GLSL to use in place of tape-room.js's own LIT: the same names (light, shadowed, tone, ns, h1,
//                                     gloss) lit by this room, with its reflection in what shines
//   S88TapeStudio.AROUND              the part of it that says what shines shows of the room, for whoever has a picture of it instead
//   S88TapeStudio.make(gl) -> studio  (make it again when the context comes back)
//     studio.level = 0..1             the room's light; 0.8 to begin with
//     studio.still = true             less movement asked for: the room takes its new size at once
//     studio.bounds([x0, y0, x1, y1]) what the loop takes up of the floor. The room is as large as that and some air
//     studio.sun(d, yaw) -> { sun, lvp, bias }  the lamp over the tape and its shadows' matrix, for a view d from what it looks at
//     studio.begin(f, dt)             once a frame, before anything lit. f: { vp, eye, org: [x, y], d, unit (pixels to a centimetre, a centimetre off), crisp,
//                                     shade (the shadows' texture), lampAt, lampCol (the heads'), hung: [[x, y, height], ...] }
//     studio.light(pr)                sets every uniform of LIT in a program made with it, but vp and the model. pr.u(name) -> place
//     studio.floor(under)             the boards and the ground outside. under: what was drawn upside down shows through them
//     studio.draw()                   walls, ceiling, lamps, rails; the lines under what hangs, if any
//     studio.under(from, dir, what)   where a ray meets the room, in the table's centimetres, or null: { on: 'floor' | 'wall' |
//                                     'ceiling', x, y, z (height), nx, ny, rail: { x, y } }. rail: the nearest place to hang from.
//                                     what 'ceiling': the rails' level even from above, to hang a thing with the ceiling drawn up
//     studio.height(x, y)             how high the rails are there in cm, or 0 outside the room
//     studio.room()                   [x0, y0, x1, y1], where the walls are going
//     studio.like()                   what the room is like, in a word: another one when it has another size or another light
//     studio.clear                    the colour behind everything
//     rails, in begin's f: the places to draw a rail over when the ceiling is away (hung's own, without it)
//   S88TapeStudio.hangers             what hangs, as [{ v, i, mat, col, at }] in tape-room.js's vertex layout (position, normal, uv)
//                                     and materials: hook(), pulley(r, drop), wallPulley(r, out), weight(r). `turns` is on the
//                                     part that goes round; `at` is the middle of its axle. The tape's place is said with each
//   S88TapeStudio.stand(view)         a view that can look up: { eye, dir, look } for { x, y, d, yaw, pitch }, pitch down to -1.35
//   S88TapeStudio.RAILS, BAY          240, 120
// x, y are the table's (y is z in the picture); org is the middle of the view, which everything in the picture is told from.
// Defines window.S88TapeStudio.
(function (root) {
'use strict';
const TAU = Math.PI * 2, RAILS = 240, TOP = 272, BAY = 120, HALF = BAY / 2, AIR = 85, SILL = 7;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; ++c) for (let r = 0; r < 4; ++r) for (let k = 0; k < 4; ++k) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };

// what each wall is made of, bay by bay from its middle, and again every eight: 0 wedges, 1 slats, 2 perforated, 3 the window
const WALLS = [[3, 0, 1, 0, 2, 0, 1, 0], [0, 1, 0, 2, 0, 2, 0, 1], [0, 1, 0, 2, 0, 2, 0, 1], [0, 1, 0, 2, 0, 2, 0, 1]]; // y0, y1, x0, x1
const eighth = i => ((i % 8) + 8) % 8;

// ---------------------------------------------------------------- the light, for all that is lit in here
const AROUND = `/** the room as a thing that shines shows it: the way r from at */
vec3 around(vec3 at, vec3 r, float rough) {
  vec3 lo = vec3(hall.x, 0., hall.y), hi = vec3(hall.z, roof, hall.w), t3 = max((mix(lo, hi, step(0., r)) - at) / (r + vec3(1e-5)), 0.); float t = min(t3.x, min(t3.y, t3.z)); vec3 p = at + r * t, c, mean = vec3(.17, .18, .19) * glows.x + vec3(.12, .09, .06) * glows.y;
  if (t == t3.y) { if (r.y > 0.) { vec2 q = (fract((p.xz + org) / 240.) - .5) * 240.; float R = 15. + rough * 90.; c = vec3(.17, .19, .20) * glows.x * .8 + LAMP * glows.y * smoothstep(R, R * .55, length(q)) * mix(9., .8, sqrt(rough)); } else c = vec3(.15, .11, .08) * (glows.x + glows.y * .5); }
  else { bool x = t == t3.x; int side = x ? (r.x < 0. ? 2 : 3) : (r.z < 0. ? 0 : 1); float u = x ? p.z + org.y : p.x + org.x; int k = kindAt(side, u); float e = abs(fract(u / BAY + .5) - .5) * BAY; c = (finish.a > 0. ? finish.rgb : TONE[k == 3 ? 2 : k]) * (glows.x * .5 + LAMP * glows.y * .7 * exp(-pow((p.y - 150.) / 60., 2.))); if (k == 3) c = mix(c, TONE[3] * glows.z * 1.5, smoothstep(54., 46., e) * smoothstep(90., 98., p.y) * smoothstep(206., 198., p.y)); }
  return mix(c, mean, clamp(rough * 1.25 - .1, 0., 1.)); }
`;
const LIT = `
uniform vec3 eye, sun, sunCol; uniform vec2 org; uniform float reach, crisp, bias, px1; uniform sampler2DShadow shade; uniform vec3 lampAt[4], lampCol[4];
uniform vec4 hall, loop, finish; uniform float roof; uniform vec3 glows; // hall: the walls, from the view's middle; loop: the tape's middle and half its size; glows: ambient, lamps, window
const float RAILS = ${RAILS}., TOP = ${TOP}., BAY = ${BAY}.; const vec3 LAMP = vec3(1., .80, .56), SKY = vec3(.80, .93, 1.06), BOUNCE = vec3(.72, .66, .60);
float h1(vec2 p) { p = fract(mod(p, 2039.) * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
uniform int style; // 0 as in a photograph; the others: LOOKS, below
float ns(vec2 p) { if (style > 0) return .5; vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
float shadowed(vec4 q) { vec3 p = q.xyz / q.w * .5 + .5; if (crisp < .5 || eye.y < 0. || p.z > 1. || p.x < .01 || p.y < .01 || p.x > .99 || p.y > .99) return 1.; float s = 0.; for (int x = -1; x <= 1; ++x) for (int y = -1; y <= 1; ++y) s += texture(shade, vec3(p.xy + vec2(x, y) * 1.4 / 2048., p.z - bias)); return s / 9.; }
float gloss = 1.;
float wide(vec3 at) { return length(eye - at) * px1; } // centimetres to a pixel
bool within(vec2 p, float by) { return p.x > hall.x + by && p.y > hall.y + by && p.x < hall.z - by && p.y < hall.w - by; }
/** the ceiling's lamps: one every 240 cm, a cone of light from each */
vec3 lamps(vec3 at, vec3 n) {
  float h = 236. - at.y, far = smoothstep(24., 90., wide(at)); if (h <= 0.) return vec3(0.); vec2 c = (floor((at.xz + org) / 240. - .5) + .5) * 240. - org; // (four at once: this is worked out for every point of the picture)
  vec4 lx = c.x + vec4(0., 240., 0., 240.), lz = c.y + vec4(0., 0., 240., 240.), x = lx - at.x, z = lz - at.z, q = x * x + z * z, k = clamp(1. - q / (.5625 * h * h), 0., 1.); q += h * h;
  k *= k * (3. - 2. * k) * step(hall.x + 20., lx) * step(lx, vec4(hall.z - 20.)) * step(hall.y + 20., lz) * step(lz, vec4(hall.w - 20.));
  return LAMP * mix(dot(k * max(n.x * x + n.y * h + n.z * z, 0.), inversesqrt(q) * 100000. / (q + 24000.)), .42 * max(n.y, 0.), far); }
/** what is near keeps the light off: floor, walls and ceiling, but not from a face that lies on them */
float nook(vec3 at, vec3 n) { vec4 w = vec4(at.x - hall.x, at.z - hall.y, hall.z - at.x, hall.w - at.z), a = exp(-abs(w) / 34.) * clamp(1. - vec4(n.x, n.z, -n.x, -n.z), 0., 1.); return (1. - .34 * a.x) * (1. - .34 * a.y) * (1. - .34 * a.z) * (1. - .34 * a.w) * (1. - .30 * exp(-max(at.y, 0.) / 22.) * clamp(1. - n.y, 0., 1.)) * (1. - .35 * exp(-max(TOP - at.y, 0.) / 26.) * clamp(1. + n.y, 0., 1.)); }
float paneX(float x) { return round((x + org.x) / 960.) * 960. - org.x; }
/** the light that lies on a face here, but for the lamp over the tape */
vec3 lying(vec3 at, vec3 n) { vec3 c = mix(BOUNCE, SKY, .5 + .5 * n.y) * nook(at, n) * glows.x + lamps(at, n) * glows.y; if (at.z - hall.y > 700.) return c; vec3 d = vec3(paneX(at.x), 150., hall.y) - at; float q = dot(d, d); d /= sqrt(q); return c + smoothstep(700., 400., at.z - hall.y) * vec3(1., .74, .46) * glows.z * clamp(dot(n, d) + .15, 0., 1.) * clamp(-d.z * 1.6, 0., 1.) * 9000. / (q + 14000.); }
/** the lamp over the tape, less away from it and none above the rails */
vec3 sunny(vec3 at) { return sunCol * mix(.16, 1., smoothstep(150., 0., length(max(abs(at.xz - loop.xy) - loop.zw, 0.)))) * smoothstep(roof - 10., roof - 34., at.y); }
const int KIND[32] = int[32](${WALLS.flat().join(', ')}); const vec3 TONE[4] = vec3[4](vec3(.155, .20, .235), vec3(.21, .115, .062), vec3(.28, .275, .255), vec3(.9, .62, .36));
int kindAt(int side, float u) { int i = int(floor(u / BAY + .5)); return KIND[side * 8 + ((i % 8) + 8) % 8]; }
${AROUND}float luma(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
/** a color with less grey in it, or more */
vec3 vivid(vec3 c, float k) { return max(mix(vec3(luma(c)), c, k), 0.); }
/** a value in steps, each with an edge no wider than a pixel or two */
float steps(float x, float n) { float y = x * n, f = fract(y), w = clamp(fwidth(y), .02, .5); return (floor(y) + smoothstep(1. - w, 1., f)) / n; }
/** the drawn looks: 1 painted models, 2 a cartoon, 3 a print of a few inks, 4 pen and wash on paper,
    5 a lithograph, whose lines are ui/tape-room.js's INK_F */
vec3 plainly(vec3 at, vec3 n, vec3 v, vec3 base, float rough, float metal, float sh) {
  vec3 L = normalize(sun - at), H = normalize(L + v); float soft = nook(at, n), wrap = .5 + .5 * dot(n, L), bright = .30 + .70 * clamp(glows.x * 2.2, 0., 1.);
  float key = max(dot(n, L), 0.) * sh; if (luma(base) < .055) return base * (.6 + .4 * key);
  base = mix(base, base * .7 + .16, metal);
  if (style == 1) { vec3 c = pow(vivid(base, 1.1), vec3(.55)); // (dark things are lifted, and nothing shines)
    return c * mix(vec3(.46, .50, .62), vec3(1.75, 1.62, 1.46), .5 * wrap * wrap + .5 * key) * soft * bright; }
  float spot = rough < .5 ? step(.5, pow(max(dot(n, H), 0.), mix(120., 24., rough)) * sh) : 0.;
  if (style == 2) { vec3 c = pow(vivid(base, 1.25), vec3(.56)); float t = steps(clamp(.3 * wrap + .8 * key, 0., .999), 3.);
    return (c * mix(vec3(.62, .58, .92), vec3(1.95, 1.84, 1.62), clamp(t * 1.5, 0., 1.)) + spot * .9) * mix(.86, 1., soft) * bright; }
  if (style == 5) { vec3 c = pow(vivid(base, .8), vec3(.55)); return c * mix(vec3(.42), vec3(1.9, 1.8, 1.6), .35 * wrap * wrap + .65 * key) * mix(.7, 1., soft) * bright + spot * .8; }
  float lit = smoothstep(.30, .34, key + .12 * wrap), l = clamp(luma(pow(base, vec3(.5))), 0., 1.); vec3 hue = pow(base, vec3(.5)) / max(l, .06);
  if (style == 3) { // (four inks: night blue, coral, gold and cream, by how light a thing is and how warm)
    float warm = clamp((hue.r - hue.b) * .9, 0., 1.), x = l * (.82 + .30 * lit) + .025; vec3 night = vec3(.020, .035, .120), coral = vec3(.78, .10, .055), gold = vec3(.95, .47, .07), cream = vec3(1.5, 1.26, .92), teal = vec3(.03, .22, .27);
    vec3 mid = mix(teal, coral, smoothstep(.34,.42,warm)), up = mix(vec3(.32, .62, .58), gold, smoothstep(.34,.42,warm)); float a = fwidth(x) + .004;
    return mix(mix(mix(night, mid, smoothstep(.24 - a, .24 + a, x)), up, smoothstep(.56 - a, .56 + a, x)), cream, smoothstep(.84 - a, .84 + a, x)) * bright + spot * .3; }
  float ink = steps(clamp(l * (.95 + .27 * lit) + .02, 0., .999), 5.); // (pen and wash)
  return vec3(2.3, 2.16, 1.86) * mix(.016, 1., ink * ink) * mix(vec3(1.), min(hue, 2.2), .30) * bright; }
vec3 matt(vec3 at, vec3 n, vec3 base) {
  if (style > 0) return plainly(at, n, normalize(eye - at), base, 1., 0., 1.) * mix(.8, 1., clamp(at.y / 60., 0., 1.));
  return base * (max(dot(n, normalize(sun - at)), 0.) * sunny(at) + lying(at, n)); }
vec3 light(vec3 at, vec3 n, vec3 v, vec3 base, float rough, float metal, float sh) {
  if (style > 0) return plainly(at, n, v, base, rough, metal, sh);
  if (eye.y < 0.) return base * (1. - metal * .7) * (mix(BOUNCE, SKY, .5 + .5 * n.y) * glows.x + LAMP * glows.y * .5 * max(n.y, 0.) + sunny(at) * max(dot(n, normalize(sun - at)), 0.) * sh) + metal * base * .06; // (upside down, under the floor's shine: seen faintly, so lit plainly)
  vec3 L = normalize(sun - at), H = normalize(L + v); float nl = max(dot(n, L), 0.), nv = max(dot(n, v), 0.), pw = mix(180., 6., rough); vec2 off = max(abs(at.xz - loop.xy) - loop.zw, 0.);
  vec3 spec = mix(vec3(.045), base, metal), key = sunny(at) * sh;
  vec3 c = base * (1. - metal * .86) * (nl * key + lying(at, n)); if (rough < .9) c += spec * pow(max(dot(n, H), 0.), pw) * (1. + pw * .03) * key * gloss;
  if (rough < .9) { vec3 seen = around(at, reflect(-v, n), rough); seen = mix(seen, seen * seen * 3.4 + .012, metal);
  c += (spec + (1. - spec) * pow(1. - nv, 5.) * (1. - rough) * .8) * seen * mix(1., 1.7, metal) * mix(1., .4, rough) * min(gloss, 1.); }
  if (metal > .7) c += spec * pow(max(dot(normalize(reflect(-v, n).xz + 1e-4), normalize(L.xz)), 0.), 26.) * clamp(1.2 - abs(n.y) * 1.6, 0., 1.) * key * .42; // (turned steel draws a light out along it)
  if (max(off.x, off.y) < 60. && at.y < 60.) for (int k = 0; k < 4; ++k) { vec3 d = lampAt[k] - at; float q = dot(d, d); c += (base * max(dot(n, d) * inversesqrt(q), 0.) + spec * .25) * lampCol[k] * 1.6 / (1. + q * .035); }
  return c; }
vec3 tone(vec3 c) { c = max(c, 0.); c = pow(min(c * (1. + c * .18) / (1. + c) * 1.32, 1.), vec3(.4545)); return mix(c, c * c * (3. - 2. * c), .55); }
`;
const BACK = [0.075, 0.092, 0.112]; // the light behind it all, before tone()
const toned = c => c.map(v => Math.pow(v * (1 + v * 0.18) / (1 + v) * 1.32, 0.4545)).map(v => v + (v * v * (3 - 2 * v) - v) * 0.55);

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
`;
const FLOOR_V = `layout(location=0) in vec3 p; uniform mat4 vp, lvp; uniform float size; out vec3 at; out vec4 ls; void main() { at = p * vec3(size, 1., size); ls = lvp * vec4(at, 1.); gl_Position = vp * vec4(at, 1.); }`;
const FLOOR_F = LIT + `in vec3 at; in vec4 ls; uniform float under, dist; uniform vec3 back; out vec4 o;
void main() {
  vec2 W = at.xz + org, f = fwidth(at.xz); float fw = max(f.x, f.y); vec3 v = normalize(eye - at), n = vec3(0., 1., 0.), c; float in1 = within(at.xz, 0.) ? 1. : 0., sh = shadowed(ls), a = 1.;
  if (in1 > .5) { // boards, 8 cm wide, as long as they come
    float row = floor(W.y / 8.), len = 110. + 90. * h1(vec2(row, 3.)), x = W.x + h1(vec2(row, 7.)) * 400., id = h1(vec2(row, floor(x / len) + 31.)), near = .35 + .65 * clamp(1.3 - fw * .4, 0., 1.);
    vec2 g = vec2(W.x * .035 + id * 90., W.y * 1.3 + id * 31.); vec3 fine = clamp(1.4 - fw * vec3(1.2, 9., 46.), 0., 1.); float wave = 0., grain = .5; if (fine.x > 0.) { wave = ns(g * vec2(1., .3)) * 2.2; grain += (ns(vec2(g.x * 1.2, g.y + wave)) - .5) * .8 * fine.x; } if (fine.y > 0.) grain += (ns(vec2(W.x * .5, W.y * 9. + wave * 3.)) - .5) * .45 * fine.y; if (fine.z > 0.) grain += (ns(vec2(W.x * 3., W.y * 46.)) - .5) * .25 * fine.z;
    vec3 base = mix(vec3(.036, .027, .022), vec3(.118, .085, .063), clamp(grain * .60 + (id - .5) * .6 * near + .20, 0., 1.));
    float jz = (.5 - abs(fract(W.y / 8.) - .5)) * 8., jx = (.5 - abs(fract(x / len) - .5)) * len, gap = max(smoothstep(.05 + f.y, .02, jz) * min(1., .12 / max(f.y, .001)), smoothstep(.05 + f.x, .02, jx) * min(1., .12 / max(f.x, .001)));
    base *= 1. - .72 * gap; float rough = .30 + .22 * grain; n = normalize(vec3((id - .5) * .010, 1., (grain - .5) * .02 + (id - .5) * .016)); gloss = .5;
    c = light(at, n, v, base, rough, 0., sh); a = style > 1 ? 1. : mix(1., .93 - .30 * pow(1. - max(dot(n, v), 0.), 2.), under * smoothstep(900., 300., length(at.xz)));
    vec4 w = abs(vec4(at.x - hall.x, at.z - hall.y, hall.z - at.x, hall.w - at.z)); c *= mix(.55, 1., smoothstep(0., 9., min(min(w.x, w.y), min(w.z, w.w)))); }
  else { // the ground outside: a plain grey, dark by the walls and away into the light behind
    vec2 q = max(max(hall.xy - at.xz, at.xz - hall.zw), 0.); float d = length(q); c = back * mix(.62, 1., smoothstep(0., 70. + dist * .12, d)) * mix(1.12, 1., smoothstep(dist * .3, dist * 2.2, length(at.xz))); }
  if (style > 0 && in1 < .5) c = (style == 3 ? vec3(.95, .47, .07) : style >= 4 ? vec3(2.3, 2.16, 1.86) : style == 2 ? vec3(.34, .62, .80) : vec3(.62, .60, .58)) * mix(.8, 1., smoothstep(0., 60., length(max(max(hall.xy - at.xz, at.xz - hall.zw), 0.))));
  o = vec4(tone(c) + (h1(gl_FragCoord.xy) - .5) / 170., a); }`; // (a grain finer than one step, or the plain ground shows its steps)
// the walls' bays and the ceiling's. inst: where (the table's), what way it faces (0..3 a wall, 4 5 the ceiling, 6..9 a corner), its own number
const ROOM_V = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 uv; layout(location=3) in vec4 inst; uniform mat4 vp; uniform vec2 org; uniform vec4 low; uniform float up, roof, railY; out vec3 at, nn; out vec2 q, on; flat out vec3 face; flat out float id;
void main() { int s = int(inst.z); vec2 g = inst.xy - org; q = uv; id = inst.w;
  if (s < 4) { vec2 U = s == 0 ? vec2(1, 0) : s == 1 ? vec2(-1, 0) : s == 2 ? vec2(0, -1) : vec2(0, 1), I = s == 0 ? vec2(0, 1) : s == 1 ? vec2(0, -1) : s == 2 ? vec2(1, 0) : vec2(-1, 0); g += U * p.x + I * p.z; at = vec3(g.x, p.y - low[s] * ${TOP - SILL}., g.y); nn = vec3(U.x * n.x + I.x * n.z, n.y, U.y * n.x + I.y * n.z); face = vec3(I.x, 0., I.y); on = p.xy; }
  else if (s > 5) { int k = s - 6; vec2 d = vec2((k & 1) == 0 ? -1. : 1., k > 1 ? 1. : -1.); g += d * p.xz; at = vec3(g.x, p.y - max(low[k >> 1], low[2 + (k & 1)]) * ${TOP - SILL}., g.y); nn = vec3(d.x * n.x, n.y, d.y * n.z); face = nn; on = p.xy; }
  else { float k = smoothstep(0., 1., clamp(up * 1.6 - inst.w * .6, 0., 1.)); mat2 R = s == 5 ? mat2(0., 1., -1., 0.) : mat2(1.); g += R * p.xz * k; at = vec3(g.x, p.y + (1. - k) * 30., g.y); vec2 h = R * n.xz; nn = vec3(h.x, n.y, h.y); face = vec3(0., -1., 0.); on = p.xz; if (k <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; } }
  // Tape hangers have a fixed mechanical height. Ordinary crossbars follow the roof.
  if (s < 4 || s > 5) at.y *= roof / ${TOP}.;
  else at.y += (q.x < 5.5 || q.x > 6.5) ? roof - ${TOP}. : railY - ${RAILS}.;
  gl_Position = vp * vec4(at, 1.); }`;
 // (SHINE: the window's glass and the rails, which show the room in them. The rest is matt, and cheap, for it fills the picture)
const ROOM_F = LIT + `in vec3 at, nn; in vec2 q, on; flat in vec3 face; flat in float id; out vec4 o;
void main() {
  if (at.y < 0.) discard;
  if (finish.a > 0. && ((abs(face.z) > .9 && (at.x < hall.x || at.x > hall.z)) ||
      (abs(face.x) > .9 && (at.z < hall.y || at.z > hall.w)))) discard;
  int m = int(q.x + .5); float px = wide(at), far = smoothstep(1.2, 5., px); vec3 n = normalize(nn), v = normalize(eye - at), base; float deep = q.y;
  if (m == 0) { base = vec3(.185, .235, .275) * (.92 + .16 * h1(floor(on / 30.) + id * 97.)); deep = mix(mix(.34, 1.06, deep), .74, far); n = normalize(mix(n, face, far * .85)); } // foam
  else if (m == 1) { float u = h1(vec2(floor(on.x / 7.5), id * 53.)), g = ns(vec2(on.x * 2.6 + u * 40., on.y * .07)) * .6 + ns(vec2(on.x * 11., on.y * .3 + u * 9.)) * .4; base = mix(vec3(.17, .086, .045), vec3(.36, .205, .112), mix(g, .5, far) * .7 + u * .3); deep = mix(mix(.35, 1., deep), .80, far); } // slats
  else if (m == 2) { vec2 h = fract(on / 5.) - .5; float hole = smoothstep(.17 + px * .2, .17 - px * .2 - .02, length(h)); hole = mix(hole, .09, smoothstep(1.2, 3., px)); vec2 e = 30. - abs(fract(on / 60. + vec2(0., .8)) - .5) * 60.; if (min(e.x, e.y) < 4. || nn.y * nn.y + abs(dot(nn, face) - 1.) > .1) hole = 0.; base = mix(vec3(.315, .310, .290), vec3(.035), hole * .85); deep = 1.; }
  else if (m == 3) { base = vec3(.075, .085, .098); deep = mix(.6, 1., deep); } // felt behind it all
#ifdef SHINE
  else if (m == 4) { // the control room, through its glass: a warm wall lit from under, a desk's edge, and nothing one could name
    vec3 r = -v; float t = 170. / max(-r.z, .12); vec3 p = vec3(on.x, at.y, 0.) + r * t; float slat = .72 + .28 * smoothstep(.12, .3, abs(fract(p.x / 24.) - .5)), y = clamp((p.y - 110.) / 150., 0., 1.), glow = exp(-pow(p.x / 80., 2.)) * exp(-y * y * 3.2) * slat; float t2 = 60. / max(-r.z, .12); vec3 d = vec3(on.x, at.y, 0.) + r * t2; float desk = smoothstep(118., 116., d.y + abs(d.x) * .02);
    vec3 c = mix(vec3(.10, .055, .040), vec3(1.7, .92, .38), glow) * glows.z; c = mix(c, vec3(.050, .034, .028) * (glows.x + .3), desk); c += vec3(1., .5, .2) * glows.z * .6 * smoothstep(1.4, .5, abs(d.y - 119.5)) * smoothstep(70., 20., abs(d.x)); float fr = .04 + .96 * pow(1. - max(dot(n, v), 0.), 5.); o = vec4(tone(c * (1. - fr) + around(at, reflect(r, n), .1) * fr), 1.); return; }
#endif
  else if (m == 5) { base = mix(vec3(.225, .255, .268), vec3(.315, .330, .325), h1(vec2(id * 71., floor(on.y / 24.)))); base *= .96 + .08 * mix(ns(at.xy * 3.), .5, far); deep = mix(.55, 1., deep); } // hung felt
#ifdef SHINE
  else if (m == 6) { base = vec3(.50, .52, .55); vec3 c = light(at, n, v, base, .34, .8, 1.); o = vec4(tone(c + base * .25 * glows.x), 1.); return; } // rails
#else
  else if (m == 6) { base = vec3(.30, .32, .34); deep = 1.; } // a lamp's shade
#endif
  else if (m == 7) { o = vec4(tone(mix(LAMP, vec3(1., .93, .82), 1. - q.y) * (.8 + 3.2 * glows.y * (1. - .75 * q.y * q.y))), 1.); return; } // a lamp's face
  else if (m == 8) { base = vec3(.52, .47, .40); deep = 1.; } // the edge where a wall is cut
  else { base = vec3(.105, .118, .13); deep = 1.; if (px > 1.) base = mix(base, vec3(.2, .23, .245), .5); } // the slab
  if (finish.a > 0. && m <= 3 && abs(face.y) < .5) {
    float grain = ns(on * vec2(.21,.04)) - .5;
    float fold = .8 + .2 * cos(on.x * .52);
    base = finish.rgb * (finish.a == 1. ? fold : 1. + grain * (finish.a == 2. ? .45 : .14));
  }
  if (finish.a == 6. && m <= 3 && abs(face.y) < .5) {
    vec3 glass = light(at, face, v, finish.rgb, .12, .08, 1.);
    o = vec4(tone(glass), 1.); return;
  }
  if (deep < 1.) base *= deep; float lift = m == 5 || (m == 0 && face.y < 0.) || m == 9 ? 1. : 0.;
  vec3 c = matt(at, n, base); if (style == 0) c += base * lift * vec3(.62, .60, .57) * (glows.x * .55 + glows.y * .5) * (.75 + .25 * n.x + .12 * n.z); // (the floor's light on the ceiling)
  o = vec4(tone(c), 1.); }`;
const LINE_V = `layout(location=0) in vec4 p; uniform mat4 vp; uniform vec2 org; uniform float r; uniform vec3 right; out vec2 q; void main() { float e = float(gl_VertexID & 1) * 2. - 1., t = float((gl_VertexID >> 1) & 1); vec3 w; if (p.w < .5) { w = vec3(p.x - org.x, p.z * t, p.y - org.y); w += right * e * r; q = vec2(e, w.y); } else { q = vec2(e, t * 2. - 1.); w = vec3(p.x - org.x + e * p.z, .05, p.y - org.y + (t * 2. - 1.) * p.z); } gl_Position = vp * vec4(w, 1.); }`;
const LINE_F = `in vec2 q; uniform float ring, px; out vec4 o; void main() { float a; if (ring > .5) { float d = length(q); a = smoothstep(.10, .04, abs(d - .82)) * .75 + smoothstep(.8, .0, d) * .30; o = vec4(vec3(.02, .025, .03), a * .8); } else { float f = fract(q.y / 10.); a = mix(smoothstep(.62, .56, abs(f - .5) * 2.), .55, smoothstep(1., 4., px)); o = vec4(.93, .90, .82, a * .42); } }`;

// ---------------------------------------------------------------- shapes: position, normal, uv
const shape = () => ({ v: [], i: [] });
const quad = (m, a, b, c, d, ua = [0, 0], ub = ua, uc = ub, ud = ua) => { const n = unit(cross(sub(b, a), sub(d, a))), at = m.v.length / 8; [[a, ua], [b, ub], [c, uc], [d, ud]].forEach(([p, u]) => m.v.push(...p, ...n, ...u)); m.i.push(at, at + 1, at + 2, at, at + 2, at + 3); };
/** a box from a corner to a corner; k: what it is made of; sides: which are wanted of -x +x -y +y -z +z */
const block = (m, [x0, y0, z0], [x1, y1, z1], k, sides = '-x+x-y+y-z+z', h = 1) => {
  const u = [k, h], has = s => sides.includes(s);
  if (has('-x')) quad(m, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], u); if (has('+x')) quad(m, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], u);
  if (has('-y')) quad(m, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], u); if (has('+y')) quad(m, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], u);
  if (has('-z')) quad(m, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], u); if (has('+z')) quad(m, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], u);
};
/** a square of foam, 30 cm a side, three ridges on it. put: from (along, across, out) to a place */
const foam = (m, put, turned, out, deep) => { const P = (a, b, c) => (turned ? put(b, a, c) : put(a, b, c)), q = (...p) => { const f = p.map(x => x[0]), n = cross(sub(f[1], f[0]), sub(f[3], f[0])), away = sub(put(0, 0, 1), put(0, 0, 0)), s = p.map(x => x[1]); dot(n, away) < 0 ? quad(m, f[3], f[2], f[1], f[0], s[3], s[2], s[1], s[0]) : quad(m, ...f, ...s); }, A = 0.4, B = 29.6, w = (B - A) / 3;
  for (let i = 0; i < 3; ++i) { const a = A + i * w, b = a + w, t = a + w / 2, V = [0, 0], T = [0, 1]; q([P(a, A, out), V], [P(a, B, out), V], [P(t, B, out + deep), T], [P(t, A, out + deep), T]); q([P(b, A, out), V], [P(b, B, out), V], [P(t, B, out + deep), T], [P(t, A, out + deep), T]); for (const e of [A, B]) q([P(a, e, out), V], [P(t, e, out + deep), T], [P(t, e, out + deep), T], [P(b, e, out), V]); } };
const FOOT = 12, HEADY = 252;
/** a wall's bay: 120 wide, z out of the wall */
function bay(kind) {
  const m = shape(); block(m, [-HALF, 0, -9], [HALF, TOP, 0], 8, '-x+x+y-z'); quad(m, [-HALF, 0, 0], [HALF, 0, 0], [HALF, TOP, 0], [-HALF, TOP, 0], [3, 0]);
  block(m, [-HALF, 0, 0], [HALF, FOOT - 3, 2.4], 1, '+y+z'); block(m, [-HALF, HEADY + 3, 0], [HALF, TOP, 2.4], 3, '-y+z');
  if (kind === 0) for (let a = 0; a < 4; ++a) for (let b = 0; b < 8; ++b) foam(m, (x, y, z) => [-HALF + a * 30 + x, FOOT + b * 30 + y, z], (a + b) % 2, 1.5, 7);
  if (kind === 1) for (let a = 0; a < 16; ++a) block(m, [-HALF + a * 7.5 + 1.2, FOOT, 1], [-HALF + a * 7.5 + 6.3, HEADY, 6], 1, '-x+x-y+y+z');
  if (kind === 2) for (let a = 0; a < 2; ++a) for (let b = 0; b < 4; ++b) block(m, [-HALF + a * 60 + 0.7, FOOT + b * 60 + 0.7, 1], [-HALF + a * 60 + 59.3, FOOT + b * 60 + 59.3, 4], 2, '-x+x-y+y+z');
  if (kind === 3) { const y0 = 96, y1 = 200, x = 52; for (const a of [-1, 0]) { const l = a * HALF + 0.7, r = l + 58.6; block(m, [l, FOOT + 0.7, 1], [r, y0 - 5.7, 4], 2, '-x+x-y+y+z'); block(m, [l, y1 + 5.7, 1], [r, HEADY - 0.7, 4], 2, '-x+x-y+y+z'); }
    block(m, [-x - 3, y0 - 5, 0], [x + 3, y0, 8], 1); block(m, [-x - 3, y1, 0], [x + 3, y1 + 5, 8], 1); block(m, [-x - 3, y0, 0], [-x, y1, 8], 1); block(m, [x, y0, 0], [x + 3, y1, 8], 1); }
  return m;
}
/** a wall's bay from far off, when its wedges are less than a pixel */
const plain = kind => { const m = shape(); block(m, [-HALF, 0, -9], [HALF, TOP, 0], 8, '-x+x+y-z'); block(m, [-HALF, 0, 0], [HALF, TOP, 4], kind === 3 ? 2 : kind, '+z', 0.8); return m; };
const glass = z => { const m = shape(); quad(m, [-52, 96, z], [52, 96, z], [52, 200, z], [-52, 200, z], [4, 1]); return m; };
/** the ceiling's bay: 0 foam, 1 hung felt, 2 a lamp; and the two rails that cross it */
function cell(kind) {
  const m = shape(); quad(m, [-HALF, TOP, -HALF], [HALF, TOP, -HALF], [HALF, TOP, HALF], [-HALF, TOP, HALF], [9, 1]);
  if (kind === 0) for (let a = 0; a < 4; ++a) for (let b = 0; b < 4; ++b) foam(m, (x, y, z) => [-HALF + a * 30 + x, TOP - z, -HALF + b * 30 + y], (a + b) % 2, 6, 7);
  if (kind === 1) for (let a = 0; a < 5; ++a) { const z = -48 + a * 24; block(m, [-56, 247, z - 2], [56, 268, z + 2], 5, '-x+x-y-z+z'); }
  if (kind === 2) { const n = 40, ring = (r0, y0, r1, y1, k, h0, h1) => { for (let i = 0; i < n; ++i) { const a = i / n * TAU, b = (i + 1) / n * TAU, c = [Math.cos(a), Math.sin(a)], d = [Math.cos(b), Math.sin(b)]; quad(m, [c[0] * r0, y0, c[1] * r0], [d[0] * r0, y0, d[1] * r0], [d[0] * r1, y1, d[1] * r1], [c[0] * r1, y1, c[1] * r1], [k, h0], [k, h0], [k, h1], [k, h1]); } };
    ring(0.01, 244, 15, 244, 7, 0, 1); ring(15, 243, 17, 243, 6, 1, 1); ring(17, 243, 17, 249, 6, 1, 1); ring(17, 249, 3, 254, 6, 1, 1); ring(1, 254, 1, TOP, 6, 1, 1); for (let a = 0; a < 4; ++a) for (let b = 0; b < 4; ++b) if ((a === 0 || a === 3) && (b === 0 || b === 3)) foam(m, (x, y, z) => [-HALF + a * 30 + x, TOP - z, -HALF + b * 30 + y], (a + b) % 2, 6, 7); }
  return m;
}
/** the ceiling's bay from far off */
const sheet = kind => { const m = shape(), y = kind ? TOP : 262; quad(m, [-HALF, y, -HALF], [HALF, y, -HALF], [HALF, y, HALF], [-HALF, y, HALF], [[0, 9, 9][kind], 0.75]); if (kind === 1) for (let a = 0; a < 5; ++a) { const z = -48 + a * 24; quad(m, [-56, 247, z], [56, 247, z], [56, 268, z], [-56, 268, z], [5, 0.9]); } if (kind === 2) quad(m, [-13, 244, -13], [13, 244, -13], [13, 244, 13], [-13, 244, 13], [7, 0.6]); return m; };
/** a bay's length of rail, along x. There are two to a bay, 60 cm apart, whatever way its felt hangs */
const railing = () => { const m = shape(); block(m, [-HALF, RAILS, -1.7], [HALF, RAILS + 3.6, 1.7], 6); return m; };

// ---------------------------------------------------------------- what hangs, in tape-room.js's materials: 1 steel, 3 enamel in a colour
function lathe(rings, seg = 40) { const m = shape(); for (let k = 0; k + 1 < rings.length; ++k) { const [r0, y0] = rings[k], [r1, y1] = rings[k + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l, at = m.v.length / 8; for (let i = 0; i <= seg; ++i) { const a = i / seg * TAU, c = Math.cos(a), s = Math.sin(a); m.v.push(c * r0, y0, s * r0, c * nr, ny, s * nr, i / seg, y0, c * r1, y1, s * r1, c * nr, ny, s * nr, i / seg, y1); } for (let i = 0; i < seg; ++i) { const b = at + i * 2; m.i.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } } return m; }
function rod(pts, r, seg = 14) { const m = shape(), n = pts.length; let a = null; for (let k = 0; k < n; ++k) { const t = unit(sub(pts[Math.min(n - 1, k + 1)], pts[Math.max(0, k - 1)])); a = unit(a ? sub(a, t.map(v => v * dot(a, t))) : cross(t, Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])); const b = cross(t, a); for (let i = 0; i <= seg; ++i) { const q = i / seg * TAU, d = [0, 1, 2].map(j => a[j] * Math.cos(q) + b[j] * Math.sin(q)); m.v.push(...pts[k].map((v, j) => v + d[j] * r), ...d, k / (n - 1), i / seg); } }
  for (let k = 0; k + 1 < n; ++k) for (let i = 0; i < seg; ++i) { const b = k * (seg + 1) + i; m.i.push(b, b + 1, b + seg + 1, b + seg + 1, b + 1, b + seg + 2); } for (const k of [0, n - 1]) { const t = unit(sub(pts[k], pts[k ? n - 2 : 1])), c = m.v.length / 8; m.v.push(...pts[k], ...t, 0, 0); for (let i = 0; i <= seg; ++i) { const o = (k * (seg + 1) + i) * 8; m.v.push(m.v[o], m.v[o + 1], m.v[o + 2], ...t, 0, 0); } for (let i = 0; i < seg; ++i) m.i.push(c, c + 1 + i, c + 2 + i); } return m; }
const brick = (w, h, d, x = 0, y = 0, z = 0) => { const m = shape(); block(m, [x - w / 2, y - h / 2, z - d / 2], [x + w / 2, y + h / 2, z + d / 2], 0); return m; };
const join = (...l) => { const m = shape(); for (const q of l) { const at = m.v.length / 8; for (const v of q.v) m.v.push(v); for (const i of q.i) m.i.push(i + at); } return m; };
/** its upright turned to lie along z, or x */
const lay = (m, z = true) => { const v = m.v.slice(); for (let i = 0; i < v.length; i += 8) for (const o of [0, 3]) { const [a, b, c] = [v[i + o], v[i + o + 1], v[i + o + 2]]; [v[i + o], v[i + o + 1], v[i + o + 2]] = z ? [a, -c, b] : [b, -a, c]; } return { v, i: m.i }; };
const move = (m, x, y, z) => { const v = m.v.slice(); for (let i = 0; i < v.length; i += 8) { v[i] += x; v[i + 1] += y; v[i + 2] += z; } return { v, i: m.i }; };
const BRASS = [0.52, 0.34, 0.12], DARK = [0.055, 0.057, 0.064], part = (m, mat, col = [1, 1, 1], more = {}) => ({ ...m, mat, col, at: [0, 0, 0], ...more });
/** a wheel for tape 5.4 wide, about its upright; its flanges keep the tape on; five holes show it turning */
const wheel = r => { const w = 3.1, hub = lathe([[0.55, -w - 0.5], [0.55, w + 0.5]]), rim = lathe([[r * 0.62, -w], [r + 0.75, -w], [r + 0.75, -w + 0.28], [r, -w + 0.42], [r, w - 0.42], [r + 0.75, w - 0.28], [r + 0.75, w], [r * 0.62, w], [r * 0.62, -w]]); return join(hub, rim, ...Array.from({ length: 5 }, (_, i) => { const a = i / 5 * TAU; return rod([[Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], [Math.cos(a) * r * 0.64, 0, Math.sin(a) * r * 0.64]], 0.32, 8); })); };
const trolley = () => [part(join(brick(5, 0.9, 5.2, 0, -0.45, 0), brick(5, 3.6, 0.5, 0, 1.2, 2.35), brick(5, 3.6, 0.5, 0, 1.2, -2.35)), 3, DARK), part(lathe([[0.001, -2.2], [0.8, -2.2], [0.95, -2], [0.95, -0.9], [0.001, -0.9]], 24), 1)];
const hangers = {
  /** a hook: hung from a rail at 0, 0, 0. The tape lies flat over its bar, whose top is at y = -9, and runs along x */
  hook: () => { const b = Array.from({ length: 15 }, (_, i) => { const a = Math.PI * i / 14; return [0, -7.2 - Math.sin(a) * 2.6, 4.4 * -Math.cos(a)]; }); return [...trolley(), part(rod([[0, -2, 0], [0, -3.2, 0], [0, -4, -1.2], [0, -4.6, -3.2], [0, -5.6, -4.4], ...b, [0, -5.9, 4.4]], 0.42), 1), part(move(lay(lathe([[0.001, -3.1], [0.95, -3.1], [0.95, 3.1], [0.001, 3.1]], 24)), 0, -9.95, 0), 3, [0.30, 0.27, 0.22])]; },
  /** a pulley: hung from a rail at 0, 0, 0 by a rod of `drop`. The tape lies on its wheel, whose axle is along z at y = -drop */
  pulley: (r = 4, drop = 16) => [...trolley(), part(join(rod([[0, -2, 0], [0, -drop + r + 2.4, 0]], 0.4), brick(1.5, 0.6, 9, 0, -drop + r + 2.2, 0), brick(1.5, r + 3.4, 0.45, 0, -drop + (r + 2.2) / 2 - 0.6, 4.3), brick(1.5, r + 3.4, 0.45, 0, -drop + (r + 2.2) / 2 - 0.6, -4.3)), 3, DARK), part(move(lay(lathe([[0.001, -4.9], [0.6, -4.9], [0.6, 4.9], [0.001, 4.9]], 20)), 0, -drop, 0), 3, BRASS), part(lay(wheel(r)), 1, [1, 1, 1], { turns: 'z', at: [0, -drop, 0] })],
  /** a pulley on a wall: the wall is at z = 0, the room toward +z. The tape stands on edge round its wheel, whose axle is upright at z = out */
  wallPulley: (r = 4, out = 14) => [part(join(brick(7, 13, 1, 0, 0, 0.5), brick(1.6, 0.8, out + 0.8, 0, 4.4, out / 2), brick(1.6, 0.8, out + 0.8, 0, -4.4, out / 2)), 3, DARK), part(move(lathe([[0.001, -5.4], [0.6, -5.4], [0.6, 5.4], [0.001, 5.4]], 20), 0, 0, out), 3, BRASS), part(wheel(r), 1, [1, 1, 1], { turns: 'y', at: [0, 0, out] })],
  /** a weight that keeps tape taut: its wheel, axle along z at 0, 0, 0, lies in a bight of tape and the brass hangs under it */
  weight: (r = 4) => [part(join(brick(1.5, r + 5, 0.45, 0, -(r + 5) / 2 + 1, 4.3), brick(1.5, r + 5, 0.45, 0, -(r + 5) / 2 + 1, -4.3), brick(1.5, 0.6, 9, 0, -r - 4, 0), rod([[0, -r - 4, 0], [0, -r - 8.5, 0]], 0.4)), 3, DARK), part(move(lathe([[0.001, -9], [3.5, -9], [3.9, -8.6], [3.9, -0.4], [3.5, 0], [1, 0.4], [0.8, 1.4], [0.001, 1.4]]), 0, -r - 8.5, 0), 3, BRASS), part(move(lay(lathe([[0.001, -4.9], [0.6, -4.9], [0.6, 4.9], [0.001, 4.9]], 20)), 0, 0, 0), 3, BRASS), part(lay(wheel(r)), 1, [1, 1, 1], { turns: 'z' })],
};

// ---------------------------------------------------------------- the eye, and where it can stand
const EYE = 5, LEVEL = 0.1; // under this pitch the eye comes no lower, and looks up from where it is
/** a view that can look up. The eye goes round what it looks at as before; past level it stays by the floor and its look climbs */
function stand(v, hall = null) {
  const p = Math.max(v.pitch, LEVEL), look = Math.min(1.5, v.pitch), up = clamp((LEVEL - v.pitch) / 0.5, 0, 1), dir = q => [Math.sin(v.yaw) * Math.cos(q), Math.sin(q), Math.cos(v.yaw) * Math.cos(q)], e = dir(p).map((q, i) => q * v.d + (i === 1 ? EYE : 0));
  if (up > 0 && hall) for (const [i, o] of [[0, v.x], [2, v.y]]) { const lo = hall[i ? 1 : 0] + 40 - o, hi = hall[i ? 3 : 2] - 40 - o, k = clamp(e[i], lo, hi); e[i] += (k - e[i]) * up; } // (and comes in through the wall, so the ceiling is over it)
  if (up > 0) e[1] += (clamp(e[1], 20, 150) - e[1]) * up;
  const d = dir(look); return { eye: e, dir: d, look: e.map((q, i) => q - d[i]) };
}

function make(gl) {
  const program = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, HEAD + s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } gl.linkProgram(p); const at = {}; return { p, u: n => (n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n))) }; };
  const mesh = (m, inst) => { const vao = gl.createVertexArray(), b = gl.createBuffer(), e = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.i), gl.STATIC_DRAW); const at = inst && gl.createBuffer(); if (inst) { gl.bindBuffer(gl.ARRAY_BUFFER, at); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 16, 0); gl.vertexAttribDivisor(3, 1); } gl.bindVertexArray(null); return { vao, n: m.i.length, at, many: 0 }; };
  const put = (m, list) => { m.many = list.length / 4; gl.bindBuffer(gl.ARRAY_BUFFER, m.at); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.DYNAMIC_DRAW); };
  const P = { floor: program(FLOOR_V, FLOOR_F), room: program(ROOM_V, ROOM_F), shine: program(ROOM_V, '#define SHINE\n' + ROOM_F), line: program(LINE_V, LINE_F) };
  const ground = mesh({ v: [-1, 0, -1, 0, 1, 0, 0, 0, 1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1], i: [0, 2, 1, 1, 2, 3] });
  const front = m => { m.i.reverse(); return m; }, /* (what stands out is drawn before what it hides) */ near = [0, 1, 2, 3].map(k => mesh(front(bay(k)), true)), far = [0, 1, 2, 3].map(k => mesh(plain(k), true)), over = [0, 1, 2].map(k => mesh(front(cell(k)), true)), away = [0, 1, 2].map(k => mesh(sheet(k), true)), bars = mesh(railing(), true), panes = mesh(glass(0.6), true), flush = mesh(glass(4.5), true), posts = mesh((() => { const m = shape(); block(m, [0, 0, 0], [9, TOP, 9], 8); return m; })(), true);
  const lineVao = gl.createVertexArray(), lineBuf = gl.createBuffer(); gl.bindVertexArray(lineVao); gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null);

  // Optical reflectance is independent of acoustic return. Both are chosen
  // by the same saved wall id. Zero selects the free-standing tape studio.
  const finishes = Object.fromEntries(Object.entries(root.S88Tabletop?.finishes || {}).map(([id, w]) => [id, [...w.colour, w.texture]]));
  const plainFinish = [0,0,0,0];
  const S = { finish: plainFinish, roof: TOP, railY: RAILS, rig: true, goal: [-180, -180, 180, 180], hall: null, loop: [0, 0, 40, 20], f: null, low: [0, 0, 0, 0], up: 1, made: '', sun: [0, 1, 0], lvp: null, bias: 0.001 };
  const out = v => Math.ceil((v - HALF) / BAY) * BAY + HALF; // the next edge of the lattice
  const LEAN = unit([-26, 92, 38]);
  const horizons = [BACK,[.62,.60,.58],[.34,.62,.80],[.95,.47,.07],
    [2.3,2.16,1.86],[2.3,2.16,1.86]].map(toned);
  const studio = {
    level: 0.8, still: false, get clear() { return horizons[this.style || 0]; }, state: S,
    bounds(b, room, rig = true, tallest = 0) {
      S.finish = finishes[room?.walls] || plainFinish;
      S.rig = rig;
      S.roof = Math.max(room?.h || (rig ? TOP : 360), tallest + 48);
      S.railY = rig ? RAILS : S.roof - 32;
      S.loop = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, (b[2] - b[0]) / 2, (b[3] - b[1]) / 2];
      if (room?.dragging && S.goal) return;
      // Never hide an instrument already standing outside a smaller preset.
      const x = Math.max(room?.w / 2, -b[0]+10, b[2]+10), y = Math.max(room?.d / 2, -b[1]+10, b[3]+10);
      S.goal = room ? [-x,-y,x,y] : [-Math.max(180, out(AIR - b[0])), -Math.max(180, out(AIR - b[1])), Math.max(180, out(b[2] + AIR)), Math.max(180, out(b[3] + AIR))]; if (!S.hall) S.hall = S.goal.slice(); },
    room: () => S.goal.slice(), like: () => [...S.goal, S.roof, S.railY, S.rig, S.finish[3], S.goal.every((v, i) => v === S.hall[i]), studio.level, studio.style || 0, Math.round(Math.max(S.loop[2], S.loop[3]) / 40)].join(), height: (x, y) => (x > S.goal[0] && y > S.goal[1] && x < S.goal[2] && y < S.goal[3] ? S.railY : 0),
    sun(d, yaw = 0) {
      const k = Math.pow(2, Math.max(0, Math.ceil(Math.log2(d / 210) * 2) / 2)), c = Math.cos(yaw), s = Math.sin(yaw), L = [LEAN[0] * c + LEAN[2] * s, LEAN[1], LEAN[2] * c - LEAN[0] * s], away = 300 + 110 * k, half = 64 * k, n = 20, f = away + 110 * k; // (from over the ceiling, so what hangs there throws its shadow too)
      S.sun = L.map(v => v * away); const x = unit(cross([0, 1, 0], L)), y = cross(L, x), o = new Float32Array(16); o[0] = o[5] = 1 / half; o[10] = -2 / (f - n); o[14] = -(f + n) / (f - n); o[15] = 1;
      S.lvp = mul(o, new Float32Array([x[0], y[0], L[0], 0, x[1], y[1], L[1], 0, x[2], y[2], L[2], 0, 0, 0, -away, 1])); S.bias = 0.28 * Math.sqrt(k) / (f - n); return { sun: S.sun, lvp: S.lvp, bias: S.bias };
    },
    begin(f, dt = 0) {
      S.f = f; const H = S.hall || (S.hall = S.goal.slice()), k = studio.still ? 1 : 1 - Math.exp(-dt * 5); for (let i = 0; i < 4; ++i) { H[i] += (S.goal[i] - H[i]) * k; if (Math.abs(S.goal[i] - H[i]) < 0.3) H[i] = S.goal[i]; }
      const x = f.eye[0] + f.org[0], y = f.eye[2] + f.org[1], in_ = [y - H[1], H[3] - y, x - H[0], H[2] - x]; S.low = in_.map(e => 1 - smooth(-4, 46, e));
      const ceilY = Math.max(RAILS, S.roof - 32); S.up = smooth(ceilY - 4, ceilY - 40, f.eye[1]);
      const c = [Math.round(x / BAY), Math.round(y / BAY)], key = S.rig + '|' + S.railY + '|' + S.finish[3] + '|' + H.map(v => v.toFixed(1)).join() + '|' + (S.up > 0 ? c.join() : '-') + '|' + (f.rails || f.hung || []).map(h => Math.round((h[1] - 30) / 60) + '.' + Math.round(h[0] / BAY)).join() + '|' + Math.round(Math.log2(Math.max(1, f.d / 400)) * 2);
      if (key !== S.made) { S.made = key; build(H, c, x, y); }
    },
    light(pr) {
      const f = S.f, H = S.hall, L = S.loop, l = clamp(studio.level, 0, 1), [X, Y] = f.org; gl.uniform1i(pr.u('style'), studio.style || 0); gl.uniform3fv(pr.u('eye'), f.eye); gl.uniform3fv(pr.u('sun'), S.sun); gl.uniformMatrix4fv(pr.u('lvp'), false, S.lvp); gl.uniform1f(pr.u('bias'), S.bias); gl.uniform2f(pr.u('org'), X, Y); gl.uniform1f(pr.u('crisp'), f.crisp ? 1 : 0); gl.uniform1f(pr.u('px1'), 1 / f.unit);
      const long = smooth(250, 1400, Math.max(L[2], L[3])), sun = (0.7 + 1.9 * l) * (1 - 0.62 * long); // (in a hall it is the ceiling's own lamps that light the floor, and their pools that show its size)
      gl.uniform4fv(pr.u('finish'), S.finish); gl.uniform1f(pr.u('roof'), S.roof);
      gl.uniform3f(pr.u('sunCol'), 1.14 * sun, 0.96 * sun, 0.74 * sun); gl.uniform4f(pr.u('hall'), H[0] - X, H[1] - Y, H[2] - X, H[3] - Y); gl.uniform4f(pr.u('loop'), L[0] - X, L[1] - Y, L[2], L[3]); gl.uniform3f(pr.u('glows'), 0.04 + 0.50 * l, (0.12 + 1.25 * l) * (1 + 0.45 * long), 0.45 + 0.75 * l);
      gl.uniform3fv(pr.u('lampAt[0]'), f.lampAt); gl.uniform3fv(pr.u('lampCol[0]'), f.lampCol); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, f.shade); gl.uniform1i(pr.u('shade'), 1); gl.activeTexture(gl.TEXTURE0);
    },
    floor(under = false) {
      const f = S.f, pr = P.floor; gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.u('vp'), false, f.vp); studio.light(pr); gl.uniform1f(pr.u('size'), f.d * 26 + 500); gl.uniform1f(pr.u('dist'), f.d); gl.uniform1f(pr.u('under'), under ? 1 : 0); gl.uniform3fv(pr.u('back'), BACK);
      if (under) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND); gl.bindVertexArray(ground.vao); gl.drawElements(gl.TRIANGLES, ground.n, gl.UNSIGNED_INT, 0); gl.disable(gl.BLEND);
    },
    draw() {
      const f = S.f; gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); const use = (pr, up) => { gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.u('vp'), false, f.vp); studio.light(pr); gl.uniform4fv(pr.u('low'), S.low); gl.uniform1f(pr.u('up'), up); gl.uniform1f(pr.u('railY'), S.railY); };
      const go = m => { if (!m.many) return; gl.bindVertexArray(m.vao); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, m.many); }; use(P.shine, 1); go(bars); go(panes); go(flush); use(P.room, S.up); near.forEach(go); far.forEach(go); go(posts); if (S.up > 0) { over.forEach(go); away.forEach(go); } if (f.hung && f.hung.length) drops(f);
      gl.bindVertexArray(null);
    },
    under(from, dir, what = '') {
      const H = S.goal, inside = (x, y) => x > H[0] && y > H[1] && x < H[2] && y < H[3], rail = (x, y) => ({ x: clamp(x, H[0] + 6, H[2] - 6), y: clamp(Math.round((y - 30) / 60) * 60 + 30, H[1] + 30, H[3] - 30) });
      const level = h => { if (Math.abs(dir[1]) < 1e-6) return null; const t = (h - from[1]) / dir[1]; return t > 0 ? [from[0] + dir[0] * t, from[2] + dir[2] * t, t] : null; };
      if (what === 'ceiling') { const p = level(S.railY); return p && inside(p[0], p[1]) ? { on: 'ceiling', x: p[0], y: p[1], z: S.railY, nx: 0, ny: 0, rail: rail(p[0], p[1]) } : null; }
      let best = null; const keep = (t, r) => { if (t > 0 && (!best || t < best.t)) best = { ...r, t }; }, c = from[1] < S.railY && level(S.railY), g = level(0); if (c && inside(c[0], c[1])) keep(c[2], { on: 'ceiling', x: c[0], y: c[1], z: S.railY, nx: 0, ny: 0, rail: rail(c[0], c[1]) }); if (g) keep(g[2], { on: 'floor', x: g[0], y: g[1], z: 0, nx: 0, ny: 0 });
      // a wall is met from inside only: from outside it is sunk
      for (const [i, at, n] of [[2, H[1], 1], [2, H[3], -1], [0, H[0], 1], [0, H[2], -1]]) { if (dir[i] * n >= 0 || (from[i] - at) * n < 0) continue; const t = (at - from[i]) / dir[i], x = from[0] + dir[0] * t, y = from[2] + dir[2] * t, z = from[1] + dir[1] * t; if (z > 0 && z < S.roof && x > H[0] - 1 && x < H[2] + 1 && y > H[1] - 1 && y < H[3] + 1) keep(t, { on: 'wall', x, y, z, nx: i ? 0 : n, ny: i ? n : 0 }); }
      if (best) delete best.t; return best;
    },
  };
  /** which bays there are, and which of them are near enough to be more than flat */
  const build = (H, c, ex, ey) => {
    const bays = [[], [], [], []], flat = [[], [], [], []], cells = [[], [], []], beyond = [[], [], []], rail = [], num = (a, b) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); }, reach = Math.max(2600, S.f.d * 0.9), step = Math.max(1, Math.ceil((H[2] - H[0] + H[3] - H[1]) * 2 / BAY / 4000));
    for (let s = 0; s < 4; ++s) { const along = s < 2 ? [H[0], H[2]] : [H[1], H[3]], at = [H[1], H[3], H[0], H[2]][s]; for (let i = Math.floor((along[0] + HALF) / BAY); i <= Math.ceil((along[1] - HALF) / BAY); i += step) { const u = i * BAY, x = s < 2 ? u : at, y = s < 2 ? at : u, k = S.finish[3] ? (S.finish[3] === 2 ? 1 : 0) : WALLS[s][eighth(i)]; (Math.hypot(x - ex, y - ey) < reach && S.f.d < 5000 ? bays : flat)[k].push(x, y, s, num(i, s)); } }
    const R = 60, N = 9, lo = [Math.round((H[0] + HALF) / BAY), Math.round((H[1] + HALF) / BAY)], hi = [Math.round((H[2] - HALF) / BAY), Math.round((H[3] - HALF) / BAY)];
    if (S.up > 0) for (let j = Math.max(lo[1], c[1] - R); j <= Math.min(hi[1], c[1] + R); ++j) for (let i = Math.max(lo[0], c[0] - R); i <= Math.min(hi[0], c[0] + R); ++i) { const k = i & 1 && j & 1 ? 2 : (i + j) & 1 ? 1 : 0; const close = Math.max(Math.abs(i - c[0]), Math.abs(j - c[1])) <= N; (close ? cells : beyond)[k].push(i * BAY, j * BAY, k === 1 && i & 1 ? 5 : 4, num(i, j)); if (close && S.rig) for (const z of [-30, 30]) rail.push(i * BAY, j * BAY + z, 4, 0); }
    else for (const q of new Set((S.f.rails || S.f.hung || []).flatMap(h => [-1, 0, 1].map(k => Math.round(h[0] / BAY) + k + ',' + Math.round((h[1] - 30) / 60))))) { const [i, j] = q.split(',').map(Number); if (i >= lo[0] && i <= hi[0]) rail.push(i * BAY, j * 60 + 30, 4, 0); }
    // Two runs across a music room, independent of the camera's position.
    // A tape installation keeps its regular grid for drag-and-drop hangers.
    if (!S.rig && S.up > 0) {
      for (const ratio of [1/3, 2/3]) {
        const z = H[1] + (H[3]-H[1])*ratio;
        for (let i=lo[0]; i<=hi[0]; ++i) rail.push(i*BAY, z, 4, 0);
      }
    }
    const close = l => { const g = []; for (let i = 0; i < l.length; i += 4) g.push(l.slice(i, i + 4)); return g.sort((a, b) => Math.hypot(a[0] - ex, a[1] - ey) - Math.hypot(b[0] - ex, b[1] - ey)).flat(); };
    near.forEach((m, k) => put(m, close(bays[k]))); far.forEach((m, k) => put(m, flat[k])); put(panes, bays[3]); put(flush, flat[3]); over.forEach((m, k) => put(m, close(cells[k]))); away.forEach((m, k) => put(m, beyond[k])); put(bars, rail); put(posts, [0, 1, 2, 3].flatMap(k => [H[k & 1 ? 2 : 0], H[k > 1 ? 3 : 1], 6 + k, 0]));
  };
  /** under what hangs: a line to the floor, marked every ten centimetres, and a ring where it comes down */
  const drops = f => {
    const pr = P.line, l = f.hung; gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.u('vp'), false, f.vp); gl.uniform2f(pr.u('org'), ...f.org); const e = unit([f.eye[0], 0, f.eye[2]]); gl.uniform3f(pr.u('right'), e[2], 0, -e[0]); gl.uniform1f(pr.u('px'), f.d / f.unit); gl.uniform1f(pr.u('r'), Math.max(0.1, 0.7 * f.d / f.unit));
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(lineVao); gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf);
    for (const ring of [1, 0]) { gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(l.flatMap(h => [h[0], h[1], ring ? 5 : h[2], ring])), gl.DYNAMIC_DRAW); gl.uniform1f(pr.u('ring'), ring); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, l.length); } gl.depthMask(true); gl.disable(gl.BLEND);
  };
  return studio;
}
root.S88TapeStudio = { make, LIT, AROUND, hangers, stand, RAILS, BAY };
})(window);
