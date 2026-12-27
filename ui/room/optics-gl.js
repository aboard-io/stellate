// GLASS AND CAMERAS IN THE ROOM, DRAWN (ui/room/optics.js says what they are). ui/tape-room.js asks for this only once a look has put
// something of glass on its picture, so a room without any has none of it, not even the programs. In each picture:
//   looks(e, fb)   first what is seen in mirrors and on screens: each a view of the same room from another place (the room's own view())
//   light(e)       what the lamp's light has become where it has gone through glass, as a map laid under the lamp as the shadows' is. One
//                  pane over another multiplies. A lens takes the light from round it and gathers it, a prism lays it out by colour. All
//                  that is lit in the room is lit through this map, so a ruby pane reddens a drum as it does the floor
//   draw(e, fb)    and then the glass itself, over what is behind it, which it bends and colours
//   film(...)      one picture of a camera: the room from its eye, what is out of focus, a kaleidoscope's mirrors
// Defines S88RoomOptics.gl(gl, room) -> the above.
(function (root) {
'use strict';
const O = root.S88RoomOptics, TAU = Math.PI * 2, { unit, sub, clamp } = O, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const LIGHTS = 1536, DEEP = 8;

const FACE = `
/** how a pane's face is worked: high and low, 0..1. Each colour has its own */
float face(int k, vec2 p) {
  if (k == 1) { vec2 i = floor(p / 1.5), f = fract(p / 1.5) - .5 - (vec2(h1(i), h1(i + 9.)) - .5) * .6; float r = .10 + .22 * h1(i + 4.); return smoothstep(r, r * .3, length(f)) * step(.35, h1(i + 2.)); } // seeds of air
  if (k == 2) { float a = 9.; for (int x = -1; x <= 1; ++x) for (int y = -1; y <= 1; ++y) { vec2 i = floor(p / 1.6) + vec2(x, y); a = min(a, length(p / 1.6 - i - vec2(h1(i), h1(i + 17.)))); } return a * a; } // hammered
  if (k == 3) return .5 + .5 * sin((p.x + p.y) * 2.2 + 1.4 * sin(p.x * .5)); // drawn aslant
  if (k == 4) return .5 + .5 * sin(p.y * 1.7 + 1.2 * ns(p * .35) * 6.); // water, lying
  if (k == 5) return abs(sin(p.x * 1.75)); // reeds
  if (k == 6) { vec2 q = abs(fract(p / 2.4) - .5); return max(q.x, q.y) * 2.; } // small pyramids
  if (k == 7) { vec2 q = fract(p / 1.8 + vec2(step(.5, fract(p.y / 3.6)) * .5, 0.)) - .5; return smoothstep(.42, .0, length(q)); } // drops in rows
  return .5; }
vec2 slope(int k, vec2 p) { float e = .06, c = face(k, p); return vec2(face(k, p + vec2(e, 0.)) - c, face(k, p + vec2(0., e)) - c) / e; }
`;
const BODY_V = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 uv; uniform mat4 vp, M; out vec3 at, nn, own, side; out vec2 q; void main() { vec4 w = M * vec4(p, 1.); at = w.xyz; nn = mat3(M) * n; own = p * vec3(length(M[0]), length(M[1]), length(M[2])); side = n; q = uv; gl_Position = vp * w; }`;
/** where a corner is on its pane: panes stand (their face along z) or lie (along y) */
const ON = `vec2 on(vec3 o, bool lies) { return lies ? o.xz : o.xy; }`;
const TINT_F = `in vec3 at, nn, own, side; in vec2 q; uniform vec3 sun, through; uniform float deep; uniform int kind; uniform bool lies; out vec4 o;
float h1(vec2 p) { p = fract(mod(p, 2039.) * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
${FACE}${ON}
void main() { vec3 L = normalize(sun), N = normalize(nn); float c = dot(N, L); if (c < .02) discard;
  bool rim = lies ? abs(side.y) < .5 : abs(side.z) < .5; float h = face(kind, on(own, lies)), way = rim ? 2.5 : 1. / max(c, .25);
  o = vec4(pow(through, vec3(deep * way * (1.18 - .36 * h))) * (rim ? .6 : .92) * mix(1., .86 + .34 * h, kind == 0 ? 0. : 1.), 1. - gl_FragCoord.z); }`;
const FULL_V = `out vec2 q; void main() { q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(q * 2. - 1., 0., 1.); }`;
/** the lamp is as wide as a hand: the edge of what comes through is soft */
const SOFT_F = `in vec2 q; uniform sampler2D from; uniform vec2 by; out vec4 o; void main() { vec4 c = texture(from, q) * .28; float a = c.a / .28; for (int i = 1; i < 4; ++i) for (int s = -1; s < 2; s += 2) { vec4 t = texture(from, q + by * float(i * s)); c += t * (i == 1 ? .19 : i == 2 ? .115 : .055); a = max(a, t.a); } o = vec4(c.rgb, a); }`;
/** light laid on the floor: a corner of the four is [across, along], in cm from the middle of it */
const LAID_V = `uniform mat4 vp; uniform vec3 mid, ax, ay; out vec2 q; void main() { q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; gl_Position = vp * vec4(mid + ax * q.x + ay * q.y, 1.); }`;
const LAID_F = `in vec2 q; uniform float alpha, light; uniform int what; uniform vec3 col; uniform vec4 where[16]; uniform vec3 hue[16]; uniform float wide, soft; out vec4 o;
void main() { vec3 c = vec3(0.);
  if (what == 0) { float r = length(q); if (r > 1.) discard; c = col * light * (smoothstep(1., .62, r) * .82 + .55 * smoothstep(.06, 0., abs(r - .74)) ); } // (a lens is never perfect: a bright line round its light)
  else { float e = smoothstep(1., .90, abs(q.y)), x = q.x * wide; for (int i = 0; i < 16; ++i) c += hue[i] * exp(-pow((x - where[i].x) / soft, 2.)); c *= e * light; }
  o = vec4(c, max(c.r, max(c.g, c.b)) > .002 ? alpha : 0.); }`;
/** the glass, seen. mode 0 a pane, 1 a body that bends (a lens, a prism), 2 a mirror, 3 a screen */
const GLASS_F = `in vec3 at, nn, own, side; in vec2 q; uniform sampler2D behind, picture; uniform samplerCube room; uniform mat4 vp; uniform vec2 size; uniform vec3 through; uniform float deep, have, blurs; uniform int mode, kind; uniform bool lies, round_; uniform vec3 centre, axis; uniform float focal, near0; out vec4 o;
vec3 deg(vec3 c) { return pow(max(c, 0.), vec3(2.2)); }
vec3 roomy(vec3 r, float rough) { return textureLod(room, r, rough * 6.).rgb; }
float lobe_(vec3 n, vec3 h, float s) { return pow(max(dot(n, h), 0.), s); }
void main() {
  vec3 v = normalize(eye - at), n = normalize(nn); if (dot(n, v) < 0.) { if (mode != 1) n = -n; else discard; } vec2 uv = gl_FragCoord.xy / size; vec3 L = normalize(sun - at), H = normalize(L + v);
  float sh = shadowed(vec4((lvp1 * vec4(at, 1.)).xyz, 1.));
  if (mode == 0) {
    bool rim = lies ? abs(side.y) < .5 : abs(side.z) < .5; vec2 w = on(own, lies), g = vec2(0.); float px = wide(at), h = .5; if (!rim && kind > 0) { float f = smoothstep(.9, .25, px); g = slope(kind, w) * f; h = mix(.5, face(kind, w), f); }
    vec3 T = normalize(cross(abs(n.y) > .9 ? vec3(0., 0., 1.) : vec3(0., 1., 0.), n)), B = cross(n, T); vec3 m = normalize(n - (T * g.x + B * g.y) * .16); float c = max(dot(n, v), .12);
    vec3 t = pow(through, vec3(deep * (rim ? 2.4 : min(1. / c, 2.6)) * (1.18 - .36 * h)));
    vec2 off = vec2(dot(m - n, right0), dot(m - n, up0)) * -.20 / (1. + length(eye - at) * .012); vec3 b = deg(textureLod(behind, clamp(uv + off, .001, .999), blurs + (kind == 0 ? 0. : 1.2)).rgb);
    float f = .04 + .96 * pow(1. - max(dot(m, v), 0.), 5.); vec3 glow = sunny(at - normalize(sun) * .0) * sh * pow(through, vec3(deep * .7)) * (.030 + .05 * abs(dot(n, L))); // (some of the lamp's light is caught in it, and it is that colour itself)
    vec3 c1 = b * t + glow + roomy(reflect(-v, m), .08) * f + sunCol * sh * (lobe_(m, H, 260.) * 1.6 + lobe_(m, H, 30.) * .035); if (rim) c1 = b * t * .5 + pow(through, vec3(deep * .5)) * (.10 + .30 * sh * max(dot(n, L), .2)) + roomy(reflect(-v, n), .1) * .10;
    o = vec4(pow(c1, vec3(.4545)), 1.); return; }
  if (mode == 1) { // the way through it: in at this face and out at the other, and on to the floor or a hand's breadth behind
    float f = .04 + .96 * pow(1. - max(dot(n, v), 0.), 5.); vec3 c = vec3(0.);
    for (int k = 0; k < 3; ++k) { float ior = 1.50 + (float(k) - 1.) * (focal > 0. ? .012 : .035); vec3 d;
      if (focal > 0.) { vec3 r = at - centre; r -= axis * dot(r, axis); d = normalize(-v * 1. - r / focal * (1. + (float(k) - 1.) * .03) * abs(dot(v, axis))); }
      else { vec3 i = refract(-v, n, 1. / ior); d = i; float best = 9e3; vec3 out_ = n; for (int j = 0; j < 3; ++j) { vec3 e = j == 0 ? near1[0] : j == 1 ? near1[1] : near1[2]; float a = dot(i, e); if (a > .02 && dot(e, n) < .95) { float s = (near0 - dot(at - centre, e)) / a; if (s < best) { best = s; out_ = e; } } } vec3 r = refract(i, -out_, ior); d = dot(r, r) > .1 ? r : reflect(i, -out_); }
      float s = d.y < -.05 ? min(at.y / -d.y, 160.) : 160.; vec4 P = vp * vec4(at + d * s, 1.); vec2 g = P.xy / max(P.w, .1) * .5 + .5; float in_ = P.w > .1 ? smoothstep(0., .04, min(min(g.x, g.y), min(1. - g.x, 1. - g.y))) : 0.;
      vec3 b = mix(roomy(d, .05), deg(textureLod(behind, clamp(g, .002, .998), .6).rgb), in_); c[k] = b[k]; }
    c = c * pow(through, vec3(deep)) * (1. - f) + roomy(reflect(-v, n), .03) * f + sunCol * sh * lobe_(n, H, 420.) * 2.4 + (focal > 0. ? 0. : .012); o = vec4(pow(c, vec3(.4545)), 1.); return; }
  if (mode == 2) { vec3 c = have > .5 ? deg(texture(picture, uv).rgb) : roomy(reflect(-v, n), .0) ; bool rim = abs(side.z) < .5; float bevel = rim ? 1. : 0.; c = mix(c * vec3(.90, .925, .915), roomy(reflect(-v, n), .2) * .5, bevel); o = vec4(pow(c + sunCol * sh * lobe_(n, H, 900.) * .6, vec3(.4545)), 1.); return; }
  vec2 e = q; if (round_) { if (length(own.xz) > near0) discard; e = own.xz / near0 * .5 + .5; e.y = 1. - e.y; } else e = own.xy / focalBox + .5;
  vec3 c = have > .5 ? deg(texture(picture, clamp(e, 0., 1.)).rgb) : vec3(.006); vec2 k = e * 2. - 1.; c *= 1. - .30 * dot(k, k) * .5; c = c * 1.12 + .004; // (a tube's light, a little less at its corners)
  float f = .03 + .97 * pow(1. - max(dot(n, v), 0.), 5.); c += roomy(reflect(-v, n), .12) * f + sunCol * sh * lobe_(n, H, 500.) * .5; o = vec4(pow(min(c, 1.), vec3(.4545)), 1.); }`;
/** what is not at the camera's distance is as wide as its opening makes it: a disc of so many points, each as near as it is */
const FOCUS_F = `in vec2 q; uniform sampler2D from, depth; uniform vec4 lens; uniform vec2 px; uniform float light; out vec4 o; // lens: near, far, where it is sharp, how open
float far_(vec2 u) { float z = texture(depth, u).r * 2. - 1.; return 2. * lens.x * lens.y / (lens.y + lens.x - z * (lens.y - lens.x)); }
float wide_(float z) { return clamp(lens.w * abs(z - lens.z) / max(z, 1.), 0., 1.); }
void main() { vec3 c = pow(texture(from, q).rgb, vec3(2.2)); float n = 1.; if (lens.w > .001) { float z = far_(q), r0 = wide_(z), a = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.283; for (int i = 0; i < 40; ++i) { float r = sqrt((float(i) + .5) / 40.), t = float(i) * 2.39996 + a; vec2 u = q + vec2(cos(t), sin(t)) * r * px * .030; float zs = far_(u), rs = zs > z ? min(wide_(zs), r0 * 1.6 + .02) : wide_(zs), w = smoothstep(r - .12, r + .12, max(rs, 0.) + .0); vec3 s = pow(texture(from, u).rgb, vec3(2.2)); w *= 1. + 2.5 * max(0., max(s.r, max(s.g, s.b)) - .7); c += s * w; n += w; } }
  c = c / n * light; vec2 k = q * 2. - 1.; c *= 1. - .16 * dot(k, k) * .5; o = vec4(pow(min(c, 1.), vec3(.4545)), 1.); }`;
/** down the tube: where a ray would come out if the mirrors were not there, folded back at each it meets, and its way with it. What it then
 *  sees is the room itself, seen from the tube's end; each mirror keeps a tenth of the light */
const TUBE_F = `in vec2 q; uniform sampler2D from; uniform int how, many, fine; uniform float points, turn, length_, aspect, scene, light, near_, edge; uniform vec2 slip; uniform vec4 bitAt[14]; uniform vec4 bitIs[14]; out vec4 o; // from: the room, as wide as scene (the tangent of half of it)
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
void back(inout vec2 p, inout vec2 d, vec2 n, float off, inout float times, inout bool any) { float e = dot(p, n) - off; if (e > 1e-5) { p -= 2. * e * n; d -= 2. * dot(d, n) * n; times += 1.; any = true; } }
vec3 one(vec2 s) {
  float tall = min(1., aspect); vec2 e = (s * 2. - 1.) * vec2(aspect, 1.) / tall; vec2 d = e * .62, p = slip * .5 + d * length_ * .62; float r0 = length(e); d = rot(d, -turn); p = rot(p, -turn); float times = 0.;
  if (how == 2) { float h = 3.14159 / points / 2.; vec2 A = vec2(-sin(h), cos(h)), B = vec2(-sin(h), -cos(h)); for (int i = 0; i < 14; ++i) { bool any = false; back(p, d, A, 0., times, any); back(p, d, B, 0., times, any); if (!any) break; } p.x -= .5; }
  else if (how == 3) for (int i = 0; i < 18; ++i) { bool any = false; back(p, d, vec2(0., -1.), .5, times, any); back(p, d, vec2(.8660254, .5), .5, times, any); back(p, d, vec2(-.8660254, .5), .5, times, any); if (!any) break; }
  else for (int i = 0; i < 18; ++i) { bool any = false; back(p, d, vec2(1., 0.), .7071, times, any); back(p, d, vec2(-1., 0.), .7071, times, any); back(p, d, vec2(0., 1.), .7071, times, any); back(p, d, vec2(0., -1.), .7071, times, any); if (!any) break; }
  float out_ = how == 2 ? smoothstep(1.02, .98, r0) : 1.; if (out_ <= 0.) return vec3(.0015);
  p = rot(p, turn); d = rot(d, turn); vec3 t = vec3(1.), add = vec3(0.);
  for (int i = 0; i < many; ++i) { vec4 b = bitAt[i], c = bitIs[i]; vec2 g = rot(p - b.xy, -b.z); if (dot(g, g) > b.w * b.w * 4.) continue; float m = -9.; vec2 wall = vec2(0.); int sides = int(c.w); for (int k = 0; k < sides; ++k) { float a = 6.28319 * float(k) / float(sides); vec2 n = vec2(cos(a), sin(a)); float x = dot(g, n * vec2(1., sides == 4 ? 1.7 : 1.)) - b.w * .62; if (x > m) { m = x; wall = n; } }
    if (m < 0.) { float bevel = smoothstep(-.055, -.02, m), f = .5 + .5 * sin(b.z * 3. + float(i)); vec2 lean = rot(wall * bevel * .34 + vec2(cos(float(i) * 2.4), sin(float(i) * 2.4)) * .05, b.z); t *= pow(c.rgb, vec3(mix(.75, 1.25, bevel))) * mix(1., .62, smoothstep(-.012, 0., m)); d += lean; add += bevel * max(0., dot(rot(wall, b.z), normalize(vec2(-.4, .8)))) * (c.rgb * .5 + .5) * .16; } }
  vec2 u = (p * near_ + d) / scene * .5 + .5; u = 1. - abs(1. - mod(u, 2.)); vec3 c = pow(textureLod(from, u, edge).rgb, vec3(2.2));
  return (c * t * mix(1., 1.5, step(1., float(many))) + add) * pow(vec3(.90, .925, .91), vec3(times)) * out_ * light; }
void main() { vec3 c = vec3(0.); vec2 e = vec2(dFdx(q.x), dFdy(q.y)) * .5; if (fine > 1) { for (int i = 0; i < 4; ++i) c += one(q + e * (vec2(i & 1, i >> 1) - .5)) * .25; } else c = one(q); o = vec4(pow(min(c, 1.), vec3(.4545)), 1.); }`;

O.gl = (gl, room) => {
  const float = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'), P = {}, meshes = new Map(), { mul } = room;
  const NAMED = { tint: [BODY_V, TINT_F], soft: [FULL_V, SOFT_F], laid: [LAID_V, LAID_F], glass: [BODY_V, room.LIT + `uniform mat4 lvp1; uniform vec3 right0, up0; uniform vec3 near1[3]; uniform vec2 focalBox;` + FACE + ON + GLASS_F], focus: [FULL_V, FOCUS_F], tube: [FULL_V, TUBE_F] };
  const use = name => { const pr = P[name] || (P[name] = room.program(...NAMED[name])); gl.useProgram(pr.p); return pr; };
  const empty = gl.createVertexArray(), whole = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const mesh = it => { const key = it.shape + (it.parts || ''); let m = meshes.get(key); if (m) return m; const s = O.SHAPES[it.shape](it.parts, root.S88TableStand.K), vao = gl.createVertexArray(), b = gl.createBuffer(), e = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.v), gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(s.i), gl.STATIC_DRAW); gl.bindVertexArray(null); m = { vao, n: s.i.length, drop() { gl.deleteVertexArray(vao); gl.deleteBuffer(b); gl.deleteBuffer(e); } }; meshes.set(key, m); if (meshes.size > 60) { const [k, q] = meshes.entries().next().value; q.drop(); meshes.delete(k); } return m; };
  const go = m => { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); };
  const bind = (pr, name, at, tex, what = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + at); gl.bindTexture(what, tex); gl.uniform1i(pr.u(name), at); gl.activeTexture(gl.TEXTURE0); };
  /** something to draw into: a picture, and how far off all in it is */
  const target = (w, h, { deep = false, half = false, mips = false, bare = false } = {}) => {
    const tex = gl.createTexture(), fb = gl.createFramebuffer(), side = t => { for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); void t; }; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, half ? gl.RGBA16F : bare ? gl.RGB8 : gl.RGBA8, w, h, 0, bare ? gl.RGB : gl.RGBA, half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null); side(); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); let depth = null; if (deep) { depth = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, depth); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); side(); for (const k of [gl.TEXTURE_MAG_FILTER, gl.TEXTURE_MIN_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); }
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { w, h, tex, fb, depth, drop() { gl.deleteTexture(tex); gl.deleteFramebuffer(fb); if (depth) gl.deleteTexture(depth); } };
  };
  const kept = new Map(), one = (key, w, h, o) => { let q = kept.get(key); if (q && (q.w !== w || q.h !== h)) { q.drop(); q = null; } if (!q) kept.set(key, q = target(w, h, o)); q.at = age; return q; };
  const mipped = q => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, q.tex); gl.generateMipmap(gl.TEXTURE_2D); };
  let age = 0, list = [], stamp = -1; const doing = new Set(), films = new Map();

  // ---------------------------------------------------------------- the light that comes through
  const down = e => unit(e.sun).map(v => -v);
  function light(e) {
    list = O.items.slice(); const l = list.filter(i => i.is === 'pane' || i.is === 'lens' || i.is === 'prism'); if (!l.length || e.d > 1500) return null;
    const a = one('light', LIGHTS, LIGHTS, { half: float }), b = one('soft', LIGHTS, LIGHTS, { half: float }), L = down(e);
    // (the shadows' map is as wide as the view; this one is as much wider, 2, 4 or 8 times, as the glass in it and its light on the floor need)
    let far = 0; for (const i of l) for (const h of [0, 1]) { const c = [i.M[12], i.M[13], i.M[14]], p = c.map((v, k) => v - L[k] * c[1] / L[1] * h), m = e.lvp, side = h * (i.is === 'prism' ? c[1] * 1.6 : 0) + (i.long || Math.hypot(i.M[0], i.M[1], i.M[2])); for (const r of [0, 1]) far = Math.max(far, Math.abs(m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]) + side * Math.hypot(m[r], m[4 + r], m[8 + r])); }
    const wide = 2 ** -clamp(Math.ceil(Math.log2(far)), 0, 3), lvp = mul(new Float32Array([wide, 0, 0, 0, 0, wide, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), e.lvp); e.lit(lvp);
    gl.bindFramebuffer(gl.FRAMEBUFFER, a.fb); gl.viewport(0, 0, LIGHTS, LIGHTS); gl.clearColor(1, 1, 1, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendEquationSeparate(gl.FUNC_ADD, gl.MAX); gl.blendFuncSeparate(gl.DST_COLOR, gl.ZERO, gl.ONE, gl.ONE);
    let pr = use('tint'); gl.uniformMatrix4fv(pr.u('vp'), false, lvp); gl.uniform3fv(pr.u('sun'), e.sun);
    for (const i of l) { gl.uniformMatrix4fv(pr.u('M'), false, i.M); gl.uniform3fv(pr.u('through'), i.is === 'pane' ? i.through : i.is === 'lens' ? [0.2, 0.2, 0.2] : [0.13, 0.13, 0.13]); gl.uniform1f(pr.u('deep'), i.is === 'pane' ? i.deep ?? 1 : 1); gl.uniform1i(pr.u('kind'), i.is === 'pane' ? i.face | 0 : 0); gl.uniform1i(pr.u('lies'), i.lies ? 1 : 0); go(mesh(i)); }
    gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); pr = use('soft'); for (const [from, to, by] of [[a, b, [1.6 / LIGHTS, 0]], [b, a, [0, 1.6 / LIGHTS]]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb); bind(pr, 'from', 0, from.tex); gl.uniform2fv(pr.u('by'), by); whole(); }
    // what a lens gathers and a prism parts, laid on the floor
    gl.enable(gl.BLEND); gl.blendEquationSeparate(gl.FUNC_ADD, gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); pr = use('laid'); gl.uniformMatrix4fv(pr.u('vp'), false, lvp); gl.bindVertexArray(empty);
    const high = p => { const m = lvp; return (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) * 0.5 + 0.5; };
    for (const i of l) {
      const M = i.M, c = [M[12], M[13], M[14]];
      if (i.is === 'lens') { const s = c[1] / -L[1], ax = unit([M[8], M[9], M[10]]), through_ = Math.abs(dot(ax, L)), g = O.gather(i.radius, i.focal, s), bent = i.radius * 0; void bent; const to = c.map((v, k) => v + L[k] * s); const long = g.r / Math.max(0.35, -L[1]), way = unit([L[0], 0, L[2]]); gl.uniform1i(pr.u('what'), 0); gl.uniform1f(pr.u('light'), g.light * through_); gl.uniform3fv(pr.u('col'), i.through || [0.98, 1, 0.99]); gl.uniform1f(pr.u('alpha'), 1 - high(c)); gl.uniform3f(pr.u('mid'), to[0], 0.05, to[2]); gl.uniform3f(pr.u('ax'), way[0] * long, 0, way[2] * long); gl.uniform3f(pr.u('ay'), -way[2] * g.r, 0, way[0] * g.r); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      if (i.is === 'prism') {
        const a = unit([M[0], M[1], M[2]]), s = dot(L, a), flat = unit(sub(L, a.map(v => v * s))), side = unit(cross(a, [0, 1, 0])), up = cross(side, a), d = [dot(flat, side), dot(flat, up)], roll = i.roll0, way = [], hue = []; let lo = 1e9, hi = -1e9;
        for (let k = 0; k < 16; ++k) { const nm = 415 + k * 17, o = O.bends(d, roll, nm, i.spread); if (!o || o[1] > -0.08) { way.push(null); continue; } const t = c[1] / -o[1], x = o[0] * t; way.push(x); lo = Math.min(lo, x); hi = Math.max(hi, x); hue.push(O.colourOf(nm)); }
        if (lo > hi) continue; const mid = (lo + hi) / 2, soft_ = Math.max(i.slit * 0.6, (hi - lo) / 15), wide = (hi - lo) / 2 + soft_ * 2.4, l = way.filter(v => v != null), y = s / Math.sqrt(1 - s * s) * Math.hypot(c[1], mid), half = i.long / 2; gl.uniform1i(pr.u('what'), 1); gl.uniform1f(pr.u('wide'), wide); gl.uniform1f(pr.u('soft'), soft_); gl.uniform4fv(pr.u('where[0]'), Array.from({ length: 16 }, (_, k) => [l[k] == null ? 1e4 : l[k] - mid, 0, 0, 0]).flat()); gl.uniform3fv(pr.u('hue[0]'), Array.from({ length: 16 }, (_, k) => hue[k] || [0, 0, 0]).flat());
        // (as much light as came in at the slit, spread as wide as it is now. Drawn brighter than that by i.light, as an eye that has got used to the dark sees it)
        gl.uniform1f(pr.u('light'), clamp(i.light * i.slit / Math.max(0.6, wide), 0, 1.1)); gl.uniform1f(pr.u('alpha'), 1 - high([c[0] + side[0] * mid * 0.35, c[1] * 0.65, c[2] + side[2] * mid * 0.35])); gl.uniform3f(pr.u('mid'), c[0] + side[0] * mid + a[0] * y, 0.05, c[2] + side[2] * mid + a[2] * y); gl.uniform3f(pr.u('ax'), side[0] * wide, 0, side[2] * wide); gl.uniform3f(pr.u('ay'), a[0] * half, 0, a[2] * half); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    }
    gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(null); return a.tex;
  }

  // ---------------------------------------------------------------- what is seen in a mirror, and on a screen
  const reflect = (p, n) => { const d = dot(p, n), [a, b, c] = n; return new Float32Array([1 - 2 * a * a, -2 * a * b, -2 * a * c, 0, -2 * a * b, 1 - 2 * b * b, -2 * b * c, 0, -2 * a * c, -2 * b * c, 1 - 2 * c * c, 0, 2 * d * a, 2 * d * b, 2 * d * c, 1]); };
  /** nothing behind the mirror's face is seen in it: the near side of the picture is laid along it */
  const cut = (vp, p, n) => {
    const m = vp.slice(), r = k => [m[k], m[k + 4], m[k + 8], m[k + 12]], plane = [...n, -dot(n, p)], inv = invert(m); if (!inv) return m; const w = [0, 1, 2, 3].map(c => plane[0] * inv[c * 4] + plane[1] * inv[c * 4 + 1] + plane[2] * inv[c * 4 + 2] + plane[3] * inv[c * 4 + 3]);
    const far = [Math.sign(w[0]), Math.sign(w[1]), 1, 1], k = 2 / (w[0] * far[0] + w[1] * far[1] + w[2] + w[3]), last = r(3); for (let c = 0; c < 4; ++c) m[c * 4 + 2] = plane[c] * k - last[c]; return m;
  };
  function invert(m) { const o = new Float64Array(16), a = Array.from({ length: 4 }, (_, i) => [0, 1, 2, 3].map(j => m[j * 4 + i]).concat([0, 1, 2, 3].map(j => (i === j ? 1 : 0)))); for (let i = 0; i < 4; ++i) { let p = i; for (let j = i + 1; j < 4; ++j) if (Math.abs(a[j][i]) > Math.abs(a[p][i])) p = j; if (Math.abs(a[p][i]) < 1e-12) return null; [a[i], a[p]] = [a[p], a[i]]; const v = a[i][i]; a[i] = a[i].map(q => q / v); for (let j = 0; j < 4; ++j) if (j !== i) { const f = a[j][i]; a[j] = a[j].map((q, k) => q - f * a[i][k]); } } for (let i = 0; i < 4; ++i) for (let j = 0; j < 4; ++j) o[j * 4 + i] = a[i][4 + j]; return o; }
  const mirrors = new Map();
  function looks(e, fb) {
    ++age; const l = O.items.slice(), deep = e.shot?.back || doing.size > 1, m = l.filter(i => i.is === 'mirror'), s = l.filter(i => i.is === 'screen'); if (age % 240 === 0) for (const [k, q] of kept) if (age - q.at > 240) { q.drop(); kept.delete(k); } if (!m.length && !s.length || e.d > 1500) return false; let did = false; for (const i of m) mirrors.delete(i.slot + (e.shot ? 'f' : ''));
    for (const i of s) if (i.film >= 0) did = ask(i.film, e, across(i, e)) || did;
    if (!deep) for (const i of m.slice(0, 3)) {
      const M = i.M, n = unit([M[8], M[9], M[10]]), p = [M[12], M[13], M[14]].map((v, k) => v + n[k] * (i.thick + 0.06)), side = dot(sub(e.eye, p), n); if (side < 0.5) continue; const k = Math.min(1, 900 / e.w, 700 / e.h) * (e.shot ? 0.8 : 1), w = Math.max(2, Math.round(e.w * k)), h = Math.max(2, Math.round(e.h * k)), q = one('mirror' + i.slot + (e.shot ? 'f' : ''), w, h, { deep: true });
      const R = reflect(p, n), eye = sub(e.eye, n.map(v => v * 2 * side)); const unseen = O.unseen; O.unseen = -1; room.view({ eye: [eye[0] + e.org[0], eye[2] + e.org[1], eye[1]], to: [e.org[0], e.org[1], 0], size: [w, h], fb: q.fb, plain: true, d: e.d, back: { vp: cut(mul(e.vp, R), p, n) } }); O.unseen = unseen; mirrors.set(i.slot + (e.shot ? 'f' : ''), q); did = true;
    }
    void fb; return did;
  }

  // ---------------------------------------------------------------- films
  /** the film a screen shows, made at most once for each moment. The one that is being made shows as it was: one picture late. True: it was made */
  let fed = false, exact = false;
  /** how many points across the film of a screen needs, where it is in this picture: one far off needs few (in steps, for each has a canvas of its own) */
  const across = (i, e) => { const M = i.M, m = e.vp, w = Math.max(1, m[3] * M[12] + m[7] * M[13] + m[11] * M[14] + m[15]), wide = Math.max(Math.hypot(M[0], M[1], M[2]), Math.hypot(M[4], M[5], M[6]), i.radius ? 2 * i.radius : 0), px = wide * Math.hypot(m[0], m[4], m[8]) / w * gl.drawingBufferWidth / 2, most = i.px || 480; return Math.round(most * (px > most * 0.75 ? 1 : px > most * 0.5 ? 0.75 : px > most * 0.25 ? 0.5 : 0.25)); };
  const ask = (slot, e, px) => { if (doing.has(slot)) { fed = true; return false; } const now = O.scene || O.live(), t = now?.on.thing(slot); if (!t) { films.delete(slot); return false; } const f = films.get(slot), key = exact ? now.pos : e.secs; if (f && (f.key === key || !exact && (doing.size || Math.abs(key - f.key) < 0.031))) return false; // (thirty pictures a second, as a film has)
    film(slot, now.on, now.pos, [px, Math.round(px * 9 / 16)], null, key); return true; };
  const turnOver = (slot, w, h) => { const f = films.get(slot) || { n: 0 }; f.n ^= 1; const q = one('film' + slot + '.' + f.n, w, h, { mips: true }); return { f, q }; };
  /** slot's picture at pos. to: a framebuffer, or 0 for the canvas; null: one of its own, for a screen */
  function film(slot, on, pos, [w, h], to = null, key = pos) {
    const t = on.thing(slot); if (!t) return false; doing.add(slot); let q = null;
    try {
      const p = on.pose(t, pos), v = id => on.value(t, id, pos), tube = t.kind === 'kaleidoscope' ? t : p.on?.kind === 'kaleidoscope' ? p.on : null, k = to === null ? 1 : 1.5;
      const dest = () => { if (to === null) { const o = turnOver(slot, w, h); q = o; gl.bindFramebuffer(gl.FRAMEBUFFER, o.q.fb); } else gl.bindFramebuffer(gl.FRAMEBUFFER, to || null); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); };
      if (tube) {
        const g = id => on.value(tube, id, pos), s = on.pose(tube, pos), size = Math.min(1024, Math.round(Math.max(w, h) * 0.8)), wide = 1.45, d = unit(sub(s.to, s.eye)), eye = s.eye.map((a, i) => a + d[i] * 13), a = one('scene', size, size, { deep: true, mips: true }), other = doing.has(tube.slot) && tube !== t; void other; doing.add(tube.slot);
        try { room.view({ eye, to: s.to, lens: wide, size: [size, size], fb: a.fb, plain: true }); } finally { if (tube !== t) doing.delete(tube.slot); } mipped(a); dest();
        const pr = use('tube'), tan = Math.tan(wide / 2), n = Math.round(g('BITS')), turns = g('TURN') + on.turned(tube.slot, pos)[0] / g('GEARED'), l = O.bits(n, turns, 1 + tube.slot + on.state.seed), slip = g('SLIP') / 100;
        bind(pr, 'from', 0, a.tex); gl.uniform1i(pr.u('how'), Math.round(g('MIRRORS'))); gl.uniform1i(pr.u('many'), n); gl.uniform1i(pr.u('fine'), to === null ? 1 : 2); gl.uniform1f(pr.u('points'), Math.round(g('POINTS'))); gl.uniform1f(pr.u('turn'), turns * TAU); gl.uniform1f(pr.u('length_'), g('LONG')); gl.uniform1f(pr.u('aspect'), w / h); gl.uniform1f(pr.u('scene'), tan); gl.uniform1f(pr.u('light'), 1.25); gl.uniform1f(pr.u('near_'), 3 / Math.max(6, s.far - 13)); gl.uniform1f(pr.u('edge'), n ? 1.2 : 0.4); gl.uniform2f(pr.u('slip'), slip, slip * 0.6);
        if (n) { gl.uniform4fv(pr.u('bitAt[0]'), l.flatMap(b => [b[0], b[1], b[2], b[3]])); gl.uniform4fv(pr.u('bitIs[0]'), l.flatMap(b => [...O.through(b[5], 0.8), b[4]])); } whole();
      } else {
        const lens = on.lens(v('LENS')), W = Math.round(w * k), H = Math.round(h * k), a = one('scene' + (doing.size > 1 ? 2 : ''), W, H, { deep: true }); const seen = O.unseen; O.unseen = slot; try { room.view({ eye: p.eye, to: p.to, lens, size: [W, H], fb: a.fb, plain: to === null }); } finally { O.unseen = seen; } dest();
        const pr = use('focus'), far = Math.max(1, p.far); bind(pr, 'from', 0, a.tex); bind(pr, 'depth', 1, a.depth); gl.uniform4f(pr.u('lens'), Math.max(0.5, far * 0.02), far * 30 + 900, far * v('FOCUS'), v('OPEN') / 100 * 1.3); gl.uniform2f(pr.u('px'), h / w, 1); gl.uniform1f(pr.u('light'), 2 ** v('LIGHT')); whole();
      }
      if (q) { mipped(q.q); q.f.tex = q.q.tex; q.f.key = key; films.set(slot, q.f); }
    } finally { doing.delete(slot); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.DEPTH_TEST); }
    return true;
  }
  /** the very picture of a beat, onto the canvas. Where a camera sees itself on a screen it is made from nothing: DEEP pictures, one in the other,
   *  each a thirtieth of a second later than the one it sees. So it is the same however one came to that beat */
  function shoot(slot, on, pos, size, tell = null, small = 640, playing = false) {
    const was = O.scene, step = on.bpm / 15 / 30, last = films.get(slot);
    // (while it plays, the picture before is there already: one frame late, as in any studio, and so it costs two pictures and not DEEP)
    if (playing && last && pos > last.key && pos - last.key < 8 * step) try { O.scene = { on, pos }; tell?.(on, pos); exact = true; fed = false; film(slot, on, pos, size, 0); if (fed) film(slot, on, pos, [small, Math.round(small * size[1] / size[0])]); return 2; } finally { O.scene = was; exact = false; }
    films.clear(); exact = true;
    try {
      const at = p => { O.scene = { on, pos: p }; tell?.(on, p); }; fed = false; at(pos); film(slot, on, pos, size, 0); if (!fed) return 1;
      films.clear(); for (let i = DEEP - 1; i > 0; --i) { const p = Math.max(0, pos - i * step); at(p); film(slot, on, p, [small, Math.round(small * size[1] / size[0])], null, p); } at(pos); film(slot, on, pos, size, 0); return DEEP;
    } finally { O.scene = was; exact = false; }
  }

  // ---------------------------------------------------------------- the glass itself
  function draw(e, fb, W, H) {
    const l = list.length ? list : O.items.slice(); if (!l.length) return; const far = i => Math.hypot(i.M[12] - e.eye[0], i.M[13] - e.eye[1], i.M[14] - e.eye[2]), solid = l.filter(i => i.is === 'mirror' || i.is === 'screen'), clear = l.filter(i => !solid.includes(i)).sort((a, b) => far(b) - far(a));
    const pr = use('glass'); e.light(pr); e.seen(pr); gl.uniformMatrix4fv(pr.u('vp'), false, e.vp); gl.uniformMatrix4fv(pr.u('lvp1'), false, e.lvp); gl.uniform2f(pr.u('size'), W, H); gl.uniform3fv(pr.u('eye'), e.eye);
    const right = [e.vp[0], e.vp[4], e.vp[8]], up = [e.vp[1], e.vp[5], e.vp[9]]; gl.uniform3fv(pr.u('right0'), unit(right)); gl.uniform3fv(pr.u('up0'), unit(up)); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
    const place = i => { gl.uniformMatrix4fv(pr.u('M'), false, i.M); gl.uniform1i(pr.u('lies'), i.lies ? 1 : 0); gl.uniform1i(pr.u('round_'), i.round ? 1 : 0); gl.uniform1f(pr.u('near0'), i.radius || 1); gl.uniform1f(pr.u('focal'), 0); gl.uniform3f(pr.u('centre'), i.M[12], i.M[13], i.M[14]); };
    bind(pr, 'behind', 6, blank()); bind(pr, 'picture', 7, blank());
    for (const i of solid) { place(i); const q = i.is === 'mirror' ? !e.shot?.back && mirrors.get(i.slot + (e.shot ? 'f' : '')) : films.get(i.film); bind(pr, 'picture', 7, q ? q.tex : blank()); gl.uniform1f(pr.u('have'), q ? 1 : 0); gl.uniform1i(pr.u('mode'), i.is === 'mirror' ? 2 : 3); gl.uniform2fv(pr.u('focalBox'), i.box || [1, 1]); go(mesh(i)); }
    let copied = null; const copy = one('behind' + (e.shot ? 'f' : ''), W, H, { mips: true, bare: true }); // (the canvas has no alpha, and a copy of it may have none)
    for (const i of clear) {
      const from = i.group ?? i.slot; if (copied !== from || i.is !== 'pane') { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, copy.tex); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, W, H); gl.generateMipmap(gl.TEXTURE_2D); gl.uniform1i(pr.u('behind'), 6); gl.activeTexture(gl.TEXTURE0); copied = from; }
      place(i); gl.uniform3fv(pr.u('through'), i.through || [0.96, 0.99, 0.98]); gl.uniform1f(pr.u('deep'), i.deep ?? 1); gl.uniform1f(pr.u('blurs'), i.blur || 0); gl.uniform1i(pr.u('kind'), i.face | 0); gl.uniform1i(pr.u('mode'), i.is === 'pane' ? 0 : 1);
      if (i.is === 'lens') { gl.uniform1f(pr.u('focal'), i.focal); gl.uniform3fv(pr.u('axis'), unit([i.M[8], i.M[9], i.M[10]])); }
      if (i.is === 'prism') { const M = i.M, y = [M[4], M[5], M[6]], z = [M[8], M[9], M[10]]; gl.uniform1f(pr.u('near0'), i.near); gl.uniform3fv(pr.u('near1[0]'), [0, 1, 2].flatMap(k => { const a = Math.PI / 2 + k * TAU / 3, c = Math.cos(a), s = Math.sin(a); return unit([0, 1, 2].map(j => z[j] * c + y[j] * s)); })); }
      go(mesh(i));
    }
    gl.depthFunc(gl.LESS); gl.bindVertexArray(null);
  }
  let none = null; const blank = () => none || (none = target(1, 1).tex);
  return { light, looks, draw, film, shoot, any: () => O.items.length > 0, films, counts: () => ({ kept: kept.size, meshes: meshes.size, films: films.size }), end() { for (const q of kept.values()) q.drop(); kept.clear(); } };
};
})(window);
