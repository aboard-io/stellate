// The film's effects that a graphics card draws: colour, a key, and the faults of tape and of the fields, each a small
// program over the whole picture, one after another (WebGL2). None remembers the picture before, so each is the same at the
// same time and seed wherever the film is begun. What they are called and what their knobs do is in ui/os/app/film-cut.js.
// Defines window.S88VideoFx.
(function (root) {
  'use strict';
  const HEAD = `#version 300 es
precision highp float;
in vec2 v;
out vec4 o;
uniform sampler2D pic;
uniform vec2 size;
uniform float k, a, b, t, seed;
uniform vec4 c0, c1;
float hash(float n) { return fract(sin(n * 12.9898 + seed * 7.233) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + seed * 3.17) * 43758.5453); }
float noise(float x) { float i = floor(x), f = fract(x); return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f)); }
vec4 at(vec2 p) { return texture(pic, p); }
vec3 yiq(vec3 c) { return mat3(0.299, 0.596, 0.211, 0.587, -0.274, -0.523, 0.114, -0.322, 0.312) * c; }
vec3 rgb(vec3 c) { return mat3(1.0, 1.0, 1.0, 0.956, -0.272, -1.106, 0.621, -0.647, 1.703) * c; }
`;
  /** each effect's program. k is how much, 0 to 1, a and b its own knobs, 0 to 1, t seconds into the song.
   * The picture's rows count from the top: v.y is 0 there @type {Record<string, string>} */
  const PROGRAMS = {
    // c0: exposure in stops, contrast, saturation, warmth. c1: hue in turns, the blacks lifted, fade to grey, grain
    GRADE: `void main() {
    vec4 p = at(v);
    vec3 c = p.a > 0.0 ? p.rgb / p.a : p.rgb;
    c = pow(c, vec3(2.2)) * exp2(c0.x);
    c *= vec3(1.0 + c0.w * 0.35, 1.0, 1.0 - c0.w * 0.35);
    c = pow(max(c, 0.0), vec3(1.0 / 2.2));
    vec3 s = c * c * (3.0 - 2.0 * min(c, 1.0));
    c = c0.y >= 0.0 ? mix(c, clamp(s * 1.12 - 0.06, 0.0, 2.0), c0.y) : mix(c, vec3(0.5) + (c - 0.5) * 0.35, -c0.y);
    vec3 q = yiq(c);
    float h = c1.x * 6.2831853;
    q.yz = mat2(cos(h), sin(h), -sin(h), cos(h)) * q.yz * (1.0 + c0.z);
    c = rgb(q);
    c = c * (1.0 - c1.y * 0.45) + c1.y * vec3(0.27, 0.26, 0.3);
    c += (hash2(floor(v * vec2(640.0, 360.0)) + floor(t * 24.0)) - 0.5) * c1.w * 0.35;
    o = vec4(clamp(c, 0.0, 1.0) * p.a, p.a);
  }`,
    // c0: the colour that goes. a: how near to it. b: how soft
    KEY: `void main() {
    vec4 p = at(v);
    vec2 q = yiq(p.rgb).yz, far = yiq(c0.rgb).yz;
    // how much of the key's colour is in it: 1 is the key itself, and a grey has none and is kept whole
    vec2 way = normalize(far + 1e-5);
    float like = (dot(q, way) - abs(way.x * q.y - way.y * q.x) * 0.8) / max(0.05, length(far));
    float cut = mix(0.95, 0.12, a), m = 1.0 - smoothstep(max(0.04, cut - 0.02 - b * 0.5), cut, like);
    m = mix(1.0, m, k);
    // what light of the key's colour fell on the edges is taken off
    float spill = max(0.0, dot(q, way) - 0.02);
    vec3 c = rgb(vec3(yiq(p.rgb).x, q - way * spill * k * 0.9));
    o = vec4(clamp(c, 0.0, 1.0), p.a) * m;
  }`,
    // the colours apart: red one way and blue the other. a: the way. b: more at the edges, as a lens does
    SPLIT: `void main() {
    float w = a * 6.2831853;
    vec2 d = vec2(cos(w), sin(w)) * k * 0.05;
    vec2 far = (v - 0.5) * k * 0.16;
    d = mix(d, far * length(v - 0.5) * 2.0, b);
    vec4 r = at(v + d), g = at(v), l = at(v - d);
    o = vec4(r.r, g.g, l.b, max(g.a, max(r.a, l.a)));
  }`,
    // a tape played too often: the colour late and coarse, the lines unsteady, the head's change at the foot, dropouts
    TAPE: `void main() {
    float line = floor(v.y * 240.0), f = floor(t * 30.0);
    float shake = (noise(line * 0.35 + f * 17.0) - 0.5) * 0.006 * k + (noise(v.y * 5.0 + t * 1.7) - 0.5) * 0.012 * k;
    float foot = smoothstep(0.945 - b * 0.09, 1.0, v.y);
    shake += foot * foot * (0.05 + 0.13 * hash(f)) * (0.3 + k) * (0.4 + b);
    float crease = 1.0 - smoothstep(0.0, 0.05, abs(v.y - fract(t * 0.21 + hash(3.0))));
    shake += crease * (hash(line + f) - 0.5) * 0.09 * b;
    vec2 p = vec2(v.x + shake, v.y);
    vec4 q = at(p);
    float y = 0.0;
    vec2 c = vec2(0.0);
    for (int i = -3; i <= 3; i++) y += yiq(at(p + vec2(float(i) * 0.0011 * k, 0.0)).rgb).x / 7.0;
    float edge = yiq(q.rgb).x - y;
    y += edge * 1.4 * k;
    for (int i = 0; i < 12; i++) c += yiq(at(p - vec2(a * 0.03 + float(i) * 0.0026 * (0.25 + k), 0.0)).rgb).yz / 12.0;
    y += (hash2(vec2(floor(v.x * 420.0), line + f * 3.0)) - 0.5) * 0.13 * k * (1.0 + crease * 4.0 + foot * 3.0);
    c *= 1.0 + k * 0.25;
    float row = hash(line * 1.7 + f * 5.3), start = hash(line + f * 9.1);
    float lost = step(1.0 - 0.02 * b * (1.0 + crease * 14.0), row) * step(start, v.x) * smoothstep(start + 0.35, start, v.x);
    y = mix(y, 0.9 + 0.1 * hash(v.x * 300.0), lost);
    c *= 1.0 - lost;
    o = vec4(clamp(rgb(vec3(y, c)), 0.0, 1.0) * max(q.a, 0.0), q.a);
  }`,
    // the picture loses its hold: rows slide off, and the whole rolls. a: the roll. b: how fine the tear
    SYNC: `void main() {
    float f = floor(t * 15.0), rows = mix(9.0, 120.0, b), row = floor(v.y * rows);
    float bend = noise(v.y * 3.0 + f * 3.1) * noise(v.y * 11.0 + f * 7.7);
    float slip = (bend - 0.25) * k * 0.5 + step(1.0 - k * 0.5, hash(row + f * 31.0)) * (hash(row * 3.0 + f) - 0.5) * k * 0.9;
    float roll = a * k * (t * 1.3 + 0.12 * sin(t * 9.0));
    float y = v.y + roll;
    float bar = 1.0 - smoothstep(0.0, 0.035, abs(fract(y + 0.02) - 0.02));
    vec4 p = at(vec2(fract(v.x + slip), fract(y)));
    vec3 q = yiq(p.rgb);
    q.yz *= mat2(cos(slip * 30.0), -sin(slip * 30.0), sin(slip * 30.0), cos(slip * 30.0));
    o = vec4(clamp(rgb(q), 0.0, 1.0) * (1.0 - bar * 0.9 * step(0.01, a * k)), p.a);
  }`,
    // the two fields of a picture taken for one: every other line from another place. a: across or down. b: how thick
    FIELDS: `void main() {
    float lines = mix(360.0, 40.0, b), odd = mod(floor(v.y * lines), 2.0) * 2.0 - 1.0;
    float beat = 0.6 + 0.4 * sin(t * 21.0);
    vec2 d = mix(vec2(1.0, 0.0), vec2(0.0, 1.0), a) * odd * k * 0.045 * beat;
    vec4 p = at(v + d);
    o = vec4(p.rgb * (1.0 - 0.18 * k * (odd * 0.5 + 0.5)), p.a);
  }`,
    // a camera pointed at its own screen. a: how much smaller each time. b: how far it turns. Worked out, not remembered
    TUNNEL: `void main() {
    vec4 sum = at(v);
    vec2 p = v - 0.5;
    float z = 1.0 + 0.04 + a * 0.3, w = (b - 0.5) * 0.6, live = k;
    p.x *= size.x / size.y;
    for (int i = 1; i < 14; i++) {
      p = mat2(cos(w), sin(w), -sin(w), cos(w)) * p * z;
      vec2 q = vec2(p.x * size.y / size.x, p.y) + 0.5;
      vec2 e = step(vec2(0.0), q) * step(q, vec2(1.0));
      vec4 c = at(q);
      vec3 h = yiq(c.rgb);
      float s = float(i) * 0.35;
      h.yz *= mat2(cos(s), sin(s), -sin(s), cos(s));
      c.rgb = clamp(rgb(h), 0.0, 1.0);
      // the screen in the picture is lit: it lies over what is behind it, and glows a little
      sum = mix(sum, max(c, sum * 0.35), e.x * e.y * live);
      live *= 0.9 + 0.08 * k;
    }
    o = sum;
  }`,
    // the picture folded: a, how many times. b, where the fold is
    MIRROR: `void main() {
    vec2 p = v - 0.5;
    p.x *= size.x / size.y;
    float n = floor(1.0 + a * 11.0), w = 3.14159265 / n, r = length(p), g = atan(p.y, p.x) + b * 6.2831853 + t * 0.12;
    g = abs(mod(g, 2.0 * w) - w);
    vec2 q = vec2(cos(g), sin(g)) * r;
    q.x *= size.y / size.x;
    q = abs(mod(q + 0.5, 2.0) - 1.0);
    o = mix(at(v), at(1.0 - q), smoothstep(0.0, 0.25, k));
  }`,
    // blocks of a picture left where they were: a buffer used again. a: their size. b: how far they went
    STUCK: `void main() {
    float n = mix(48.0, 6.0, a);
    vec2 grid = vec2(n, floor(n * size.y / size.x)), cell = floor(v * grid);
    vec2 wide = floor(cell / vec2(3.0, 1.0));
    float hit = step(1.0 - k * 0.75, hash2(wide + 11.0)) * step(0.25, hash2(cell + 5.0));
    vec2 go = vec2(hash2(wide + 1.0) - 0.5, hash2(wide + 2.0) - 0.5) * b;
    vec2 p = v + floor(go * grid) / grid * hit;
    vec4 c = at(clamp(p, 0.0, 1.0));
    float bits = mix(255.0, 5.0, hit * step(0.6, hash2(wide + 3.0)));
    o = vec4(floor(c.rgb * bits + 0.5) / bits, c.a);
  }`,
    // few colours, set in a pattern. a: how large the dots. b: from the picture's own colours to ink on paper
    DITHER: `void main() {
    float d = mix(1.0, 6.0, a), n = mix(8.0, 1.0, k);
    vec2 cell = floor(v * size / d);
    vec4 p = at((cell + 0.5) * d / size);
    int x = int(mod(cell.x, 4.0)), y = int(mod(cell.y, 4.0));
    int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
    float th = (float(m[y * 4 + x]) + 0.5) / 16.0;
    vec3 c = floor(p.rgb * n + th) / n;
    float ink = floor(yiq(p.rgb).x * n + th) / n;
    c = mix(c, mix(vec3(0.07, 0.06, 0.12), vec3(0.96, 0.94, 0.86), ink), b);
    o = vec4(c * p.a, p.a);
  }`,
    // light held on to: what is bright runs. a: the way. b: how bright it must be
    SMEAR: `void main() {
    float w = a * 6.2831853;
    vec2 d = vec2(cos(w), sin(w)) * k * 0.022;
    vec4 sum = at(v);
    for (int i = 1; i < 22; i++) {
      vec4 c = at(v + d * float(i));
      float l = yiq(c.rgb).x;
      sum = max(sum, c * smoothstep(b * 0.8, b * 0.8 + 0.25, l) * (1.0 - float(i) / 22.0));
    }
    o = sum;
  }`,
  };
  const VERT = `#version 300 es
out vec2 v;
uniform float over;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  // (a canvas has its first row at the top, and a texture drawn on has it at the foot)
  v = vec2(p.x, over > 0.5 ? 1.0 - p.y : p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
  /** @type {{ canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, made: Map<string, any>, pic: WebGLTexture,
   *   mid: { tex: WebGLTexture, fbo: WebGLFramebuffer }[], w: number, h: number } | null} */
  let G = null;
  let none = false;
  function begin() {
    if (G || none) return G;
    const canvas = root.document.createElement('canvas');
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) {
      none = true;
      return null;
    }
    const texture = () => {
      const x = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, x);
      for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR);
      for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
      return x;
    };
    const mid = [0, 1].map(() => ({ tex: texture(), fbo: gl.createFramebuffer() }));
    gl.bindVertexArray(gl.createVertexArray());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    canvas.addEventListener('webglcontextlost', () => {
      G = null;
    });
    G = { canvas, gl, made: new Map(), pic: texture(), mid, w: 0, h: 0 };
    return G;
  }
  /** @param {string} name */
  function program(name) {
    const { gl, made } = /** @type {NonNullable<typeof G>} */ (G);
    let p = made.get(name);
    if (p) return p;
    const id = gl.createProgram();
    for (const [kind, text] of /** @type {[number, string][]} */ ([
      [gl.VERTEX_SHADER, VERT],
      [gl.FRAGMENT_SHADER, HEAD + PROGRAMS[name]],
    ])) {
      const s = gl.createShader(kind);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw new Error(name + ': ' + gl.getShaderInfoLog(s));
      gl.attachShader(id, s);
    }
    gl.linkProgram(id);
    /** @type {Record<string, WebGLUniformLocation | null>} */
    const at = {};
    for (const u of ['pic', 'size', 'k', 'a', 'b', 't', 'seed', 'c0', 'c1', 'over'])
      at[u] = gl.getUniformLocation(id, u);
    p = { id, at };
    made.set(name, p);
    return p;
  }
  /** a picture through some effects, one after another. What comes back is this module's own canvas, good until the next call
   * @param {HTMLCanvasElement} from @param {{ type: string, k: number, a?: number, b?: number, seed?: number, c0?: number[],
   *   c1?: number[] }[]} list @param {number} t @returns {HTMLCanvasElement} */
  function run(from, list, t) {
    const x = begin();
    if (!x || !list.length) return from;
    const { gl, canvas } = x,
      w = from.width,
      h = from.height;
    if (x.w !== w || x.h !== h) {
      x.w = canvas.width = w;
      x.h = canvas.height = h;
      for (const m of x.mid) {
        gl.bindTexture(gl.TEXTURE_2D, m.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, m.fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, m.tex, 0);
      }
    }
    gl.viewport(0, 0, w, h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, x.pic);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from);
    let src = x.pic;
    list.forEach((e, i) => {
      const p = program(e.type),
        last = i === list.length - 1,
        to = x.mid[i % 2];
      gl.bindFramebuffer(gl.FRAMEBUFFER, last ? null : to.fbo);
      gl.useProgram(p.id);
      gl.bindTexture(gl.TEXTURE_2D, src);
      gl.uniform1i(p.at.pic, 0);
      gl.uniform1f(p.at.over, last ? 1 : 0);
      gl.uniform2f(p.at.size, w, h);
      gl.uniform1f(p.at.k, e.k);
      gl.uniform1f(p.at.a, e.a || 0);
      gl.uniform1f(p.at.b, e.b || 0);
      gl.uniform1f(p.at.t, t % 3600);
      gl.uniform1f(p.at.seed, (e.seed || 0) % 997);
      gl.uniform4fv(p.at.c0, e.c0 || [0, 0, 0, 0]);
      gl.uniform4fv(p.at.c1, e.c1 || [0, 0, 0, 0]);
      gl.disable(gl.BLEND);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      src = to.tex;
    });
    return canvas;
  }
  root.S88VideoFx = {
    run,
    has: (/** @type {string} */ type) => type in PROGRAMS,
    names: () => Object.keys(PROGRAMS),
    ready: () => !!begin(),
  };
})(/** @type {any} */ (window));
