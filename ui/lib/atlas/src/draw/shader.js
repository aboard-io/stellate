// @ts-check
// THE ONE SHADER: a box, a line round one, a letter, a small picture, a large one and a piece of a line are all four corners that
// know what they are. What cuts them off is done to the corners, so it costs nothing where the pixels are made, and never ends a
// call. The colors and what cuts are looked up by number. MIT
import { SPREAD } from './field.js';
import { KIND } from './letters.js';
import { ACROSS } from './paints.js';

/** how many clips there can be in one call: rows of 256 */ const CLIPS = 256 * 16;
/** A mark is 32 bytes: 4 floats, then 4 whole numbers.
 *   box   where it is. Of a piece of a line: from where to where
 *   how   x, y: of a letter its place on its page, two numbers in each; of a box its corner and its line; of a piece of a line
 *         half its width, and how it meets the ones beside it
 *         z: its paint in 12 bits, what it is in 3, its page in 6
 *         w: how much of it is seen in 16 bits, what cuts it off in 16 */
const VERTEX = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
layout(location = 0) in vec4 box;
layout(location = 1) in uvec4 how;
uniform vec2 win; uniform float dpr;
uniform sampler2D paints, clips;
uniform lowp sampler2D picture;
out vec2 p; flat out vec4 shape; flat out vec4 color; flat out int kind;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1), from = box.xy, size = box.zw, s;
  uint cut = how.w >> 16;
  kind = int(how.z >> 12 & 7u);
  color = texelFetch(paints, ivec2(how.z & ${ACROSS - 1}u, how.z >> 8 & 15u), 0);
  color.a *= float(how.w & 65535u) / 65535.;
  shape = vec4(0);
  vec2 lo = from - 1., hi = from + size + 1.;
  if (kind >= ${KIND.letter} && kind <= ${KIND.picture}) { lo = from; hi = from + size; }
  else if (kind == ${KIND.stroke}) {
    float w = uintBitsToFloat(how.x) + 1.;
    lo = min(box.xy, box.zw) - w; hi = max(box.xy, box.zw) + w;
  }
  s = mix(lo, hi, q);
  if (cut > 0u) {
    vec4 c = texelFetch(clips, ivec2(cut & 255u, cut >> 8), 0);
    s = clamp(s, c.xy, max(c.xy, c.zw));
  }
  if (kind <= ${KIND.line}) {
    p = s - from - size * .5;
    shape = vec4(size * .5, uintBitsToFloat(how.x), uintBitsToFloat(how.y));
  } else if (kind == ${KIND.stroke}) {
    vec2 way = box.zw - box.xy; float len = length(way); way = len > 0. ? way / len : vec2(1, 0);
    vec2 r = s - box.xy, turn = unpackSnorm2x16(how.y) * 3.14159265;
    p = vec2(dot(r, way), dot(r, vec2(-way.y, way.x)));
    shape = vec4(len, uintBitsToFloat(how.x), turn.x > 3. ? 1e9 : tan(turn.x), turn.y > 3. ? 1e9 : tan(turn.y));
  } else {
    vec2 at = vec2(how.x & 65535u, how.x >> 16), big = vec2(how.y & 65535u, how.y >> 16), k = (s - from) / size;
    if (kind == ${KIND.picture}) {
      p = k;
      shape.x = log2(max(1., float(textureSize(picture, 0).x) / (size.x * dpr)));
    } else {
      p = (at + k * big) / 1024.;
      shape = vec4(max(1., ${2 * SPREAD}. * size.x / big.x * dpr), float(how.z >> 15 & 63u), 0, 0);
    }
  }
  gl_Position = vec4(s.x / win.x * 2. - 1., 1. - s.y / win.y * 2., 0, 1);
}`;
/** Without pictures, or with them. It is one text: a processor that draws in software looks each of them up for every pixel,
 * also where there is none, and is twice as slow for it @param {boolean} rich */
const fragment = rich => `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
in vec2 p; flat in vec4 shape; flat in vec4 color; flat in int kind;
uniform float dpr;
uniform sampler2DArray letters, colored;
uniform lowp sampler2D picture;
out vec4 o;
void main() {
  float a;
  if (kind == ${KIND.letter}) a = clamp((textureLod(letters, vec3(p, shape.y), 0.).r - .5) * shape.x + .56, 0., 1.);
  else if (kind <= ${KIND.line}) {
    vec2 d = abs(p) - shape.xy + shape.z;
    float s = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - shape.z;
    a = clamp(.5 - s * dpr, 0., 1.);
    if (kind == ${KIND.line}) a *= clamp(.5 + (s + shape.w) * dpr, 0., 1.);
  }
${rich ? `  else if (kind == ${KIND.colored}) { o = textureLod(colored, vec3(p, shape.y), 0.) * color.a; return; }
  else if (kind == ${KIND.picture}) { o = textureLod(picture, p, shape.x) * color.a; return; }
  else {
    // (each piece ends where it meets the next, on the line that halves their corner, so that no pixel has two of them)
    if (shape.z < 1e8 && p.x < p.y * shape.z || shape.w < 1e8 && shape.x - p.x <= p.y * shape.w) discard;
    a = clamp(.5 - (length(vec2(p.x - clamp(p.x, 0., shape.x), p.y)) - shape.y) * dpr, 0., 1.);
  }
` : ''}
  o = vec4(color.rgb, 1) * color.a * a;
}`;
export { VERTEX, fragment, CLIPS };
