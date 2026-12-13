#include <algorithm>
// The VSE-88's core: blends, generators, the envelope, the budget and the mixer (docs/STELLATE88.md section 43).
#include "Vse88.h"

namespace vse88 {

// ---- colour and blends --------------------------------------------------------------------------------------------
uint32_t Picture::checksum() const {
  uint32_t h = 2166136261u;
  for (int i = 0; i < PIXELS; ++i) {
    Rgb15 c = px[size_t(i)];
    h = (h ^ (c & 0xFF)) * 16777619u;
    h = (h ^ (c >> 8)) * 16777619u;
  }
  return h;
}

int blendGun(Blend b, int d, int s) {
  switch (b) {
    case Blend::ADD: return d + s > 31 ? 31 : d + s;
    case Blend::MULTIPLY: return d * s / 31;
    case Blend::SCREEN: return 31 - (31 - d) * (31 - s) / 31;
    case Blend::DIFFERENCE: return d > s ? d - s : s - d;
    case Blend::KEY: return s;  // colour 0's transparency is the mixer's (it never reaches here)
  }
  return d;
}

Rgb15 blendPixel(Blend b, Rgb15 dst, Rgb15 src, int op) {
  auto gun = [&](int d, int s) {
    int v = blendGun(b, d, s);
    return d + (v - d) * op / 255;
  };
  return rgb15(gun(r15(dst), r15(src)), gun(g15(dst), g15(src)), gun(b15(dst), b15(src)));
}

// ---- generators ---------------------------------------------------------------------------------------------------
int sin8(int phase) {
  int p = phase & 255, h = p & 127;
  int v = (h * (128 - h)) >> 5;  // a parabola for each half: 0 at the ends, 128 in the middle
  if (v > 127) v = 127;
  return p < 128 ? v : -v;
}

namespace {
Rgb12 rgb12(int r, int g, int b) { return Rgb12((r << 8) | (g << 4) | b); }
int isqrt(int v) {  // floor(sqrt(v)), bit by bit
  int r = 0;
  for (int b = 1 << 14; b; b >>= 2) {
    if (v >= r + b) v -= r + b, r = (r >> 1) + b;
    else r >>= 1;
  }
  return r;
}
int clamp15(int v) { return v < 0 ? 0 : v > 15 ? 15 : v; }
int iabs(int v) { return v < 0 ? -v : v; }
// An angle, 0..255 a turn, clockwise from straight up: by octants, a straight line within each (close enough to look at).
int angle256(int dx, int dy) {
  if (dx == 0 && dy == 0) return 0;
  int ax = iabs(dx), ay = iabs(dy);
  int oct = ax >= ay ? 32 * ay / ax : 64 - 32 * ax / ay;  // 0 along the x axis, 64 along the y axis
  int a;
  if (dx >= 0 && dy < 0) a = 64 - oct;
  else if (dx >= 0) a = 64 + oct;
  else if (dy >= 0) a = 192 - oct;
  else a = 192 + oct;
  return a & 255;
}
uint32_t hash2(uint32_t x, uint32_t y) {
  uint32_t h = x * 0x9E3779B1u ^ (y + 0x7F4A7C15u) * 0x85EBCA77u;
  h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 12;
  return h;
}
// A colour on the wheel of twelve (as the pitch turns it): 0..15 a gun.
void wheel(int hue, int &r, int &g, int &b) {
  r = clamp15(8 + sin8(hue + 64) / 16), g = clamp15(8 + sin8(hue + 149) / 16), b = clamp15(8 + sin8(hue + 234) / 16);
}

// A smooth 256-colour cycle through three seeded sine phases. (A palette, never a whole Frame, on the stack: the
// wasm module's stack is small, and a frame is 64 KB.)
using Pal = std::array<Rgb12, 256>;
void smoothPalette(uint32_t seed, Pal &pal) {
  uint32_t s = seed ? seed : 1;
  int pr = int(xorshift(s) & 255), pg = int(xorshift(s) & 255), pb = int(xorshift(s) & 255);
  for (int i = 0; i < 256; ++i)
    pal[size_t(i)] = rgb12(clamp15(8 + sin8(i + pr) / 16), clamp15(8 + sin8(i + pg) / 16), clamp15(8 + sin8(i + pb) / 16));
}
// A source page's setting (43.15): 0 is the generator's own
int kn(const Knobs *k, int i) { return k ? (*k)[size_t(i)] : 0; }
int clampI(int v, int lo, int hi) { return v < lo ? lo : v > hi ? hi : v; }
// The named palettes (43.15): FIRE, ICE, ACID, MONO, SUNSET, RAINBOW, MIAMI, EARTH, each a loop of 256 (out and back
// through its colours, so a cycle through it has no seam)
void namedPalette(int which, Pal &pal) {
  static const Rgb12 STOPS[8][4] = {
    {0x000, 0xA00, 0xF80, 0xFF8}, {0x003, 0x06C, 0x8EF, 0xFFF}, {0x020, 0x0F2, 0xF0F, 0x60A}, {0x000, 0x444, 0xAAA, 0xFFF},
    {0x213, 0x926, 0xF73, 0xFD6}, {0xF00, 0xFF0, 0x0F4, 0x08F}, {0x205, 0xF2A, 0x2EE, 0xFFF}, {0x210, 0x652, 0x9A4, 0xEDA}};
  const Rgb12 *st = STOPS[size_t((which - 1) & 7)];
  for (int i = 0; i < 256; ++i) {
    int u = i < 128 ? i * 2 : (255 - i) * 2;  // 0..254 and back
    int seg = u / 86, fr = u % 86; if (seg > 2) seg = 2, fr = 85;
    Rgb12 a = st[seg], b = st[seg + 1];
    auto mix = [&](int sh) { return (((a >> sh) & 15) * (85 - fr) + ((b >> sh) & 15) * fr) / 85; };
    pal[size_t(i)] = rgb12(mix(8), mix(4), mix(0));
  }
}
// TEST CARD (BARS's MODE): the seven colour bars, a strip of their reverse under them, and black, white and grey below
void testCard(Frame &f) {
  static const Rgb12 BARS[7] = {0xCCC, 0xCC0, 0x0CC, 0x0C0, 0xC0C, 0xC00, 0x00C};
  f.pal.fill(0);
  for (int i = 0; i < 7; ++i) f.pal[size_t(1 + i)] = BARS[i];
  f.pal[8] = 0x113; f.pal[9] = 0xFFF; f.pal[10] = 0x214; f.pal[11] = 0x111;
  for (int y = 0; y < H; ++y)
    for (int x = 0; x < W; ++x) {
      int b = x * 7 / W, idx;
      if (y < H * 134 / 200) idx = 1 + b;
      else if (y < H * 150 / 200) idx = (b & 1) ? 11 : 1 + (6 - b);
      else idx = x < W * 5 / 28 ? 8 : x < W * 10 / 28 ? 9 : x < W * 15 / 28 ? 10 : 11;
      f.px[size_t(y * W + x)] = uint8_t(idx);
    }
}
}  // namespace

void userPalette(int which, uint32_t seed, int note, Frame &f) {
  Pal base;
  if (which >= 1 && which <= 8) namedPalette(which, base); else smoothPalette(seed, base);
  const int hue = note >= 0 ? (note % 12) * 256 / 12 : 0;
  for (int i = 0; i < 256; ++i) f.pal[size_t(i)] = base[size_t((i + hue) & 255)];
}

void generate(Gen g, uint32_t seed, int speed, int t, Frame &f, int note, const Knobs *k) {
  uint32_t s = seed ? seed : 1;
  int tt = t * speed / 16;  // phase units: 64 is 4 a frame
  // Pitch (43.4): the pitch class turns the colours round a wheel of twelve, the octave sets the scale (higher is
  // finer, as a higher note is a shorter wave). No note yet (-1): the generator's own colours and scale.
  bool pitched = note >= 0;
  int hue = pitched ? (note % 12) * 256 / 12 : 0;
  int oct = pitched ? note / 12 - 5 : 0;  // 0 at middle C's octave
  switch (g) {
    case Gen::BARS: {
      // Copper bars: five bands swung up and down by sines, each a ramp of its own 16 colours (0 is black: keyable).
      // Its page (43.15): COUNT (1..8), WIDTH, BOUNCE (how far they swing; 1 still), ANGLE (128 flat), and MODE: COPPER,
      // TEST CARD (the colour bars a station sends before it signs on) or SIDEWAYS (the bars swung across).
      int mode = kn(k, 4);
      if (mode == 1) { testCard(f); break; }
      f.pal[0] = 0;
      int count = kn(k, 0) ? clampI(kn(k, 0), 1, 8) : 5;
      int phase[8], rate[8];
      int half = pitched ? (12 - oct * 3 < 3 ? 3 : 12 - oct * 3 > 30 ? 30 : 12 - oct * 3) : 12;
      if (kn(k, 1)) half = half * kn(k, 1) / 48 < 1 ? 1 : half * kn(k, 1) / 48;
      int amp = kn(k, 2) ? (kn(k, 2) - 1) * 100 / 254 : 80;
      for (int b = 0; b < count; ++b) {
        int own = int(xorshift(s) % 6);
        static const int hues[6][3] = {{1, 0, 0}, {0, 1, 0}, {0, 0, 1}, {1, 1, 0}, {0, 1, 1}, {1, 0, 1}};
        int ph = hue + b * 51;  // pitched: the five bars a fifth of the wheel apart, from the note's colour
        int wr = clamp15(8 + sin8(ph + 64) / 16), wg = clamp15(8 + sin8(ph + 149) / 16), wb = clamp15(8 + sin8(ph + 234) / 16);
        for (int q = 0; q < 16; ++q)
          f.pal[size_t(1 + b * 16 + q)] = pitched ? rgb12(wr * q / 15, wg * q / 15, wb * q / 15)
                                                  : rgb12(hues[own][0] * q, hues[own][1] * q, hues[own][2] * q);
        phase[b] = int(xorshift(s) & 255);
        rate[b] = 2 + int(xorshift(s) % 5);
      }
      int across = mode == 2 ? W : H, slope = kn(k, 3) ? kn(k, 3) - 128 : 0;
      int cy[8];
      for (int b = 0; b < count; ++b) cy[b] = across / 2 + sin8(phase[b] + tt * rate[b] / 4) * amp * across / (127 * 200);
      auto bandAt = [&](int y) {
        uint8_t idx = 0;
        for (int b = 0; b < count; ++b) {  // later bars in front
          int d = y - cy[b]; if (d < 0) d = -d;
          if (d < half) idx = uint8_t(1 + b * 16 + (15 - d * 15 / half));
        }
        return idx;
      };
      if (mode == 2) {
        for (int y = 0; y < H; ++y)
          for (int x = 0; x < W; ++x) f.px[size_t(y * W + x)] = bandAt(x + (y - H / 2) * slope / 128);
      } else if (slope) {
        for (int y = 0; y < H; ++y)
          for (int x = 0; x < W; ++x) f.px[size_t(y * W + x)] = bandAt(y + (x - W / 2) * slope / 128);
      } else {
        for (int y = 0; y < H; ++y) {
          uint8_t idx = bandAt(y);
          for (int x = 0; x < W; ++x) f.px[size_t(y * W + x)] = idx;
        }
      }
      break;
    }
    case Gen::PLASMA: {
      // Its page (43.15): WAVES (1..4 sines summed), SCALE (64 its own), SWIRL (the field bent by more sines), the
      // PALETTE (its seed's, or one of the named), and LAVA (slow blobs with a rim, as the lamp).
      Pal base;
      if (kn(k, 3)) namedPalette(kn(k, 3), base); else smoothPalette(seed, base);
      for (int i = 0; i < 256; ++i) f.pal[size_t(i)] = base[size_t((i + hue) & 255)];
      int k1 = 2 + int(xorshift(s) % 4), k2 = 2 + int(xorshift(s) % 4), k3 = 1 + int(xorshift(s) % 3);
      if (pitched) {
        k1 = k1 + oct < 1 ? 1 : k1 + oct, k2 = k2 + oct < 1 ? 1 : k2 + oct;
      }
      int p1 = int(xorshift(s) & 255), p2 = int(xorshift(s) & 255), p3 = int(xorshift(s) & 255);
      int waves = kn(k, 0) ? clampI(kn(k, 0), 1, 4) : 4, scale = kn(k, 1) ? kn(k, 1) : 64, swirl = kn(k, 2), lava = kn(k, 4);
      if (lava) tt /= 3;
      bool own = waves == 4 && scale == 64 && !swirl && !lava;
      for (int y = 0; y < H; ++y)
        for (int x = 0; x < W; ++x) {
          if (own) {
            int v = sin8(x * k1 + p1 + tt) + sin8(y * k2 + p2 - tt) + sin8((x + y) * k3 + p3 + tt / 2) +
                    sin8(sin8(x + tt) / 2 + y * k1);
            f.px[size_t(y * W + x)] = uint8_t((v / 2 + 256) & 255);
            continue;
          }
          int X = x * scale / 64, Y = y * scale / 64;
          if (swirl) X += sin8(y * 3 + tt) * swirl / 256, Y += sin8(x * 3 - tt) * swirl / 256;
          int v = sin8(X * k1 + p1 + tt);
          if (waves > 1) v += sin8(Y * k2 + p2 - tt);
          if (waves > 2) v += sin8((X + Y) * k3 + p3 + tt / 2);
          if (waves > 3) v += sin8(sin8(X + tt) / 2 + Y * k1);
          v = v * 4 / waves;
          int idx = (v / 2 + 256) & 255;
          if (lava) idx = idx > 150 ? 190 + (idx - 150) / 2 : idx > 128 ? 250 : 30 + idx / 8;
          f.px[size_t(y * W + x)] = uint8_t(idx);
        }
      break;
    }
    case Gen::CYCLE: {
      // Rings about the centre; the field stands still and the palette rotates (the chip draws it once).
      // Its page (43.16): RINGS (how many), SHAPE (RINGS, SPIRAL, DIAMOND, SQUARE, WAVES, PLASMA), PALETTE, DRIFT (the centre
      // wandering) and BANDS (the colours in hard steps). 0 its own.
      Pal base;
      if (kn(k, 2)) namedPalette(kn(k, 2), base); else smoothPalette(seed, base);
      int rot = (tt + hue) & 255, bands = kn(k, 4) ? clampI(kn(k, 4), 2, 32) : 0;
      for (int i = 0; i < 256; ++i) { int j = bands ? (i * bands / 256) * 256 / bands : i; f.pal[size_t(i)] = base[size_t((j + rot) & 255)]; }
      int ring = 2 + int(xorshift(s) % 4);
      if (pitched) ring = ring + oct < 1 ? 1 : ring + oct;
      if (kn(k, 0)) ring = clampI(kn(k, 0), 1, 16);
      int shape = kn(k, 1), drift = kn(k, 3);
      // PLASMA (43.35): PLASMA's own four sines from the seed, held at its first frame; the palette turning through it
      // is the motion, as the demos made a plasma for nothing a frame
      int q1 = 2 + int(xorshift(s) % 4), q2 = 2 + int(xorshift(s) % 4), q3 = 1 + int(xorshift(s) % 3), r1 = int(xorshift(s) & 255), r2 = int(xorshift(s) & 255), r3 = int(xorshift(s) & 255);
      int cx = W / 2 + (drift ? sin8(t * 2) * drift * 80 / (127 * 255) : 0), cy = H / 2 + (drift ? sin8(t * 3 + 64) * drift * 50 / (127 * 255) : 0);
      for (int y = 0; y < H; ++y)
        for (int x = 0; x < W; ++x) {
          int dx = x - cx, dy = y - cy, r;
          if (shape == 1) { int ax = dx < 0 ? -dx : dx, ay = dy < 0 ? -dy : dy, o8 = ax >= ay ? (ax ? 32 * ay / ax : 0) : 64 - 32 * ax / (ay ? ay : 1);
                            int ang = dx >= 0 ? (dy < 0 ? 64 - o8 : 64 + o8) : (dy >= 0 ? 192 - o8 : 192 + o8); r = isqrt(dx * dx + dy * dy) + ang / ring; }
          else if (shape == 2) r = (dx < 0 ? -dx : dx) + (dy < 0 ? -dy : dy);
          else if (shape == 3) r = std::max(dx < 0 ? -dx : dx, dy < 0 ? -dy : dy);
          else if (shape == 4) r = y + sin8(x * 2) / 6 + sin8(x * 5 / 2 + 80) / 10;
          else if (shape == 5) r = (sin8(x * q1 + r1) + sin8(y * q2 + r2) + sin8((x + y) * q3 + r3) + sin8(sin8(x) / 2 + y * q1) + 512) / 4;
          else r = isqrt(dx * dx + dy * dy);
          f.px[size_t(y * W + x)] = uint8_t((r * ring) & 255);
        }
      break;
    }
    case Gen::TUNNEL: {
      // Flying down a tube: the depth is 1/r, the angle round it; the two make a checked texture that moves at you.
      // Its page (43.15): TWIST, the TEXTURE (CHECKS, RINGS, STRIPES, BRICKS, DOTS), the HOLE, the SHAPE (ROUND,
      // SQUARE, DIAMOND, FLOWER) and the PALETTE.
      Pal base;
      if (kn(k, 4)) namedPalette(kn(k, 4), base); else smoothPalette(seed, base);
      for (int i = 0; i < 256; ++i) f.pal[size_t(i)] = base[size_t((i + hue) & 255)];
      f.pal[0] = 0;
      int ring = 2048 + int(xorshift(s) % 2048);
      if (pitched) ring = ring * (oct + 8 < 2 ? 2 : oct + 8) / 8;
      int twist = int(xorshift(s) % 3);
      if (kn(k, 0)) twist = kn(k, 0) - 1;
      int tex = kn(k, 1), hole = kn(k, 2) ? kn(k, 2) : 6, shape = kn(k, 3);
      for (int y = 0; y < H; ++y)
        for (int x = 0; x < W; ++x) {
          int dx = x - W / 2, dy = y - H / 2, r;
          if (shape == 1) r = iabs(dx) > iabs(dy) ? iabs(dx) : iabs(dy);
          else if (shape == 2) r = (iabs(dx) + iabs(dy)) * 3 / 4;
          else {
            r = isqrt(dx * dx + dy * dy);
            if (shape == 3) r = r * (256 + sin8(angle256(dx, dy) * 5 + tt / 2) / 2) / 256;
          }
          if (r < hole) { f.px[size_t(y * W + x)] = 0; continue; }
          int depth = ring / (r < 1 ? 1 : r), ang = angle256(dx, dy) + depth * twist + tt / 4;
          int dz = (depth + tt) & 255, v;
          switch (tex) {
            case 1: v = dz; break;                                                            // RINGS
            case 2: v = ang & 255; break;                                                     // STRIPES
            case 3: v = ((dz >> 4) & 1) ? ((((ang + ((dz >> 5) & 1) * 16) >> 5) & 1) ? 200 : 60) : 30; break;  // BRICKS
            case 4: v = ((dz & 31) < 8 && (ang & 31) < 8) ? 230 : 10; break;                // DOTS
            default: v = dz ^ ((ang & 255) >> 1); break;                                      // CHECKS
          }
          f.px[size_t(y * W + x)] = uint8_t(1 + v % 255);
        }
      break;
    }
    case Gen::STARS: {
      // A starfield: stars flying out of the middle, brighter as they come near; black between (keyable).
      // Its page (43.15): COUNT, DEPTH SPEED, WARP (each star drawn as a streak: hyperspace), the COLOURS (WHITE,
      // WARM, COOL, RAINBOW) and SIZE.
      f.px.fill(0);
      int r0, g0, b0;
      wheel(hue, r0, g0, b0);
      f.pal[0] = 0;
      int colours = kn(k, 3);
      for (int q = 1; q < 16; ++q) {
        if (colours == 1) f.pal[size_t(q)] = rgb12(q, clamp15(q * 3 / 4), clamp15(q / 3));
        else if (colours == 2) f.pal[size_t(q)] = rgb12(clamp15(q / 2), clamp15(q * 3 / 4), q);
        else f.pal[size_t(q)] = pitched ? rgb12(clamp15(q + (r0 - 8) * q / 30), clamp15(q + (g0 - 8) * q / 30), clamp15(q + (b0 - 8) * q / 30)) : rgb12(q, q, q);
      }
      if (colours == 3)  // RAINBOW: 15 hues of 15 brightnesses from 16
        for (int h = 0; h < 15; ++h) {
          int hr, hg, hb;
          wheel(h * 17, hr, hg, hb);
          for (int q = 1; q < 16; ++q) f.pal[size_t(16 + h * 15 + q - 1)] = rgb12(clamp15(hr * q / 12), clamp15(hg * q / 12), clamp15(hb * q / 12));
        }
      int depthRate = 2 + (pitched ? (oct + 2 < 0 ? 0 : oct + 2) : 2);
      if (kn(k, 1)) depthRate = kn(k, 1) / 16;
      int count = kn(k, 0) ? kn(k, 0) * 4 : 400, warp = kn(k, 2), big = kn(k, 4) ? clampI(kn(k, 4), 1, 4) : 2;
      if (kn(k, 5)) {  // JUMP (43.16): a note throws it into hyperspace, the streaks long and the stars fast, easing off over 24 frames
        int age = kn(k, 7), left = age < 24 ? 24 - age : 0, boost = left * left * kn(k, 5) / (24 * 24);
        warp = warp > boost ? warp : boost; depthRate += boost / 12;
      }
      for (int n = 0; n < count; ++n) {
        int sx0 = int(xorshift(s) % 2048) - 1024, sy0 = int(xorshift(s) % 1280) - 640, z0 = int(xorshift(s) & 255);
        int z = 256 - ((z0 + tt * depthRate / 4) & 255);  // 256 far .. 1 near
        int px = W / 2 + sx0 * 16 / z, py = H / 2 + sy0 * 16 / z;
        int bright = 15 - (z - 1) * 14 / 255, size = z < 48 ? big : 1;
        uint8_t col = uint8_t(colours == 3 ? 16 + (n % 15) * 15 + bright - 1 : bright);
        if (warp) {  // the streak: from where the star was warp/8 depth steps ago, to here
          int zb = z + warp / 8 + 1, qx = W / 2 + sx0 * 16 / zb, qy = H / 2 + sy0 * 16 / zb;
          int steps = iabs(px - qx) > iabs(py - qy) ? iabs(px - qx) : iabs(py - qy);
          if (steps > 160) steps = 160;
          for (int j = 0; j < steps; ++j) {
            int X = qx + (px - qx) * j / steps, Y = qy + (py - qy) * j / steps;
            if (X >= 0 && X < W && Y >= 0 && Y < H) f.px[size_t(Y * W + X)] = col;
          }
        }
        for (int yy = 0; yy < size; ++yy)
          for (int xx = 0; xx < size; ++xx) {
            int X = px + xx, Y = py + yy;
            if (X >= 0 && X < W && Y >= 0 && Y < H) f.px[size_t(Y * W + X)] = col;
          }
      }
      break;
    }
    case Gen::NOISE: {
      // Snow, as a set between stations: a new field every few frames (speed), tinted by the note.
      // Its page (43.15): GRAIN, the COLOUR (GREY, COLOUR, GREEN, AMBER), the ROLL (a bar rolling down, as a set
      // out of hold), TRACKING (the lines near the bottom torn sideways, as a worn tape) and BLUE (the VCR's blue
      // screen, the snow fading out).
      int r0, g0, b0;
      wheel(hue, r0, g0, b0);
      int tint = kn(k, 1);
      for (int q = 0; q < 16; ++q) {
        if (tint == 2) f.pal[size_t(q)] = rgb12(clamp15(q / 4), q, clamp15(q / 3));
        else if (tint == 3) f.pal[size_t(q)] = rgb12(q, clamp15(q * 2 / 3), clamp15(q / 6));
        else f.pal[size_t(q)] = pitched ? rgb12(r0 * q / 15, g0 * q / 15, b0 * q / 15) : rgb12(q, q, q);
      }
      if (tint == 1) {  // COLOUR: 16..255 a random colour each, from the seed
        uint32_t cs = seed ? seed : 1;
        for (int q = 16; q < 256; ++q) { uint32_t c = xorshift(cs); f.pal[size_t(q)] = rgb12(int(c & 15), int((c >> 4) & 15), int((c >> 8) & 15)); }
      }
      f.pal[255] = tint == 1 ? f.pal[255] : Rgb12(0x22B);  // (the blue screen's blue)
      uint32_t n = (seed ? seed : 1) * 2654435761u + uint32_t(tt / 8) * 40503u + 1u;
      int grain = pitched ? (oct + 2 < 1 ? 1 : oct + 2 > 4 ? 4 : oct + 2) : 1;  // the octave: finer snow higher up
      int block = kn(k, 0) ? clampI(kn(k, 0), 1, 8) : 5 - grain;
      int roll = kn(k, 2), track = kn(k, 3), blue = kn(k, 4);
      bool own = !kn(k, 0) && !tint && !roll && !track && !blue;
      int rollY = (tt * roll / 64) % (H + 40) - 40;
      for (int y = 0; y < H; ++y) {
        int off = track && y > H - 60 ? sin8(y * 9 + tt * 3) * track / 128 : 0;
        bool inRoll = roll && y >= rollY && y < rollY + 40;
        for (int x = 0; x < W; ++x) {
          uint32_t h = hash2(uint32_t((x + off + W) / block) + n, uint32_t(y / block));
          if (own) { f.px[size_t(y * W + x)] = uint8_t(h & 15); continue; }
          int idx = tint == 1 ? 16 + int((h >> 8) % 239) : int(h & 15);
          if (inRoll && tint != 1) idx = idx + 6 > 15 ? 15 : idx + 6;
          else if (inRoll) idx = 0;
          if (blue && int((h >> 20) & 255) < blue) idx = tint == 1 ? 0 : 255;
          f.px[size_t(y * W + x)] = uint8_t(idx);
        }
      }
      break;
    }
    case Gen::CUBE: {
      // A cube in 3D, turning: its twelve edges drawn, the near ones brighter; black about it (keyable).
      // Its page (43.15): the SHAPE (CUBE, PYRAMID, DIAMOND, PRISM), its SPIN on each axis (128 still), SIZE and LINE.
      f.px.fill(0);
      int r0, g0, b0;
      wheel(pitched ? hue : int(seed * 37) & 255, r0, g0, b0);
      f.pal[0] = 0;
      for (int q = 1; q < 16; ++q) f.pal[size_t(q)] = rgb12(clamp15(r0 * q / 12), clamp15(g0 * q / 12), clamp15(b0 * q / 12));
      int size = 60 + (pitched ? -oct * 12 : 0);
      if (kn(k, 3)) size = 20 + kn(k, 3) * 70 / 255 + (pitched ? -oct * 6 : 0);
      if (size < 20) size = 20;
      if (size > 90) size = 90;
      int a = (kn(k, 1) ? tt * (kn(k, 1) - 128) / 32 : tt) + int(seed * 13), b = (kn(k, 2) ? tt * (kn(k, 2) - 128) / 32 : tt * 3 / 4) + int(seed * 29);
      int ca = sin8(a + 64), sa = sin8(a), cb = sin8(b + 64), sb = sin8(b);
      // the shapes' corners (in units of size) and edges
      static const int CUBEV[8][3] = {{-1, -1, -1}, {1, -1, -1}, {-1, 1, -1}, {1, 1, -1}, {-1, -1, 1}, {1, -1, 1}, {-1, 1, 1}, {1, 1, 1}};
      static const int CUBEE[12][2] = {{0, 1}, {2, 3}, {4, 5}, {6, 7}, {0, 2}, {1, 3}, {4, 6}, {5, 7}, {0, 4}, {1, 5}, {2, 6}, {3, 7}};
      static const int PYRV[5][3] = {{-1, 1, -1}, {1, 1, -1}, {-1, 1, 1}, {1, 1, 1}, {0, -1, 0}};
      static const int PYRE[8][2] = {{0, 1}, {1, 3}, {3, 2}, {2, 0}, {0, 4}, {1, 4}, {2, 4}, {3, 4}};
      static const int DIAV[6][3] = {{1, 0, 0}, {-1, 0, 0}, {0, 1, 0}, {0, -1, 0}, {0, 0, 1}, {0, 0, -1}};
      static const int DIAE[12][2] = {{0, 2}, {0, 3}, {0, 4}, {0, 5}, {1, 2}, {1, 3}, {1, 4}, {1, 5}, {2, 4}, {4, 3}, {3, 5}, {5, 2}};
      static const int PRIV[6][3] = {{0, -1, -1}, {-1, 1, -1}, {1, 1, -1}, {0, -1, 1}, {-1, 1, 1}, {1, 1, 1}};
      static const int PRIE[9][2] = {{0, 1}, {1, 2}, {2, 0}, {3, 4}, {4, 5}, {5, 3}, {0, 3}, {1, 4}, {2, 5}};
      int shape = kn(k, 0) & 3, nv, ne;
      const int (*V)[3], (*E)[2];
      if (shape == 1) V = PYRV, E = PYRE, nv = 5, ne = 8;
      else if (shape == 2) V = DIAV, E = DIAE, nv = 6, ne = 12;
      else if (shape == 3) V = PRIV, E = PRIE, nv = 6, ne = 9;
      else V = CUBEV, E = CUBEE, nv = 8, ne = 12;
      int vx[8], vy[8], vz[8];
      for (int v = 0; v < nv; ++v) {
        int x = V[v][0] * size, y = V[v][1] * size, z = V[v][2] * size;
        if (shape == 2) x = x * 3 / 2, y = y * 3 / 2, z = z * 3 / 2;
        int x1 = (x * ca - z * sa) / 127, z1 = (x * sa + z * ca) / 127;   // about y
        int y1 = (y * cb - z1 * sb) / 127, z2 = (y * sb + z1 * cb) / 127; // about x
        int zz = z2 + 300;
        vx[v] = W / 2 + x1 * 256 / zz, vy[v] = H / 2 + y1 * 256 / zz, vz[v] = z2;
      }
      int thick = kn(k, 4) ? clampI(kn(k, 4), 1, 4) : 2;
      for (int j = 0; j < ne; ++j) {
        const int *e = E[j];
        int x0 = vx[e[0]], y0 = vy[e[0]], x1 = vx[e[1]], y1 = vy[e[1]];
        int zmid = (vz[e[0]] + vz[e[1]]) / 2;  // -size*1.7 .. +: near is negative
        int col = 15 - (zmid + 2 * size) * 10 / (4 * size);
        col = col < 3 ? 3 : col > 15 ? 15 : col;
        int dx = iabs(x1 - x0), dy = -iabs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy;
        for (int guard = 0; guard < 2000; ++guard) {  // an integer line walk, two pixels thick (its LINE)
          for (int q = 0; q < thick; ++q)
            for (int r = 0; r < (thick > 2 ? thick - 1 : 1); ++r)
              if (x0 + q >= 0 && x0 + q < W && y0 + r >= 0 && y0 + r < H) f.px[size_t((y0 + r) * W + x0 + q)] = uint8_t(col);
          if (x0 == x1 && y0 == y1) break;
          int e2 = 2 * err;
          if (e2 >= dy) err += dy, x0 += sx;
          if (e2 <= dx) err += dx, y0 += sy;
        }
      }
      break;
    }
    case Gen::GRID: case Gen::SWOOP: case Gen::GLOBE: case Gen::FLARE: case Gen::LASER:  // the line art (Type.cpp)
      lineArt(g, seed, speed, t, f, note, k);
      break;
    case Gen::WORDS:  // (the channel's text: words(); with none, nothing)
    case Gen::CLIP:   // (the chip's clip memory: Chip::drawChannel)
    case Gen::USER:   // (the channel's program, 43.20: Chip::drawChannel; with none, nothing)
      f.px.fill(0);
      f.pal.fill(0);
      break;
  }
}

// ---- the chip's letters ------------------------------------------------------------------------------------------
namespace {
struct Glyph { char c; uint8_t rows[7]; };
const Glyph FONT[] = {
  {'A', {0x0E, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11}}, {'B', {0x1E, 0x11, 0x11, 0x1E, 0x11, 0x11, 0x1E}},
  {'C', {0x0E, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0E}}, {'D', {0x1C, 0x12, 0x11, 0x11, 0x11, 0x12, 0x1C}},
  {'E', {0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x1F}}, {'F', {0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x10}},
  {'G', {0x0E, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0F}}, {'H', {0x11, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11}},
  {'I', {0x0E, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0E}}, {'J', {0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0C}},
  {'K', {0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11}}, {'L', {0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1F}},
  {'M', {0x11, 0x1B, 0x15, 0x15, 0x11, 0x11, 0x11}}, {'N', {0x11, 0x11, 0x19, 0x15, 0x13, 0x11, 0x11}},
  {'O', {0x0E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E}}, {'P', {0x1E, 0x11, 0x11, 0x1E, 0x10, 0x10, 0x10}},
  {'Q', {0x0E, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0D}}, {'R', {0x1E, 0x11, 0x11, 0x1E, 0x14, 0x12, 0x11}},
  {'S', {0x0F, 0x10, 0x10, 0x0E, 0x01, 0x01, 0x1E}}, {'T', {0x1F, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04}},
  {'U', {0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E}}, {'V', {0x11, 0x11, 0x11, 0x11, 0x11, 0x0A, 0x04}},
  {'W', {0x11, 0x11, 0x11, 0x15, 0x15, 0x15, 0x0A}}, {'X', {0x11, 0x11, 0x0A, 0x04, 0x0A, 0x11, 0x11}},
  {'Y', {0x11, 0x11, 0x11, 0x0A, 0x04, 0x04, 0x04}}, {'Z', {0x1F, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1F}},
  {'0', {0x0E, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0E}}, {'1', {0x04, 0x0C, 0x04, 0x04, 0x04, 0x04, 0x0E}},
  {'2', {0x0E, 0x11, 0x01, 0x02, 0x04, 0x08, 0x1F}}, {'3', {0x1F, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0E}},
  {'4', {0x02, 0x06, 0x0A, 0x12, 0x1F, 0x02, 0x02}}, {'5', {0x1F, 0x10, 0x1E, 0x01, 0x01, 0x11, 0x0E}},
  {'6', {0x06, 0x08, 0x10, 0x1E, 0x11, 0x11, 0x0E}}, {'7', {0x1F, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08}},
  {'8', {0x0E, 0x11, 0x11, 0x0E, 0x11, 0x11, 0x0E}}, {'9', {0x0E, 0x11, 0x11, 0x0F, 0x01, 0x02, 0x0C}},
  {'.', {0x00, 0x00, 0x00, 0x00, 0x00, 0x0C, 0x0C}}, {',', {0x00, 0x00, 0x00, 0x00, 0x0C, 0x04, 0x08}},
  {'!', {0x04, 0x04, 0x04, 0x04, 0x04, 0x00, 0x04}}, {'?', {0x0E, 0x11, 0x01, 0x02, 0x04, 0x00, 0x04}},
  {'\'', {0x0C, 0x04, 0x08, 0x00, 0x00, 0x00, 0x00}}, {'-', {0x00, 0x00, 0x00, 0x1F, 0x00, 0x00, 0x00}},
  {':', {0x00, 0x0C, 0x0C, 0x00, 0x0C, 0x0C, 0x00}}, {'/', {0x00, 0x01, 0x02, 0x04, 0x08, 0x10, 0x00}},
  {'&', {0x0C, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0D}}, {'(', {0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02}},
  {')', {0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08}}, {'"', {0x0A, 0x0A, 0x0A, 0x00, 0x00, 0x00, 0x00}},
};
}  // namespace

uint8_t glyphRow(char c, int row) {
  if (row < 0 || row > 6) return 0;
  if (c >= 'a' && c <= 'z') c = char(c - 'a' + 'A');
  for (const Glyph &g : FONT)
    if (g.c == c) return g.rows[row];
  return 0;
}

// (WORDS is drawn in Type.cpp: the type ROM and its looks, 43.10)

// ---- the envelope -------------------------------------------------------------------------------------------------
void Envelope::noteOn(int vel) {
  if (vel < 1) vel = 1;
  if (vel > 127) vel = 127;
  peak_ = (vel * 255 / 127) << 8;
  from_ = level_;  // a note in the release rises from where it is
  stage_ = ATTACK, n_ = 0;
}
void Envelope::noteOff() {
  if (stage_ != IDLE) stage_ = RELEASE, n_ = 0, from_ = level_;
}
void Envelope::tick(const Adsr &p) {
  int sus = p.s * peak_ / 255;
  switch (stage_) {
    case IDLE: level_ = 0; break;
    case ATTACK:
      ++n_;
      level_ = p.a <= n_ ? peak_ : from_ + (peak_ - from_) * n_ / p.a;
      if (n_ >= p.a) stage_ = DECAY, n_ = 0;
      break;
    case DECAY:
      ++n_;
      level_ = p.d <= n_ ? sus : peak_ - (peak_ - sus) * n_ / p.d;
      if (n_ >= p.d) stage_ = SUSTAIN;
      break;
    case SUSTAIN: level_ = sus; break;
    case RELEASE:
      ++n_;
      level_ = p.r <= n_ ? 0 : from_ * (p.r - n_) / p.r;
      if (n_ >= p.r) stage_ = IDLE;
      break;
  }
}

// ---- the budget ---------------------------------------------------------------------------------------------------
int genCost(Gen g) {
  switch (g) {
    case Gen::BARS: return 1;
    case Gen::PLASMA: return 3;
    case Gen::CYCLE: return 0;
    case Gen::TUNNEL: return 3;
    case Gen::STARS: return 1;
    case Gen::NOISE: return 1;
    case Gen::CUBE: return 1;
    case Gen::WORDS: return 2;
    case Gen::CLIP: return 1;
    case Gen::GRID: return 2;
    case Gen::SWOOP: return 2;
    case Gen::GLOBE: return 2;
    case Gen::FLARE: return 3;
    case Gen::LASER: return 2;
    case Gen::USER: return 0;  // (its program's own price: Chip::frameCost)
  }
  return 1;
}
int blendCost(Blend b) { return b == Blend::MULTIPLY ? 2 : 1; }

namespace {
// a quotient floored, as JavaScript's Math.floor(a / b) (C++ truncates toward 0: one less when the signs differ and
// there is a remainder); b never 0
int64_t fdiv(int64_t a, int64_t b) { int64_t q = a / b; return (a % b != 0 && ((a < 0) != (b < 0))) ? q - 1 : q; }
}  // namespace

// ---- colour cycling (43.18) -----------------------------------------------------------------------------------------
void cyclePalette(std::array<Rgb12, 256> &pal, const std::vector<Cycle> &cycles, int t, int fps, int tempo) {
  const size_t m = std::min(cycles.size(), size_t(CYCLES));
  for (size_t k = 0; k < m; ++k) {
    const Cycle &c = cycles[k];
    if (!c.live()) continue;
    const int a = std::max(0, std::min(255, std::min(c.lo, c.hi))), b = std::max(0, std::min(255, std::max(c.lo, c.hi))), n = b - a + 1;
    if (n < 2) continue;
    // the steps since the chip began: seconds x rate (t / fps), or beats x rate (t x tempo / (6000 fps): tempo in
    // hundredths of a beat a minute)
    const int64_t steps = c.beat ? fdiv(int64_t(t) * tempo * c.rate, int64_t(6000) * (fps > 0 ? fps : 30)) : fdiv(int64_t(t) * c.rate, fps > 0 ? fps : 30);
    const int s = int(((steps % n) + n) % n);
    if (!s) continue;
    Rgb12 was[256];
    std::copy(pal.begin() + a, pal.begin() + b + 1, was);
    for (int i = 0; i < n; ++i) pal[size_t(a + i)] = was[c.rev ? (i + s) % n : (i - s + n) % n];
  }
}
uint32_t cycleCost(const std::vector<Cycle> &cycles) {
  uint32_t cost = 0;
  for (size_t k = 0; k < cycles.size() && k < size_t(CYCLES); ++k) {
    const Cycle &c = cycles[k];
    const int a = std::max(0, std::min(255, std::min(c.lo, c.hi))), b = std::max(0, std::min(255, std::max(c.lo, c.hi)));
    if (c.live() && b > a) cost += 2 * uint32_t(b - a + 1);
  }
  return cost;
}

// ---- the DVE (43.19): ui/os/app/dve.js, integer for integer ---------------------------------------------------------
namespace {
// a quarter of a sine wave, Q12: round(4096 sin(k/1024 of a turn)), k 0..256 (dve.js's SIN, written out the same)
const int DVE_SIN[257] = {
    0, 25, 50, 75, 101, 126, 151, 176, 201, 226, 251, 276, 301, 326, 351, 376, 401, 426, 451, 476, 501, 526, 551,
    576, 601, 626, 651, 675, 700, 725, 750, 774, 799, 824, 848, 873, 897, 922, 946, 971, 995, 1020, 1044, 1068, 1092,
    1117, 1141, 1165, 1189, 1213, 1237, 1261, 1285, 1309, 1332, 1356, 1380, 1404, 1427, 1451, 1474, 1498, 1521, 1544,
    1567, 1591, 1614, 1637, 1660, 1683, 1706, 1729, 1751, 1774, 1797, 1819, 1842, 1864, 1886, 1909, 1931, 1953, 1975,
    1997, 2019, 2041, 2062, 2084, 2106, 2127, 2149, 2170, 2191, 2213, 2234, 2255, 2276, 2296, 2317, 2338, 2359, 2379,
    2399, 2420, 2440, 2460, 2480, 2500, 2520, 2540, 2559, 2579, 2598, 2618, 2637, 2656, 2675, 2694, 2713, 2732, 2751,
    2769, 2788, 2806, 2824, 2843, 2861, 2878, 2896, 2914, 2932, 2949, 2967, 2984, 3001, 3018, 3035, 3052, 3068, 3085,
    3102, 3118, 3134, 3150, 3166, 3182, 3198, 3214, 3229, 3244, 3260, 3275, 3290, 3305, 3320, 3334, 3349, 3363, 3378,
    3392, 3406, 3420, 3433, 3447, 3461, 3474, 3487, 3500, 3513, 3526, 3539, 3551, 3564, 3576, 3588, 3600, 3612, 3624,
    3636, 3647, 3659, 3670, 3681, 3692, 3703, 3713, 3724, 3734, 3745, 3755, 3765, 3775, 3784, 3794, 3803, 3812, 3822,
    3831, 3839, 3848, 3857, 3865, 3873, 3881, 3889, 3897, 3905, 3912, 3920, 3927, 3934, 3941, 3948, 3954, 3961, 3967,
    3973, 3979, 3985, 3991, 3996, 4002, 4007, 4012, 4017, 4022, 4027, 4031, 4036, 4040, 4044, 4048, 4052, 4055, 4059,
    4062, 4065, 4068, 4071, 4074, 4076, 4079, 4081, 4083, 4085, 4087, 4088, 4090, 4091, 4092, 4093, 4094, 4095, 4095,
    4096, 4096, 4096};
constexpr int64_t DQ = 4096;
// a Q12 product, rounded: dve.js's (a * b + 2048) >> 12, the shift a floor
int64_t qmul(int64_t a, int64_t b) { return fdiv(a * b + 2048, DQ); }
int clampI2(int v, int lo, int hi) { return v < lo ? lo : v > hi ? hi : v; }
}  // namespace

int dveSin(int a) {
  a = ((a % 1024) + 1024) % 1024;
  const int q = a >> 8, i = a & 255;
  return q == 0 ? DVE_SIN[i] : q == 1 ? DVE_SIN[256 - i] : q == 2 ? -DVE_SIN[i] : -DVE_SIN[256 - i];
}

bool Dve::at(int u, int v, int &i, int &j) const {
  const int64_t du = 2 * (u - cx) + 1, dv = 2 * (v - cy) + 1, e2 = 2 * int64_t(e);
  const int64_t N = n[0] * du + n[1] * dv + n[2] * e2;
  if (!N || (N > 0) != (K > 0)) return false;  // (the plane behind the eye along this ray)
  // (P N + K S) / (Q N) across and down the plane, then 256 / zoom of that across and down the frame, from its handle
  const int64_t den = DQ * N * zoom, S1 = c1[0] * du + c1[1] * dv + c1[2] * e2, S2 = c2[0] * du + c2[1] * dv + c2[2] * e2;
  const int64_t fi = fdiv(256 * (P1 * N + K * S1) + ox * den, den), fj = fdiv(256 * (P2 * N + K * S2) + oy * den, den);
  if (fi < 0 || fj < 0 || fi >= W || fj >= H) return false;
  i = int(fi), j = int(fj);
  return true;
}

Dve dveOf(const Channel &c) {
  Dve d;
  if (!((c.rotX | c.rotY | c.rotZ) & 1023)) return d;  // (facing the eye on the picture's plane: the flat path)
  d.on = true;
  // the frame's axes, Q12: spun about Z (in its own plane) first, then tilted about X, then turned about Y: R = Ry Rx Rz
  const int ax = c.rotX & 1023, ay = c.rotY & 1023, az = c.rotZ & 1023;  // (a turn is 1024: the sines' own period)
  const int64_t sx = dveSin(ax), cx = dveSin(ax + 256), sy = dveSin(ay), cy = dveSin(ay + 256), sz = dveSin(az), cz = dveSin(az + 256);
  const int64_t sxsz = qmul(sx, sz), sxcz = qmul(sx, cz);
  d.c1[0] = qmul(cy, cz) + qmul(sy, sxsz), d.c1[1] = qmul(cx, sz), d.c1[2] = -qmul(sy, cz) + qmul(cy, sxsz);
  d.c2[0] = -qmul(cy, sz) + qmul(sy, sxcz), d.c2[1] = qmul(cx, cz), d.c2[2] = qmul(sy, sz) + qmul(cy, sxcz);
  d.n[0] = qmul(sy, cx), d.n[1] = -sx, d.n[2] = qmul(cy, cx);
  // the view: the eye EYE pixels in front of the picture's middle; the frame's handle at its centre, posed there moved
  // by (x, y), z 0
  d.e = clampI2(c.eye, 32, 1024), d.cx = W >> 1, d.cy = H >> 1, d.ox = W >> 1, d.oy = H >> 1, d.zoom = c.zoom < 1 ? 1 : c.zoom;
  const int64_t tx = clampI2(c.x, -2048, 2048), ty = clampI2(c.y, -2048, 2048), tz = 0, ez = tz + d.e;
  d.P1 = -(d.c1[0] * tx + d.c1[1] * ty + d.c1[2] * ez), d.P2 = -(d.c2[0] * tx + d.c2[1] * ty + d.c2[2] * ez);
  d.K = d.n[0] * tx + d.n[1] * ty + d.n[2] * ez;
  if (!d.K) return d;  // (edge on, through the eye: nothing; the box empty)
  // the box: the frame's corners projected, a pixel wider; all of the picture when a corner is at or behind the eye
  int x0 = W, x1 = -1, y0 = H, y1 = -1;
  const int64_t corners[4][2] = {{-d.ox, -d.oy}, {W - d.ox, -d.oy}, {-d.ox, H - d.oy}, {W - d.ox, H - d.oy}};
  for (const auto &k : corners) {
    const int64_t s = k[0], t = k[1];
    const int64_t xq = (d.c1[0] * s + d.c2[0] * t) * d.zoom + tx * DQ * 256, yq = (d.c1[1] * s + d.c2[1] * t) * d.zoom + ty * DQ * 256;
    const int64_t zq = (d.c1[2] * s + d.c2[2] * t) * d.zoom + ez * DQ * 256;
    if (zq < DQ * 256) { x0 = 0, y0 = 0, x1 = W - 1, y1 = H - 1; break; }
    const int px = d.cx + int(fdiv(d.e * xq, zq)), py = d.cy + int(fdiv(d.e * yq, zq));
    x0 = std::min(x0, px - 1), x1 = std::max(x1, px + 1), y0 = std::min(y0, py - 1), y1 = std::max(y1, py + 1);
  }
  d.x0 = std::max(0, x0), d.y0 = std::max(0, y0), d.x1 = std::min(W - 1, x1), d.y1 = std::min(H - 1, y1);
  return d;
}

namespace {
// The screen pixels a channel covers: its frame placed at (x, y), W x H scaled by zoom/256, clipped to the screen.
// Where a screen column (or row) reads the channel's frame: zoom about the frame's centre, the centre moved by (x, y).
// -1 where the frame does not reach. One function for the drawing and the counting, so they cannot disagree.
int64_t floorDiv(int64_t a, int64_t b) { return a >= 0 ? a / b : -((-a + b - 1) / b); }
int frameCoord(int screen, int size, int offset, int zoom) {
  int64_t f = floorDiv(int64_t(screen - size / 2 - offset) * 256, zoom) + size / 2;
  return f < 0 || f >= size ? -1 : int(f);
}
int zoomOf(const Channel &c) { return c.zoom < 1 ? 1 : c.zoom; }
// The screen pixels a channel covers.
uint32_t covered(const Channel &c) {
  uint32_t cols = 0, rows = 0;
  for (int sx = 0; sx < W; ++sx) cols += frameCoord(sx, W, c.x, zoomOf(c)) >= 0;
  for (int sy = 0; sy < H; ++sy) rows += frameCoord(sy, H, c.y, zoomOf(c)) >= 0;
  return cols * rows;
}
// The wipe (43.8): one there (the ROM's, or the channel's own program)
bool wiped(const Channel &c) { return (c.wipe >= 0 && c.wipe < wipeCount()) || (c.wipe == WIPE_USER && c.pixWipe); }
// Wiped all the way out (a WIPE OUT done, a CUT OUT, before a WIPE IN): nothing of it shows, so it is not drawn
bool hidden(const Channel &c) { return wiped(c) && c.wipePos <= 0; }
// The cells (43.35): whether the mixer reads them (a border along a wipe's edge is drawn wherever the edge is, so not then)
constexpr int CELL = 8;
bool byCells(const Channel &c) {
  const bool border = c.wipeBorder > 0 && c.wipePos > 0 && c.wipePos < 256 && wiped(c);
  return !border && c.cells.size() == size_t((W / CELL) * H);
}
// The screen pixels the mixer reads: those covered whose frame cell is set. One function for the drawing's rule and
// the counting, as frameCoord is.
uint32_t mixed(const Channel &c) {
  if (!byCells(c)) return covered(c);
  const int z = zoomOf(c);
  std::array<int16_t, MAX_W> col;
  for (int sx = 0; sx < W; ++sx) col[size_t(sx)] = int16_t(frameCoord(sx, W, c.x, z));
  uint32_t n = 0;
  for (int sy = 0; sy < H; ++sy) {
    const int fy = frameCoord(sy, H, c.y, z);
    if (fy < 0) continue;
    const uint8_t *row = &c.cells[size_t(fy * (W / CELL))];
    for (int sx = 0; sx < W; ++sx) n += col[size_t(sx)] >= 0 && row[col[size_t(sx)] / CELL];
  }
  return n;
}
}  // namespace

Chip::Chip(int fps) : fps_(fps == 25 ? 25 : 30) {}

bool Chip::audible(int i) const {
  bool anySolo = false;
  for (auto &c : ch) anySolo |= c.solo;
  const Channel &c = ch[size_t(i)];
  if (c.mute || (anySolo && !c.solo)) return false;
  return c.opacity() > 0;
}

uint32_t Chip::frameCost(std::array<uint32_t, CHANNELS> *layers) const {
  if (layers) layers->fill(0);
  uint32_t cost = 0;
  auto charge = [&](const Channel &c) {
    // the wipe's cycle while it runs (done, at 256, it is the whole frame, as no wipe)
    const bool wiping = !c.join && wiped(c) && c.wipePos < 256;
    int perPixel = genCost(c.gen) + blendCost(c.blend) + (wiping ? 1 + (c.wipeSoft > 0 || c.wipeBorder > 0 ? 1 : 0) : 0) +
                  (c.gen == Gen::WORDS && (c.look == 1 || c.look == 2) ? 2 : 0);  // AIRBRUSH and NEON blur
    // its programs (43.20) run on every pixel it covers, whatever they draw
    const int prog = (c.gen == Gen::USER && c.pixGen ? pixCost(*c.pixGen) : 0) + (c.pixFx ? pixCost(*c.pixFx) : 0);
    // turned (43.19): every pixel of the DVE's box is traced, whether the frame lands there or not (its zoom is the
    // DVE's own, in the trace); flat: the pixels covered by its programs, the pixels of its set cells by the rest, a
    // zoom a cycle more
    const Dve dv = dveOf(c);
    if (dv.on) cost += dv.box() * uint32_t(perPixel + prog + DVE_COST);
    else cost += covered(c) * uint32_t(prog) + mixed(c) * uint32_t(perPixel + (c.zoom != 256 ? 1 : 0));  // palettes load in the vertical blank: free
    if (c.gen == Gen::CLIP) {  // a clip's colour cycling (43.18): its ranges turned each frame
      const Clip &k = clips[size_t(c.clip & (CLIP_SLOTS - 1))];
      if (!k.frames.empty()) cost += cycleCost(k.cycle);
    }
    if (c.clock.mirrors(c.mirror)) cost += PIXELS;
    if (c.hueStep) cost += 255;
  };
  for (int i = 0; i < CHANNELS; ++i) {
    if (!audible(i)) continue;
    const uint32_t start = cost;
    const auto &c = ch[size_t(i)];
    if (c.join) {
      // Both inputs use their own cell maps. One full pass compares
      // the pictures and only differing pixels need a mix or wipe.
      charge(outgoing[size_t(i)]);
      cost += PIXELS + c.splicePixels * (c.join == 2 && (c.wipeSoft || c.wipeBorder) ? 2 : 1);
    } else if (hidden(c)) continue;
    charge(c);
    if (layers) (*layers)[size_t(i)] = cost - start;
  }
  // MOTION and SOLID (43.33): each scene on the air, once however many channels play it, as it cost to draw
  for (int k = 0; k < CLIP_SLOTS; ++k) {
    const int owner = sceneOwner(k);
    if (owner < 0) continue;
    const auto draw = sceneLast_[size_t(k)].cost;
    cost += draw;
    if (layers) (*layers)[size_t(owner)] += draw;
  }
  // the master: a cycle a pixel for each of TRAILS and FRAME ECHO, half for the scanlines, the title's band of lines
  if (master.previewFrame < 0 && master.trails > 0) cost += PIXELS;
  if (master.previewFrame < 0 && master.echo > 0 && !isWide()) cost += PIXELS;  // (WIDE: no STUTTER, its buffer the picture's)
  if (master.scan > 0) cost += PIXELS / 2;
  cost += uint32_t(PIXELS) * aaCost(master.aa) / 2;  // ANTIALIAS (43.36)
  if (title.on()) cost += 2 * 20 * W;
  if (!title.bars.empty()) cost += 2 * 36 * W;  // the pitch bars' band
  if (crawl.on()) cost += 2 * (Crawl::y1() - Crawl::y0()) * W;  // the crawl's band
  return cost;
}

// Count passes from the entrance, even on a seek. A short source can wrap
// many times inside one window (including a still with a single cel).
int64_t ClipClock::pass() const {
  return age < 0 || hold || !window() ? 0 : int64_t(age) * rate / (100 * step * window());
}

int64_t ClipClock::at(int64_t period, bool stop, int scale) const {
  // Free cels use a rational period. Include half an input tick to recover
  // exact page boundaries rounded down when the host supplied Q16 age.
  const int64_t unit = step * scale;
  const bool varying = stride || alternate || flip;
  const int64_t span = varying && !hold ? window() * unit :
      repeat ? std::min(period, repeat * unit) : period;
  const int64_t elapsed = (int64_t(age) * scale + (varying ? 0 : scale / 2)) * rate / 100;
  const bool once = hold || (stop && !window());
  const int64_t phase = once ? std::min(elapsed, span - 1) : elapsed % span;
  const int64_t lap = varying ? pass() : 0;
  const bool backwards = reverse != (alternate && (lap & 1));
  const int64_t source = (offset + stride * lap) * unit + (backwards ? span - 1 - phase : phase);
  if (once) return std::min(source, period - 1);
  const int64_t wrapped = source % period;
  return wrapped < 0 ? wrapped + period : wrapped;
}

int Chip::sceneOwner(int slot) const {
  if (!scene[size_t(slot)]) return -1;
  for (int i = 0; i < CHANNELS; ++i) {
    const auto &c = ch[size_t(i)];
    const auto uses = [slot](const Channel &v) { return v.gen == Gen::CLIP && (v.clip & (CLIP_SLOTS - 1)) == slot; };
    if ((uses(c) || (c.join && uses(outgoing[size_t(i)]))) && audible(i)) return i;
  }
  return -1;
}

SceneDraw Chip::drawScene(int slot, int64_t T) {
  const size_t k = size_t(slot & (CLIP_SLOTS - 1));
  auto &f = sceneFrame_[k];
  if (f.size() != size_t(CLIP_PIXELS)) f.assign(size_t(CLIP_PIXELS), 0);
  sceneLast_[k] = scene[k] ? sceneDraw(*scene[k], T, clips, f.data(), slot) : SceneDraw{};
  return sceneLast_[k];
}

bool Chip::tick() {
  for (auto &c : ch) c.envelope.tick(c.env);
  bool drew = false;
  if (debt_ == 0) {  // the chip is free: start (and, in the model, finish) the next frame now, at this frame's time
    for (int k = 0; k < CLIP_SLOTS; ++k)  // (MOTION and SOLID, 43.33: the scenes on the air drawn first, their cost the frame's)
      if (sceneOwner(k) >= 0) {
        int64_t time = sceneTime[size_t(k)];
        auto timed = [k](const Channel &c) { return c.gen == Gen::CLIP && c.clip == k && c.clock.age >= 0; };
        for (size_t i = 0; i < ch.size(); ++i) {
          const auto &c = ch[i];
          if (timed(c)) { time = scenePosition(*scene[size_t(k)], c.clock); break; }
          if (c.join && timed(outgoing[i])) { time = scenePosition(*scene[size_t(k)], outgoing[i].clock); break; }
        }
        drawScene(k, time);
      }
    render(t_, pic_);
    lastCost_ = frameCost(&layerCost);  // (counted as drawn: each channel's cells, 43.35)
    ++drawn_;
    drew = true;
    debt_ = lastCost_;
  }
  debt_ = debt_ > budget() ? debt_ - budget() : 0;  // one frame period of cycles spent on it
  ++t_;
  return drew;
}

void Chip::render(int t, Picture &pic) {
  pic.px.fill(0);
  // channel 1 on top (43.2): 4 over black first, then 3, 2 and 1, each over what is below it
  for (int i = CHANNELS - 1; i >= 0; --i)
    if (audible(i)) {
      if (ch[size_t(i)].join) splice(i, t, pic);
      else drawChannel(i, ch[size_t(i)], t, pic);
    }
  drawMaster(t, pic);
}

const uint8_t *Chip::wipeRamp(int i, const Channel &c) {
  const PixProg *program = c.wipe == WIPE_USER ? c.pixWipe.get() :
                           wipeProgram(c.wipe);
  if (program) {
    auto &rp = ramp_[size_t(i)];
    const int key = c.wipe == WIPE_USER ? (int(program->id & 0x3FFFFFFF) | 0x40000000) : c.wipe;
    if (rampId_[size_t(i)] != key || rp.size() != size_t(PIXELS)) {
      rp.resize(size_t(PIXELS));
      PixCtx x; x.seed = c.seed; x.knob = c.knob.data();
      raster_.begin(*program, x);
      for (int y = 0; y < H; ++y) {
        raster_.row(x, y);
        for (int xx = 0; xx < W; ++xx) { int r = raster_.at(xx); rp[size_t(y * W + xx)] = uint8_t(r < 0 ? 0 : r > 255 ? 255 : r); }
      }
      rampId_[size_t(i)] = key;
    }
    return rp.data();
  }
  return nullptr;
}

// Composite each appearance over exactly the same lower layers. Interpolate
// the results so a key hole, crop or partial fader never doubles the backdrop.
void Chip::splice(int i, int t, Picture &pic) {
  auto &c = ch[size_t(i)];
  auto &old = outgoing[size_t(i)];
  old.envelope = c.envelope;
  old.note = c.note;
  old.notes = c.notes;
  old.clipStart = c.clipStart;
  old.pixFx = c.pixFx;
  // Carry a departing title's entrance animation across the bank switch.
  if (old.gen == Gen::WORDS && old.text == c.textWas) {
    old.textWas = old.text;
    old.textAt = c.textAt;
  }
  std::copy_n(pic.px.begin(), PIXELS, splice_.px.begin());
  drawChannel(i, old, t, splice_);
  drawChannel(i, c, t, pic);
  const auto *ramp = c.join == 2 ? wipeRamp(i, c) : nullptr;
  const int edge = c.wipePos * (256 + c.wipeSoft) / 256;
  c.splicePixels = 0;
  const bool border = ramp && c.wipeBorder && c.wipePos > 0 && c.wipePos < 256;
  for (int p = 0; p < PIXELS; ++p) {
    if (!border && splice_.px[p] == pic.px[p]) continue;
    ++c.splicePixels;
    int amount = c.wipePos;
    if (ramp) {
      const int ahead = edge - (c.wipeRev ? 255 - ramp[p] : ramp[p]);
      if (border && ahead <= 0 && ahead > -c.wipeBorder) {
        pic.px[p] = widen(c.wipeBorderCol);
        continue;
      }
      amount = ahead <= 0 ? 0 : ahead < c.wipeSoft ? 256 * ahead / c.wipeSoft : 256;
    }
    const Rgb15 a = splice_.px[p], b = pic.px[p];
    auto mix = [amount](int x, int y) { return (x * (256 - amount) + y * amount + 128) >> 8; };
    pic.px[p] = rgb15(mix(r15(a), r15(b)), mix(g15(a), g15(b)), mix(b15(a), b15(b)));
  }
}

void Chip::drawChannel(int i, Channel &c, int t, Picture &pic) {
  // Seek procedural sources independently of the running note envelopes.
  // A held frame must neither retrigger nor age a live entrance.
  const bool preview = master.previewFrame >= 0;
  if (preview) t = master.previewFrame;
  if (!preview && c.gen == Gen::WORDS && c.text != c.textWas) c.textWas = c.text, c.textAt = t;  // (ENTRANCE: the frames since the words changed, in the eighth setting)
  if (!c.join && hidden(c)) return;  // wiped all the way out: neither drawn nor mixed (43.35)
  // Procedural sources have no last cel. Reverse and hold use a bar unless
  // the clip sets a window. A speed change alone can run the whole song.
  const int tempo = c.clockTempo ? c.clockTempo : std::max(1, master.tempo);
  const bool local = c.gen != Gen::CLIP && c.clock.age >= 0;
  if (local) {
    ClipClock clock = c.clock;
    if ((clock.reverse || clock.hold) && !clock.window()) clock.repeat = 16;
    // A retreat through zero wraps into the preceding bar.
    const int steps = clock.stride < 0 ? std::max(16, clock.window()) : 1 << 18;
    // Rate is a percentage. Keep the hundredths of a tick until the
    // final frame division so half speed shows each frame exactly twice.
    constexpr int64_t unit = 100 * ClipClock::step;
    const int64_t at = clock.at(steps * unit, false, 100);
    t = int(std::min<int64_t>(1000000, at * 1500 * fps_ / (unit * tempo)));
  }
  const int clipAge = preview || local ? t : t - c.clipStart;
  if (c.gen == Gen::WORDS) {
    Knobs k = c.knob; k[7] = local ? std::min(255, t) : preview ? 255 : std::min(255, std::max(0, t - c.textAt));
    words(c.text, c.seed, c.speed, t, c.frame, c.note, c.font >= DISK_FIRST ? (disk ? c.font : 0) : c.font >= CART_FIRST && !cart ? 0 : c.font, c.look, &k);
  }
  else if (c.gen == Gen::CLIP) {
    const Clip &k = clips[size_t(c.clip & (CLIP_SLOTS - 1))];
    const auto &sf = sceneFrame_[size_t(c.clip & (CLIP_SLOTS - 1))];
    int n = int(k.frames.size());
    if (scene[size_t(c.clip & (CLIP_SLOTS - 1))] && sf.size() == size_t(CLIP_PIXELS)) {  // (a scene drawn into the slot, 43.33: its frame, the clip's palette)
      if (!isWide()) std::copy(sf.begin(), sf.end(), c.frame.px.begin());
      else for (int y = 0; y < H; ++y) { const uint8_t *row = &sf[size_t((y * CLIP_H / H) * CLIP_W)]; for (int x = 0; x < W; ++x) c.frame.px[size_t(y * W + x)] = row[x * CLIP_W / W]; }
      c.frame.pal = k.pal;
      if (!k.cycle.empty()) cyclePalette(c.frame.pal, k.cycle, t, fps_, tempo);
      clipLook(c.frame, t, &c.knob);
    } else if (!n) { c.frame.px.fill(0); c.frame.pal.fill(0); }
    else {
      // From its note's start (a clip is played as a sample): through to B, then A..B again, or back and forth
      int a = c.loopA < 0 ? 0 : c.loopA >= n ? n - 1 : c.loopA, b = c.loopB > 0 && c.loopB <= n ? c.loopB : n;
      if (b <= a) b = a + 1;
      // STEP (its eighth setting, 43.19): TIME (0) plays it by the frame periods since its note; NOTES turns a page a
      // note, a flipbook (through to B, then the loop, as time does); PITCH picks the frame by the note (C3 the first,
      // round the clip's frames)
      const int step = c.knob[7];
      int len = b - a, p = step == 1 ? c.notes : clipAge * c.speed / 64;
      if (p < 0) p = 0;
      int idx;
      if (c.clock.age >= 0) {
        // Beat-locked pages and free-running cels use the same source window.
        const int scale = c.clipBeats ? 1 : 1500 * fps_;
        const int64_t period = c.clipBeats ? c.clipBeats * 4 * ClipClock::step :
            int64_t(n) * tempo * ClipClock::step;
        idx = int(c.clock.at(period, false, scale) * n / period);
      } else if (step == 2) idx = c.note < 0 ? 0 : ((c.note - 48) % n + n) % n;
      else if (step == 0 && c.clipBeats > 0 && c.songStep >= 0) {
        // One complete traversal per musical cycle. Seek directly, even across a dropped frame or a tempo change.
        const int period = c.clipBeats * 4 * 256;
        const int page = (c.songStep % period) * (c.pingpong ? len * 2 : len) / period;
        idx = page < len ? a + page : b - 1 - (page - len);
      }
      else if (p < b) idx = p;
      else {
        int q = (p - b) % (c.pingpong ? 2 * len : len);
        idx = c.pingpong ? (q < len ? b - 1 - q : a + (q - len)) : a + q;
      }
      // Its page (43.16): REVERSE (the frames played backwards, the loop's the same), SCRATCH (a note rocks the clip
      // back and forth, as a hand on a turntable, for half a second)
      if (c.clock.age < 0 && c.knob[5] == 1) idx = (n - 1) - idx;
      if (c.clock.age < 0 && c.knob[6]) {
        int age = clipAge;
        if (age >= 0 && age < 16) idx = ((idx + sin8(age * 24) * c.knob[6] / (127 * 24)) % n + n) % n;
      }
      const auto &src = k.frames[size_t(idx)];
      if (!isWide()) std::copy(src.begin(), src.end(), c.frame.px.begin());
      else for (int y = 0; y < H; ++y) { const uint8_t *row = &src[size_t((y * CLIP_H / H) * CLIP_W)]; for (int x = 0; x < W; ++x) c.frame.px[size_t(y * W + x)] = row[x * CLIP_W / W]; }  // (WIDE: the clip filled to it)
      c.frame.pal = k.pal;
      if (!k.cycle.empty()) cyclePalette(c.frame.pal, k.cycle, t, fps_, tempo);  // (its colour cycling, 43.18)
      clipLook(c.frame, t, &c.knob);
    }
  } else if (c.gen == Gen::STARS && c.knob[5]) {  // (JUMP: the frames since its last note, in the eighth setting)
    Knobs k = c.knob; k[7] = std::min(255, std::max(0, clipAge));
    generate(c.gen, c.seed, c.speed, t, c.frame, c.note, &k);
  } else if (c.gen == Gen::USER) {  // (43.20: its program, a pixel at a time, from the palette it names)
    if (!c.pixGen) { c.frame.px.fill(0); c.frame.pal.fill(0); }
    else {
      userPalette(c.pixGen->pal, c.seed, c.note, c.frame);
      if (c.pixGen->black) c.frame.pal[0] = 0;
      PixCtx x; x.t = t; x.note = c.note; x.speed = c.speed; x.seed = c.seed; x.knob = c.knob.data();
      raster_.begin(*c.pixGen, x);
      for (int y = 0; y < H; ++y) {
        raster_.row(x, y);
        for (int xx = 0; xx < W; ++xx) c.frame.px[size_t(y * W + xx)] = uint8_t(raster_.at(xx) & 255);
      }
    }
  } else generate(c.gen, c.seed, c.speed, t, c.frame, c.note, &c.knob);
  if (c.clock.mirrors(c.mirror)) {
    for (int y = 0; y < H; ++y) {
      auto row = c.frame.px.begin() + y * W;
      std::reverse(row, row + W);
    }
  }
  if (c.hueStep) std::rotate(c.frame.pal.begin() + 1, c.frame.pal.begin() + 1 + c.hueStep, c.frame.pal.end());
  std::array<Rgb15, 256> lut;
  for (int k = 0; k < 256; ++k) lut[size_t(k)] = widen(c.frame.pal[size_t(k)]);
  int op = c.opacity();
  std::array<int16_t, MAX_W> col;
  for (int sx = 0; sx < W; ++sx) col[size_t(sx)] = int16_t(frameCoord(sx, W, c.x, zoomOf(c)));
  // (KEY-OVER keys colour 0 out; the generators drawn on black leave their black out whatever the blend)
  bool keyed = c.blend == Blend::KEY || c.gen == Gen::STARS || c.gen == Gen::CUBE || c.gen == Gen::WORDS ||
               c.gen == Gen::SWOOP || c.gen == Gen::GLOBE || c.gen == Gen::LASER;
  const bool box = c.pixFx && pixBox2(*c.pixFx);
  if (c.pixFx) {
    fxSrc_ = c.frame;
    PixCtx x; x.t = t; x.note = c.note; x.speed = c.speed; x.seed = c.seed; x.knob = c.knob.data(); x.src = &fxSrc_;
    raster_.begin(*c.pixFx, x);
    for (int y = 0; y < H; ++y) {
      raster_.row(x, y);
      for (int xx = 0; xx < W; ++xx) {
        const size_t at = size_t(y * W + xx);
        const uint32_t v = uint32_t(raster_.at(xx));
        if (!box) { c.frame.px[at] = uint8_t(v); continue; }
        // The master filter only needs its scratch picture after mixing.
        // Borrow it for the colour and keep coverage in the channel byte.
        int r = 0, g = 0, b = 0, n = 0;
        for (int shift = 0; shift < 32; shift += 8) {
          const uint8_t index = uint8_t(v >> shift);
          if (keyed && !index) continue;
          const Rgb15 colour = lut[index];
          r += r15(colour); g += g15(colour); b += b15(colour); ++n;
        }
        c.frame.px[at] = uint8_t(n);
        aaSrc_.px[at] = n ? rgb15((r + n / 2) / n, (g + n / 2) / n, (b + n / 2) / n) : 0;
      }
    }
  }
  // its cells (43.35), as the frame was drawn: a cell is set where one of its 8 pixels changes the picture. A pixel
  // that does not: colour 0 keyed out, or black added, screened or differenced (the picture under it as it was)
  {
    const bool blackClear = c.blend == Blend::ADD || c.blend == Blend::SCREEN || c.blend == Blend::DIFFERENCE;
    std::array<uint8_t, 256> shows;
    for (int k = 0; k < 256; ++k) shows[size_t(k)] = !((keyed && k == 0) || (blackClear && lut[size_t(k)] == 0));
    const int cw = W / CELL;
    c.cells.assign(size_t(cw * H), 0);
    for (int y = 0; y < H; ++y)
      for (int x = 0; x < W; ++x) {
        const size_t at = size_t(y * W + x);
        const bool visible = box ? c.frame.px[at] && (!blackClear || aaSrc_.px[at]) : shows[c.frame.px[at]];
        if (visible) c.cells[size_t(y * cw + x / CELL)] = 1;
      }
  }
  const bool cells = byCells(c);
  // the wipe: its ramp (drawn once a pattern), the edge's position scaled so 256 is all of it even with a soft edge
  const uint8_t *ramp = c.join ? nullptr : wipeRamp(i, c);
  int soft = c.wipeSoft < 0 ? 0 : c.wipeSoft > 64 ? 64 : c.wipeSoft, border = c.wipeBorder < 0 ? 0 : c.wipeBorder > 32 ? 32 : c.wipeBorder;
  int edge = c.wipePos * (256 + soft) / 256;
  Rgb15 bcol = widen(c.wipeBorderCol);
  // a picture pixel (sx, sy) from the frame's (fx, fy): the wipe, the key, the blend
  auto put = [&](int sx, int sy, int fx, int fy) {
    int pop = op;
    bool bordered = false;
    if (ramp) {
      int r = ramp[size_t(sy * W + sx)];
      if (c.wipeRev) r = 255 - r;
      int ahead = edge - r;  // > 0: the wipe has passed it
      if (border && c.wipePos > 0 && c.wipePos < 256 && ahead <= 0 && ahead > -border) bordered = true;
      else if (ahead <= 0) return;
      else if (soft && ahead < soft) pop = op * ahead / soft;
    }
    Rgb15 &d = pic.px[size_t(sy * W + sx)];
    if (bordered) { d = bcol; return; }
    uint8_t idx = c.frame.at(fx, fy);
    if (keyed && idx == 0) return;
    if (box) d = blendPixel(c.blend, d, aaSrc_.px[size_t(fy * W + fx)], (pop * idx + 2) / 4);
    else d = blendPixel(c.blend, d, lut[idx], pop);
  };
  // turned (43.19): the DVE's box, each pixel traced back to the frame; flat: the rows and columns zoom gives
  const Dve dv = dveOf(c);
  if (dv.on) {
    for (int sy = dv.y0; sy <= dv.y1; ++sy)
      for (int sx = dv.x0; sx <= dv.x1; ++sx) {
        int fx, fy;
        if (dv.at(sx, sy, fx, fy)) put(sx, sy, fx, fy);
      }
    return;
  }
  for (int sy = 0; sy < H; ++sy) {
    int fy = frameCoord(sy, H, c.y, zoomOf(c));
    if (fy < 0) continue;
    const uint8_t *row = cells ? &c.cells[size_t(fy * (W / CELL))] : nullptr;
    for (int sx = 0; sx < W; ++sx) {
      int fx = col[size_t(sx)];
      if (fx >= 0 && (!row || row[fx / CELL])) put(sx, sy, fx, fy);  // (a cell not set: every pixel of it leaves the picture as it is)
    }
  }
}

void antialias(int level, const Picture &src, Picture &out) {
  if (level <= 0) return;
  const int T = level == 1 ? 24 : 12;
  auto Y = [](Rgb15 c) { return 2 * r15(c) + 4 * g15(c) + b15(c); };  // brightness, 0..217
  for (int y = 0; y < H; ++y) {
    const int yu = y > 0 ? y - 1 : 0, yd = y < H - 1 ? y + 1 : H - 1;
    for (int x = 0; x < W; ++x) {
      const int xl = x > 0 ? x - 1 : 0, xr = x < W - 1 ? x + 1 : W - 1;
      const Rgb15 c = src.px[size_t(y * W + x)], n = src.px[size_t(yu * W + x)], s = src.px[size_t(yd * W + x)],
                  w = src.px[size_t(y * W + xl)], e = src.px[size_t(y * W + xr)];
      const int yc = Y(c), yn = Y(n), ys = Y(s), yw = Y(w), ye = Y(e);
      const int lo = std::min({yc, yn, ys, yw, ye}), hi = std::max({yc, yn, ys, yw, ye});
      if (hi - lo < T) continue;  // no edge: the pixel as it was
      if (level == 1) {
        auto g = [&](int (*f)(Rgb15)) { return (4 * f(c) + f(n) + f(s) + f(w) + f(e) + 4) >> 3; };
        out.px[size_t(y * W + x)] = rgb15(g(r15), g(g15), g(b15));
      } else {
        const Rgb15 nw = src.px[size_t(yu * W + xl)], ne = src.px[size_t(yu * W + xr)], sw = src.px[size_t(yd * W + xl)], se = src.px[size_t(yd * W + xr)];
        auto g = [&](int (*f)(Rgb15)) { return (4 * f(c) + 2 * (f(n) + f(s) + f(w) + f(e)) + f(nw) + f(ne) + f(sw) + f(se) + 8) >> 4; };
        out.px[size_t(y * W + x)] = rgb15(g(r15), g(g15), g(b15));
      }
    }
  }
}

void Chip::drawMaster(int t, Picture &pic) {
  const Master &m = master;
  if (m.previewFrame < 0 && m.trails > 0) {  // what was there stays, fading: the brighter of the new and the old's remains, gun by gun
    for (int i = 0; i < PIXELS; ++i) {
      Rgb15 n = pic.px[size_t(i)], o = prev_.px[size_t(i)];
      auto g = [&](int a, int b) { b = b * m.trails / 256; return a > b ? a : b; };
      pic.px[size_t(i)] = rgb15(g(r15(n), r15(o)), g(g15(n), g15(o)), g(b15(n), b15(o)));
    }
  }
  // Random access has no preceding frame. Leave both live history buffers intact.
  if (m.previewFrame < 0) prev_ = pic;
  if (m.previewFrame < 0 && m.echo > 0 && !isWide()) {  // a frame held every `echo` periods, added back (WIDE: its buffer is the picture's)
    if (t % m.echo == 0) held_ = pic;
    for (int i = 0; i < PIXELS; ++i) {
      Rgb15 n = pic.px[size_t(i)], o = held_.px[size_t(i)];
      auto g = [&](int a, int b) { int v = a + b * m.echoMix / 510; return v > 31 ? 31 : v; };
      pic.px[size_t(i)] = rgb15(g(r15(n), r15(o)), g(g15(n), g15(o)), g(b15(n), b15(o)));
    }
  }
  if (m.aa > 0) { aaSrc_ = pic; antialias(m.aa, aaSrc_, pic); }  // (the channels' edges; the title and the crawl, the chip's own letters, kept sharp)
  if (title.on()) drawTitle(pic);
  if (crawl.on()) crawlDraw(crawl, t, pic);
  if (m.scan > 0)
    for (int y = 1; y < H; y += 2)
      for (int x = 0; x < W; ++x) {
        Rgb15 &d = pic.px[size_t(y * W + x)];
        int k = 255 - m.scan;
        d = rgb15(r15(d) * k / 255, g15(d) * k / 255, b15(d) * k / 255);
      }
  if (m.pulse > 0) {  // PULSE: a soft lift toward white, a quarter at most (the screen swells it on the beat)
    int p = m.pulse > 64 ? 64 : m.pulse;
    for (auto &d : pic.px) d = rgb15(r15(d) + (31 - r15(d)) * p / 256, g15(d) + (31 - g15(d)) * p / 256, b15(d) + (31 - b15(d)) * p / 256);
  }
  if (m.strobe > 0 && t % m.strobe == 0)
    for (auto &d : pic.px) d = rgb15(31 - (31 - r15(d)) / 4, 31 - (31 - g15(d)) / 4, 31 - (31 - b15(d)) / 4);
}

// The title layer: two lines of letters twice their size (12 x 16 a letter, 26 a line), outlined in black; line 1 in
// the sung colour as far as the singing has come (a letter at a time, the one being sung split across), line 2 waiting
// in grey; the countdown's dots over them.
void Chip::drawTitle(Picture &pic) const { titleDraw(title, pic); }

// Notes on a channel: the newest sounding note's pitch is the channel's (a mono synth's last-note priority); releasing
// it returns to the one held before, without a new attack; the envelope releases when the last is let go.
void Chip::noteOn(int i, int pitch, int velocity) {
  Channel &c = ch[size_t(i & 3)];
  pitch = pitch < 0 ? 0 : pitch > 127 ? 127 : pitch;
  auto &h = c.held;
  for (size_t k = 0; k < h.size(); ++k)
    if (h[k] == pitch) h.erase(h.begin() + long(k)), --k;
  if (h.size() == 16) h.erase(h.begin());
  h.push_back(pitch);
  c.note = pitch;
  c.clipStart = t_;
  ++c.notes;
  c.envelope.noteOn(velocity);
}
void Chip::noteOff(int i, int pitch) {
  Channel &c = ch[size_t(i & 3)];
  auto &h = c.held;
  for (size_t k = 0; k < h.size(); ++k)
    if (h[k] == pitch) h.erase(h.begin() + long(k)), --k;
  if (h.empty()) c.envelope.noteOff();
  else c.note = h.back();
}

uint32_t Chip::vramUsed() {
  uint32_t channels = CHANNELS * uint32_t(PIXELS);   // 8 bits a pixel
  uint32_t master = (isWide() ? 1 : 2) * uint32_t(PIXELS);  // TRAILS and FRAME ECHO, 8 bits through the fixed master palette (WIDE: TRAILS only)
  uint32_t title = 640 * 400 / 4 + 80 * 50;          // the interlaced title layer, 2 bits a pixel, a colour cell a letter
  uint32_t palettes = (CHANNELS + 1) * 256 * 2;      // the channels' and the master's
  uint32_t tables = 256 + 256 * 2 + 32 * 1024;       // sine, square roots, the wipe generator's line buffers
  return channels + master + title + palettes + tables;
}

}  // namespace vse88
