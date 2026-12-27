// STELLATE 88 — GPU Video Compositor & Post-FX Engine (window.S88VideoGPU)
// Primary backend: WebGPU (WGSL compute/fragment pipeline at 1280x720)
// Fallback 1:      WebGL2 (identical GLSL ES 3.00 fragment pipeline)
// Fallback 2:      Caller falls back to 2D Canvas CPU compositor seamlessly
//
// Runs ALL 21 scene-to-scene transitions procedurally at full GPU pixel resolution,
// plus ping-pong GPU trails feedback, dual-radius audio-reactive bright-pass bloom,
// subtle kick-reactive chromatic aberration, smooth vignette, and CRT scanlines.
(function (root) {
'use strict';

let GW = 1280; // what comes out, and what a film is exported at (setSize: a film can be upright)
let GH = 720;
const VSE_W = 512; // Supersampled 16:9 native GPU VSE-88 generator resolution
const VSE_H = 288;

const VSE_GEN_MAP = {
  'BARS': 0,
  'PLASMA': 1,
  'CYCLE': 2,
  'TUNNEL': 3,
  'STARS': 4,
  'NOISE': 5,
  'CUBE': 6,
  'GRID': 7,
  'SWOOP': 8,
  'GLOBE': 9,
  'FLARE': 10,
  'LASER': 11,
};

const TRANS_ID_MAP = {
  'CUT': 0,
  'CROSSFADE': 1,
  'DIP BLACK': 2,
  'DIP WHITE': 3,
  'WIPE L': 4,
  'WIPE R': 5,
  'WIPE U': 6,
  'WIPE D': 7,
  'WIPE DIAG': 8,
  'IRIS IN': 9,
  'IRIS OUT': 10,
  'DIAMOND': 11,
  'CLOCK': 12,
  'BARN DOOR': 13,
  'BLINDS H': 14,
  'BLINDS V': 15,
  'CHECKER': 16,
  'STAR': 17,
  'SPIRAL': 18,
  'SLIDE L': 19,
  'ZOOM': 20,
};

function hexToRgb01(hex) {
  const s = String(hex || '#55ddff').replace('#', '');
  const f = s.length === 3 ? s[0] + s[0] + s[1] + s[1] + s[2] + s[2] : s;
  const n = parseInt(f, 16);
  if (!Number.isFinite(n)) return [0.33, 0.87, 1.0];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function clamp(v, lo, hi) {
  const n = Number(v);
  if (!Number.isFinite(n)) return lo;
  return n < lo ? lo : (n > hi ? hi : n);
}

// Pack all shader uniforms into a 16-float (64-byte) aligned buffer shared by WebGPU & WebGL2
// u0: [prog, mode, soft, borderW]
// u1: [angleRad, rev, inTrans, trailsKeep]
// u2: [bcolR, bcolG, bcolB, bloomAmt]
// u3: [vignetteAmt, scanOn, audioLvl, resAspect]
function packUniforms(out, p) {
  const trans = p.trans || {};
  const modeId = TRANS_ID_MAP[trans.mode] != null ? TRANS_ID_MAP[trans.mode] : 1;
  const soft = Math.max(0.008, ((trans.soft != null ? trans.soft : 24) / 100) * 0.28);
  const borderW = clamp((trans.border || 0) / 120, 0, 0.22);
  const angleRad = clamp(trans.angle != null ? trans.angle : 35, 0, 360) * Math.PI / 180;
  const [br, bg, bb] = hexToRgb01(trans.bcol || '#55ddff');
  const m = p.master || {};

  out[0] = clamp(p.progress || 0, 0, 1);
  out[1] = modeId;
  out[2] = soft;
  out[3] = borderW;

  out[4] = angleRad;
  out[5] = trans.rev ? 1.0 : 0.0;
  out[6] = p.inTrans ? 1.0 : 0.0;
  out[7] = (m.trails || 0) > 2 ? clamp((m.trails || 0) / 110, 0, 0.85) : 0.0;

  out[8] = br;
  out[9] = bg;
  out[10] = bb;
  out[11] = clamp((m.bloom != null ? m.bloom : 30) / 100, 0, 1.5);

  out[12] = clamp((m.vignette != null ? m.vignette : 35) / 130, 0, 0.78);
  out[13] = m.scan ? 1.0 : 0.0;
  out[14] = clamp(p.audioLevel || 0, 0, 1);
  out[15] = GW / GH;
}

// Pack VSE-88 generator uniforms (8 floats = 32 bytes)
// v0: [timeSec, speedNorm, audioLevel, genId]
// v1: [colR, colG, colB, aspect]
function packVseUniforms(out, genId, timeSec, speed, audioLevel, colorHex) {
  const [cr, cg, cb] = hexToRgb01(colorHex || '#55ddff');
  out[0] = Number.isFinite(timeSec) ? timeSec : 0;
  out[1] = clamp((speed != null ? speed : 64) / 64, 0.05, 4.0);
  out[2] = clamp(audioLevel || 0, 0, 1);
  out[3] = genId;
  out[4] = cr;
  out[5] = cg;
  out[6] = cb;
  out[7] = VSE_W / VSE_H;
}

// ======================================================================= WEBGPU SHADERS (WGSL)
const WGSL_VERT = /* wgsl */`
struct VSOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
};
@vertex fn vs_main(@builtin(vertex_index) vid: u32) -> VSOut {
  var p = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
  let xy = p[vid];
  var o: VSOut;
  o.pos = vec4f(xy, 0.0, 1.0);
  // Flip Y so uv (0,0) is top-left matching HTML Canvas / copyExternalImageToTexture
  o.uv = vec2f(xy.x * 0.5 + 0.5, 0.5 - xy.y * 0.5);
  return o;
}
`;

const WGSL_COMP = /* wgsl */`
struct Params {
  u0: vec4f, // prog, mode, soft, borderW
  u1: vec4f, // angleRad, rev, inTrans, trailsKeep
  u2: vec4f, // bcol.rgb, bloomAmt
  u3: vec4f, // vignetteAmt, scanOn, audioLvl, aspect
};
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var texA: texture_2d<f32>;
@group(0) @binding(3) var texB: texture_2d<f32>;
@group(0) @binding(4) var texPrev: texture_2d<f32>;

const PI: f32 = 3.14159265359;
const TAU: f32 = 6.28318530718;

fn rampVal(mode: i32, uv: vec2f, angle: f32, aspect: f32) -> f32 {
  let u = uv.x;
  let v = uv.y;
  let nx = (u - 0.5) * 2.0;
  let ny = (v - 0.5) * 2.0;
  if (mode == 4) { return 1.0 - u; }
  if (mode == 5) { return u; }
  if (mode == 6) { return 1.0 - v; }
  if (mode == 7) { return v; }
  if (mode == 8) {
    let ca = cos(angle);
    let sa = sin(angle);
    let span = max(0.001, abs(ca) + abs(sa));
    return clamp(((nx * ca + ny * sa) / span) * 0.5 + 0.5, 0.0, 1.0);
  }
  if (mode == 9) {
    return clamp(length(vec2f(nx * aspect * 0.56, ny)) / length(vec2f(aspect * 0.56, 1.0)), 0.0, 1.0);
  }
  if (mode == 10) {
    return clamp(1.0 - length(vec2f(nx * aspect * 0.56, ny)) / length(vec2f(aspect * 0.56, 1.0)), 0.0, 1.0);
  }
  if (mode == 11) {
    return clamp((abs(nx) + abs(ny)) * 0.5, 0.0, 1.0);
  }
  if (mode == 12) {
    var a = atan2(nx, -ny) / TAU;
    if (a < 0.0) { a += 1.0; }
    return a;
  }
  if (mode == 13) { return clamp(abs(nx), 0.0, 1.0); }
  if (mode == 14) { return fract(v * 8.0); }
  if (mode == 15) { return fract(u * 12.0); }
  if (mode == 16) {
    let cx = floor(u * 8.0);
    let cy = floor(v * 5.0);
    let lx = fract(u * 8.0);
    let ly = fract(v * 5.0);
    let r = length(vec2f(lx - 0.5, ly - 0.5)) * 1.414;
    let par = (cx + cy) - 2.0 * floor((cx + cy) * 0.5);
    return select(0.25, 0.0, par < 0.5) + r * 0.75;
  }
  if (mode == 17) {
    let a = atan2(ny, nx);
    let r = length(vec2f(nx, ny));
    let lobe = 0.62 + 0.38 * cos(a * 5.0 - PI * 0.5);
    return clamp(r / (lobe * 1.38), 0.0, 1.0);
  }
  if (mode == 18) {
    let a = (atan2(ny, nx) + PI) / TAU;
    let r = length(vec2f(nx, ny)) / 1.42;
    return fract(a + r * 2.2);
  }
  return u;
}

@fragment fn fs_comp(@location(0) uv: vec2f) -> @location(0) vec4f {
  let t = P.u0.x;
  let mode = i32(P.u0.y + 0.5);
  let soft = P.u0.z;
  let borderW = P.u0.w;
  let angle = P.u1.x;
  let rev = P.u1.y > 0.5;
  let inTrans = P.u1.z > 0.5;
  let keep = P.u1.w;

  var col: vec3f;
  if (!inTrans) {
    col = textureSample(texA, samp, uv).rgb;
  } else {
    let cA = textureSample(texA, samp, uv).rgb;
    let cB = textureSample(texB, samp, uv).rgb;
    if (mode == 0) {
      col = select(cB, cA, t < 0.5);
    } else if (mode == 1) {
      let e = t * t * (3.0 - 2.0 * t);
      col = mix(cA, cB, e);
    } else if (mode == 2 || mode == 3) {
      let dip = select(vec3f(0.0), vec3f(1.0), mode == 3);
      if (t < 0.5) { col = mix(cA, dip, t * 2.0); }
      else { col = mix(dip, cB, (t - 0.5) * 2.0); }
    } else if (mode == 19) {
      let e = t * t * (3.0 - 2.0 * t);
      let uA = uv + vec2f(e, 0.0);
      let uB = uv - vec2f(1.0 - e, 0.0);
      col = select(textureSample(texB, samp, uB).rgb, textureSample(texA, samp, uA).rgb, uA.x <= 1.0);
    } else if (mode == 20) {
      let e = t * t * (3.0 - 2.0 * t);
      let zA = 1.0 + e * 0.45;
      let zB = 0.65 + e * 0.35;
      let uA = (uv - 0.5) / zA + 0.5;
      let uB = (uv - 0.5) / zB + 0.5;
      let sA = textureSample(texA, samp, clamp(uA, vec2f(0.0), vec2f(1.0))).rgb;
      let sB = textureSample(texB, samp, clamp(uB, vec2f(0.0), vec2f(1.0))).rgb;
      let maskB = f32(uB.x >= 0.0 && uB.x <= 1.0 && uB.y >= 0.0 && uB.y <= 1.0);
      col = mix(sA, sB, e * maskB);
    } else {
      let eff = select(t, 1.0 - t, rev);
      let fCol = select(cA, cB, rev);
      let tCol = select(cB, cA, rev);
      let d = rampVal(mode, uv, angle, P.u3.w);
      let thr = eff * (1.0 + soft) - soft * 0.5;
      let a = clamp((thr - d) / soft + 0.5, 0.0, 1.0);
      col = mix(fCol, tCol, a);
      if (borderW > 0.002) {
        let dist = abs(d - thr);
        if (dist < borderW) {
          let ba = (1.0 - dist / borderW) * 0.92;
          // Emissive glowing transition edge!
          col = col + P.u2.rgb * ba * 1.15;
        }
      }
    }
  }

  // GPU ping-pong trails feedback
  if (keep > 0.01) {
    let prev = textureSample(texPrev, samp, uv).rgb;
    col = mix(col, prev, keep);
  }
  return vec4f(clamp(col, vec3f(0.0), vec3f(1.0)), 1.0);
}
`;

const WGSL_POST = /* wgsl */`
struct Params {
  u0: vec4f,
  u1: vec4f,
  u2: vec4f, // bcol.rgb, bloomAmt
  u3: vec4f, // vignetteAmt, scanOn, audioLvl, aspect
};
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var texComp: texture_2d<f32>;

fn bright(c: vec3f) -> vec3f {
  let l = dot(c, vec3f(0.2126, 0.7152, 0.0722));
  let k = max(0.0, l - 0.36);
  return c * k * 1.65;
}

@fragment fn fs_post(@location(0) uv: vec2f) -> @location(0) vec4f {
  let audio = P.u3.z;
  let ca = (0.0005 + audio * audio * 0.0028);
  let r = textureSample(texComp, samp, clamp(uv + vec2f(ca, 0.0), vec2f(0.0), vec2f(1.0))).r;
  let g = textureSample(texComp, samp, uv).g;
  let b = textureSample(texComp, samp, clamp(uv - vec2f(ca, 0.0), vec2f(0.0), vec2f(1.0))).b;
  var col = vec3f(r, g, b);

  // Dual-radius 13-tap bright-pass bloom (hardware bilinear filtering)
  let bloomAmt = P.u2.w * (0.85 + audio * 0.55);
  if (bloomAmt > 0.02) {
    let tx = vec2f(1.0 / 768.0, 1.0 / 432.0);
    var halo = vec3f(0.0);
    halo += bright(textureSample(texComp, samp, uv + tx * vec2f( 3.0,  0.0)).rgb) * 0.11;
    halo += bright(textureSample(texComp, samp, uv + tx * vec2f(-3.0,  0.0)).rgb) * 0.11;
    halo += bright(textureSample(texComp, samp, uv + tx * vec2f( 0.0,  3.0)).rgb) * 0.11;
    halo += bright(textureSample(texComp, samp, uv + tx * vec2f( 0.0, -3.0)).rgb) * 0.11;
    halo += bright(textureSample(texComp, samp, uv + tx * vec2f( 6.0,  6.0)).rgb) * 0.08;
    halo += bright(textureSample(texComp, samp, uv + tx * vec2f(-6.0,  6.0)).rgb) * 0.08;
    halo += bright(textureSample(texComp, samp, uv + tx * vec2f( 6.0, -6.0)).rgb) * 0.08;
    halo += bright(textureSample(texComp, samp, uv + tx * vec2f(-6.0, -6.0)).rgb) * 0.08;
    halo += bright(textureSample(texComp, samp, uv + tx * vec2f( 12.0,  0.0)).rgb) * 0.06;
    halo += bright(textureSample(texComp, samp, uv + tx * vec2f(-12.0,  0.0)).rgb) * 0.06;
    halo += bright(textureSample(texComp, samp, uv + tx * vec2f( 0.0,  11.0)).rgb) * 0.06;
    halo += bright(textureSample(texComp, samp, uv + tx * vec2f( 0.0, -11.0)).rgb) * 0.06;
    col += halo * bloomAmt * 1.35;
  }

  // Smooth radial vignette
  let vig = P.u3.x;
  if (vig > 0.005) {
    let d = length((uv - 0.5) * vec2f(1.0, 1.0));
    let v = smoothstep(0.28, 0.78, d);
    col *= (1.0 - v * vig);
  }

  // Crisp CRT scanlines + subtle phosphor aperture
  if (P.u3.y > 0.5) {
    let scan = 0.80 + 0.20 * sin(uv.y * 432.0 * 3.14159265);
    col *= scan;
  }

  return vec4f(clamp(col, vec3f(0.0), vec3f(1.0)), 1.0);
}
`;

// ======================================================================= WEBGL2 FALLBACK SHADERS (GLSL ES 3.00)
const GL_VERT = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(p, 0.0, 1.0);
  vUv = p * 0.5 + 0.5;
}`;

const GL_COMP = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outCol;
uniform vec4 u0, u1, u2, u3;
uniform sampler2D texA, texB, texPrev;
const float PI = 3.14159265359;
const float TAU = 6.28318530718;

float rampVal(int mode, vec2 uv, float angle, float aspect) {
  float u = uv.x;
  float v = 1.0 - uv.y;
  float nx = (u - 0.5) * 2.0;
  float ny = (v - 0.5) * 2.0;
  if (mode == 4) return 1.0 - u;
  if (mode == 5) return u;
  if (mode == 6) return 1.0 - v;
  if (mode == 7) return v;
  if (mode == 8) {
    float ca = cos(angle), sa = sin(angle);
    float span = max(0.001, abs(ca) + abs(sa));
    return clamp(((nx * ca + ny * sa) / span) * 0.5 + 0.5, 0.0, 1.0);
  }
  if (mode == 9) return clamp(length(vec2(nx * aspect * 0.56, ny)) / length(vec2(aspect * 0.56, 1.0)), 0.0, 1.0);
  if (mode == 10) return clamp(1.0 - length(vec2(nx * aspect * 0.56, ny)) / length(vec2(aspect * 0.56, 1.0)), 0.0, 1.0);
  if (mode == 11) return clamp((abs(nx) + abs(ny)) * 0.5, 0.0, 1.0);
  if (mode == 12) {
    float a = atan(nx, -ny) / TAU;
    return a < 0.0 ? a + 1.0 : a;
  }
  if (mode == 13) return clamp(abs(nx), 0.0, 1.0);
  if (mode == 14) return fract(v * 8.0);
  if (mode == 15) return fract(u * 12.0);
  if (mode == 16) {
    float cx = floor(u * 8.0), cy = floor(v * 5.0);
    float lx = fract(u * 8.0), ly = fract(v * 5.0);
    float r = length(vec2(lx - 0.5, ly - 0.5)) * 1.414;
    float par = mod(cx + cy, 2.0);
    return (par < 0.5 ? 0.0 : 0.25) + r * 0.75;
  }
  if (mode == 17) {
    float a = atan(ny, nx);
    float r = length(vec2(nx, ny));
    float lobe = 0.62 + 0.38 * cos(a * 5.0 - PI * 0.5);
    return clamp(r / (lobe * 1.38), 0.0, 1.0);
  }
  if (mode == 18) {
    float a = (atan(ny, nx) + PI) / TAU;
    float r = length(vec2(nx, ny)) / 1.42;
    return fract(a + r * 2.2);
  }
  return u;
}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y); // flipped to match UNPACK_FLIP_Y_WEBGL=false
  float t = u0.x;
  int mode = int(u0.y + 0.5);
  float soft = u0.z;
  float borderW = u0.w;
  float angle = u1.x;
  bool rev = u1.y > 0.5;
  bool inTrans = u1.z > 0.5;
  float keep = u1.w;

  vec3 col;
  if (!inTrans) {
    col = texture(texA, uv).rgb;
  } else {
    vec3 cA = texture(texA, uv).rgb;
    vec3 cB = texture(texB, uv).rgb;
    if (mode == 0) {
      col = t < 0.5 ? cA : cB;
    } else if (mode == 1) {
      float e = t * t * (3.0 - 2.0 * t);
      col = mix(cA, cB, e);
    } else if (mode == 2 || mode == 3) {
      vec3 dip = mode == 3 ? vec3(1.0) : vec3(0.0);
      col = t < 0.5 ? mix(cA, dip, t * 2.0) : mix(dip, cB, (t - 0.5) * 2.0);
    } else if (mode == 19) {
      float e = t * t * (3.0 - 2.0 * t);
      vec2 uA = uv + vec2(e, 0.0);
      vec2 uB = uv - vec2(1.0 - e, 0.0);
      col = uA.x <= 1.0 ? texture(texA, uA).rgb : texture(texB, uB).rgb;
    } else if (mode == 20) {
      float e = t * t * (3.0 - 2.0 * t);
      float zA = 1.0 + e * 0.45;
      float zB = 0.65 + e * 0.35;
      vec2 uA = (uv - 0.5) / zA + 0.5;
      vec2 uB = (uv - 0.5) / zB + 0.5;
      vec3 sA = texture(texA, clamp(uA, 0.0, 1.0)).rgb;
      vec3 sB = texture(texB, clamp(uB, 0.0, 1.0)).rgb;
      float maskB = (uB.x >= 0.0 && uB.x <= 1.0 && uB.y >= 0.0 && uB.y <= 1.0) ? 1.0 : 0.0;
      col = mix(sA, sB, e * maskB);
    } else {
      float eff = rev ? (1.0 - t) : t;
      vec3 fCol = rev ? cB : cA;
      vec3 tCol = rev ? cA : cB;
      float d = rampVal(mode, vUv, angle, u3.w);
      float thr = eff * (1.0 + soft) - soft * 0.5;
      float a = clamp((thr - d) / soft + 0.5, 0.0, 1.0);
      col = mix(fCol, tCol, a);
      if (borderW > 0.002) {
        float dist = abs(d - thr);
        if (dist < borderW) col += u2.rgb * ((1.0 - dist / borderW) * 1.05);
      }
    }
  }
  if (keep > 0.01) {
    vec3 prev = texture(texPrev, vUv).rgb;
    col = mix(col, prev, keep);
  }
  outCol = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

const GL_POST = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outCol;
uniform vec4 u0, u1, u2, u3;
uniform sampler2D texComp;

vec3 bright(vec3 c) {
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return c * max(0.0, l - 0.36) * 1.65;
}

void main() {
  float audio = u3.z;
  float ca = 0.0005 + audio * audio * 0.0028;
  float r = texture(texComp, clamp(vUv + vec2(ca, 0.0), 0.0, 1.0)).r;
  float g = texture(texComp, vUv).g;
  float b = texture(texComp, clamp(vUv - vec2(ca, 0.0), 0.0, 1.0)).b;
  vec3 col = vec3(r, g, b);

  float bloomAmt = u2.w * (0.85 + audio * 0.55);
  if (bloomAmt > 0.02) {
    vec2 tx = vec2(1.0 / 768.0, 1.0 / 432.0);
    vec3 halo = vec3(0.0);
    halo += bright(texture(texComp, vUv + tx * vec2( 3.0,  0.0)).rgb) * 0.11;
    halo += bright(texture(texComp, vUv + tx * vec2(-3.0,  0.0)).rgb) * 0.11;
    halo += bright(texture(texComp, vUv + tx * vec2( 0.0,  3.0)).rgb) * 0.11;
    halo += bright(texture(texComp, vUv + tx * vec2( 0.0, -3.0)).rgb) * 0.11;
    halo += bright(texture(texComp, vUv + tx * vec2( 6.0,  6.0)).rgb) * 0.08;
    halo += bright(texture(texComp, vUv + tx * vec2(-6.0,  6.0)).rgb) * 0.08;
    halo += bright(texture(texComp, vUv + tx * vec2( 6.0, -6.0)).rgb) * 0.08;
    halo += bright(texture(texComp, vUv + tx * vec2(-6.0, -6.0)).rgb) * 0.08;
    halo += bright(texture(texComp, vUv + tx * vec2( 12.0,  0.0)).rgb) * 0.06;
    halo += bright(texture(texComp, vUv + tx * vec2(-12.0,  0.0)).rgb) * 0.06;
    halo += bright(texture(texComp, vUv + tx * vec2( 0.0,  11.0)).rgb) * 0.06;
    halo += bright(texture(texComp, vUv + tx * vec2( 0.0, -11.0)).rgb) * 0.06;
    col += halo * bloomAmt * 1.35;
  }

  float vig = u3.x;
  if (vig > 0.005) {
    float d = length(vUv - 0.5);
    col *= (1.0 - smoothstep(0.28, 0.78, d) * vig);
  }
  if (u3.y > 0.5) {
    col *= 0.80 + 0.20 * sin(vUv.y * 432.0 * 3.14159265);
  }
  outCol = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

// ======================================================================= WEBGPU VSE-88 GENERATORS (WGSL)
const WGSL_VSE = /* wgsl */`
struct VseParams {
  v0: vec4f, // timeSec, speedNorm, audioLvl, genId
  v1: vec4f, // col.rgb, aspect
};
@group(0) @binding(0) var<uniform> V: VseParams;

const PI: f32 = 3.14159265359;
const TAU: f32 = 6.28318530718;

fn hash21(p: vec2f) -> f32 {
  var q = fract(p * vec2f(123.34, 456.21));
  q += dot(q, q + 45.32);
  return fract(q.x * q.y);
}

fn vnoise(p: vec2f) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  let a = hash21(i);
  let b = hash21(i + vec2f(1.0, 0.0));
  let c = hash21(i + vec2f(0.0, 1.0));
  let d = hash21(i + vec2f(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

fn fbm(pIn: vec2f) -> f32 {
  var p = pIn;
  var s = 0.0;
  var amp = 0.5;
  for (var i = 0; i < 4; i++) {
    s += amp * vnoise(p);
    p = vec2f(p.x * 1.62 - p.y * 1.21, p.x * 1.21 + p.y * 1.62) + vec2f(1.7, 9.2);
    amp *= 0.5;
  }
  return s;
}

fn rot2(p: vec2f, a: f32) -> vec2f {
  let c = cos(a);
  let s = sin(a);
  return vec2f(p.x * c - p.y * s, p.x * s + p.y * c);
}

fn sdRoundBox(p: vec3f, b: vec3f, r: f32) -> f32 {
  let q = abs(p) - b;
  return length(max(q, vec3f(0.0))) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

fn cubeMap(pIn: vec3f, t: f32, lv: f32) -> f32 {
  var p = pIn;
  let ry = rot2(vec2f(p.x, p.z), t * 0.9);
  p.x = ry.x; p.z = ry.y;
  let rx = rot2(vec2f(p.y, p.z), t * 0.63 + 0.4);
  p.y = rx.x; p.z = rx.y;
  let sz = 0.62 + lv * 0.14;
  return sdRoundBox(p, vec3f(sz), 0.12);
}

fn pal(t: f32, base: vec3f) -> vec3f {
  return base * (0.55 + 0.45 * cos(TAU * (t + vec3f(0.0, 0.33, 0.67)))) +
         vec3f(0.5 + 0.5 * cos(TAU * (t + vec3f(0.05, 0.28, 0.62)))) * 0.45;
}

@fragment fn fs_vse(@location(0) uv: vec2f) -> @location(0) vec4f {
  let t = V.v0.x * V.v0.y;
  let lv = V.v0.z;
  let gen = i32(V.v0.w + 0.5);
  let accent = V.v1.rgb;
  let aspect = V.v1.w;
  // Centered aspect-corrected coords with y up
  let p = vec2f((uv.x - 0.5) * 2.0 * aspect, (0.5 - uv.y) * 2.0);
  var col = vec3f(0.02, 0.03, 0.06);

  if (gen == 0) {
    // BARS: 24 glowing spectrum bands with reflection
    let nb = 24.0;
    let bx = uv.x * nb;
    let id = floor(bx);
    let fx = fract(bx);
    let gap = smoothstep(0.08, 0.16, fx) * smoothstep(0.92, 0.84, fx);
    let wave = 0.22 + 0.34 * abs(sin(id * 0.47 + t * 2.4)) + 0.24 * abs(cos(id * 0.91 - t * 1.7));
    let h = clamp(wave * (0.65 + lv * 0.95), 0.08, 0.92);
    let yUp = 1.0 - uv.y;
    let split = 0.22;
    let normY = (yUp - split) / (1.0 - split);
    col = mix(vec3f(0.02, 0.03, 0.08), accent * 0.12, clamp(1.0 - abs(yUp - split) * 3.0, 0.0, 1.0));
    if (normY >= 0.0) {
      let fill = smoothstep(h + 0.02, h - 0.01, normY) * gap;
      let seg = 0.72 + 0.28 * step(0.2, fract(normY * 18.0));
      let barCol = mix(accent, vec3f(1.0, 0.35, 0.75), clamp(normY * 1.25, 0.0, 1.0));
      let glow = exp(-max(0.0, abs(normY - h)) * 18.0) * gap * (0.55 + lv * 0.7);
      col += barCol * fill * seg * (0.95 + lv * 0.4) + vec3f(1.0, 0.95, 0.88) * glow * 0.65;
    } else {
      let rY = -normY * 2.8;
      let fill = smoothstep(h, h - 0.04, rY) * gap * (1.0 - clamp(rY, 0.0, 1.0));
      col += accent * fill * 0.32;
    }
  } else if (gen == 1) {
    // PLASMA: domain-warped iridescent waves
    var q = p * 1.45;
    let w1 = sin(q.x * 2.1 + t * 1.2) + cos(q.y * 1.9 - t * 0.9);
    q += vec2f(sin(q.y * 1.8 + t), cos(q.x * 1.6 - t * 0.8)) * (0.55 + lv * 0.25);
    let w2 = sin(q.x * 2.6 - q.y * 1.7 + t * 1.6) + sin(length(q) * 2.8 - t * 2.1);
    let v = (w1 + w2) * 0.25 + 0.5;
    col = pal(v + t * 0.08, accent) * (0.72 + lv * 0.45);
    col += accent * smoothstep(0.75, 1.0, v) * 0.35;
  } else if (gen == 2) {
    // CYCLE: concentric interference color-cycling waves
    let r = length(p);
    let a = atan2(p.y, p.x);
    let v1 = sin(r * 10.0 - t * 3.2 + sin(a * 3.0 + t));
    let v2 = cos(r * 7.0 + a * 4.0 - t * 2.0);
    let ring = 0.5 + 0.5 * (v1 * 0.6 + v2 * 0.4);
    let ph = r * 0.55 - t * 0.32 + a / TAU;
    col = pal(ph, accent) * (0.35 + ring * (0.85 + lv * 0.4));
    col += vec3f(0.85, 0.95, 1.0) * pow(max(0.0001, ring), 5.0) * 0.45;
  } else if (gen == 3) {
    // TUNNEL: twisted infinite neon cyber-tunnel
    let r = max(0.04, length(p));
    let a = atan2(p.y, p.x);
    let z = 1.6 / r + t * (2.2 + lv * 1.6);
    let tw = a + sin(z * 0.25 + t * 0.4) * 0.55;
    let uGrid = abs(fract(tw / TAU * 10.0) - 0.5);
    let vGrid = abs(fract(z * 0.45) - 0.5);
    let lineU = smoothstep(0.06, 0.015, uGrid);
    let lineV = smoothstep(0.06, 0.015, vGrid);
    let grid = max(lineU, lineV);
    let depth = clamp(r * 0.9, 0.0, 1.0);
    let c1 = mix(accent, vec3f(1.0, 0.25, 0.8), 0.5 + 0.5 * sin(z * 0.18));
    let coreGlow = exp(-r * 3.2) * (0.65 + lv * 0.85);
    col = vec3f(0.02, 0.02, 0.07) + c1 * grid * depth * (1.15 + lv * 0.6) + mix(accent, vec3f(1.0), 0.4) * coreGlow;
  } else if (gen == 4) {
    // STARS: 3-layer parallax 3D warp starfield with speed streaks
    col = vec3f(0.015, 0.02, 0.05);
    let a = atan2(p.y, p.x);
    let r = length(p);
    for (var l = 0; l < 3; l++) {
      let lf = f32(l);
      let sp = (0.45 + lf * 0.35 + lv * 0.65);
      let depth = fract(t * sp * 0.35 + lf * 0.37);
      let scale = mix(18.0, 4.0, depth);
      let gp = p * scale;
      let cell = floor(gp);
      let f = fract(gp) - 0.5;
      let rnd = hash21(cell + vec2f(lf * 17.3, floor(t * sp * 0.35 + lf * 0.37) * 0.0 + 3.1));
      if (rnd > 0.72) {
        let jitter = vec2f(hash21(cell + 11.7) - 0.5, hash21(cell + 29.1) - 0.5) * 0.6;
        let d = length(f - jitter);
        let streak = exp(-abs(sin(a - atan2(jitter.y, jitter.x))) * 16.0) * lv * 0.12;
        let star = exp(-d * (14.0 - depth * 6.0)) * (0.5 + 0.5 * rnd);
        let tint = mix(vec3f(0.75, 0.9, 1.0), accent, fract(rnd * 7.3));
        col += tint * (star + streak) * (0.45 + depth * 0.85);
      }
    }
    col += accent * exp(-r * 2.6) * (0.12 + lv * 0.25);
  } else if (gen == 5) {
    // NOISE: smooth animated FBM nebula with glowing iso-contours
    let q = p * 1.4 + vec2f(t * 0.18, -t * 0.12);
    let warp = vec2f(fbm(q + vec2f(0.0, 0.0)), fbm(q + vec2f(5.2, 1.3)));
    let n = fbm(q + warp * (1.8 + lv * 0.7) + vec2f(t * 0.1, t * 0.07));
    let iso = smoothstep(0.04, 0.008, abs(fract(n * 5.0) - 0.5));
    let neb1 = mix(vec3f(0.04, 0.02, 0.14), accent, smoothstep(0.25, 0.78, n));
    let neb2 = mix(neb1, vec3f(1.0, 0.45, 0.85), smoothstep(0.62, 0.96, n) * 0.55);
    col = neb2 * (0.75 + lv * 0.35) + accent * iso * (0.55 + lv * 0.55);
  } else if (gen == 6) {
    // CUBE: raymarched SDF rotating rounded 3D cube
    let ro = vec3f(0.0, 0.0, 2.75);
    let rd = normalize(vec3f(p * 0.85, -1.55));
    var dist = 0.0;
    var hit = false;
    var pos = ro;
    var minD = 10.0;
    for (var i = 0; i < 36; i++) {
      pos = ro + rd * dist;
      let d = cubeMap(pos, t, lv);
      minD = min(minD, d);
      if (d < 0.004) { hit = true; break; }
      dist += d;
      if (dist > 6.5) { break; }
    }
    col = vec3f(0.03, 0.04, 0.09) + accent * exp(-minD * 5.5) * (0.38 + lv * 0.55);
    if (hit) {
      let e = 0.003;
      let nx = cubeMap(pos + vec3f(e, 0.0, 0.0), t, lv) - cubeMap(pos - vec3f(e, 0.0, 0.0), t, lv);
      let ny = cubeMap(pos + vec3f(0.0, e, 0.0), t, lv) - cubeMap(pos - vec3f(0.0, e, 0.0), t, lv);
      let nz = cubeMap(pos + vec3f(0.0, 0.0, e), t, lv) - cubeMap(pos - vec3f(0.0, 0.0, e), t, lv);
      let n = normalize(vec3f(nx, ny, nz));
      let ldir = normalize(vec3f(0.7, 0.85, 0.9));
      let diff = max(0.0, dot(n, ldir));
      let h = normalize(ldir - rd);
      let spec = pow(max(0.0001, dot(n, h)), 28.0);
      let fres = pow(max(0.0001, 1.0 - max(0.0, dot(n, -rd))), 3.0);
      col = accent * (0.20 + diff * 0.82) + vec3f(1.0, 0.96, 0.9) * spec * 0.95 + mix(accent, vec3f(1.0), 0.55) * fres * (0.65 + lv * 0.55);
    }
  } else if (gen == 7) {
    // GRID: Synthwave / Outrun 3D perspective horizon + striped retro sun
    let hz = 0.04;
    if (p.y >= hz) {
      // Sky + stars + striped sun
      let skyT = clamp((p.y - hz) / 1.1, 0.0, 1.0);
      col = mix(vec3f(0.28, 0.06, 0.34), vec3f(0.03, 0.04, 0.14), skyT);
      let stCell = floor(p * 34.0);
      let stF = fract(p * 34.0) - 0.5;
      let stR = hash21(stCell);
      if (stR > 0.93) {
        col += vec3f(0.9, 0.95, 1.0) * smoothstep(0.18, 0.02, length(stF)) * skyT;
      }
      let sunC = vec2f(0.0, hz + 0.34);
      let sd = length(p - sunC);
      let sunR = 0.42 + lv * 0.04;
      let sunHalo = exp(-sd * 3.0) * 0.55;
      col += mix(vec3f(1.0, 0.25, 0.65), vec3f(1.0, 0.82, 0.2), 0.5) * sunHalo;
      if (sd < sunR) {
        let sy = (p.y - (sunC.y - sunR)) / (2.0 * sunR);
        let stripe = step(0.18 + (1.0 - sy) * 0.34, fract(sy * 9.0 + t * 0.15));
        let show = mix(1.0, stripe, smoothstep(0.58, 0.22, sy));
        let sunCol = mix(vec3f(1.0, 0.18, 0.55), vec3f(1.0, 0.88, 0.25), sy);
        col = mix(col, sunCol, show);
      }
    } else {
      // Perspective floor grid
      let dy = max(0.02, hz - p.y);
      let gx = p.x / dy * 0.9;
      let gz = 1.25 / dy + t * (2.6 + lv * 1.4);
      let lx = abs(fract(gx) - 0.5);
      let lz = abs(fract(gz) - 0.5);
      let lineW = 0.045 + dy * 0.04;
      let grid = max(smoothstep(lineW, 0.008, lx), smoothstep(lineW, 0.008, lz));
      let fade = smoothstep(0.02, 0.35, dy);
      col = mix(vec3f(0.14, 0.03, 0.24), vec3f(0.02, 0.02, 0.07), fade);
      col += mix(vec3f(1.0, 0.2, 0.8), accent, 0.45) * grid * (0.4 + fade * 0.95) * (0.95 + lv * 0.45);
    }
    col += mix(vec3f(1.0, 0.25, 0.78), accent, 0.4) * exp(-abs(p.y - hz) * 26.0) * (0.9 + lv * 0.6);
  } else if (gen == 8) {
    // SWOOP: layered luminous harmonic sine-ribbon laser waves
    col = vec3f(0.02, 0.025, 0.07);
    for (var i = 0; i < 6; i++) {
      let fi = f32(i);
      let y = sin(p.x * (1.8 + fi * 0.35) + t * (1.5 + fi * 0.28) + fi * 1.1) * (0.28 + 0.12 * cos(t + fi)) * (0.7 + lv * 0.75) +
              cos(p.x * 3.1 - t * 1.1 + fi * 0.7) * 0.14;
      let d = abs(p.y - y);
      let glow = exp(-d * 24.0) * 0.42 + exp(-d * 6.5) * 0.14;
      let c = mix(accent, vec3f(0.95, 0.35, 0.9), fi / 5.0);
      col += c * glow * (0.85 + lv * 0.45);
    }
  } else if (gen == 9) {
    // GLOBE: raymarched 3D sphere with rotating wireframe lat/lon + FBM continents + atmosphere
    let rad = 0.72 + lv * 0.08;
    let r2 = dot(p, p);
    let r = sqrt(r2);
    col = vec3f(0.015, 0.025, 0.06);
    // Atmospheric outer glow
    col += accent * exp(-max(0.0, r - rad) * 6.0) * (0.52 + lv * 0.45);
    if (r < rad) {
      let z = sqrt(max(0.0, rad * rad - r2));
      var n = normalize(vec3f(p, z));
      let ry = rot2(vec2f(n.x, n.z), t * 0.55);
      n.x = ry.x; n.z = ry.y;
      let rx = rot2(vec2f(n.y, n.z), 0.32);
      n.y = rx.x; n.z = rx.y;
      let lon = (atan2(n.z, n.x) + PI) / TAU;
      let lat = asin(clamp(n.y, -1.0, 1.0)) / PI + 0.5;
      let gLon = smoothstep(0.045, 0.01, abs(fract(lon * 16.0) - 0.5));
      let gLat = smoothstep(0.05, 0.012, abs(fract(lat * 10.0) - 0.5));
      let wire = max(gLon, gLat);
      let cont = smoothstep(0.46, 0.62, fbm(vec2f(lon * 7.0, lat * 4.5)));
      let rim = pow(max(0.0001, 1.0 - z / rad), 2.8);
      let body = mix(vec3f(0.02, 0.08, 0.18), accent * 0.42, cont);
      col = body + mix(accent, vec3f(0.8, 0.96, 1.0), 0.35) * wire * (0.72 + lv * 0.45) +
            accent * rim * (0.95 + lv * 0.55);
    }
  } else if (gen == 10) {
    // FLARE: anamorphic streak + starburst rays + optical flare rings
    let cPos = vec2f(sin(t * 0.65) * 0.28, cos(t * 0.48) * 0.14);
    let q = p - cPos;
    let d = max(0.01, length(q));
    let a = atan2(q.y, q.x);
    let core = exp(-d * 6.5) * (1.2 + lv * 0.8);
    let streak = exp(-abs(q.y) * 28.0) * exp(-abs(q.x) * 1.15) * (0.95 + lv * 0.8);
    let rays = pow(max(0.0001, abs(cos(a * 6.0 + t * 0.35))), 12.0) * exp(-d * 2.2) * 0.65;
    let ring = exp(-abs(length(p + cPos * 0.85) - 0.52) * 22.0) * 0.42;
    let ghost = exp(-length(p + cPos * 1.6) * 6.0) * 0.55;
    col = vec3f(0.02, 0.025, 0.06) +
          mix(accent, vec3f(1.0, 0.95, 0.85), 0.55) * (core + streak + rays) +
          mix(vec3f(1.0, 0.35, 0.78), accent, 0.5) * (ring + ghost);
  } else {
    // LASER: sweeping volumetric concert laser beams
    col = vec3f(0.015, 0.02, 0.05);
    for (var i = 0; i < 7; i++) {
      let fi = f32(i);
      let orig = vec2f((fi - 3.0) * 0.48, -1.05);
      let ang = sin(t * (0.75 + fi * 0.17) + fi * 1.3) * 0.68 + PI * 0.5;
      let dir = vec2f(cos(ang), sin(ang));
      let rel = p - orig;
      let proj = max(0.0, dot(rel, dir));
      let perp = length(rel - dir * proj);
      let beam = exp(-perp * (42.0 - lv * 14.0)) * exp(-proj * 0.45);
      let haze = exp(-perp * 8.0) * exp(-proj * 0.6) * 0.18;
      let bCol = pal(fi * 0.16 + t * 0.12, accent);
      col += bCol * (beam * (0.95 + lv * 0.75) + haze);
    }
    col += accent * exp(-length(p - vec2f(0.0, -0.95)) * 3.0) * 0.35;
  }

  return vec4f(clamp(col, vec3f(0.0), vec3f(1.0)), 1.0);
}
`;

// ======================================================================= WEBGL2 VSE-88 GENERATORS (GLSL ES 3.00)
const GL_VSE = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outCol;
uniform vec4 v0; // timeSec, speedNorm, audioLvl, genId
uniform vec4 v1; // col.rgb, aspect
const float PI = 3.14159265359;
const float TAU = 6.28318530718;

float hash21(vec2 p) {
  vec2 q = fract(p * vec2(123.34, 456.21));
  q += dot(q, q + 45.32);
  return fract(q.x * q.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0, amp = 0.5;
  for (int i = 0; i < 4; i++) {
    s += amp * vnoise(p);
    p = vec2(p.x * 1.62 - p.y * 1.21, p.x * 1.21 + p.y * 1.62) + vec2(1.7, 9.2);
    amp *= 0.5;
  }
  return s;
}
vec2 rot2(vec2 p, float a) {
  float c = cos(a), s = sin(a);
  return vec2(p.x * c - p.y * s, p.x * s + p.y * c);
}
float cubeMap(vec3 p, float t, float lv) {
  p.xz = rot2(p.xz, t * 0.9);
  p.yz = rot2(p.yz, t * 0.63 + 0.4);
  vec3 q = abs(p) - vec3(0.62 + lv * 0.14);
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - 0.12;
}
vec3 pal(float t, vec3 base) {
  return base * (0.55 + 0.45 * cos(TAU * (t + vec3(0.0, 0.33, 0.67)))) +
         vec3(0.5 + 0.5 * cos(TAU * (t + vec3(0.05, 0.28, 0.62)))) * 0.45;
}
void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  float t = v0.x * v0.y;
  float lv = v0.z;
  int gen = int(v0.w + 0.5);
  vec3 accent = v1.rgb;
  float aspect = v1.w;
  vec2 p = vec2((uv.x - 0.5) * 2.0 * aspect, (0.5 - uv.y) * 2.0);
  vec3 col = vec3(0.02, 0.03, 0.06);

  if (gen == 0) {
    float bx = uv.x * 24.0, id = floor(bx), fx = fract(bx);
    float gap = smoothstep(0.08, 0.16, fx) * smoothstep(0.92, 0.84, fx);
    float wave = 0.22 + 0.34 * abs(sin(id * 0.47 + t * 2.4)) + 0.24 * abs(cos(id * 0.91 - t * 1.7));
    float h = clamp(wave * (0.65 + lv * 0.95), 0.08, 0.92);
    float yUp = 1.0 - uv.y, split = 0.22, normY = (yUp - split) / (1.0 - split);
    col = mix(vec3(0.02, 0.03, 0.08), accent * 0.12, clamp(1.0 - abs(yUp - split) * 3.0, 0.0, 1.0));
    if (normY >= 0.0) {
      float fill = smoothstep(h + 0.02, h - 0.01, normY) * gap;
      float seg = 0.72 + 0.28 * step(0.2, fract(normY * 18.0));
      vec3 barCol = mix(accent, vec3(1.0, 0.35, 0.75), clamp(normY * 1.25, 0.0, 1.0));
      float glow = exp(-max(0.0, abs(normY - h)) * 18.0) * gap * (0.55 + lv * 0.7);
      col += barCol * fill * seg * (0.95 + lv * 0.4) + vec3(1.0, 0.95, 0.88) * glow * 0.65;
    } else {
      float rY = -normY * 2.8;
      col += accent * smoothstep(h, h - 0.04, rY) * gap * (1.0 - clamp(rY, 0.0, 1.0)) * 0.32;
    }
  } else if (gen == 1) {
    vec2 q = p * 1.45;
    float w1 = sin(q.x * 2.1 + t * 1.2) + cos(q.y * 1.9 - t * 0.9);
    q += vec2(sin(q.y * 1.8 + t), cos(q.x * 1.6 - t * 0.8)) * (0.55 + lv * 0.25);
    float w2 = sin(q.x * 2.6 - q.y * 1.7 + t * 1.6) + sin(length(q) * 2.8 - t * 2.1);
    float v = (w1 + w2) * 0.25 + 0.5;
    col = pal(v + t * 0.08, accent) * (0.72 + lv * 0.45) + accent * smoothstep(0.75, 1.0, v) * 0.35;
  } else if (gen == 2) {
    float r = length(p), a = atan(p.y, p.x);
    float ring = 0.5 + 0.5 * (sin(r * 10.0 - t * 3.2 + sin(a * 3.0 + t)) * 0.6 + cos(r * 7.0 + a * 4.0 - t * 2.0) * 0.4);
    col = pal(r * 0.55 - t * 0.32 + a / TAU, accent) * (0.35 + ring * (0.85 + lv * 0.4)) + vec3(0.85, 0.95, 1.0) * pow(max(0.0001, ring), 5.0) * 0.45;
  } else if (gen == 3) {
    float r = max(0.04, length(p)), a = atan(p.y, p.x);
    float z = 1.6 / r + t * (2.2 + lv * 1.6);
    float tw = a + sin(z * 0.25 + t * 0.4) * 0.55;
    float grid = max(smoothstep(0.06, 0.015, abs(fract(tw / TAU * 10.0) - 0.5)), smoothstep(0.06, 0.015, abs(fract(z * 0.45) - 0.5)));
    vec3 c1 = mix(accent, vec3(1.0, 0.25, 0.8), 0.5 + 0.5 * sin(z * 0.18));
    col = vec3(0.02, 0.02, 0.07) + c1 * grid * clamp(r * 0.9, 0.0, 1.0) * (1.15 + lv * 0.6) + mix(accent, vec3(1.0), 0.4) * exp(-r * 3.2) * (0.65 + lv * 0.85);
  } else if (gen == 4) {
    col = vec3(0.015, 0.02, 0.05);
    float a = atan(p.y, p.x), r = length(p);
    for (int l = 0; l < 3; l++) {
      float lf = float(l), sp = 0.45 + lf * 0.35 + lv * 0.65;
      float depth = fract(t * sp * 0.35 + lf * 0.37);
      vec2 gp = p * mix(18.0, 4.0, depth), cell = floor(gp), f = fract(gp) - 0.5;
      float rnd = hash21(cell + vec2(lf * 17.3, 3.1));
      if (rnd > 0.72) {
        vec2 j = vec2(hash21(cell + 11.7) - 0.5, hash21(cell + 29.1) - 0.5) * 0.6;
        float star = exp(-length(f - j) * (14.0 - depth * 6.0)) * (0.5 + 0.5 * rnd);
        float streak = exp(-abs(sin(a - atan(j.y, j.x))) * 16.0) * lv * 0.12;
        col += mix(vec3(0.75, 0.9, 1.0), accent, fract(rnd * 7.3)) * (star + streak) * (0.45 + depth * 0.85);
      }
    }
    col += accent * exp(-r * 2.6) * (0.12 + lv * 0.25);
  } else if (gen == 5) {
    vec2 q = p * 1.4 + vec2(t * 0.18, -t * 0.12);
    vec2 warp = vec2(fbm(q), fbm(q + vec2(5.2, 1.3)));
    float n = fbm(q + warp * (1.8 + lv * 0.7) + vec2(t * 0.1, t * 0.07));
    float iso = smoothstep(0.04, 0.008, abs(fract(n * 5.0) - 0.5));
    vec3 neb = mix(mix(vec3(0.04, 0.02, 0.14), accent, smoothstep(0.25, 0.78, n)), vec3(1.0, 0.45, 0.85), smoothstep(0.62, 0.96, n) * 0.55);
    col = neb * (0.75 + lv * 0.35) + accent * iso * (0.55 + lv * 0.55);
  } else if (gen == 6) {
    vec3 ro = vec3(0.0, 0.0, 2.75), rd = normalize(vec3(p * 0.85, -1.55)), pos = ro;
    float dist = 0.0, minD = 10.0;
    bool hit = false;
    for (int i = 0; i < 36; i++) {
      pos = ro + rd * dist;
      float d = cubeMap(pos, t, lv);
      minD = min(minD, d);
      if (d < 0.004) { hit = true; break; }
      dist += d;
      if (dist > 6.5) break;
    }
    col = vec3(0.03, 0.04, 0.09) + accent * exp(-minD * 5.5) * (0.38 + lv * 0.55);
    if (hit) {
      float e = 0.003;
      vec3 n = normalize(vec3(
        cubeMap(pos + vec3(e, 0.0, 0.0), t, lv) - cubeMap(pos - vec3(e, 0.0, 0.0), t, lv),
        cubeMap(pos + vec3(0.0, e, 0.0), t, lv) - cubeMap(pos - vec3(0.0, e, 0.0), t, lv),
        cubeMap(pos + vec3(0.0, 0.0, e), t, lv) - cubeMap(pos - vec3(0.0, 0.0, e), t, lv)));
      vec3 ld = normalize(vec3(0.7, 0.85, 0.9));
      float diff = max(0.0, dot(n, ld));
      float spec = pow(max(0.0001, dot(n, normalize(ld - rd))), 28.0);
      float fres = pow(max(0.0001, 1.0 - max(0.0, dot(n, -rd))), 3.0);
      col = accent * (0.20 + diff * 0.82) + vec3(1.0, 0.96, 0.9) * spec * 0.95 + mix(accent, vec3(1.0), 0.55) * fres * (0.65 + lv * 0.55);
    }
  } else if (gen == 7) {
    float hz = 0.04;
    if (p.y >= hz) {
      float skyT = clamp((p.y - hz) / 1.1, 0.0, 1.0);
      col = mix(vec3(0.28, 0.06, 0.34), vec3(0.03, 0.04, 0.14), skyT);
      vec2 sc = floor(p * 34.0), sf = fract(p * 34.0) - 0.5;
      if (hash21(sc) > 0.93) col += vec3(0.9, 0.95, 1.0) * smoothstep(0.18, 0.02, length(sf)) * skyT;
      vec2 sunC = vec2(0.0, hz + 0.34);
      float sd = length(p - sunC), sunR = 0.42 + lv * 0.04;
      col += mix(vec3(1.0, 0.25, 0.65), vec3(1.0, 0.82, 0.2), 0.5) * exp(-sd * 3.0) * 0.55;
      if (sd < sunR) {
        float sy = (p.y - (sunC.y - sunR)) / (2.0 * sunR);
        float show = mix(1.0, step(0.18 + (1.0 - sy) * 0.34, fract(sy * 9.0 + t * 0.15)), smoothstep(0.58, 0.22, sy));
        col = mix(col, mix(vec3(1.0, 0.18, 0.55), vec3(1.0, 0.88, 0.25), sy), show);
      }
    } else {
      float dy = max(0.02, hz - p.y);
      float lw = 0.045 + dy * 0.04;
      float grid = max(smoothstep(lw, 0.008, abs(fract(p.x / dy * 0.9) - 0.5)), smoothstep(lw, 0.008, abs(fract(1.25 / dy + t * (2.6 + lv * 1.4)) - 0.5)));
      float fade = smoothstep(0.02, 0.35, dy);
      col = mix(vec3(0.14, 0.03, 0.24), vec3(0.02, 0.02, 0.07), fade) + mix(vec3(1.0, 0.2, 0.8), accent, 0.45) * grid * (0.4 + fade * 0.95) * (0.95 + lv * 0.45);
    }
    col += mix(vec3(1.0, 0.25, 0.78), accent, 0.4) * exp(-abs(p.y - hz) * 26.0) * (0.9 + lv * 0.6);
  } else if (gen == 8) {
    col = vec3(0.02, 0.025, 0.07);
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      float y = sin(p.x * (1.8 + fi * 0.35) + t * (1.5 + fi * 0.28) + fi * 1.1) * (0.28 + 0.12 * cos(t + fi)) * (0.7 + lv * 0.75) + cos(p.x * 3.1 - t * 1.1 + fi * 0.7) * 0.14;
      float d = abs(p.y - y);
      col += mix(accent, vec3(0.95, 0.35, 0.9), fi / 5.0) * (exp(-d * 24.0) * 0.42 + exp(-d * 6.5) * 0.14) * (0.85 + lv * 0.45);
    }
  } else if (gen == 9) {
    float rad = 0.72 + lv * 0.08, r2 = dot(p, p), r = sqrt(r2);
    col = vec3(0.015, 0.025, 0.06) + accent * exp(-max(0.0, r - rad) * 6.0) * (0.52 + lv * 0.45);
    if (r < rad) {
      float z = sqrt(max(0.0, rad * rad - r2));
      vec3 n = normalize(vec3(p, z));
      n.xz = rot2(n.xz, t * 0.55);
      n.yz = rot2(n.yz, 0.32);
      float lon = (atan(n.z, n.x) + PI) / TAU, lat = asin(clamp(n.y, -1.0, 1.0)) / PI + 0.5;
      float wire = max(smoothstep(0.045, 0.01, abs(fract(lon * 16.0) - 0.5)), smoothstep(0.05, 0.012, abs(fract(lat * 10.0) - 0.5)));
      float cont = smoothstep(0.46, 0.62, fbm(vec2(lon * 7.0, lat * 4.5)));
      float rim = pow(max(0.0001, 1.0 - z / rad), 2.8);
      col = mix(vec3(0.02, 0.08, 0.18), accent * 0.42, cont) + mix(accent, vec3(0.8, 0.96, 1.0), 0.35) * wire * (0.72 + lv * 0.45) + accent * rim * (0.95 + lv * 0.55);
    }
  } else if (gen == 10) {
    vec2 cPos = vec2(sin(t * 0.65) * 0.28, cos(t * 0.48) * 0.14), q = p - cPos;
    float d = max(0.01, length(q)), a = atan(q.y, q.x);
    float core = exp(-d * 6.5) * (1.2 + lv * 0.8);
    float streak = exp(-abs(q.y) * 28.0) * exp(-abs(q.x) * 1.15) * (0.95 + lv * 0.8);
    float rays = pow(max(0.0001, abs(cos(a * 6.0 + t * 0.35))), 12.0) * exp(-d * 2.2) * 0.65;
    float ring = exp(-abs(length(p + cPos * 0.85) - 0.52) * 22.0) * 0.42;
    float ghost = exp(-length(p + cPos * 1.6) * 6.0) * 0.55;
    col = vec3(0.02, 0.025, 0.06) + mix(accent, vec3(1.0, 0.95, 0.85), 0.55) * (core + streak + rays) + mix(vec3(1.0, 0.35, 0.78), accent, 0.5) * (ring + ghost);
  } else {
    col = vec3(0.015, 0.02, 0.05);
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      vec2 orig = vec2((fi - 3.0) * 0.48, -1.05);
      float ang = sin(t * (0.75 + fi * 0.17) + fi * 1.3) * 0.68 + PI * 0.5;
      vec2 dir = vec2(cos(ang), sin(ang)), rel = p - orig;
      float proj = max(0.0, dot(rel, dir)), perp = length(rel - dir * proj);
      col += pal(fi * 0.16 + t * 0.12, accent) * (exp(-perp * (42.0 - lv * 14.0)) * exp(-proj * 0.45) * (0.95 + lv * 0.75) + exp(-perp * 8.0) * exp(-proj * 0.6) * 0.18);
    }
    col += accent * exp(-length(p - vec2(0.0, -0.95)) * 3.0) * 0.35;
  }
  outCol = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

// ======================================================================= STATE & INIT
const PIX_CACHE_MAX = 32;

function cacheGet(map, key) {
  if (!map.has(key)) return null;
  const v = map.get(key);
  map.delete(key);
  map.set(key, v);
  return v;
}
function cacheSet(map, key, val, onEvict) {
  if (map.has(key)) map.delete(key);
  map.set(key, val);
  while (map.size > PIX_CACHE_MAX) {
    const oldestKey = map.keys().next().value;
    const oldestVal = map.get(oldestKey);
    map.delete(oldestKey);
    if (onEvict) onEvict(oldestVal);
  }
}

const S = {
  backend: 'CPU', // 'WEBGPU' | 'WEBGL2' | 'CPU'
  adapterName: '',
  ready: false,
  initStarted: false,
  canvas: null,
  uniformData: new Float32Array(16),
  vseUniformData: new Float32Array(8),
  pixUniformData: new Int32Array(20),
  pixPadBuf: null,
  // the afterglow: a pair of pictures for what is on the stage, and a pair for a film that is being made, so that watching
  // does not leave marks in the film
  ping: [0, 2],
  // WebGPU objects
  gpu: null,
  // WebGL2 objects
  gl: null,
};

function createCanvas() {
  const c = document.createElement('canvas');
  c.width = GW;
  c.height = GH;
  return c;
}

async function initWebGPU() {
  if (typeof navigator === 'undefined' || !navigator.gpu) return false;
  try {
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) return false;
    const device = await adapter.requestDevice();
    const canvas = createCanvas();
    const ctx = canvas.getContext('webgpu');
    if (!ctx) return false;
    const format = navigator.gpu.getPreferredCanvasFormat();
    ctx.configure({ device, format, alphaMode: 'opaque' });

    const sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });
    const uniformBuf = device.createBuffer({ size: 64, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });

    const makeTex = (w, h, usage) => device.createTexture({
      size: [w, h, 1],
      format: 'rgba8unorm',
      usage,
    });

    const vertMod = device.createShaderModule({ code: WGSL_VERT });
    const compMod = device.createShaderModule({ code: WGSL_COMP });
    const postMod = device.createShaderModule({ code: WGSL_POST });

    const compPipe = device.createRenderPipeline({
      layout: 'auto',
      vertex: { module: vertMod, entryPoint: 'vs_main' },
      fragment: { module: compMod, entryPoint: 'fs_comp', targets: [{ format: 'rgba8unorm' }] },
      primitive: { topology: 'triangle-list' },
    });
    const postPipe = device.createRenderPipeline({
      layout: 'auto',
      vertex: { module: vertMod, entryPoint: 'vs_main' },
      fragment: { module: postMod, entryPoint: 'fs_post', targets: [{ format }] },
      primitive: { topology: 'triangle-list' },
    });

    // the afterglow's pictures, and what reads them, at the size that comes out
    let pp = /** @type {any[]} */ ([]), ppViews = /** @type {any[]} */ ([]), postBGs = /** @type {any[]} */ ([]);
    const rooms = () => {
      for (const t of pp) t.destroy();
      pp = [0, 1, 2, 3].map(() => makeTex(GW, GH, GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT));
      ppViews = pp.map(t => t.createView());
      postBGs = ppViews.map(view => device.createBindGroup({
        layout: postPipe.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: { buffer: uniformBuf } }, { binding: 1, resource: sampler }, { binding: 2, resource: view }],
      }));
      return { ppViews, postBGs };
    };
    rooms();

    // the two pictures it is given, at the size the stage is drawn at now (which the engine changes to keep up)
    const inputs = (w, h) => {
      const use = GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT;
      const texA = makeTex(w, h, use), texB = makeTex(w, h, use);
      const compBGs = [0, 1, 2, 3].map(readIdx => device.createBindGroup({
        layout: compPipe.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: uniformBuf } },
          { binding: 1, resource: sampler },
          { binding: 2, resource: texA.createView() },
          { binding: 3, resource: texB.createView() },
          { binding: 4, resource: ppViews[readIdx] },
        ],
      }));
      return { texA, texB, compBGs, w, h };
    };

    // Dedicated native WebGPU VSE-88 generator canvas (shares device, 512x288 HD)
    let vseCanvas = null, vseCtx = null, vseUniformBuf = null, vsePipe = null, vseBG = null;
    try {
      vseCanvas = document.createElement('canvas');
      vseCanvas.width = VSE_W;
      vseCanvas.height = VSE_H;
      vseCtx = vseCanvas.getContext('webgpu');
      if (vseCtx) {
        vseCtx.configure({ device, format, alphaMode: 'opaque' });
        vseUniformBuf = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
        const vseMod = device.createShaderModule({ code: WGSL_VSE });
        vsePipe = device.createRenderPipeline({
          layout: 'auto',
          vertex: { module: vertMod, entryPoint: 'vs_main' },
          fragment: { module: vseMod, entryPoint: 'fs_vse', targets: [{ format }] },
          primitive: { topology: 'triangle-list' },
        });
        vseBG = device.createBindGroup({
          layout: vsePipe.getBindGroupLayout(0),
          entries: [{ binding: 0, resource: { buffer: vseUniformBuf } }],
        });
      }
    } catch (e) {
      vseCanvas = null; vseCtx = null; vsePipe = null;
    }

    // Dedicated native WebGPU PixProg resources (shared device, explicit 4-binding layout)
    const pixBGL = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
      ],
    });
    const pixPipeLayout = device.createPipelineLayout({ bindGroupLayouts: [pixBGL] });
    const pixUniformBuf = device.createBuffer({ size: 80, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    const pixPalTex = makeTex(256, 1, GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST);
    const pixSrcTex = makeTex(1, 1, GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC);
    const pixWipeTex = makeTex(1, 1, GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST);
    let pixCanvas = null, pixCtx = null;
    try {
      pixCanvas = document.createElement('canvas');
      pixCanvas.width = VSE_W;
      pixCanvas.height = VSE_H;
      pixCtx = pixCanvas.getContext('webgpu');
      if (pixCtx) pixCtx.configure({ device, format, alphaMode: 'premultiplied' });
    } catch (e) {
      pixCanvas = null; pixCtx = null;
    }

    S.canvas = canvas;
    S.gpu = {
      device, format, ctx, vertMod, uniformBuf, inputs, now: inputs(384, 216), rooms, ppViews, compPipe, postPipe, postBGs,
      vseCanvas, vseCtx, vseUniformBuf, vsePipe, vseBG,
      pixCache: new Map(), pixBGL, pixPipeLayout, pixUniformBuf,
      pixPalTex, pixPalView: pixPalTex.createView(),
      pixSrcTex, pixSrcView: pixSrcTex.createView(), pixSrcW: 1, pixSrcH: 1,
      pixWipeTex, pixWipeView: pixWipeTex.createView(), pixWipeW: 1, pixWipeH: 1,
      pixOutTex: null, pixOutW: 0, pixOutH: 0,
      pixCanvas, pixCtx,
    };
    S.backend = 'WEBGPU';
    S.adapterName = (adapter.info && (adapter.info.description || adapter.info.architecture || adapter.info.vendor)) || 'WebGPU GPU';
    S.ready = true;
    device.lost.then(() => {
      S.ready = false;
      S.gpu = null;
      S.backend = 'CPU';
      initWebGL2();
    });
    return true;
  } catch (e) {
    return false;
  }
}

function compileGL(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    root.S88Faults.warn('GLSL error', gl.getShaderInfoLog(sh));
    return null;
  }
  return sh;
}
function linkGL(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    root.S88Faults.warn('link error', gl.getProgramInfoLog(p));
    return null;
  }
  return p;
}

function initWebGL2() {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = createCanvas();
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
    if (!gl) return false;
    const vs = compileGL(gl, gl.VERTEX_SHADER, GL_VERT);
    const fsC = compileGL(gl, gl.FRAGMENT_SHADER, GL_COMP);
    const fsP = compileGL(gl, gl.FRAGMENT_SHADER, GL_POST);
    if (!vs || !fsC || !fsP) return false;
    const progC = linkGL(gl, vs, fsC);
    const progP = linkGL(gl, vs, fsP);
    if (!progC || !progP) return false;

    const makeTex = (w, h) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      return t;
    };
    const texA = makeTex(384, 216);
    const texB = makeTex(384, 216);
    const ppTex = [0, 1, 2, 3].map(() => makeTex(GW, GH));
    const ppFbo = ppTex.map(t => {
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return fb;
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const vao = gl.createVertexArray();

    // Dedicated WebGL2 VSE-88 generator canvas (512x288)
    let vseCanvas = null, vseGl = null, vseProg = null, vseVao = null, vseLocs = null;
    try {
      vseCanvas = document.createElement('canvas');
      vseCanvas.width = VSE_W;
      vseCanvas.height = VSE_H;
      vseGl = vseCanvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
      if (vseGl) {
        const vVs = compileGL(vseGl, vseGl.VERTEX_SHADER, GL_VERT);
        const vFs = compileGL(vseGl, vseGl.FRAGMENT_SHADER, GL_VSE);
        if (vVs && vFs) {
          vseProg = linkGL(vseGl, vVs, vFs);
          if (vseProg) {
            vseVao = vseGl.createVertexArray();
            vseLocs = {
              v0: vseGl.getUniformLocation(vseProg, 'v0'),
              v1: vseGl.getUniformLocation(vseProg, 'v1'),
            };
          }
        }
      }
    } catch (e) {
      vseCanvas = null; vseGl = null; vseProg = null;
    }

    // Dedicated WebGL2 PixProg context (unpremultiplied, exact integer texelFetch, dynamic sizing)
    let pixCanvas = null, pixGl = null, pixVs = null, pixVao = null, pixPalTex = null, pixSrcTex = null, pixWipeTex = null, pixSrcFbo = null;
    try {
      pixCanvas = document.createElement('canvas');
      pixCanvas.width = VSE_W;
      pixCanvas.height = VSE_H;
      pixGl = pixCanvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
      if (pixGl) {
        pixVs = compileGL(pixGl, pixGl.VERTEX_SHADER, GL_VERT);
        pixVao = pixGl.createVertexArray();
        const mkNearTex = (w, h) => {
          const t = pixGl.createTexture();
          pixGl.bindTexture(pixGl.TEXTURE_2D, t);
          pixGl.texParameteri(pixGl.TEXTURE_2D, pixGl.TEXTURE_MIN_FILTER, pixGl.NEAREST);
          pixGl.texParameteri(pixGl.TEXTURE_2D, pixGl.TEXTURE_MAG_FILTER, pixGl.NEAREST);
          pixGl.texParameteri(pixGl.TEXTURE_2D, pixGl.TEXTURE_WRAP_S, pixGl.CLAMP_TO_EDGE);
          pixGl.texParameteri(pixGl.TEXTURE_2D, pixGl.TEXTURE_WRAP_T, pixGl.CLAMP_TO_EDGE);
          pixGl.texImage2D(pixGl.TEXTURE_2D, 0, pixGl.RGBA, w, h, 0, pixGl.RGBA, pixGl.UNSIGNED_BYTE, null);
          return t;
        };
        pixPalTex = mkNearTex(256, 1);
        pixSrcTex = mkNearTex(1, 1);
        pixWipeTex = mkNearTex(1, 1);
        pixSrcFbo = pixGl.createFramebuffer();
      }
    } catch (e) {
      pixCanvas = null; pixGl = null;
    }

    S.canvas = canvas;
    S.gl = {
      gl, progC, progP, texA, texB, ppTex, ppFbo, vao,
      vseCanvas, vseGl, vseProg, vseVao, vseLocs,
      pixCache: new Map(), pixCanvas, pixGl, pixVs, pixVao,
      pixPalTex, pixSrcTex, pixSrcW: 1, pixSrcH: 1, pixSrcFbo,
      pixWipeTex, pixWipeW: 1, pixWipeH: 1,
      cLocs: {
        u0: gl.getUniformLocation(progC, 'u0'),
        u1: gl.getUniformLocation(progC, 'u1'),
        u2: gl.getUniformLocation(progC, 'u2'),
        u3: gl.getUniformLocation(progC, 'u3'),
        texA: gl.getUniformLocation(progC, 'texA'),
        texB: gl.getUniformLocation(progC, 'texB'),
        texPrev: gl.getUniformLocation(progC, 'texPrev'),
      },
      pLocs: {
        u0: gl.getUniformLocation(progP, 'u0'),
        u1: gl.getUniformLocation(progP, 'u1'),
        u2: gl.getUniformLocation(progP, 'u2'),
        u3: gl.getUniformLocation(progP, 'u3'),
        texComp: gl.getUniformLocation(progP, 'texComp'),
      },
    };
    S.backend = 'WEBGL2';
    let renderer = 'WebGL2 GPU';
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || renderer).slice(0, 48);
    } catch (e) {}
    S.adapterName = renderer;
    S.ready = true;
    canvas.addEventListener('webglcontextlost', ev => {
      ev.preventDefault();
      S.ready = false;
      S.gl = null;
      S.backend = 'CPU';
    });
    return true;
  } catch (e) {
    return false;
  }
}

let readyPromise = null;
function ensureInit() {
  if (S.initStarted) return readyPromise || Promise.resolve(S.ready);
  S.initStarted = true;
  // Boot WebGL2 immediately for frame-1 GPU acceleration, then seamlessly upgrade to WebGPU if supported
  const glOk = initWebGL2();
  if (typeof navigator !== 'undefined' && navigator.gpu) {
    readyPromise = initWebGPU().then(ok => {
      if (!ok && !glOk) { S.backend = 'CPU'; S.ready = false; }
      return S.ready;
    });
  } else {
    readyPromise = Promise.resolve(glOk);
  }
  return readyPromise;
}

/** Clear ping-pong trail buffers so a restarted playback or second export never blends old frames. */
function resetTrails() {
  S.ping = [0, 2];
  if (S.backend === 'WEBGPU' && S.gpu) {
    const g = S.gpu;
    const enc = g.device.createCommandEncoder();
    for (let i = 0; i < 4; i++) {
      const pass = enc.beginRenderPass({
        colorAttachments: [{ view: g.ppViews[i], loadOp: 'clear', clearValue: { r: 0, g: 0, b: 0, a: 1 }, storeOp: 'store' }],
      });
      pass.end();
    }
    g.device.queue.submit([enc.finish()]);
  } else if (S.backend === 'WEBGL2' && S.gl) {
    const gl = S.gl.gl;
    for (let i = 0; i < 4; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, S.gl.ppFbo[i]);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
}

/** the size that comes out */
function setSize(w, h) {
  if (w === GW && h === GH) return;
  GW = w;
  GH = h;
  if (!S.canvas) return;
  S.canvas.width = w;
  S.canvas.height = h;
  if (S.backend === 'WEBGPU' && S.gpu) {
    const g = S.gpu;
    Object.assign(g, g.rooms());
    g.now.texA.destroy();
    g.now.texB.destroy();
    g.now = g.inputs(384, 216);
  } else if (S.backend === 'WEBGL2' && S.gl) {
    const gl = S.gl.gl;
    for (const t of S.gl.ppTex) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
  }
  resetTrails();
}

function composeFrame(canvasA, canvasB, params) {
  ensureInit();
  if (!S.ready || !S.canvas) return null;
  packUniforms(S.uniformData, params);
  const pair = params && params.exact ? 1 : 0;
  const readIdx = S.ping[pair];
  const writeIdx = readIdx ^ 1;
  const inTrans = !!(params && params.inTrans);

  if (S.backend === 'WEBGPU' && S.gpu) {
    const g = S.gpu;
    const dev = g.device;
    if (g.now.w !== canvasA.width || g.now.h !== canvasA.height) {
      g.now.texA.destroy();
      g.now.texB.destroy();
      g.now = g.inputs(canvasA.width, canvasA.height);
    }
    dev.queue.writeBuffer(g.uniformBuf, 0, S.uniformData);
    dev.queue.copyExternalImageToTexture({ source: canvasA }, { texture: g.now.texA }, [canvasA.width, canvasA.height]);
    if (inTrans && canvasB) {
      dev.queue.copyExternalImageToTexture({ source: canvasB }, { texture: g.now.texB }, [canvasB.width, canvasB.height]);
    }
    const enc = dev.createCommandEncoder();
    const p1 = enc.beginRenderPass({
      colorAttachments: [{ view: g.ppViews[writeIdx], loadOp: 'clear', clearValue: { r: 0, g: 0, b: 0, a: 1 }, storeOp: 'store' }],
    });
    p1.setPipeline(g.compPipe);
    p1.setBindGroup(0, g.now.compBGs[readIdx]);
    p1.draw(3);
    p1.end();

    const p2 = enc.beginRenderPass({
      colorAttachments: [{ view: g.ctx.getCurrentTexture().createView(), loadOp: 'clear', clearValue: { r: 0, g: 0, b: 0, a: 1 }, storeOp: 'store' }],
    });
    p2.setPipeline(g.postPipe);
    p2.setBindGroup(0, g.postBGs[writeIdx]);
    p2.draw(3);
    p2.end();

    dev.queue.submit([enc.finish()]);
    S.ping[pair] = writeIdx;
    return { canvas: S.canvas, backend: 'WEBGPU', width: GW, height: GH };
  }

  if (S.backend === 'WEBGL2' && S.gl) {
    const x = S.gl;
    const gl = x.gl;
    gl.bindVertexArray(x.vao);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, x.texA);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvasA);

    if (inTrans && canvasB) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, x.texB);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvasB);
    }

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, x.ppTex[readIdx]);

    const u = S.uniformData;
    // Pass 1: Transition + Trails -> ppFbo[writeIdx]
    gl.bindFramebuffer(gl.FRAMEBUFFER, x.ppFbo[writeIdx]);
    gl.viewport(0, 0, GW, GH);
    gl.useProgram(x.progC);
    gl.uniform4f(x.cLocs.u0, u[0], u[1], u[2], u[3]);
    gl.uniform4f(x.cLocs.u1, u[4], u[5], u[6], u[7]);
    gl.uniform4f(x.cLocs.u2, u[8], u[9], u[10], u[11]);
    gl.uniform4f(x.cLocs.u3, u[12], u[13], u[14], u[15]);
    gl.uniform1i(x.cLocs.texA, 0);
    gl.uniform1i(x.cLocs.texB, 1);
    gl.uniform1i(x.cLocs.texPrev, 2);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Pass 2: Dual-radius Bloom + Chromatic Pulse + Vignette + CRT Scanlines -> swapchain
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, GW, GH);
    gl.useProgram(x.progP);
    gl.uniform4f(x.pLocs.u0, u[0], u[1], u[2], u[3]);
    gl.uniform4f(x.pLocs.u1, u[4], u[5], u[6], u[7]);
    gl.uniform4f(x.pLocs.u2, u[8], u[9], u[10], u[11]);
    gl.uniform4f(x.pLocs.u3, u[12], u[13], u[14], u[15]);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, x.ppTex[writeIdx]);
    gl.uniform1i(x.pLocs.texComp, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    S.ping[pair] = writeIdx;
    return { canvas: S.canvas, backend: 'WEBGL2', width: GW, height: GH };
  }

  return null;
}

function renderVseGen(gen, timeSec, speed, audioLevel, colorHex) {
  ensureInit();
  const genId = VSE_GEN_MAP[gen];
  if (genId == null || !S.ready) return null;
  packVseUniforms(S.vseUniformData, genId, timeSec, speed, audioLevel, colorHex);
  const v = S.vseUniformData;

  try {
    if (S.backend === 'WEBGPU' && S.gpu && S.gpu.vsePipe && S.gpu.vseCtx) {
      const g = S.gpu;
      g.device.queue.writeBuffer(g.vseUniformBuf, 0, v);
      const enc = g.device.createCommandEncoder();
      const pass = enc.beginRenderPass({
        colorAttachments: [{ view: g.vseCtx.getCurrentTexture().createView(), loadOp: 'clear', clearValue: { r: 0, g: 0, b: 0, a: 1 }, storeOp: 'store' }],
      });
      pass.setPipeline(g.vsePipe);
      pass.setBindGroup(0, g.vseBG);
      pass.draw(3);
      pass.end();
      g.device.queue.submit([enc.finish()]);
      return g.vseCanvas;
    }
    if (S.backend === 'WEBGL2' && S.gl && S.gl.vseProg && S.gl.vseGl) {
      const x = S.gl;
      const gl = x.vseGl;
      gl.viewport(0, 0, VSE_W, VSE_H);
      gl.bindVertexArray(x.vseVao);
      gl.useProgram(x.vseProg);
      gl.uniform4f(x.vseLocs.v0, v[0], v[1], v[2], v[3]);
      gl.uniform4f(x.vseLocs.v1, v[4], v[5], v[6], v[7]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return x.vseCanvas;
    }
  } catch (e) {
    return null;
  }
  return null;
}

// ======================================================================= PIXPROG GPU COMPILER & RUNNER
function writeTexGPU(device, tex, rgba, w, h) {
  const rowBytes = w * 4;
  const aligned = Math.ceil(rowBytes / 256) * 256;
  let data = rgba;
  let bpr = rowBytes;
  if (aligned !== rowBytes) {
    const need = aligned * h;
    if (!S.pixPadBuf || S.pixPadBuf.length < need) S.pixPadBuf = new Uint8Array(need);
    const pad = S.pixPadBuf;
    for (let y = 0; y < h; y++) pad.set(rgba.subarray(y * rowBytes, (y + 1) * rowBytes), y * aligned);
    data = pad.subarray(0, need);
    bpr = aligned;
  }
  device.queue.writeTexture({ texture: tex }, data, { bytesPerRow: bpr, rowsPerImage: h }, { width: w, height: h });
}

function srcToRGBA(src, w, h) {
  if (!src) return null;
  if (typeof src === 'function') {
    const out = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v = src(x, y) & 255;
        const o = (y * w + x) * 4;
        out[o] = v; out[o + 1] = v; out[o + 2] = v; out[o + 3] = 255;
      }
    }
    return out;
  }
  if (ArrayBuffer.isView(src)) {
    const bytes = src instanceof Uint8Array ? src : new Uint8Array(src.buffer, src.byteOffset, src.byteLength);
    if (bytes.length === w * h * 4) return bytes;
    if (bytes.length >= w * h) {
      const out = new Uint8Array(w * h * 4);
      for (let i = 0; i < w * h; i++) {
        const v = bytes[i];
        const o = i * 4;
        out[o] = v; out[o + 1] = v; out[o + 2] = v; out[o + 3] = 255;
      }
      return out;
    }
  }
  if (typeof HTMLCanvasElement !== 'undefined' && src instanceof HTMLCanvasElement) {
    const ctx2 = src.getContext('2d', { willReadFrequently: true });
    if (ctx2) return new Uint8Array(ctx2.getImageData(0, 0, Math.min(w, src.width), Math.min(h, src.height)).data.buffer);
  }
  return null;
}

function wipeToRGBA(wipeFn, wipeIds, w, h) {
  if (!wipeIds.length) return null;
  const totalH = h * wipeIds.length;
  const out = new Uint8Array(w * totalH * 4);
  const fn = typeof wipeFn === 'function' ? wipeFn : (() => {
    const X = root.S88Vse;
    if (!X || typeof X.ready !== 'function' || !X.ready() || !X.wipeIcon) return null;
    const cache = new Map();
    return (id, x, y) => {
      let icon = cache.get(id);
      if (!icon) {
        const iw = Math.min(64, w), ih = Math.min(40, h);
        icon = { w: iw, h: ih, data: X.wipeIcon(id, iw, ih) };
        cache.set(id, icon);
      }
      const sx = Math.min(icon.w - 1, Math.floor((x * icon.w) / w));
      const sy = Math.min(icon.h - 1, Math.floor((y * icon.h) / h));
      return icon.data[sy * icon.w + sx] || 0;
    };
  })();
  if (!fn) return null;
  for (let s = 0; s < wipeIds.length; s++) {
    const id = wipeIds[s];
    for (let y = 0; y < h; y++) {
      const row = (s * h + y) * w * 4;
      for (let x = 0; x < w; x++) {
        const v = Math.max(0, Math.min(255, fn(id, x, y) | 0));
        const o = row + x * 4;
        out[o] = v; out[o + 1] = v; out[o + 2] = v; out[o + 3] = 255;
      }
    }
  }
  return out;
}

function compilePix(prog, opts) {
  ensureInit();
  const PS = root.S88PixShader;
  if (!S.ready || !PS) return null;
  const outMode = (opts && opts.output) || 'rgba';
  let key, pm;
  try {
    pm = PS.meta(prog);
    key = PS.signature(prog, { output: outMode });
  } catch (e) {
    root.S88Faults.warn('compilePix invalid program', e);
    return null;
  }

  if (S.backend === 'WEBGPU' && S.gpu && S.gpu.pixPipeLayout) {
    const g = S.gpu;
    const targetFmt = (opts && opts.format) || g.format;
    const cacheKey = key + '|' + targetFmt;
    const hit = cacheGet(g.pixCache, cacheKey);
    if (hit) return hit;
    try {
      const code = PS.toWGSL(prog, { output: outMode });
      const mod = g.device.createShaderModule({ code });
      const pipe = g.device.createRenderPipeline({
        layout: g.pixPipeLayout,
        vertex: { module: g.vertMod, entryPoint: 'vs_main' },
        fragment: { module: mod, entryPoint: 'fs_pix', targets: [{ format: targetFmt }] },
        primitive: { topology: 'triangle-list' },
      });
      const entry = { key, cacheKey, backend: 'WEBGPU', meta: pm, outMode, format: targetFmt, pipeline: pipe };
      cacheSet(g.pixCache, cacheKey, entry);
      return entry;
    } catch (e) {
      root.S88Faults.warn('WGSL PixProg compile error', e);
      return null;
    }
  }

  if (S.backend === 'WEBGL2' && S.gl && S.gl.pixGl && S.gl.pixVs) {
    const x = S.gl;
    const gl = x.pixGl;
    const hit = cacheGet(x.pixCache, key);
    if (hit) return hit;
    try {
      const src = PS.toGLSL(prog, { output: outMode });
      const fs = compileGL(gl, gl.FRAGMENT_SHADER, src);
      if (!fs) return null;
      const glProg = linkGL(gl, x.pixVs, fs);
      gl.deleteShader(fs);
      if (!glProg) return null;
      const locs = {
        u0: gl.getUniformLocation(glProg, 'u0'),
        u1: gl.getUniformLocation(glProg, 'u1'),
        u2: gl.getUniformLocation(glProg, 'u2'),
        u3: gl.getUniformLocation(glProg, 'u3'),
        u4: gl.getUniformLocation(glProg, 'u4'),
        texPal: gl.getUniformLocation(glProg, 'texPal'),
        texSrc: gl.getUniformLocation(glProg, 'texSrc'),
        texWipe: gl.getUniformLocation(glProg, 'texWipe'),
      };
      const entry = { key, backend: 'WEBGL2', meta: pm, outMode, program: glProg, locs };
      cacheSet(x.pixCache, key, entry, old => { try { gl.deleteProgram(old.program); } catch (_) {} });
      return entry;
    } catch (e) {
      root.S88Faults.warn('GLSL PixProg compile error', e);
      return null;
    }
  }

  return null;
}

function ensureGpuPixTex(g, field, viewField, wField, hField, w, h, usage) {
  if (g[field] && g[wField] === w && g[hField] === h) return g[field];
  if (g[field]) try { g[field].destroy(); } catch (_) {}
  const tex = g.device.createTexture({ size: [w, h, 1], format: 'rgba8unorm', usage });
  g[field] = tex;
  g[viewField] = tex.createView();
  g[wField] = w;
  g[hField] = h;
  return tex;
}

function uploadGLPixTex(gl, tex, rgba, w, h) {
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
}

function runPixGL(entry, prog, ctx, tw, th, toSrcFbo, skipSrcUpload) {
  const x = S.gl, gl = x.pixGl, PS = root.S88PixShader;
  const pm = entry.meta;
  const lw = Math.max(1, ((ctx && ctx.w) || tw) | 0);
  const lh = Math.max(1, ((ctx && ctx.h) || th) | 0);
  const srcRgba = !skipSrcUpload && pm.usesSrc ? srcToRGBA(ctx && ctx.src, lw, lh) : null;
  const wipeRgba = pm.usesWipe ? wipeToRGBA(ctx && ctx.wipe, pm.wipeIds, lw, lh) : null;
  const palRgba = PS.paletteRGBA(prog, ctx);

  PS.packUniforms(S.pixUniformData, prog, Object.assign({}, ctx, {
    w: lw, h: lh,
    hasSrc: skipSrcUpload || !!srcRgba,
    numWipes: wipeRgba ? pm.wipeIds.length : 0,
    noFlipY: !!toSrcFbo,
  }), { output: entry.outMode });

  if (!toSrcFbo && (x.pixCanvas.width !== tw || x.pixCanvas.height !== th)) {
    x.pixCanvas.width = tw;
    x.pixCanvas.height = th;
  }

  gl.activeTexture(gl.TEXTURE0);
  uploadGLPixTex(gl, x.pixPalTex, palRgba, 256, 1);

  if (srcRgba) {
    uploadGLPixTex(gl, x.pixSrcTex, srcRgba, lw, lh);
    x.pixSrcW = lw; x.pixSrcH = lh;
  }
  if (wipeRgba) {
    uploadGLPixTex(gl, x.pixWipeTex, wipeRgba, lw, lh * pm.wipeIds.length);
    x.pixWipeW = lw; x.pixWipeH = lh * pm.wipeIds.length;
  }

  if (toSrcFbo) {
    if (x.pixSrcW !== tw || x.pixSrcH !== th) {
      gl.bindTexture(gl.TEXTURE_2D, x.pixSrcTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      x.pixSrcW = tw; x.pixSrcH = th;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, x.pixSrcFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x.pixSrcTex, 0);
  } else {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  gl.viewport(0, 0, tw, th);
  gl.bindVertexArray(x.pixVao);
  gl.useProgram(entry.program);
  const u = S.pixUniformData, L = entry.locs;
  if (L.u0) gl.uniform4i(L.u0, u[0], u[1], u[2], u[3]);
  if (L.u1) gl.uniform4i(L.u1, u[4], u[5], u[6], u[7]);
  if (L.u2) gl.uniform4i(L.u2, u[8], u[9], u[10], u[11]);
  if (L.u3) gl.uniform4i(L.u3, u[12], u[13], u[14], u[15]);
  if (L.u4) gl.uniform4i(L.u4, u[16], u[17], u[18], u[19]);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x.pixPalTex);
  if (L.texPal) gl.uniform1i(L.texPal, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, toSrcFbo ? x.pixPalTex : x.pixSrcTex);
  if (L.texSrc) gl.uniform1i(L.texSrc, 1);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, x.pixWipeTex);
  if (L.texWipe) gl.uniform1i(L.texWipe, 2);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (toSrcFbo) gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return x.pixCanvas;
}

function runPixGPU(entry, prog, ctx, tw, th, targetView, skipSrcUpload) {
  const g = S.gpu, dev = g.device, PS = root.S88PixShader;
  const pm = entry.meta;
  const lw = Math.max(1, ((ctx && ctx.w) || tw) | 0);
  const lh = Math.max(1, ((ctx && ctx.h) || th) | 0);
  const srcRgba = !skipSrcUpload && pm.usesSrc ? srcToRGBA(ctx && ctx.src, lw, lh) : null;
  const wipeRgba = pm.usesWipe ? wipeToRGBA(ctx && ctx.wipe, pm.wipeIds, lw, lh) : null;
  const palRgba = PS.paletteRGBA(prog, ctx);

  PS.packUniforms(S.pixUniformData, prog, Object.assign({}, ctx, {
    w: lw, h: lh,
    hasSrc: skipSrcUpload || !!srcRgba,
    numWipes: wipeRgba ? pm.wipeIds.length : 0,
  }), { output: entry.outMode });

  dev.queue.writeBuffer(g.pixUniformBuf, 0, S.pixUniformData);
  writeTexGPU(dev, g.pixPalTex, palRgba, 256, 1);
  if (srcRgba) {
    const tex = ensureGpuPixTex(g, 'pixSrcTex', 'pixSrcView', 'pixSrcW', 'pixSrcH', lw, lh,
      GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC);
    writeTexGPU(dev, tex, srcRgba, lw, lh);
  }
  if (wipeRgba) {
    const wh = lh * pm.wipeIds.length;
    const tex = ensureGpuPixTex(g, 'pixWipeTex', 'pixWipeView', 'pixWipeW', 'pixWipeH', lw, wh,
      GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST);
    writeTexGPU(dev, tex, wipeRgba, lw, wh);
  }

  // Note: when targetView is the src texture itself, use a dummy view for binding 2 to avoid read+write hazard.
  const srcBindView = (targetView && targetView === g.pixSrcView) ? g.pixPalView : g.pixSrcView;
  const bg = dev.createBindGroup({
    layout: g.pixBGL,
    entries: [
      { binding: 0, resource: { buffer: g.pixUniformBuf } },
      { binding: 1, resource: g.pixPalView },
      { binding: 2, resource: srcBindView },
      { binding: 3, resource: g.pixWipeView },
    ],
  });
  if (!targetView && (g.pixCanvas.width !== tw || g.pixCanvas.height !== th)) {
    g.pixCanvas.width = tw;
    g.pixCanvas.height = th;
    g.pixCtx.configure({ device: dev, format: g.format, alphaMode: 'premultiplied' });
  }
  const view = targetView || g.pixCtx.getCurrentTexture().createView();
  const enc = dev.createCommandEncoder();
  const pass = enc.beginRenderPass({
    colorAttachments: [{ view, loadOp: 'clear', clearValue: { r: 0, g: 0, b: 0, a: 0 }, storeOp: 'store' }],
  });
  pass.setPipeline(entry.pipeline);
  pass.setBindGroup(0, bg);
  pass.draw(3);
  pass.end();
  dev.queue.submit([enc.finish()]);
  return g.pixCanvas;
}

function renderPix(prog, ctx, target) {
  ensureInit();
  if (!S.ready || !root.S88PixShader) return null;
  const outMode = (ctx && ctx.output) || 'rgba';
  const tw = Math.max(1, ((target && target.width) || (ctx && ctx.w) || VSE_W) | 0);
  const th = Math.max(1, ((target && target.height) || (ctx && ctx.h) || VSE_H) | 0);
  const entry = compilePix(prog, { output: outMode });
  if (!entry) return null;

  let cvs = null;
  try {
    if (entry.backend === 'WEBGPU' && S.gpu && S.gpu.pixCtx) {
      cvs = runPixGPU(entry, prog, ctx, tw, th, null, false);
    } else if (entry.backend === 'WEBGL2' && S.gl && S.gl.pixGl) {
      cvs = runPixGL(entry, prog, ctx, tw, th, false, false);
    }
  } catch (e) {
    root.S88Faults.warn('renderPix error', e);
    return null;
  }
  if (!cvs) return null;
  if (target && typeof target.getContext === 'function') {
    const tg = target.getContext('2d');
    if (tg) {
      tg.imageSmoothingEnabled = false;
      tg.clearRect(0, 0, tw, th);
      tg.drawImage(cvs, 0, 0, tw, th);
    }
    return target;
  }
  return cvs;
}

function renderPixChain(genProg, fxProg, ctx, target) {
  ensureInit();
  const PS = root.S88PixShader;
  if (!S.ready || !PS) return null;
  if (!fxProg) return renderPix(genProg, ctx, target);
  const tw = Math.max(1, ((target && target.width) || (ctx && ctx.w) || VSE_W) | 0);
  const th = Math.max(1, ((target && target.height) || (ctx && ctx.h) || VSE_H) | 0);
  const genCtx = Object.assign({}, ctx, { w: tw, h: th });
  const fxPal = PS.paletteRGBA(genProg, genCtx);
  const fxCtx = Object.assign({}, genCtx, { palette: fxPal, hasSrc: true });

  let cvs = null;
  try {
    if (S.backend === 'WEBGPU' && S.gpu && S.gpu.pixCtx) {
      const genEntry = compilePix(genProg, { output: 'index', format: 'rgba8unorm' });
      const fxEntry = compilePix(fxProg, { output: (ctx && ctx.output) || 'rgba' });
      if (!genEntry || !fxEntry) return null;
      const g = S.gpu;
      ensureGpuPixTex(g, 'pixSrcTex', 'pixSrcView', 'pixSrcW', 'pixSrcH', tw, th,
        GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC);
      runPixGPU(genEntry, genProg, genCtx, tw, th, g.pixSrcView, false);
      cvs = runPixGPU(fxEntry, fxProg, fxCtx, tw, th, null, true);
    } else if (S.backend === 'WEBGL2' && S.gl && S.gl.pixGl) {
      const genEntry = compilePix(genProg, { output: 'index' });
      const fxEntry = compilePix(fxProg, { output: (ctx && ctx.output) || 'rgba' });
      if (!genEntry || !fxEntry) return null;
      runPixGL(genEntry, genProg, genCtx, tw, th, true, false);
      cvs = runPixGL(fxEntry, fxProg, fxCtx, tw, th, false, true);
    }
  } catch (e) {
    root.S88Faults.warn('renderPixChain error', e);
    return null;
  }
  if (!cvs) return null;
  if (target && typeof target.getContext === 'function') {
    const tg = target.getContext('2d');
    if (tg) {
      tg.imageSmoothingEnabled = false;
      tg.clearRect(0, 0, tw, th);
      tg.drawImage(cvs, 0, 0, tw, th);
    }
    return target;
  }
  return cvs;
}

// Exact unpremultiplied RGBA pixel readback (top-to-bottom row order) for tests and i32/index inspection.
async function readPix(prog, ctx, w, h) {
  ensureInit();
  if (!S.ready || !root.S88PixShader) return null;
  const tw = Math.max(1, (w || (ctx && ctx.w) || VSE_W) | 0);
  const th = Math.max(1, (h || (ctx && ctx.h) || VSE_H) | 0);
  const outMode = (ctx && ctx.output) || 'rgba';

  if (S.backend === 'WEBGPU' && S.gpu && S.gpu.pixPipeLayout) {
    const entry = compilePix(prog, { output: outMode, format: 'rgba8unorm' });
    if (!entry) return null;
    const g = S.gpu, dev = g.device;
    const outTex = ensureGpuPixTex(g, 'pixOutTex', 'pixOutView', 'pixOutW', 'pixOutH', tw, th,
      GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC);
    runPixGPU(entry, prog, Object.assign({}, ctx, { w: tw, h: th }), tw, th, g.pixOutView, false);
    const bpr = Math.ceil((tw * 4) / 256) * 256;
    const readBuf = dev.createBuffer({ size: bpr * th, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = dev.createCommandEncoder();
    enc.copyTextureToBuffer({ texture: outTex }, { buffer: readBuf, bytesPerRow: bpr, rowsPerImage: th }, { width: tw, height: th });
    dev.queue.submit([enc.finish()]);
    await readBuf.mapAsync(GPUMapMode.READ);
    const mapped = new Uint8Array(readBuf.getMappedRange());
    const out = new Uint8Array(tw * th * 4);
    for (let y = 0; y < th; y++) out.set(mapped.subarray(y * bpr, y * bpr + tw * 4), y * tw * 4);
    readBuf.unmap();
    readBuf.destroy();
    return out;
  }

  if (S.backend === 'WEBGL2' && S.gl && S.gl.pixGl) {
    const entry = compilePix(prog, { output: outMode });
    if (!entry) return null;
    const gl = S.gl.pixGl;
    runPixGL(entry, prog, Object.assign({}, ctx, { w: tw, h: th }), tw, th, false, false);
    const raw = new Uint8Array(tw * th * 4);
    gl.pixelStorei(gl.PACK_ALIGNMENT, 1);
    gl.readPixels(0, 0, tw, th, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    // Flip bottom-to-top WebGL2 rows to match top-to-bottom canvas / Pix.cpp order.
    const out = new Uint8Array(tw * th * 4);
    const rowBytes = tw * 4;
    for (let y = 0; y < th; y++) {
      out.set(raw.subarray((th - 1 - y) * rowBytes, (th - y) * rowBytes), y * rowBytes);
    }
    return out;
  }

  return null;
}

function getInfo() {
  ensureInit();
  const pixCacheSize = S.backend === 'WEBGPU' && S.gpu ? S.gpu.pixCache.size : (S.gl && S.gl.pixCache ? S.gl.pixCache.size : 0);
  return {
    backend: S.backend, ready: S.ready, adapterName: S.adapterName,
    width: GW, height: GH, vseWidth: VSE_W, vseHeight: VSE_H,
    gpuGens: Object.keys(VSE_GEN_MAP),
    pixSupported: !!(root.S88PixShader && S.ready),
    pixCacheSize,
  };
}

root.S88VideoGPU = {
  get GW() { return GW; }, get GH() { return GH; }, setSize, VSE_W, VSE_H,
  VSE_GEN_MAP,
  ensureInit,
  get ready() { return ensureInit(); },
  resetTrails,
  composeFrame,
  renderVseGen,
  compilePix,
  renderPix,
  renderPixChain,
  readPix,
  getInfo,
};
})(typeof window !== 'undefined' ? window : globalThis);
