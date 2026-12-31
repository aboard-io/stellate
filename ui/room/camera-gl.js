// A CAMERA'S LENS: the room is drawn as it sees it, and then what is not at the distance it is set to is as wide as its opening makes it.
// Defines window.S88RoomCamera.gl: gl(context) -> { take(room, snapshot, eye, w, h, fine), end() }. See ui/room/camera.js.
(function (root) {
'use strict';
const FULL_V = `#version 300 es
out vec2 q; void main() { q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(q * 2. - 1., 0., 1.); }`;
/** a disc of so many points, each as near as it is. lens: near, far, where it is sharp, how open */
const FOCUS_F = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 q; uniform sampler2D from, depth; uniform vec4 lens; uniform vec2 px; uniform float light; out vec4 o;
float far_(vec2 u) { float z = texture(depth, u).r * 2. - 1.; return 2. * lens.x * lens.y / (lens.y + lens.x - z * (lens.y - lens.x)); }
float wide_(float z) { return clamp(lens.w * abs(z - lens.z) / max(z, 1.), 0., 1.); }
void main() { vec3 c = pow(texture(from, q).rgb, vec3(2.2)); float n = 1.; if (lens.w > .001) { float z = far_(q), r0 = wide_(z), a = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.283; for (int i = 0; i < 40; ++i) { float r = sqrt((float(i) + .5) / 40.), t = float(i) * 2.39996 + a; vec2 u = q + vec2(cos(t), sin(t)) * r * px * .030; float zs = far_(u), rs = zs > z ? min(wide_(zs), r0 * 1.6 + .02) : wide_(zs), w = smoothstep(r - .12, r + .12, max(rs, 0.)); vec3 s = pow(texture(from, u).rgb, vec3(2.2)); w *= 1. + 2.5 * max(0., max(s.r, max(s.g, s.b)) - .7); c += s * w; n += w; } }
  c = c / n * light; vec2 k = q * 2. - 1.; c *= 1. - .08 * dot(k, k); o = vec4(pow(min(c, 1.), vec3(.4545)), 1.); }`;
root.S88RoomCamera.gl = gl => {
  if(gl.isContextLost()) return null;
  const p = gl.createProgram();
  if(!p) return null;
  for (const [type, text] of [[gl.VERTEX_SHADER, FULL_V], [gl.FRAGMENT_SHADER, FOCUS_F]]) { const s = gl.createShader(type); if(!s) return null; gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    if(gl.isContextLost()) return null;
    throw new Error(gl.getShaderInfoLog(s));
  } gl.attachShader(p, s); gl.deleteShader(s); } gl.linkProgram(p);
  if(gl.isContextLost()) return null;
  const u = Object.fromEntries(['from', 'depth', 'lens', 'px', 'light'].map(n => [n, gl.getUniformLocation(p, n)])), empty = gl.createVertexArray(), kept = new Map();
  const picture = (w, h, how, type, format, smooth) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, how, w, h, 0, format, type, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, smooth ? gl.LINEAR : gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
  /** something to draw into, kept by its size: the film's own and the small one a monitor needs, two at most */
  const target = (width, height) => {
    const key = width + 'x' + height; let t = kept.get(key); if (t) { kept.delete(key); kept.set(key, t); return t; } if (kept.size > 1) { const [k, q] = kept.entries().next().value; drop(q); kept.delete(k); }
    const [inside, format, type, where] = root.S88RoomOptics.depthOf(gl); gl.activeTexture(gl.TEXTURE0); t = { width, height, colour: picture(width, height, gl.RGBA8, gl.UNSIGNED_BYTE, gl.RGBA, true), depth: picture(width, height, inside, type, format, false), fb: gl.createFramebuffer() };
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.colour, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, where, gl.TEXTURE_2D, t.depth, 0); kept.set(key, t); return t;
  };
  const drop = t => { gl.deleteTexture(t.colour); gl.deleteTexture(t.depth); gl.deleteFramebuffer(t.fb); };
  const release = () => { for (const t of kept.values()) drop(t); kept.clear(); };
  const onVisibility = () => { if (typeof document !== 'undefined' && document.hidden) release(); };
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') document.addEventListener('visibilitychange', onVisibility);
  return {
    /** a camera's picture, w by h at the foot of the canvas. eye: one of snapshot.cameras. Drawn half as fine again, for its edges; a monitor's own small ones as they are */
    take(room, snapshot, eye, w, h, fine = 1.5) {
      const t = target(Math.round(w * fine), Math.round(h * fine)), seen = room.render(snapshot, eye, t); if (!seen) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(p); [['from', t.colour], ['depth', t.depth]].forEach(([n, x], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(u[n], i); });
      gl.uniform4f(u.lens, seen.near, seen.end, seen.far * eye.focus, eye.open * 1.3); gl.uniform2f(u.px, h / w, 1); gl.uniform1f(u.light, eye.light); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
      for (const i of [1, 0]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); } gl.enable(gl.DEPTH_TEST);
    },
    release,
    end() {
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') document.removeEventListener('visibilitychange', onVisibility);
      release(); gl.deleteProgram(p); gl.deleteVertexArray(empty);
    },
  };
};
})(window);
