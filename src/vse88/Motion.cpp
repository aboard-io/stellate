// MOTION and SOLID on the chip (docs/STELLATE88.md 43.33, 43.34): a scene list as the screen loads it (its shapes'
// outlines and its solids' meshes made by the screen; the keys, the paths, the camera and the lights, the notes that
// drive it), worked out and drawn here at a time, in fixed point: the timeline in 256ths of a sixteenth and its values
// Q8, the stage in sixteenths of a pixel, the sines the DVE's Q12 table. ui/os/app/motion-core.js and solid-core.js
// write the same arithmetic out in JavaScript (MO.decode, MO.drawList, SO.drawQ), and tests/vse88.test.mjs holds the
// two together on random scenes, pixel for pixel and cycle for cycle.
#include <algorithm>
#include <cmath>
#include <cstdlib>

#include "Vse88.h"

namespace vse88 {

struct SceneKey { int64_t t = 0; int ease = 0, wait = 0; std::array<int64_t, 10> v{}; };
struct SceneNote { int64_t s = 0; int n = 0, v = 0; };
using Pt2 = std::array<int64_t, 2>;
using Pt3 = std::array<int64_t, 3>;
struct SceneMesh {
  std::vector<Pt3> v, vn, fn;
  std::vector<std::vector<int>> f;
  std::vector<std::array<int, 2>> e;
};
struct SceneShape {
  int kind = 0, col = 0, fill = 0, follow = 0, vel = 0, pitch = 0, shade = 0, dither = 0, clip = 0, w = 1;
  std::vector<SceneKey> keys;
  std::vector<Pt2> path;
  std::vector<std::vector<Pt2>> polys;
  // Cartridge lettering travels with the display list. Its coverage mask
  // uses the same inverse transform as a sprite, without a clip slot.
  int textW = 0, textH = 0;
  std::vector<uint8_t> mask, ink;
  SceneMesh mesh;
};
struct Scene {
  int len = 16, loop = 0, bg = 0, base = 0, slot = 0;
  std::vector<SceneKey> cams;
  std::vector<SceneNote> notes;
  std::vector<SceneShape> shapes;
  std::array<std::vector<uint8_t>, PAINT_SLOTS> sprites; // playlist snapshots, independent on each side of a wipe
  std::vector<uint8_t> legend;  // indexed rows along the bottom, independent of the camera
};

namespace {
constexpr int FLAT_KINDS = 6, ALL_KINDS = 14, MAX_KEYS = 32, MAX_SHAPES = 16, MAX_PATH = 128;
constexpr int L_NOTES = 1024, L_POLYS = 512, L_CORNERS = 128, L_VERTS = 2048, L_FACES = 4096, L_FACE_N = 8, L_EDGES = 8192;
constexpr int64_t NEVER = int64_t(1) << 30, BIG = int64_t(1) << 18, FAR = int64_t(1) << 19, EDGE = 16384;
constexpr int SW = CLIP_W, SH = CLIP_H;

int64_t fdiv(int64_t a, int64_t b) {
  if (b < 0) a = -a, b = -b;
  int64_t q = a / b;
  if (a % b != 0 && a < 0) --q;
  return q;
}
int64_t clampL(int64_t v, int64_t lo, int64_t hi) { return v < lo ? lo : v > hi ? hi : v; }
int64_t isqrt(int64_t n) {
  if (n <= 0) return 0;
  int64_t s = int64_t(std::sqrt(double(n)));
  while (s * s > n) --s;
  while ((s + 1) * (s + 1) <= n) ++s;
  return s;
}
int64_t qmulQ(int64_t a, int64_t b) { return fdiv(a * b + 2048, 4096); }
// the way (x, y) points, 1024ths of a turn: the first eighth found by halving, then turned into place (MO.atan)
int64_t atanQ(int64_t y, int64_t x) {
  if (!x && !y) return 0;
  const int64_t ax = std::llabs(x), ay = std::llabs(y);
  auto oct = [](int64_t b, int64_t s) {
    int lo = 0, hi = 128;
    while (lo < hi) { const int m = (lo + hi + 1) >> 1; if (b * dveSin(m) <= s * dveSin(m + 256)) lo = m; else hi = m - 1; }
    if (lo < 128 && std::llabs(s * dveSin(lo + 1 + 256) - b * dveSin(lo + 1)) < std::llabs(s * dveSin(lo + 256) - b * dveSin(lo))) ++lo;
    return int64_t(lo);
  };
  int64_t a = ay <= ax ? oct(ax, ay) : 256 - oct(ay, ax);
  if (x < 0) a = 512 - a;
  if (y < 0) a = -a;
  return ((a % 1024) + 1024) % 1024;
}
int64_t turnQ(int64_t d) { return fdiv(2048 * d + 360 * 256, 720 * 256); }
const int FALL[65] = {0, 253, 490, 713, 923, 1120, 1305, 1479, 1642, 1795, 1939, 2074, 2202, 2321, 2433, 2538, 2637, 2730, 2818, 2900, 2977, 3049, 3117, 3181, 3241, 3298, 3351,
  3401, 3447, 3491, 3533, 3571, 3608, 3642, 3674, 3704, 3733, 3759, 3784, 3808, 3830, 3851, 3870, 3888, 3906, 3922, 3937, 3951, 3965, 3977, 3989, 4000, 4011, 4020, 4030,
  4038, 4046, 4054, 4061, 4068, 4074, 4080, 4086, 4091, 4096};
int64_t easeQ(int e, int64_t u) {
  u = clampL(u, 0, 4096);
  switch (e) {
    case 1: return fdiv(u * u, 4096);
    case 2: return 4096 - fdiv((4096 - u) * (4096 - u), 4096);
    case 3: return fdiv(u * u * (3 * 4096 - 2 * u), 4096 * 4096);
    case 4: return 0;
    case 5: return std::max<int64_t>(0, 2 * u - 4096);
    case 7: return fdiv(u, 2);
    case 8: { const int64_t i = u >> 6, f = u & 63; return i >= 64 ? 4096 : FALL[i] + fdiv((FALL[i + 1] - FALL[i]) * f, 64); }
    default: return u;
  }
}
std::vector<int64_t> timesQ(const std::vector<SceneKey> &keys, const std::vector<SceneNote> &notes) {
  int64_t shift = 0;
  std::vector<int64_t> out;
  for (const auto &k : keys) {
    int64_t t = shift >= NEVER ? NEVER : k.t + shift;
    if (k.wait && t < NEVER) {
      const SceneNote *q = nullptr;
      for (const auto &n : notes) if (n.s >= t) { q = &n; break; }
      if (q) shift += q->s - t, t = q->s;
      else shift = NEVER, t = NEVER;
    }
    out.push_back(t);
  }
  return out;
}
const SceneNote *noteAt(const std::vector<SceneNote> &notes, int64_t t) {
  const SceneNote *hit = nullptr;
  for (const auto &q : notes) { if (q.s <= t) hit = &q; else break; }
  return hit;
}
int64_t crom(int64_t a, int64_t b, int64_t c, int64_t d, int64_t w) {
  const int64_t w2 = fdiv(w * w, 4096), w3 = fdiv(w2 * w, 4096);
  return fdiv(2 * b * 4096 + (c - a) * w + (2 * a - 5 * b + 4 * c - d) * w2 + (3 * b - a - 3 * c + d) * w3, 8192);
}
std::array<int64_t, 10> keyedQ(const std::vector<SceneKey> &keys, const std::vector<SceneNote> &notes, int64_t T, int vel, int curve) {
  const auto at = timesQ(keys, notes);
  size_t i = 0;
  while (i + 1 < keys.size() && at[i + 1] * 256 <= T) ++i;
  const SceneKey &a = keys[i];
  if (i + 1 >= keys.size() || T <= at[i] * 256 || at[i + 1] >= NEVER) return a.v;
  const SceneKey &b = keys[i + 1];
  int64_t w = easeQ(a.ease, fdiv((T - at[i] * 256) * 4096, std::max<int64_t>(1, (at[i + 1] - at[i]) * 256)));
  if (vel) { const SceneNote *q = noteAt(notes, at[i]); w = fdiv(w * (12700 - vel * 127 + vel * (q ? q->v : 127)), 12700); }
  std::array<int64_t, 10> out{};
  for (size_t k = 0; k < out.size(); ++k) out[k] = a.v[k] + fdiv((b.v[k] - a.v[k]) * w, 4096);
  if (a.ease == 6) {
    const SceneKey &z = i > 0 ? keys[i - 1] : a, &d = i + 2 < keys.size() ? keys[i + 2] : b;
    for (int k = 0; k < curve; ++k) out[size_t(k)] = crom(z.v[size_t(k)], a.v[size_t(k)], b.v[size_t(k)], d.v[size_t(k)], w);
  }
  return out;
}
std::array<int64_t, 10> poseQ(const SceneShape &sh, int64_t T, const std::vector<SceneNote> &notes) {
  auto p = keyedQ(sh.keys, notes, T, sh.vel, 3);
  if (sh.pitch) {
    const SceneNote *q = nullptr;
    for (const auto &n : notes) { if (n.s * 256 <= T) q = &n; else break; }
    if (q) {
      const int64_t c = clampL(q->n - 36, 0, 48);
      if (sh.pitch == 1) p[0] = 16 * 256 + fdiv(c * 288 * 256, 48);
      else if (sh.pitch == 2) p[1] = 184 * 256 - fdiv(c * 168 * 256, 48);
      else p[7] = fdiv(c * 256000, 48);
    }
  }
  return p;
}
struct Place { int64_t x, y, z, s, turn, rx, ry; };
Place placeQ(const SceneShape &sh, const std::array<int64_t, 10> &p) {
  Place out{p[0], p[1], p[2], p[3], turnQ(p[4]), p[5], p[6]};
  const auto &path = sh.path;
  if (path.empty()) return out;
  if (path.size() == 1) { out.x = path[0][0] * 256, out.y = path[0][1] * 256; return out; }  // (heads 0)
  std::vector<int64_t> seg;
  int64_t total = 0;
  for (size_t i = 1; i < path.size(); ++i) {
    const int64_t dx = path[i][0] - path[i - 1][0], dy = path[i][1] - path[i - 1][1], d = isqrt((dx * dx + dy * dy) * 65536);
    seg.push_back(d), total += d;
  }
  int64_t want = fdiv(clampL(p[7], 0, 256000) * total, 256000);
  size_t i = 0;
  while (i + 1 < seg.size() && want > seg[i]) want -= seg[i], ++i;
  const int64_t u = seg[i] > 0 ? std::min<int64_t>(4096, fdiv(want * 4096, seg[i])) : 0;
  const Pt2 &a = path[i], &b = path[i + 1];
  size_t j = i;
  while (j + 1 < seg.size() && seg[j] == 0) ++j;
  out.x = a[0] * 256 + fdiv((b[0] - a[0]) * 256 * u, 4096), out.y = a[1] * 256 + fdiv((b[1] - a[1]) * 256 * u, 4096);
  if (sh.follow) out.turn += atanQ(path[j + 1][1] - path[j][1], path[j + 1][0] - path[j][0]);
  return out;
}
// a line walked as raster.js's R.walk walks it: each step one pixel along the long axis, the error carried
template <class F> void walk(int64_t x0, int64_t y0, int64_t x1, int64_t y1, F f) {
  const int64_t dx = std::llabs(x1 - x0), dy = -std::llabs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  int64_t e = dx + dy, x = x0, y = y0;
  for (;;) {
    f(x, y);
    if (x == x1 && y == y1) return;
    const int64_t e2 = 2 * e;
    if (e2 >= dy) e += dy, x += sx;
    if (e2 <= dx) e += dx, y += sy;
  }
}
uint32_t fillQ(uint8_t *px, const std::vector<Pt2> &pts, uint8_t c) {
  int64_t y0 = INT64_MAX, y1 = INT64_MIN;
  uint32_t n = 0;
  for (const auto &p : pts) y0 = std::min(y0, p[1]), y1 = std::max(y1, p[1]);
  const int64_t ya = std::max<int64_t>(0, fdiv(y0 + 7, 16)), yb = std::min<int64_t>(SH - 1, fdiv(y1 - 8, 16));
  std::vector<int64_t> xs;
  for (int64_t y = ya; y <= yb; ++y) {
    const int64_t cy = y * 16 + 8;
    xs.clear();
    for (size_t i = 0, j = pts.size() - 1; i < pts.size(); j = i++) {
      const Pt2 &p = pts[i], &q = pts[j];
      if ((p[1] <= cy) != (q[1] <= cy)) xs.push_back(p[0] + fdiv((cy - p[1]) * (q[0] - p[0]), q[1] - p[1]));
    }
    std::sort(xs.begin(), xs.end());
    for (size_t k = 0; k + 1 < xs.size(); k += 2) {
      const int64_t xa = std::max<int64_t>(0, fdiv(xs[k] + 7, 16)), xb = std::min<int64_t>(SW - 1, fdiv(xs[k + 1] + 7, 16) - 1);
      if (xb >= xa) { std::fill(px + y * SW + xa, px + y * SW + xb + 1, c); n += uint32_t(xb - xa + 1); }
    }
  }
  return n;
}
uint32_t strokeQ(uint8_t *px, const std::vector<Pt2> &pts, uint8_t c) {
  uint32_t n = 0;
  const bool two = pts.size() == 2;
  for (size_t i = two ? 1 : 0, j = two ? 0 : pts.size() - 1; i < pts.size(); j = i++)
    walk(fdiv(pts[j][0], 16), fdiv(pts[j][1], 16), fdiv(pts[i][0], 16), fdiv(pts[i][1], 16), [&](int64_t x, int64_t y) {
      if (x >= 0 && y >= 0 && x < SW && y < SH) px[y * SW + x] = c;
      ++n;
    });
  return n;
}
uint32_t spriteQ(uint8_t *px, const std::vector<uint8_t> &src, const Place &at,
                 int width = SW, int height = SH, const uint8_t *ink = nullptr) {
  int64_t x0 = SW, x1 = -1, y0 = SH, y1 = -1;
  for (int y = 0; y < height; ++y)
    for (int x = 0; x < width; ++x)
      if (src[size_t(y * width + x)]) x0 = std::min<int64_t>(x0, x), x1 = std::max<int64_t>(x1, x), y0 = std::min<int64_t>(y0, y), y1 = std::max<int64_t>(y1, y);
  if (x1 < 0) return 0;
  const int64_t bx = x0, by = y0, bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const int64_t k = std::max<int64_t>(256, at.s), c = dveSin(int(at.turn & 1023) + 256), s = dveSin(int(at.turn & 1023)), X = fdiv(at.x, 16), Y = fdiv(at.y, 16);
  const int64_t rad = fdiv((bw + bh) * k, 51200) + 2, cx = fdiv(X, 16), cy = fdiv(Y, 16), D = 65536 * k;
  const int64_t xa = std::max<int64_t>(0, cx - rad), xb = std::min<int64_t>(SW - 1, cx + rad), ya = std::max<int64_t>(0, cy - rad), yb = std::min<int64_t>(SH - 1, cy + rad);
  auto sample = [&](int64_t dx, int64_t dy) -> int {
    const int64_t u = fdiv(fdiv((dx * c + dy * s) * 51200, D) + bw, 2), v = fdiv(fdiv((dy * c - dx * s) * 51200, D) + bh, 2);
    if (u < 0 || v < 0 || u >= bw || v >= bh) return 0;
    return src[size_t((by + v) * width + bx + u)];
  };
  uint32_t n = 0;
  for (int64_t y = ya; y <= yb; ++y)
    for (int64_t x = xa; x <= xb; ++x) {
      const int64_t dx = x * 16 + 8 - X, dy = y * 16 + 8 - Y;
      // Average coverage at quarter-pixel offsets before choosing the ink.
      const uint8_t q = uint8_t(ink && k < 25600
          ? (sample(dx - 4, dy - 4) + sample(dx + 4, dy - 4) + sample(dx - 4, dy + 4) + sample(dx + 4, dy + 4) + 2) / 4
          : sample(dx, dy));
      if (q) {
        uint8_t &dst = px[y * SW + x];
        dst = ink ? ink[(q - 1) * 256 + dst] : q;
        ++n;
      }
    }
  return n;
}
using Mat = std::array<std::array<int64_t, 3>, 3>;
Mat matQ(int64_t az, int64_t ax, int64_t ay) {
  auto sn = [](int64_t a) { return int64_t(dveSin(int(((a % 1024) + 1024) % 1024))); };
  auto cs = [&](int64_t a) { return sn(a + 256); };
  const int64_t sx = sn(ax), cx = cs(ax), sy = sn(ay), cy = cs(ay), sz = sn(az), cz = cs(az), sxsz = qmulQ(sx, sz), sxcz = qmulQ(sx, cz);
  return Mat{{{qmulQ(cy, cz) + qmulQ(sy, sxsz), -qmulQ(cy, sz) + qmulQ(sy, sxcz), qmulQ(sy, cx)},
              {qmulQ(cx, sz), qmulQ(cx, cz), -sx},
              {-qmulQ(sy, cz) + qmulQ(cy, sxsz), qmulQ(sy, sz) + qmulQ(cy, sxcz), qmulQ(cy, cx)}}};
}
Pt3 mulQ(const Mat &m, const Pt3 &p) {
  Pt3 o{};
  for (size_t r = 0; r < 3; ++r) o[r] = fdiv(m[r][0] * p[0] + m[r][1] * p[1] + m[r][2] * p[2] + 2048, 4096);
  return o;
}
const int BAYER[16] = {0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5};
int rampOf(int col) { return col >= 32 ? 32 + (((col - 32) >> 4) << 4) : 16; }
// the costs (MO.COST, SO.COST)
constexpr uint32_t C_FILL = 1, C_EDGE = 2, C_CORNER = 32, C_SPRITE = 2, C_SPRITE_MOVED = 3, C_SHAPE = 64;
constexpr uint32_t S_CORNER = 48, S_TRI = 160, S_FLAT = 2, S_SMOOTH = 4, S_DITHER = 1, S_WIRE = 3, S_EDGE = 16, S_SHAPE = 64;

SceneDraw solidQ(uint8_t *px, std::vector<int32_t> &zb, const SceneShape &sh, const Place &at, const std::array<int64_t, 10> &cam) {
  const SceneMesh &m = sh.mesh;
  SceneDraw r;
  if (zb.empty()) zb.assign(size_t(SW * SH), INT32_MAX);
  const int64_t eye = std::min<int64_t>(4000, std::max<int64_t>(64, fdiv(cam[2], 256))), ws = sh.w * at.s, D = 4096 * 3200;
  const Mat T = matQ(-at.turn, -turnQ(at.rx), turnQ(at.ry)), V = matQ(0, -turnQ(cam[1]), -turnQ(cam[0]));  // (the camera's pitch lifts it to look down: the tops of things toward it)
  const int64_t ox = fdiv(at.x, 16) - SW * 8, oy = SH * 8 - fdiv(at.y, 16), oz = fdiv(at.z, 16);
  std::vector<Pt3> sv(m.v.size());
  std::vector<char> seen(m.v.size(), 0);
  for (size_t i = 0; i < m.v.size(); ++i) {
    const Pt3 q = mulQ(T, m.v[i]), w = mulQ(V, Pt3{fdiv(q[0] * ws, D) + ox, fdiv(q[1] * ws, D) + oy, fdiv(q[2] * ws, D) + oz});
    const int64_t zc = eye * 16 + w[2];
    if (zc < 128) continue;
    seen[i] = 1;
    sv[i] = Pt3{clampL(SW * 8 + fdiv(w[0] * eye * 16, zc), -EDGE, EDGE), clampL(SH * 8 - fdiv(w[1] * eye * 16, zc), -EDGE, EDGE), std::min(FAR, zc)};
  }
  struct Light { Pt3 d; int64_t k; };
  std::vector<Light> lights;
  for (int l = 0; l < 2; ++l) {
    const int64_t lv = fdiv(cam[size_t(6 + 3 * l)], 256);
    if (lv <= 0) continue;
    const int64_t a = turnQ(cam[size_t(4 + 3 * l)]), e = turnQ(cam[size_t(5 + 3 * l)]);
    auto sn = [](int64_t x) { return int64_t(dveSin(int(((x % 1024) + 1024) % 1024))); };
    lights.push_back({Pt3{qmulQ(sn(a), sn(e + 256)), sn(e), -qmulQ(sn(a + 256), sn(e + 256))}, fdiv(std::min<int64_t>(100, lv) * 4096, 100)});
  }
  const int64_t amb = fdiv(clampL(fdiv(cam[3], 256), 0, 100) * 4096, 100);
  auto lit = [&](const Pt3 &n) {
    int64_t v = amb;
    for (const auto &l : lights) v += fdiv(l.k * std::max<int64_t>(0, fdiv(n[0] * l.d[0] + n[1] * l.d[1] + n[2] * l.d[2], 4096)), 4096);
    return clampL(v, 0, 4096);
  };
  uint64_t cost = S_SHAPE + uint64_t(m.v.size()) * S_CORNER;
  const uint8_t col = uint8_t(sh.col);
  if (sh.shade == 2) {  // WIRE
    for (const auto &e : m.e) {
      if (!seen[size_t(e[0])] || !seen[size_t(e[1])]) continue;
      const Pt3 &a = sv[size_t(e[0])], &b = sv[size_t(e[1])];
      if (std::max(a[0], b[0]) < 0 || std::min(a[0], b[0]) >= SW * 16 || std::max(a[1], b[1]) < 0 || std::min(a[1], b[1]) >= SH * 16) continue;
      const int64_t x0 = fdiv(a[0], 16), y0 = fdiv(a[1], 16), x1 = fdiv(b[0], 16), y1 = fdiv(b[1], 16);
      int64_t n = std::max(std::llabs(x1 - x0), std::llabs(y1 - y0));
      if (!n) n = 1;
      int64_t k = 0;
      walk(x0, y0, x1, y1, [&](int64_t x, int64_t y) {
        const int64_t z = a[2] + fdiv((b[2] - a[2]) * k++, n) - 16;
        if (x >= 0 && y >= 0 && x < SW && y < SH && z <= zb[size_t(y * SW + x)]) zb[size_t(y * SW + x)] = int32_t(z), px[y * SW + x] = col, ++r.pixels;
      });
    }
    r.cost = uint32_t(cost + uint64_t(m.e.size()) * S_EDGE + uint64_t(r.pixels) * S_WIRE);
    return r;
  }
  const int ramp = rampOf(sh.col);
  const bool gour = sh.shade == 1, dith = sh.dither != 0;
  const uint32_t per = (gour ? S_SMOOTH : S_FLAT) + (dith ? S_DITHER : 0);
  std::vector<int64_t> vi;
  if (gour) for (const auto &n : m.vn) vi.push_back(lit(mulQ(T, n)));
  for (size_t fk = 0; fk < m.f.size(); ++fk) {
    const auto &f = m.f[fk];
    const int64_t fi = gour ? 0 : lit(mulQ(T, m.fn[fk]));
    for (size_t t = 1; t + 1 < f.size(); ++t) {
      const size_t ka = size_t(f[0]), kb = size_t(f[t]), kc = size_t(f[t + 1]);
      if (!seen[ka] || !seen[kb] || !seen[kc]) continue;
      const Pt3 &a = sv[ka], &b = sv[kb], &c = sv[kc];
      const int64_t area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (area <= 0) continue;
      ++r.tris, cost += S_TRI;
      const int64_t xa = std::max<int64_t>(0, fdiv(std::min({a[0], b[0], c[0]}) + 7, 16)), xb = std::min<int64_t>(SW - 1, fdiv(std::max({a[0], b[0], c[0]}) - 8, 16));
      const int64_t ya = std::max<int64_t>(0, fdiv(std::min({a[1], b[1], c[1]}) + 7, 16)), yb = std::min<int64_t>(SH - 1, fdiv(std::max({a[1], b[1], c[1]}) - 8, 16));
      const int64_t ia = gour ? vi[ka] : fi, ib = gour ? vi[kb] : fi, ic = gour ? vi[kc] : fi;
      for (int64_t y = ya; y <= yb; ++y)
        for (int64_t x = xa; x <= xb; ++x) {
          const int64_t qx = x * 16 + 8, qy = y * 16 + 8;
          const int64_t e0 = (b[0] - qx) * (c[1] - qy) - (b[1] - qy) * (c[0] - qx), e1 = (c[0] - qx) * (a[1] - qy) - (c[1] - qy) * (a[0] - qx), e2 = area - e0 - e1;
          if (e0 < 0 || e1 < 0 || e2 < 0) continue;
          const int64_t z = fdiv(e0 * a[2] + e1 * b[2] + e2 * c[2], area);
          const size_t i = size_t(y * SW + x);
          if (z >= zb[i]) continue;
          zb[i] = int32_t(z);
          const int64_t v = gour ? fdiv((e0 * ia + e1 * ib + e2 * ic) * 15, area) : ia * 15;
          px[i] = uint8_t(ramp + clampL(dith ? fdiv(v + BAYER[(y & 3) * 4 + (x & 3)] * 256, 4096) : fdiv(v + 2048, 4096), 0, 15));
          ++r.pixels;
        }
    }
  }
  r.cost = uint32_t(cost + uint64_t(r.pixels) * per);
  return r;
}

SceneDraw flatQ(uint8_t *px, const SceneShape &sh, const Place &at, const std::array<Clip, CLIP_SLOTS> &clips, const Scene &sc) {
  SceneDraw r;
  if (!sh.mask.empty()) {
    r.pixels = spriteQ(px, sh.mask, at, sh.textW, sh.textH, sh.ink.data());
    r.cost = C_SHAPE + r.pixels * (at.s == 25600 && at.turn == 0 ? C_SPRITE : C_SPRITE_MOVED);
    return r;
  }
  if (sh.kind == 5) {  // SPRITE: the clip memory's picture (its first frame), never the scene's own slot's
    const Clip &k = clips[size_t(sh.clip & 7)];
    const auto &saved = sc.sprites[size_t(sh.clip & 7)];
    if (sh.clip == sc.slot || (saved.empty() && k.frames.empty())) { r.cost = C_SHAPE; return r; }
    r.pixels = spriteQ(px, saved.empty() ? k.frames[0] : saved, at);
    r.cost = C_SHAPE + r.pixels * (at.s == 25600 && at.turn == 0 ? C_SPRITE : C_SPRITE_MOVED);
    return r;
  }
  const int64_t c = dveSin(int(((at.turn % 1024) + 1024) % 1024) + 256), s = dveSin(int(((at.turn % 1024) + 1024) % 1024)), k = at.s;
  const int64_t X = fdiv(at.x, 16), Y = fdiv(at.y, 16), D = int64_t(4096) * 25600;
  uint64_t cost = C_SHAPE;
  std::vector<Pt2> p;
  for (const auto &poly : sh.polys) {
    p.clear();
    for (const auto &q : poly) p.push_back(Pt2{clampL(X + fdiv((q[0] * c - q[1] * s) * k, D), -BIG, BIG), clampL(Y + fdiv((q[0] * s + q[1] * c) * k, D), -BIG, BIG)});
    cost += uint64_t(p.size()) * C_CORNER;
    if (p.size() > 2 && (sh.fill || sh.kind == 4 || sh.kind == 0)) { const uint32_t n = fillQ(px, p, uint8_t(sh.col)); r.pixels += n, cost += n * C_FILL; }
    else if (!p.empty()) { const uint32_t n = strokeQ(px, p, uint8_t(sh.col)); r.pixels += n, cost += uint64_t(n) * C_EDGE; }
  }
  r.cost = uint32_t(cost);
  return r;
}
}  // namespace

std::shared_ptr<const Scene> sceneFrom(const int32_t *p, int n) {
  if (!p || n <= 0) return nullptr;
  int i = 0;
  bool bad = false;
  auto get = [&]() -> int64_t { if (i < n) return p[i++]; bad = true; return 0; };
  auto count = [&](int64_t max, int64_t min = 0) -> int { const int64_t c = get(); if (c < min || c > max) bad = true; return bad ? 0 : int(c); };
  auto q8 = [&]() { return clampL(get(), -32767, 32767) * 256; };
  if (get() != SCENE_LIST_ID) return nullptr;
  auto sc = std::make_shared<Scene>();
  sc->len = int(clampL(get(), 1, 4096)), sc->loop = get() ? 1 : 0, sc->bg = int(get() & 255), sc->base = get() ? 1 : 0, sc->slot = int(clampL(get(), 0, PAINT_SLOTS));
  for (int c = count(MAX_KEYS); c > 0 && !bad; --c) {
    SceneKey k;
    k.t = clampL(get(), 0, 1 << 20), k.ease = int(clampL(get(), 0, 8));
    for (size_t q = 0; q < 10; ++q) k.v[q] = q8();
    sc->cams.push_back(k);
  }
  for (int c = count(L_NOTES); c > 0 && !bad; --c) {
    SceneNote q;
    q.s = clampL(get(), 0, 1 << 20), q.n = int(clampL(get(), 0, 127)), q.v = int(clampL(get(), 0, 127));
    sc->notes.push_back(q);
  }
  for (int c = count(MAX_SHAPES); c > 0 && !bad; --c) {
    const int64_t kind = get();
    if (kind < 0 || kind >= ALL_KINDS) { bad = true; break; }
    SceneShape sh;
    sh.kind = int(kind), sh.col = int(get() & 255), sh.fill = get() ? 1 : 0, sh.follow = get() ? 1 : 0, sh.vel = int(clampL(get(), 0, 100)), sh.pitch = int(clampL(get(), 0, 3));
    sh.shade = int(clampL(get(), 0, 2)), sh.dither = get() ? 1 : 0, sh.clip = int(get() & 7), sh.w = int(clampL(get(), 1, 640));
    for (int k = count(MAX_KEYS, 1); k > 0 && !bad; --k) {
      SceneKey key;
      key.t = clampL(get(), 0, 1 << 20), key.ease = int(clampL(get(), 0, 8)), key.wait = get() ? 1 : 0;
      for (size_t q = 0; q < 8; ++q) key.v[q] = q8();
      sh.keys.push_back(key);
    }
    for (int k = count(MAX_PATH); k > 0 && !bad; --k) { const int64_t x = clampL(get(), -9999, 9999), y = clampL(get(), -9999, 9999); sh.path.push_back(Pt2{x, y}); }
    if (kind >= FLAT_KINDS) {
      SceneMesh &m = sh.mesh;
      const int nv = count(L_VERTS);
      auto g = [&]() { return clampL(get(), -8192, 8192); };
      for (int k = 0; k < nv && !bad; ++k) {
        const int64_t x = g(), y = g(), z = g(), a = g(), b = g(), d = g();
        m.v.push_back(Pt3{x, y, z}), m.vn.push_back(Pt3{a, b, d});
      }
      for (int k = count(L_FACES); k > 0 && !bad; --k) {
        std::vector<int> f;
        for (int q = count(L_FACE_N, 3); q > 0 && !bad; --q) { const int64_t x = get(); if (x < 0 || x >= nv) bad = true; f.push_back(int(x)); }
        m.f.push_back(f);
        const int64_t a = g(), b = g(), d = g();
        m.fn.push_back(Pt3{a, b, d});
      }
      for (int k = count(L_EDGES); k > 0 && !bad; --k) {
        const int64_t a = get(), b = get();
        if (a < 0 || b < 0 || a >= nv || b >= nv) bad = true;
        m.e.push_back({int(a), int(b)});
      }
    } else if (kind == 4 && i < n && p[i] == -1) {
      ++i;
      sh.textW = count(SW, 1);
      sh.textH = count(SH, 1);
      const int area = sh.textW * sh.textH;
      for (int k = 0; k < area + 1024 && !bad; k += 4) {
        const uint32_t word = uint32_t(get());
        for (int j = 0; j < 4 && k + j < area + 1024; ++j) {
          const uint8_t v = uint8_t(word >> (8 * j));
          if (k + j < 1024) sh.ink.push_back(v);
          else if (v <= 4) sh.mask.push_back(v);
          else bad = true;
        }
      }
    } else {
      for (int k = count(L_POLYS); k > 0 && !bad; --k) {
        std::vector<Pt2> poly;
        for (int q = count(L_CORNERS); q > 0 && !bad; --q) { const int64_t x = clampL(get(), -32767, 32767), y = clampL(get(), -32767, 32767); poly.push_back(Pt2{x, y}); }
        sh.polys.push_back(poly);
      }
    }
    sc->shapes.push_back(std::move(sh));
  }
  // Optional KEY1 plane. Four palette indices per word, low byte first.
  if (!bad && i < n && p[i] == 0x4b455931) {
    ++i;
    const int rows = count(96, 1);
    const int end = i + rows * SW / 4;
    if (end > n) return nullptr;
    for (; i < end; ++i) {
      const uint32_t word = uint32_t(p[i]);
      for (int shift = 0; shift < 32; shift += 8) sc->legend.push_back(uint8_t(word >> shift));
    }
  }
  // SPR1 packs the first frame of each referenced sprite, low byte first.
  if (!bad && i < n) {
    if (get() != 0x53505231) return nullptr;
    for (int left = count(PAINT_SLOTS, 1); left > 0; --left) {
      const int slot = count(PAINT_SLOTS - 1);
      auto &sprite = sc->sprites[size_t(slot)];
      if (bad || !sprite.empty() || n - i < CLIP_PIXELS / 4) return nullptr;
      sprite.reserve(CLIP_PIXELS);
      for (int k = 0; k < CLIP_PIXELS / 4; ++k) {
        const uint32_t word = uint32_t(get());
        for (int shift = 0; shift < 32; shift += 8) sprite.push_back(uint8_t(word >> shift));
      }
    }
  }
  if (bad || i != n) return nullptr;
  return sc;
}

int64_t scenePosition(const Scene &sc, const ClipClock &clock) {
  const int64_t period = sc.len * ClipClock::step;
  return clock.at(period, !sc.loop) / 256;
}

SceneDraw sceneDraw(const Scene &sc, int64_t T, const std::array<Clip, CLIP_SLOTS> &clips, uint8_t *px, int resident) {
  // Independent scenes share the resident address with their copied backdrop.
  const Clip &own = clips[size_t(sc.slot == PAINT_SLOTS ? resident & (CLIP_SLOTS - 1) : sc.slot)];
  if (sc.base && !own.frames.empty()) std::copy(own.frames[0].begin(), own.frames[0].end(), px);
  else std::fill(px, px + CLIP_PIXELS, uint8_t(sc.bg));
  const int64_t n = int64_t(sc.len) * 256, tt = sc.loop && T != n ? ((T % n) + n) % n : clampL(T, 0, n);
  std::array<int64_t, 10> cam{{0, 0, 400 * 256, 20 * 256, 0, 0, 0, 0, 0, 0}};
  if (!sc.cams.empty()) cam = keyedQ(sc.cams, {}, tt, 0, 0);
  std::vector<int32_t> zb;
  SceneDraw all;
  uint64_t cost = 0;
  for (const auto &sh : sc.shapes) {
    const Place at = placeQ(sh, poseQ(sh, tt, sc.notes));
    const SceneDraw r = sh.kind >= FLAT_KINDS ? solidQ(px, zb, sh, at, cam) : flatQ(px, sh, at, clips, sc);
    all.pixels += r.pixels, all.tris += r.tris, cost += r.cost;
  }
  if (!sc.legend.empty()) {
    std::copy(sc.legend.begin(), sc.legend.end(), px + CLIP_PIXELS - sc.legend.size());
    all.pixels += uint32_t(sc.legend.size());
    cost += C_SHAPE + sc.legend.size() * C_SPRITE;
  }
  all.cost = uint32_t(std::min<uint64_t>(cost, UINT32_MAX));
  return all;
}

}  // namespace vse88
