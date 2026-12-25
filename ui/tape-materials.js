// WHAT THINGS ARE MADE OF, in the Tape Table's room and on the Table (docs/TABLE.md, "How it is drawn"): one shader's worth of
// materials, and the small picture of the room that shines in them. WebGL 2, no library, no picture downloaded.
//
//   S88TapeMaterials.NUMBER            { wood: 20, ... }: the number a part is given. Under 20 are the tape's own (ui/tape-room.js)
//   S88TapeMaterials.CLEAR             the numbers of what is seen through, drawn last
//   S88TapeMaterials.MOVED             GLSL for the vertex shader: vec3 moved(p, n), a skin pushed out in the shape it swings in
//   S88TapeMaterials.MADE              GLSL for the fragment shader, after S88TapeStudio.LIT: vec4 made(mat, ...), lit and ready
//   S88TapeMaterials.picture(gl, program, LIT) -> { take(light, key), bind(pr, unit) }  the room as a thing that shines shows it:
//                                      six small faces, softer and softer for what is rough; taken again when the room changes
//
// `how`, three numbers a part may have, all of them from what the engine says and all 0 when nothing sounds:
//   metal steel tin enamel paper   [smear]            it shakes too fast to see: its highlights run together
//   skin                           [out, across, 1]   a round skin, out so far in its middle, across from middle to rim (cm)
//   skin                           [out, cell, 2]     a bed of cells so long, each swollen so far
//   string                         [fine]             the string's own thickness over the width it swings
//   water                          [age, how, across] a ring: seconds since it was struck, how hard, how far to the rim
// Defines window.S88TapeMaterials.
(function (root) {
'use strict';
const NUMBER = { wood: 20, enamel: 21, rubber: 22, paper: 23, metal: 24, blur: 25, cord: 26, skin: 27, water: 28, string: 29, glass: 30, felt: 31, tin: 32, oxide: 33 };
const CLEAR = [13, 18, 19, NUMBER.blur, NUMBER.water, NUMBER.string, NUMBER.glass];

const MOVED = `
/** the shape a round skin swings in: a hill, level in the middle and still at the rim */
float hill(float x) { x = min(abs(x), 1.) * 2.405; float q = x * x; return 1. - q / 4. + q * q / 64. - q * q * q / 2304.; }
vec3 moved(vec3 p, vec3 n, int mat, vec3 how) {
  if (mat != ${NUMBER.skin} || how.x == 0.) return p;
  if (how.z < 1.5) return p + vec3(0., how.x * hill(length(p.xz) / how.y), 0.);
  return p + n * how.x * (.5 + .5 * cos(3.14159 + p.z / how.y * 6.28318)); }
`;

const MADE = `
// what stands close to what: where the solids of things nearly touch, the room's light does not get in between
uniform int nearN; uniform vec4 nearAt[8], nearIs[8]; uniform vec2 nearUp[8];
/** how far a place on the floor is from a flat shape: a box w by d with its corners r round */
float from(vec2 p, vec2 half_, float r) { vec2 q = abs(p) - half_; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
/** 1 in the open, less near the floor and near another thing */
float open_(vec3 at, vec3 n, float who) {
  float o = 1. - .42 * exp(-max(at.y, 0.) / 1.7) * (1. - .7 * max(n.y, 0.));
  for (int k = 0; k < nearN; ++k) { if (nearIs[k].w == who) continue; vec2 p = at.xz - nearAt[k].xy; p = vec2(p.x * nearAt[k].z + p.y * nearAt[k].w, p.y * nearAt[k].z - p.x * nearAt[k].w); float d = max(from(p, nearIs[k].xy, nearIs[k].z), 0.), up = max(max(nearUp[k].x - at.y, at.y - nearUp[k].y), 0.); o *= 1. - .5 * exp(-(d + up) / 2.2); }
  return o; }
struct Stuff { vec3 base; float rough, metal; // the body of it
  float streak;                              // 0..1: drawn out along the grain
  float coat, coatRough;                     // a clear skin over it: lacquer, wax, wet
  vec3 sheen, through, add; float a; };      // light at its edge, light that comes through it, light of its own
/** how much a face as rough as this throws of a lamp, half way h; drawn out across the grain g */
float lobe(vec3 n, vec3 g, vec3 h, float rough, float streak) {
  float a = max(rough * rough, .0016), along = a * mix(1., .30, streak), over = min(1., a * mix(1., 4.5, streak));
  float x = dot(h, g) / along, y = dot(h, cross(n, g)) / over, z = max(dot(n, h), 0.), d = x * x + y * y + z * z;
  return min(1. / (3.14159 * along * over * d * d), 60.); }
/** light on stuff. close: 1 in the open, less where another thing stands near */
vec3 shine(Stuff s, vec3 at, vec3 n, vec3 g, vec3 v, float sh, float close) {
  vec3 L = normalize(sun - at), H = normalize(L + v), bare = sunny(at), key = bare * sh, lie = lying(at, n) * close;
  float nl = max(dot(n, L), 0.), nv = max(dot(n, v), .001), out_ = 1. - nv, rim = out_ * out_; rim *= rim * out_;
  vec3 f0 = mix(vec3(.045), s.base, s.metal), f = f0 + (max(vec3(1. - s.rough), f0) - f0) * rim;
  vec3 c = s.base * (1. - s.metal * .90) * (nl * key + lie);
  // the room in it, bent the way the grain bends it
  vec3 b = cross(n, g), nb = normalize(mix(n, cross(cross(b, v), b), s.streak * .55)), seen = around(at, reflect(-v, nb), s.rough);
  seen = mix(seen * .8, seen * seen * 2.6 + seen * .35, s.metal); c += f * seen * close * mix(1., 1.55, s.metal);
  c += f * lobe(n, g, H, s.rough, s.streak) * nl * key * .30;
  if (s.coat > 0.) { float k = (.04 + .96 * rim) * s.coat; c = c * (1. - k) + k * around(at, reflect(-v, n), s.coatRough) * close * 1.15 + s.coat * .05 * lobe(n, g, H, s.coatRough, 0.) * nl * key * .30; }
  c += s.sheen * (out_ * out_ * (lie + key * .30) + .05 * lie);
  // light from behind: most when one looks towards the lamp through it. It is thin, so its own shadow does not count
  if (s.through.r + s.through.g + s.through.b > 0.) c += s.through * (bare * (.28 * max(dot(-n, L) + .25, 0.) + .8 * pow(max(dot(-v, normalize(L + n * .35)), 0.), 3.)) + lying(at, -n) * .35);
  vec2 off = max(abs(at.xz - loop.xy) - loop.zw, 0.);
  if (max(off.x, off.y) < 60. && at.y < 60. && dot(lampCol[0] + lampCol[1] + lampCol[2] + lampCol[3], vec3(1.)) > 0.) for (int k = 0; k < 4; ++k) { vec3 d = lampAt[k] - at; float q = dot(d, d); c += (s.base * max(dot(n, d) * inversesqrt(q), 0.) + f * .25) * lampCol[k] * 1.6 / (1. + q * .035); }
  return c + s.add; }

/** wood all through: rings about a heart that lies off to one side, and fibres. o: a place in it, x along the grain, cm */
vec3 grown(vec3 o, vec3 col, float seed, out float ring) {
  vec2 heart = vec2(5.5 + 9. * h1(vec2(seed, 3.)), 11. + 8. * h1(vec2(seed, 5.))), w = vec2(ns(vec2(o.x * .05 + seed, o.y * .12)), ns(vec2(o.x * .045, o.z * .12 + seed))) - .5;
  float r = length(o.yz + heart + w * 3.2) * .85, fw = fwidth(r); ring = fract(r); ring = smoothstep(.15, .92, ring) * smoothstep(1., .95, ring); ring = mix(ring, .42, clamp(fw * 1.6, 0., 1.));
  float fw2 = max(fwidth(o.y), fwidth(o.z)), fine = mix(ns(vec2(o.x * .5, (o.y + o.z) * 15.)), .5, clamp(fw2 * 11., 0., 1.)), broad = ns(vec2(o.x * .16 + 7., (o.y - o.z) * 1.9));
  return col * mix(vec3(1.22, 1.20, 1.16), vec3(.60, .52, .45), ring * .72) * mix(.80, 1.16, fine) * mix(.88, 1.1, broad); }

/** a part of the Table: lit, with how much of it is seen in .a. o: its place on the part in cm, x along the longest side; q: its uv */
vec4 made(int mat, vec3 at, vec3 n, vec3 g, vec3 v, vec3 o, vec2 q, vec3 col, float glow, vec3 how, float seed, float sh, float close) {
  if (eye.y < 0.) return vec4(tone(light(at, n, v, col, .5, mat == 1 || mat == 24 || mat == 32 ? .8 : 0., sh)), mat == 25 ? glow * .6 : mat >= 28 && mat <= 30 ? .4 : 1.); // (upside down, under the floor's shine: plainly)
  Stuff s = Stuff(col, .4, 0., 0., 0., .05, vec3(0.), vec3(0.), vec3(0.), 1.); float edge = 1. - abs(dot(n, v)), smear = clamp(how.x, 0., 1.);
  if (mat == ${NUMBER.wood}) { float ring; s.base = grown(o, col, seed, ring); s.rough = mix(.46, .60, ring); s.coat = .55; s.coatRough = .30; }
  else if (mat == ${NUMBER.enamel}) { s.rough = .5; s.coat = 1.; s.coatRough = .035 + .4 * smear; } // lacquer: colour under a clear skin
  else if (mat == 3) { float m = ns(o.xy * 1.7 + o.z) * ns(o.yz * 4.1 + 3.); s.base = col * mix(.94, 1.12, m); s.rough = .42; s.coat = .8; s.coatRough = .20; } // bakelite
  else if (mat == ${NUMBER.rubber}) { s.rough = .82; s.sheen = mix(col, vec3(.35), .35) * .55; }
  else if (mat == ${NUMBER.paper}) { s.base = col * mix(.93, 1.05, ns(o.xz * 5. + o.y)); s.rough = 1.; s.through = col * .16; s.rough = mix(s.rough, 1., smear); }
  else if (mat == ${NUMBER.metal} || mat == 1) { // drawn or turned: the scratches run with the grain, the light across it
    float t = mix(ns(o.yz * vec2(21., 17.) + seed), .5, clamp(max(fwidth(o.y), fwidth(o.z)) * 14., 0., 1.)), wear = ns(o.xz * .9 + o.y); vec3 plain = mat == 1 ? vec3(.60, .61, .635) : col; s.base = plain * mix(.88, 1.06, t) * mix(.93, 1.03, wear); s.metal = 1.;
    s.rough = (mat == 1 ? .26 : .31) + .05 * wear + .35 * smear; s.streak = .85; }
  else if (mat == ${NUMBER.tin}) { float spangle = h1(floor(o.xz * .8 + 3. * ns(o.xz * .7 + 5.))); s.base = mix(vec3(.50, .52, .54), vec3(.66, .67, .68), spangle); s.metal = 1.; s.rough = .30 + .16 * spangle + .3 * smear; }
  else if (mat == ${NUMBER.felt}) { float nap = ns(o.xz * 6. + o.y * 3.), w = ns(o.xz * 1.1); n = normalize(n + (vec3(nap, ns(o.zx * 7.), ns(o.yx * 6.)) - .5) * .35); s.base = (mat == ${NUMBER.felt} ? col : col) * mix(.72, 1.12, nap * .7 + w * .3); s.rough = 1.; s.sheen = (col * 2.2 + .10) * 1.1; }
  else if (mat == ${NUMBER.skin}) { // thin: the lamp comes through it
    float tight = clamp(1. - glow, 0., 1.), crease = glow > 0. ? (ns(vec2(o.x * .55, o.y * 1.3 + o.z)) - .5) * glow : 0.; n = normalize(n + g * crease * .8); s.base = col * mix(.9, 1.06, ns(o.xz * .35));
    s.rough = .5; s.coat = mix(.35, .75, tight); s.coatRough = mix(.34, .14, tight) + .3 * clamp(how.z > 1.5 ? 0. : how.x, 0., 1.); s.through = pow(col, vec3(.72)) * .85; s.sheen = col * .35; }
  else if (mat == ${NUMBER.oxide}) { // rust on a ribbon: brown, and a film as thin as light is long
    s.base = col * mix(.85, 1.15, ns(vec2(q.x * 90., q.y * 6.))); s.rough = .34; s.coat = .5; s.coatRough = .22; float nv = 1. - edge; s.add = (.5 + .5 * cos(6.283 * (vec3(1.15, 1.38, 1.62) * (1.1 + .9 * nv)))) * pow(edge, 1.6) * .045 * glows.x; }
  else if (mat == ${NUMBER.cord}) { float ply = .5 + .5 * sin((q.x * 900. + q.y * 6.283 * 2.)); ply = mix(ply, .5, clamp(fwidth(q.x) * 500., 0., 1.)); s.base = col * mix(.72, 1.22, ply); s.rough = .8; s.sheen = col * .8; s.add = vec3(1., .33, .06) * glow; }
  else if (mat == ${NUMBER.string}) { // gone too fast to see: where it is longest, at the ends of its swing, there is most of it
    float x = clamp(abs(q.y * 2. - 1.), 0., .985); s.base = col; s.metal = .6; s.rough = .4; s.add = vec3(1., .42, .10) * glow; s.a = clamp(max(how.x, .04) / (3.14159 * sqrt(1. - x * x)) * 1.6 + glow * .22, 0., .95); }
  else if (mat == ${NUMBER.blur}) { s.rough = .3; s.a = clamp(glow * (.72 + .5 * ns(vec2(q.x * 90., q.y * .4))), 0., 1.); } // what goes round too fast to be seen
  else if (mat == ${NUMBER.glass}) { // the room bent through it, and mirrored at its edge
    vec3 in_ = refract(-v, n, .66), bent = around(at, normalize(in_ + reflect(in_, n) * .12), .06), mirror = around(at, reflect(-v, n), .02); float f = .04 + .96 * pow(edge, 5.), thick = pow(edge, 2.2);
    vec3 L = normalize(sun - at); float spot_ = lobe(n, g, normalize(L + v), .09, 0.) * .05; vec3 c = bent * mix(vec3(1.), col, .55 + .45 * thick) * (.32 + .5 * thick) + mirror * f + sunny(at) * (spot_ + col * .16 * thick);
    return vec4(tone(c), clamp(.22 + .62 * thick + f + spot_, 0., 1.)); }
  else if (mat == ${NUMBER.water}) { // rings run out from where it was struck, and die
    float r = length(o.xz), front = how.x * 24., away = r - front, ring = how.y * sin(away * 3.2) * exp(-away * away * .12) * exp(-how.x * 2.2); n = normalize(n + vec3(o.x, 0., o.z) / max(r, .01) * ring * .7); edge = 1. - abs(dot(n, v));
    float f = .02 + .98 * pow(edge, 5.); vec3 L = normalize(sun - at), c = around(at, reflect(-v, n), .01) * f + col * lying(at, n) * .3 + sunny(at) * sh * lobe(n, g, normalize(L + v), .08, 0.) * .06; return vec4(tone(c), clamp(.34 + f + .3 * abs(ring), 0., 1.)); }
  return vec4(tone(shine(s, at, n, g, v, sh, close)), s.a); }
`;

// ---------------------------------------------------------------- the room as a picture
const FACE = 128, MOST = 12; // MOST: the brightest it holds. The eye of it is in the middle of the room, 60 cm up
const FACE_V = `out vec2 e; void main() { e = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(e, 0., 1.); }`;
const FACE_F = `in vec2 e; uniform int side; out vec4 o;
void main() { vec3 r = side == 0 ? vec3(1., -e.y, -e.x) : side == 1 ? vec3(-1., -e.y, e.x) : side == 2 ? vec3(e.x, 1., e.y) : side == 3 ? vec3(e.x, -1., -e.y) : side == 4 ? vec3(e.x, -e.y, 1.) : vec3(-e.x, -e.y, -1.);
  o = vec4(around(vec3((hall.x + hall.z) * .5, 60., (hall.y + hall.w) * .5), normalize(r), 0.) / ${MOST}., 1.); }`;
/** in place of LIT's own around(), which works the room out for every point: the same room, looked up */
const SEEN = `uniform samplerCube room;
vec3 around(vec3 at, vec3 r, float rough) {
  vec3 lo = vec3(hall.x, 0., hall.y), hi = vec3(hall.z, TOP, hall.w), t3 = max((mix(lo, hi, step(0., r)) - at) / (r + vec3(1e-5)), 0.), p = at + r * min(t3.x, min(t3.y, t3.z));
  return textureLod(room, p - vec3((lo.x + hi.x) * .5, 60., (lo.z + hi.z) * .5), 6.6 * sqrt(clamp(rough, 0., 1.)) - .6).rgb * ${MOST}.; }
`;

function picture(gl, program, LIT) {
  const pr = program(FACE_V, LIT + FACE_F), vao = gl.createVertexArray(), fb = gl.createFramebuffer(), cube = gl.createTexture(); let taken = '';
  gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 8, gl.SRGB8_ALPHA8, FACE, FACE);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.activeTexture(gl.TEXTURE0);
  return {
    /** light(pr) sets the uniforms of LIT; key: what the room is like now */
    take(light, key) {
      if (key === taken) return; taken = key;
      gl.useProgram(pr.p); light(pr); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, FACE, FACE); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(vao);
      for (let i = 0; i < 6; ++i) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, cube, 0); gl.uniform1i(pr.u('side'), i); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST);
    },
    bind(to) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(to.u('room'), 4); },
  };
}
root.S88TapeMaterials = { NUMBER, CLEAR, MOVED, MADE, SEEN, picture };
})(window);
