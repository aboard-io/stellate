// The VSE-88's type and line art (docs/STELLATE88.md 43.10): the 1988 broadcast workstation's look. The type ROM
// (three outline fonts baked antialiased, tools/bake_vse_fonts.sh, and the chip's own 5x7 letters) drawn at any size
// as a coverage mask, then given a treatment: CHROME (extruded, outlined, a chrome face with its horizon and a bright
// top edge), AIRBRUSH (a soft glow and a soft drop shadow, an airbrushed face with a hot band), NEON (a glowing tube
// round each letter) or SOLID (a flat face, a hard shadow). And the line art: GRID (a floor of lines running to the
// horizon), SWOOP (airbrushed ribbons sweeping across), GLOBE (a wire globe turning) and FLARE (a lens flare).
// Integer only, as the rest of the chip: masks, box blurs and antialiased lines in fixed point.
#include "Vse88.h"

#include <algorithm>
#include <vector>

namespace vse88 {

struct TypeGlyph { int adv16, left, top, w, h; unsigned off; };
struct TypeFont { const char *name; int px, ascent, cap; const TypeGlyph *g; const unsigned char *bytes; };
#include "VseFontData.inc"
#include "VseCartData.inc"  // TYPE CARTRIDGE 1 (43.13): fonts 4..11, drawn the same way
#include "VseDiskData.inc"  // FACES DISK 1 (43.32): fonts 12..19, pixel faces in the same format (tools/make_vse_disk.js)

namespace {
int clampi(int v, int lo, int hi) { return v < lo ? lo : v > hi ? hi : v; }
// a font's outlines: the ROM's three (0..2), the chip's 5x7 (3: none), the cartridge's eight (4..11), the disk's (12..19)
const TypeFont *faceOf(int font) { return font < 3 ? &TYPE_FONTS[font] : font >= DISK_FIRST ? &DISK_FONTS[font - DISK_FIRST] : font >= CART_FIRST ? &CART_FONTS[font - CART_FIRST] : nullptr; }
int iabs(int v) { return v < 0 ? -v : v; }
int c15(int v) { return clampi(v, 0, 15); }
Rgb12 rgb12(int r, int g, int b) { return Rgb12((c15(r) << 8) | (c15(g) << 4) | c15(b)); }
int isqrt(int v) {
  int r = 0;
  for (int b = 1 << 28; b; b >>= 2) {
    if (v >= r + b) v -= r + b, r = (r >> 1) + b;
    else r >>= 1;
  }
  return r;
}
void wheel(int hue, int &r, int &g, int &b) {
  r = c15(8 + sin8(hue + 64) / 16), g = c15(8 + sin8(hue + 149) / 16), b = c15(8 + sin8(hue + 234) / 16);
}
// a colour mixed towards another, k of 256
Rgb12 mix(int r0, int g0, int b0, int r1, int g1, int b1, int k) {
  return rgb12(r0 + (r1 - r0) * k / 256, g0 + (g1 - g0) * k / 256, b0 + (b1 - b0) * k / 256);
}
using Mask = std::vector<uint8_t>;

// ---- blurs and filters on a mask ----------------------------------------------------------------------------------
// A box blur of radius r along x then y, twice (near enough a gaussian). In place.
void blur(Mask &m, int r) {
  if (r <= 0) return;
  std::vector<int> line(size_t(W > H ? W : H));
  for (int pass = 0; pass < 2; ++pass) {
    for (int y = 0; y < H; ++y) {
      int sum = 0, n = 2 * r + 1;
      for (int x = -r - 1; x < r; ++x) sum += x >= 0 && x < W ? m[size_t(y * W + x)] : 0;
      for (int x = 0; x < W; ++x) {
        int in = x + r < W ? m[size_t(y * W + x + r)] : 0, out = x - r - 1 >= 0 ? m[size_t(y * W + x - r - 1)] : 0;
        sum += in - out;
        line[size_t(x)] = sum / n;
      }
      for (int x = 0; x < W; ++x) m[size_t(y * W + x)] = uint8_t(line[size_t(x)]);
    }
    for (int x = 0; x < W; ++x) {
      int sum = 0, n = 2 * r + 1;
      for (int y = -r - 1; y < r; ++y) sum += y >= 0 && y < H ? m[size_t(y * W + x)] : 0;
      for (int y = 0; y < H; ++y) {
        int in = y + r < H ? m[size_t((y + r) * W + x)] : 0, out = y - r - 1 >= 0 ? m[size_t((y - r - 1) * W + x)] : 0;
        sum += in - out;
        line[size_t(y)] = sum / n;
      }
      for (int y = 0; y < H; ++y) m[size_t(y * W + x)] = uint8_t(line[size_t(y)]);
    }
  }
}
// The most (grow) or least (shrink) within r, as a square.
void spread(Mask &m, int r, bool grow) {
  Mask t(m.size());
  for (int y = 0; y < H; ++y)
    for (int x = 0; x < W; ++x) {
      int v = grow ? 0 : 255;
      for (int k = -r; k <= r; ++k) { int xx = x + k; int s = xx >= 0 && xx < W ? m[size_t(y * W + xx)] : 0; v = grow ? std::max(v, s) : std::min(v, s); }
      t[size_t(y * W + x)] = uint8_t(v);
    }
  for (int y = 0; y < H; ++y)
    for (int x = 0; x < W; ++x) {
      int v = grow ? 0 : 255;
      for (int k = -r; k <= r; ++k) { int yy = y + k; int s = yy >= 0 && yy < H ? t[size_t(yy * W + x)] : 0; v = grow ? std::max(v, s) : std::min(v, s); }
      m[size_t(y * W + x)] = uint8_t(v);
    }
}
uint8_t at(const Mask &m, int x, int y) { return x >= 0 && x < W && y >= 0 && y < H ? m[size_t(y * W + x)] : 0; }
// an antialiased line (Wu's): the most of what is there and the line's coverage times `level`
void line(Mask &m, int x0, int y0, int x1, int y1, int level) {  // ends in 1/16 px
  auto plot = [&](int x, int y, int c) { if (x >= 0 && x < W && y >= 0 && y < H) { uint8_t &d = m[size_t(y * W + x)]; int v = c * level / 256; if (v > d) d = uint8_t(v); } };
  bool steep = iabs(y1 - y0) > iabs(x1 - x0);
  if (steep) std::swap(x0, y0), std::swap(x1, y1);
  if (x0 > x1) std::swap(x0, x1), std::swap(y0, y1);
  int dx = x1 - x0, dy = y1 - y0, grad = dx ? dy * 256 / dx : 256;
  int y = y0 * 16 + grad * ((16 - (x0 & 15)) & 15) / 16;  // 1/256 px
  for (int x = (x0 + 15) >> 4; x <= x1 >> 4 && x < 4096; ++x) {
    int yi = y >> 8, f = y & 255;
    if (steep) plot(yi, x, 255 - f), plot(yi + 1, x, f);
    else plot(x, yi, 255 - f), plot(x, yi + 1, f);
    y += grad;
  }
}
// ---- the type: a coverage mask -----------------------------------------------------------------------------------
int coverage(const TypeFont &f, const TypeGlyph &g, int x, int y) {  // 0..255, outside 0
  if (x < 0 || y < 0 || x >= g.w || y >= g.h) return 0;
  unsigned char b = f.bytes[g.off + unsigned(y * ((g.w + 1) / 2) + x / 2)];
  return ((x & 1) ? (b & 15) : (b >> 4)) * 17;
}
// At small sizes a stroke can fall entirely between samples. Integrate the
// glyph over this screen pixel, including clear space outside its bounds.
// Both grids use sixteenths of a screen pixel times the font's cap height.
int areaCoverage(const TypeFont &f, const TypeGlyph &g, int x, int y, int size) {
  const int cell = 16 * size, span = 16 * f.cap;
  int sum = 0;
  for (int j = std::max(0, y) / cell; j < g.h && j * cell < y + span; ++j) {
    const int dy = std::min(y + span, (j + 1) * cell) - std::max(y, j * cell);
    for (int i = std::max(0, x) / cell; i < g.w && i * cell < x + span; ++i) {
      const int dx = std::min(x + span, (i + 1) * cell) - std::max(x, i * cell);
      sum += coverage(f, g, i, j) * dx * dy;
    }
  }
  return (sum + span * span / 2) / (span * span);
}
// The text's width in 1/16 px at size (the cap height in px)
int widthOf(int font, const std::string &s, int size) {
  if (font == 3) return int(s.size()) * 6 * 16 * size / 7;
  const TypeFont &f = *faceOf(font);
  int w = 0;
  for (char ch : s) { int c = ch >= 'a' && ch <= 'z' && font == 1 ? ch - 32 : ch; if (c < 32 || c > 126) c = '?'; w += f.g[c - 32].adv16 * size / f.cap; }
  return w;
}
// Draws one line of text into m: its baseline at y (px), its left at x16 (1/16 px), cap height `size` px. A pixel's
// coverage uses area sampling below half size and bilinear filtering otherwise. bob: each letter's lift.
void text(Mask &m, int font, const std::string &s, int x16, int y, int size, int bobPhase, int bobAmp) {
  int i = 0;
  for (char ch : s) {
    int bob = bobAmp ? sin8(bobPhase + i * 24) * bobAmp / 127 : 0;
    ++i;
    if (font == 3) {  // the chip's own 5x7 letters, nearest
      int cell = size / 7 > 0 ? size / 7 : 1, x0 = x16 >> 4;
      for (int row = 0; row < 7; ++row) {
        uint8_t bits = glyphRow(ch, row);
        for (int col = 0; col < 5; ++col)
          if ((bits >> (4 - col)) & 1)
            for (int yy = 0; yy < cell; ++yy)
              for (int xx = 0; xx < cell; ++xx) {
                int X = x0 + col * cell + xx, Y = y - 7 * cell + row * cell + yy + bob;
                if (X >= 0 && X < W && Y >= 0 && Y < H) m[size_t(Y * W + X)] = 255;
              }
      }
      x16 += 6 * 16 * size / 7;
      continue;
    }
    const TypeFont &f = *faceOf(font);
    int c = ch >= 'a' && ch <= 'z' && font == 1 ? ch - 32 : ch;  // (WIDE has capitals only, as Michroma's lower case is small)
    if (c < 32 || c > 126) c = '?';
    const TypeGlyph &g = f.g[c - 32];
    // dest pixel -> source: scale = cap / size (8.8)
    int sc = f.cap * 256 / (size > 1 ? size : 1);
    int gx0 = (x16 >> 4) + g.left * size / f.cap, gy0 = y + g.top * size / f.cap + bob;
    int gw = g.w * size / f.cap + 2, gh = g.h * size / f.cap + 2;
    for (int yy = -1; yy < gh; ++yy)
      for (int xx = -1; xx < gw; ++xx) {
        int X = gx0 + xx, Y = gy0 + yy;
        if (X < 0 || X >= W || Y < 0 || Y >= H) continue;
        int sx = (xx * 2 + 1) * sc / 2 - 128, sy = (yy * 2 + 1) * sc / 2 - 128;  // 8.8, the source pixel's centre
        int ix = sx >> 8, iy = sy >> 8, fx = sx & 255, fy = sy & 255;
        int v;
        if (sc > 512) {
          const int left = (X * 16 - x16) * f.cap - g.left * size * 16;
          const int top = (Y - y - bob) * f.cap * 16 - g.top * size * 16;
          v = areaCoverage(f, g, left, top, size);
        } else {
          int a = coverage(f, g, ix, iy), b = coverage(f, g, ix + 1, iy), cc = coverage(f, g, ix, iy + 1), d = coverage(f, g, ix + 1, iy + 1);
          v = ((a * (256 - fx) + b * fx) * (256 - fy) + (cc * (256 - fx) + d * fx) * fy) >> 16;
        }
        uint8_t &o = m[size_t(Y * W + X)];
        if (v > o) o = uint8_t(v);
      }
    x16 += g.adv16 * size / f.cap;
  }
}
// a source page's setting (43.15): 0 the generator's own; COLOUR (43.16): 0 own, else one of the wheel's twelve
int kv(const Knobs *k, int i) { return k ? (*k)[size_t(i)] : 0; }
int hueOf(const Knobs *k, int i, int own) { int v = kv(k, i); return v ? ((v - 1) % 12) * 256 / 12 : own; }
}  // namespace

// The text laid out: one line, or two at a '/' ("STELLATE/88"), as big as fits (letters at most `maxSize` high)
// and centred. Returns the cap height used; top: the first line's cap top.
int typeMask(std::vector<uint8_t> &m, int font, const std::string &str, int maxSize, int bobPhase, int bobAmp, int *top) {
  m.assign(size_t(PIXELS), 0);
  std::string a = str, b;
  size_t slash = str.find('/');
  if (slash != std::string::npos) a = str.substr(0, slash), b = str.substr(slash + 1);
  if (a.size() > 24) a.resize(24);
  if (b.size() > 24) b.resize(24);
  if (a.empty() && b.empty()) { if (top) *top = 0; return 0; }
  int lines = b.empty() ? 1 : 2, size = maxSize;
  for (const std::string *s : {&a, &b})
    if (!s->empty()) { int w = widthOf(font, *s, 64); if (w > 0) size = std::min(size, (W - 28) * 16 * 64 / w); }
  size = std::min(size, (H - 40) * 10 / (lines * 16));  // (a line is 1.6 caps)
  size = clampi(size, 7, 120);
  int lead = size * 16 / 10, total = size + (lines - 1) * lead, y0 = (H - total) / 2 + size;
  int row = 0;
  for (const std::string *s : {&a, &b}) {
    if (s->empty()) continue;
    int w = widthOf(font, *s, size);
    text(m, font, *s, (W * 16 - w) / 2, y0 + row * lead, size, bobPhase, bobAmp);
    ++row;
  }
  if (top) *top = y0 - size;
  return size;
}

// One line of type for PAINT's TEXT (43.18): the coverage mask of s in the face at cap height `size` (4..120 px), as
// WORDS draws its letters, into m (W x H): its left 8 px in, its baseline at size * 5 / 4 + 4 (room for an ascender
// above the caps and a descender below). Returns the width it takes, in px, the 8 in front counted.
int typeLine(std::vector<uint8_t> &m, int font, const std::string &s, int size) {
  m.assign(size_t(PIXELS), 0);
  font = clampi(font, 0, FONTS - 1), size = clampi(size, 4, 120);
  text(m, font, s, 8 * 16, size * 5 / 4 + 4, size, 0, 0);
  return 8 + (widthOf(font, s, size) + 15) / 16;
}

// WORDS: the text in a font, with a look (43.10). Index 0 is left black (keyed out); 1..63 what lies under the face
// (depth and outline, glow, shadow); 64..255 the face, 32 rows of its gradient by 6 steps of coverage.
// Its page (43.16): MOTION (0 its bob; STILL, ROLL UP, CRAWL LEFT, ZOOM, SHAKE), SIZE (0: as big as fits), TYPE (the
// letters typed in, this many a second over four; 0 all at once), COLOUR (0 the note's), PLACE (MIDDLE, TOP, BOTTOM).
void words(const std::string &txt0, uint32_t seed, int speed, int t, Frame &f, int note, int font, int look, const Knobs *kb) {
  f.px.fill(0);
  f.pal.fill(0);
  bool pitched = note >= 0;
  int hue = hueOf(kb, 3, pitched ? (note % 12) * 256 / 12 : int((seed * 53) & 255)), r0, g0, b0;
  wheel(hue, r0, g0, b0);
  int tt = t * speed / 16, topY = 0, motion = kv(kb, 0), maxSize = kv(kb, 1) ? clampi(kv(kb, 1) / 2, 7, 120) : 90;
  std::string txt = txt0;
  if (kv(kb, 2)) {  // TYPE: as big as the whole would be, the letters so far; a beat's rest at the end, then again
    Mask whole;
    maxSize = std::max(7, typeMask(whole, clampi(font, 0, FONTS - 1), txt0, maxSize, 0, 0, nullptr));
    int n = int(txt0.size()), shown = (t * kv(kb, 2) / 120) % (n + 12);
    txt = txt0.substr(0, size_t(std::min(n, shown)));
    if (txt.empty() || txt == "/") return;
  }
  Mask m;
  int bob = motion == 0 ? (look == 3 ? 0 : 3) : 0, size = 0;
  if (motion == 4) maxSize = std::max(7, maxSize * (8 + (tt & 255) * 8 / 256) / 16);  // ZOOM: half size to full, again
  // ENTRANCE (43.16): how new words come in, over 10 frames: CUT, POP (from small, a little past, back), SLIDE (in from
  // the right), DROP (from above, a bounce), SPIN (turned edge-on to face you, as a card)
  int ent = kv(kb, 5), age = kb ? kv(kb, 7) : 255, et = age < 10 ? age : 10;
  if (ent == 1 && et < 10) maxSize = std::max(7, maxSize * (et < 7 ? 40 + et * 72 / 7 : 112 - (et - 7) * 4) / 100);
  size = typeMask(m, clampi(font, 0, FONTS - 1), txt, maxSize, tt * 2, bob, &topY);
  if (!size) return;
  int dx = 0, dy = 0;
  if (motion == 2) dy = H - (tt / 2) % (2 * H);                       // ROLL UP: in from the bottom, out at the top
  else if (motion == 3) dx = W - (tt / 2) % (2 * W);                  // CRAWL LEFT
  else if (motion == 5) { uint32_t q = uint32_t(t) * 2654435761u; dx = int(q >> 29) - 4, dy = int((q >> 26) & 7) - 4; }  // SHAKE
  int spinW = 256;  // SPIN: the letters' width, 1/256ths
  if (et < 10) {
    if (ent == 2) dx += (10 - et) * (10 - et) * W / 100;
    else if (ent == 3) dy -= et < 7 ? (7 - et) * (7 - et) * H / 49 : -(et == 8 ? 6 : et == 9 ? 3 : 0);
    else if (ent == 4) spinW = std::max(8, sin8(et * 64 / 10) * 256 / 127);
  }
  if (spinW < 256) {
    Mask sq(size_t(PIXELS), 0);
    for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { int sx = W / 2 + (x - W / 2) * 256 / spinW; if (sx >= 0 && sx < W) sq[size_t(y * W + x)] = m[size_t(y * W + sx)]; }
    m.swap(sq);
  }
  int place = kv(kb, 4);
  if (place) {  // TOP: its top 12 px from the screen's; BOTTOM: its foot 12 px from the bottom (a lower third)
    int y0 = H, y1 = -1;
    for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) if (m[size_t(y * W + x)]) { y0 = std::min(y0, y); y1 = y; break; }
    if (y1 >= 0) dy += place == 1 ? 12 - y0 : (H - 12) - y1;
  }
  if (dx || dy) {
    Mask moved(size_t(PIXELS), 0);
    for (int y = 0; y < H; ++y) {
      int sy = y - dy; if (sy < 0 || sy >= H) continue;
      for (int x = 0; x < W; ++x) { int sx = x - dx; if (sx >= 0 && sx < W) moved[size_t(y * W + x)] = m[size_t(sy * W + sx)]; }
    }
    m.swap(moved); topY += dy;
  }
  Mask under(size_t(PIXELS), 0);
  int faceMix[3] = {0, 0, 0};  // the colour a part-covered face pixel is mixed with (what is under its edge)
  switch (look) {
    default:  // CHROME: extruded back and down, a dark outline; the under ramp is the depth's shades
      for (int k = 1; k <= 63; ++k) f.pal[size_t(k)] = rgb12(r0 * k / 90, g0 * k / 90, b0 * k / 90);
      {
        int depth = clampi(size / 6, 2, 12);
        for (int y = 0; y < H; ++y)
          for (int x = 0; x < W; ++x) {
            int best = 0;
            for (int d = depth; d >= 1; --d) if (at(m, x - d, y - d) > 100) { best = 8 + (depth - d) * 50 / depth; break; }
            under[size_t(y * W + x)] = uint8_t(best);
          }
        Mask o = m;
        spread(o, 1, true);
        for (int i = 0; i < PIXELS; ++i) if (o[size_t(i)] > 100 && !under[size_t(i)]) under[size_t(i)] = 3;
      }
      for (int v = 0; v < 32; ++v) {  // sky (pale, tinted) to the horizon's dark line, then the bright ground
        int rr, gg, bb;
        if (v < 15) { int k = v * 256 / 15; rr = 15 - (15 - r0) * k / 512; gg = 15 - (15 - g0) * k / 512; bb = 15 - (15 - b0) * k / 384; }
        else if (v < 17) rr = r0 / 4, gg = g0 / 4, bb = b0 / 3;
        else { int k = (v - 17) * 256 / 14; rr = r0 / 2 + (15 - r0 / 2) * k / 256; gg = g0 / 2 + (13 - g0 / 2) * k / 256; bb = b0 / 3 + (9 - b0 / 3) * k / 256; }
        for (int c = 1; c <= 6; ++c) f.pal[size_t(64 + v * 6 + c - 1)] = mix(1, 1, 2, rr, gg, bb, c * 256 / 6);
      }
      break;
    case 1:  // AIRBRUSH: a soft glow round it, a soft shadow down and right; the face airbrushed with a hot band
      for (int k = 1; k <= 31; ++k) f.pal[size_t(k)] = rgb12(0, 0, 0 + k / 16);       // shadow: near black
      for (int k = 32; k <= 63; ++k) { int i = (k - 31) * 8; f.pal[size_t(k)] = rgb12(r0 * i / 256, g0 * i / 256, b0 * i / 256); }  // glow
      {
        Mask glow = m, shadow(size_t(PIXELS), 0);
        spread(glow, 2, true);
        blur(glow, clampi(size / 6, 3, 10));
        for (int y = 0; y < H; ++y)
          for (int x = 0; x < W; ++x) shadow[size_t(y * W + x)] = at(m, x - size / 10 - 2, y - size / 8 - 2);
        blur(shadow, 3);
        for (int i = 0; i < PIXELS; ++i) {
          int gl = glow[size_t(i)], sh = shadow[size_t(i)];
          under[size_t(i)] = uint8_t(gl * 3 / 2 > sh ? (gl > 8 ? 32 + clampi(gl * 3 / 2, 0, 255) * 31 / 255 : 0) : (sh > 8 ? 1 + sh * 30 / 255 : 0));
        }
        faceMix[0] = r0 * 3 / 4, faceMix[1] = g0 * 3 / 4, faceMix[2] = b0 * 3 / 4;
      }
      for (int v = 0; v < 32; ++v) {
        int band = 255 - clampi(iabs(v - 9) * 50, 0, 255);  // the hot band, a third of the way down
        int dark = v > 16 ? (v - 16) * 6 : 0;
        int rr = r0 + (15 - r0) * band / 256 - r0 * dark / 256, gg = g0 + (15 - g0) * band / 256 - g0 * dark / 256, bb = b0 + (15 - b0) * band / 256 - b0 * dark / 256;
        if (v < 4) rr += (15 - rr) * (4 - v) / 6, gg += (15 - gg) * (4 - v) / 6, bb += (15 - bb) * (4 - v) / 6;
        for (int c = 1; c <= 6; ++c) f.pal[size_t(64 + v * 6 + c - 1)] = mix(faceMix[0], faceMix[1], faceMix[2], rr, gg, bb, c * 256 / 6);
      }
      break;
    case 2:  // NEON: the letters' edges a glowing tube, white at the core, the colour in the glow
      for (int k = 1; k <= 63; ++k) { int i = k * 4; f.pal[size_t(k)] = rgb12(r0 * i / 256, g0 * i / 256, b0 * i / 256); }
      {
        Mask in = m, outl = m;
        spread(outl, 1, true);
        spread(in, 1, false);
        for (int i = 0; i < PIXELS; ++i) m[size_t(i)] = uint8_t(clampi(outl[size_t(i)] - in[size_t(i)], 0, 255));
        Mask glow = m;
        blur(glow, clampi(size / 8, 3, 8));
        for (int i = 0; i < PIXELS; ++i) under[size_t(i)] = uint8_t(glow[size_t(i)] > 4 ? 1 + clampi(glow[size_t(i)] * 3, 0, 255) * 62 / 255 : 0);
        faceMix[0] = r0, faceMix[1] = g0, faceMix[2] = b0;
      }
      for (int v = 0; v < 32; ++v)
        for (int c = 1; c <= 6; ++c) f.pal[size_t(64 + v * 6 + c - 1)] = mix(faceMix[0], faceMix[1], faceMix[2], 15, 15, 15, c * 256 / 6);
      break;
    case 3:  // SOLID: a flat face, a hard shadow
      for (int k = 1; k <= 63; ++k) f.pal[size_t(k)] = rgb12(1, 1, 2);
      for (int y = 0; y < H; ++y)
        for (int x = 0; x < W; ++x) under[size_t(y * W + x)] = at(m, x - 3, y - 3) > 128 ? 1 : 0;
      for (int v = 0; v < 32; ++v)
        for (int c = 1; c <= 6; ++c) f.pal[size_t(64 + v * 6 + c - 1)] = mix(1, 1, 2, r0 + (15 - r0) * (31 - v) / 96, g0 + (15 - g0) * (31 - v) / 96, b0 + (15 - b0) * (31 - v) / 96, c * 256 / 6);
      break;
  }
  // the face over what is under it; CHROME's top edges lit (the face's top row)
  for (int y = 0; y < H; ++y) {
    int v = clampi((y - topY) * 31 / (size * 16 / 10 > 0 ? size : 1), 0, 31);
    if (look == 0) v = clampi((y - topY) * 31 / (size > 0 ? size : 1), 0, 31);
    for (int x = 0; x < W; ++x) {
      int c = m[size_t(y * W + x)], i = y * W + x;
      if (c > 20) {
        int row = v;
        if (look == 0 && c > 128 && at(m, x, y - 2) < 64 && at(m, x, y - 1) < 200) row = 0;  // the bevel's light
        f.px[size_t(i)] = uint8_t(64 + row * 6 + clampi(c * 6 / 256, 0, 5));
      } else f.px[size_t(i)] = under[size_t(i)];
    }
  }
}

// ---- the line art ---------------------------------------------------------------------------------------------------
// Each one's page (43.16): four settings of its own and COLOUR (the fifth), each 0 its own.
void lineArt(Gen g, uint32_t seed, int speed, int t, Frame &f, int note, const Knobs *kb) {
  f.px.fill(0);
  f.pal.fill(0);
  bool pitched = note >= 0;
  int hue = hueOf(kb, 4, pitched ? (note % 12) * 256 / 12 : int((seed * 71) & 255)), oct = pitched ? note / 12 - 5 : 0;
  int r0, g0, b0;
  wheel(hue, r0, g0, b0);
  int tt = t * speed / 16;
  Mask L(size_t(PIXELS), 0);
  // the glow palette: 1..127 the colour by intensity, 128..255 the core going to white
  auto glowPal = [&]() {
    for (int k = 1; k < 128; ++k) f.pal[size_t(k)] = rgb12(r0 * k / 127, g0 * k / 127, b0 * k / 127);
    for (int k = 128; k < 256; ++k) f.pal[size_t(k)] = mix(r0, g0, b0, 15, 15, 15, (k - 128) * 2);
  };
  auto glowOut = [&](int r, int gain) {  // L the lines; their glow round them
    Mask G = L;
    blur(G, r);
    for (int i = 0; i < PIXELS; ++i) {
      int c = L[size_t(i)], gl = clampi(G[size_t(i)] * gain / 64, 0, 255);
      f.px[size_t(i)] = uint8_t(c > 60 ? 128 + c / 2 : gl > 6 ? 1 + gl * 126 / 255 : 0);
    }
  };
  switch (g) {
    case Gen::GRID: {
      // A floor of lines to the horizon, coming at you; a sky glowing at the horizon over it; a sun if the seed says
      int hz = kv(kb, 3) ? clampi(kv(kb, 3) * H / 256, 30, 150) : H * 9 / 20, rows = kv(kb, 0) ? clampi(kv(kb, 0), 4, 16) : clampi(8 + oct * 2, 4, 16), cols = kv(kb, 1) ? clampi(kv(kb, 1), 5, 24) : clampi(10 + oct * 3, 5, 24);
      bool sun = kv(kb, 2) ? kv(kb, 2) == 1 : (seed & 1);  // SUN: its own (the seed's), ON or OFF
      for (int k = 1; k < 64; ++k) { int i = k * 4; f.pal[size_t(k)] = mix(0, 0, 1, r0 / 2 + 2, g0 / 3, b0 / 2 + 3, i); }     // sky
      for (int k = 64; k < 128; ++k) f.pal[size_t(k)] = rgb12(r0 * (k - 64) / 400, g0 * (k - 64) / 400, b0 * (k - 64) / 300);  // floor
      for (int k = 128; k < 256; ++k) f.pal[size_t(k)] = mix(r0 / 2, g0 / 2, b0 / 2, 15, 15, 15, (k - 128) * 2);              // lines
      for (int y = 0; y < hz; ++y)
        for (int x = 0; x < W; ++x) f.px[size_t(y * W + x)] = uint8_t(1 + y * 62 / hz);
      for (int y = hz; y < H; ++y)
        for (int x = 0; x < W; ++x) f.px[size_t(y * W + x)] = uint8_t(64 + clampi((H - y) * 63 / (H - hz), 0, 63));
      if (sun) {  // the sun: a disc sitting on the horizon, cut by bars thicker towards the bottom
        int R = 46, cx = W / 2, cy = hz;
        for (int y = cy - R; y < cy; ++y)
          for (int x = cx - R; x <= cx + R; ++x) {
            int d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
            int band = (cy - y) % 10, cut = (cy - y) < 30 ? (30 - (cy - y)) / 6 : 0;
            if (d < R * R && band >= cut && y >= 0) f.px[size_t(y * W + x)] = uint8_t(200 + (cy - y) * 50 / R);
          }
      }
      int spacing = 24, phase = (tt / 2) % spacing;  // the rows: z from near to far, one every spacing, coming on
      for (int k = 0; k < rows * 3; ++k) {
        int z = 16 + k * spacing - phase;
        if (z <= 8) continue;
        int y = hz + 2560 / z;
        if (y >= H || y <= hz) continue;
        line(L, 0, y * 16, (W - 1) * 16, y * 16, clampi(255 - k * 160 / (rows * 3), 60, 255));
      }
      for (int j = -cols; j <= cols; ++j)  // the columns, to the vanishing point
        line(L, (W / 2) * 16, hz * 16, (W / 2 + j * 640 / cols) * 16, (H + 40) * 16, 220);
      line(L, 0, hz * 16, (W - 1) * 16, hz * 16, 255);  // the horizon
      Mask G = L;
      blur(G, 2);
      for (int i = 0; i < PIXELS; ++i) {
        int c = std::max<int>(L[size_t(i)], G[size_t(i)] * 2);
        if (c > 30 && i >= hz * W) f.px[size_t(i)] = uint8_t(128 + clampi(c, 0, 255) / 2);
      }
      break;
    }
    case Gen::SWOOP: {
      // Three ribbons sweeping across, airbrushed: bright along their crest, soft to their edges, a hard top line
      int ribbons = kv(kb, 0) ? clampi(kv(kb, 0), 1, 3) : 3;
      for (int r = 0; r < ribbons; ++r) {
        int rr, gg, bb;
        wheel(hue + r * 40, rr, gg, bb);
        for (int k = 0; k < 85; ++k) f.pal[size_t(1 + r * 85 + k)] = k < 60 ? rgb12(rr * k / 60, gg * k / 60, bb * k / 60) : mix(rr, gg, bb, 15, 15, 15, (k - 60) * 10);
      }
      uint32_t s = seed ? seed : 1;
      for (int r = 0; r < ribbons; ++r) {
        s = s * 1103515245u + 12345u;
        int amp = 30 + int(s >> 24) % 40, freq = 1 + int(s >> 16) % 2 + (pitched && oct > 0 ? oct : 0), ph = int(s >> 8) & 255;
        if (kv(kb, 1)) amp = kv(kb, 1) * 80 / 255;
        if (kv(kb, 2)) freq = clampi(kv(kb, 2), 1, 6);
        int cy = H / 4 + r * H / 4, thick0 = kv(kb, 3) ? clampi(kv(kb, 3), 3, 40) + r * 2 : 10 + r * 4;
        for (int x = 0; x < W; ++x) {
          int a = x * 256 * freq / W + ph + tt * (r + 2) / 2;
          int y = cy + sin8(a) * amp / 127, th = thick0 + sin8(a / 2 + 64) * thick0 / 254;
          for (int yy = -th; yy <= th; ++yy) {
            int Y = y + yy;
            if (Y < 0 || Y >= H) continue;
            int across = 256 - iabs(yy) * 256 / (th + 1);        // 256 at the crest, 0 at the edge
            int k = yy == -th ? 84 : clampi(across * across / 256 * 84 / 256 + (yy < 0 ? 10 : 0), 1, 84);  // the top edge's line bright
            uint8_t &d = f.px[size_t(Y * W + x)];
            int dk = d ? (d - 1) % 85 : 0;
            if (k >= dk || !d) d = uint8_t(1 + r * 85 + k);
          }
        }
      }
      break;
    }
    case Gen::GLOBE: {
      // A wire globe turning, tipped towards you: its lines of latitude and longitude, the far side dimmer
      glowPal();
      int R = kv(kb, 0) ? clampi(kv(kb, 0) * 95 / 255, 20, 95) : clampi(70 + oct * 12, 30, 95), cx = W / 2, cy = H / 2, tilt = kv(kb, 1) ? kv(kb, 1) - 128 : 20;
      int latStep = kv(kb, 2) ? clampi(32 - kv(kb, 2) * 24 / 255, 8, 32) : 16, lonStep = kv(kb, 2) ? clampi(42 - kv(kb, 2) * 32 / 255, 10, 42) : 21;
      int ct = sin8(tilt + 64), st = sin8(tilt);
      auto proj = [&](int lat, int lon, int &x, int &y, int &z) {  // angles 0..255; returns 1/16 px
        int cl = sin8(lat + 64), sl = sin8(lat), cn = sin8(lon + 64), sn = sin8(lon);
        int X = R * cl / 127 * sn / 127 * 16, Y = R * sl / 127 * 16, Z = R * cl / 127 * cn / 127 * 16;
        int Y2 = (Y * ct - Z * st) / 127, Z2 = (Y * st + Z * ct) / 127;
        x = cx * 16 + X, y = cy * 16 - Y2, z = Z2;
      };
      int spin = tt;
      for (int la = -(48 / latStep) * latStep; la <= 48; la += latStep)
        for (int k = 0; k < 48; ++k) {
          int x0, y0, z0, x1, y1, z1;
          proj(la, k * 256 / 48 + spin, x0, y0, z0), proj(la, (k + 1) * 256 / 48 + spin, x1, y1, z1);
          line(L, x0, y0, x1, y1, z0 + z1 > 0 ? 255 : 90);
        }
      for (int lo = 0; lo < 256; lo += lonStep)
        for (int k = 0; k < 32; ++k) {
          int x0, y0, z0, x1, y1, z1;
          proj(-64 + k * 128 / 32, lo + spin, x0, y0, z0), proj(-64 + (k + 1) * 128 / 32, lo + spin, x1, y1, z1);
          line(L, x0, y0, x1, y1, z0 + z1 > 0 ? 255 : 90);
        }
      glowOut(3, kv(kb, 3) ? kv(kb, 3) : 96);
      break;
    }
    case Gen::FLARE: {
      // A lens flare: a light moving on a slow figure, its glow, its rays and a long streak across, a halo, and
      // ghosts strung back through the middle of the lens
      for (int k = 1; k < 256; ++k) f.pal[size_t(k)] = k < 128 ? rgb12(r0 * k / 127, g0 * k / 127, b0 * k / 127) : mix(r0, g0, b0, 15, 15, 15, (k - 128) * 2);
      int path = kv(kb, 3) ? kv(kb, 3) : 128;  // PATH: how far it wanders (128 its own)
      int lx = W / 2 + sin8(tt / 2 + int(seed * 17)) * 110 * path / (127 * 128), ly = H / 2 + sin8(tt / 3 + 64 + int(seed * 5)) * 60 * path / (127 * 128);
      int rays = kv(kb, 0) ? clampi(kv(kb, 0), 2, 16) : clampi(6 + oct * 2, 4, 12), streak = kv(kb, 1) ? kv(kb, 1) - 1 : 60;
      bool ghosts = kv(kb, 2) != 2;  // GHOSTS: its own (on), ON, OFF
      std::vector<int> acc(size_t(PIXELS), 0);
      for (int y = 0; y < H; ++y)
        for (int x = 0; x < W; ++x) {
          int dx = x - lx, dy = y - ly, d2 = dx * dx + dy * dy, r = isqrt(d2) + 1;
          int v = 200 * 10 / (r + 10);                                    // the glow
          int ang = 0;
          if (r < 160) {  // the rays: brighter near a ray's line
            int ax = iabs(dx), ay = iabs(dy), oct8 = ax >= ay ? (ax ? 32 * ay / ax : 0) : 64 - 32 * ax / (ay ? ay : 1);
            ang = dx >= 0 ? (dy < 0 ? 64 - oct8 : 64 + oct8) : (dy >= 0 ? 192 - oct8 : 192 + oct8);
            int ph = (ang * rays) & 255, near = 255 - clampi(iabs(ph - 128) * 2, 0, 255);
            v += near * near / 256 * 30 / (r / 4 + 30) / 2;
          }
          v += clampi(160 - iabs(dy) * 40, 0, 160) * streak / (iabs(dx) / 4 + 60);  // the streak
          int halo = iabs(r - 70);
          if (halo < 6) v += (6 - halo) * 10;
          acc[size_t(y * W + x)] = v;
        }
      static const int GHOST[5][2] = {{-60, 10}, {-25, 6}, {35, 14}, {80, 22}, {130, 9}};  // where along the line (percent past the middle), radius
      for (auto &gh : GHOST) {
        if (!ghosts) break;
        int gx = W / 2 + (W / 2 - lx) * gh[0] / 100, gy = H / 2 + (H / 2 - ly) * gh[0] / 100, gr = gh[1];
        for (int y = gy - gr; y <= gy + gr; ++y)
          for (int x = gx - gr; x <= gx + gr; ++x) {
            if (x < 0 || x >= W || y < 0 || y >= H) continue;
            int d = isqrt((x - gx) * (x - gx) + (y - gy) * (y - gy));
            if (d <= gr) acc[size_t(y * W + x)] += d > gr - 2 ? 50 : 22;
          }
      }
      for (int i = 0; i < PIXELS; ++i) f.px[size_t(i)] = uint8_t(clampi(acc[size_t(i)], 0, 255));
      break;
    }
    case Gen::LASER: {
      // A laser show: beams fanned from a point below the screen, sweeping back and forth (each its own phase), a
      // bright spot where each leaves; the beams and their haze glowing. The octave sets how many.
      glowPal();
      int beams = kv(kb, 0) ? clampi(kv(kb, 0), 2, 16) : clampi(6 + oct * 2, 3, 14), ox = W / 2 * 16, oy = (H + 8) * 16, sweep = kv(kb, 1) ? kv(kb, 1) / 4 : 22;
      bool fan2 = kv(kb, 2) ? kv(kb, 2) == 1 : (seed & 2) != 0;  // A SECOND FAN: its own (the seed's), ON or OFF
      uint32_t s = seed ? seed : 1;
      for (int b = 0; b < beams; ++b) {
        s = s * 1103515245u + 12345u;
        int ph = int(s >> 24), base = -48 + b * 96 / (beams > 1 ? beams - 1 : 1);  // fanned across the upper half turn
        int a = 192 + base + sin8(tt * (2 + b % 3) / 2 + ph) * sweep / 127;          // 192: straight up
        int ex = ox + sin8(a + 64) * 420 * 16 / 127, ey = oy + sin8(a) * 420 * 16 / 127;
        line(L, ox, oy, ex, ey, 255);
        line(L, ox + 8, oy, ex + 8, ey, 160);
      }
      if (fan2)  // a second fan from the left, across the first
        for (int b = 0; b < beams / 2; ++b) {
          int a = (b * 12 - beams * 3) & 255;
          a = (a + sin8(tt + b * 40) * 16 / 127) & 255;  // about straight right (0), down a little, up a little
          int sx = 0, sy = H / 3 * 16;
          line(L, sx, sy, sx + sin8(a + 64) * 420 * 16 / 127, sy + sin8(a) * 420 * 16 / 127, 200);
        }
      for (int y = H - 14; y < H; ++y)  // the source's hot spot, below the screen's edge
        for (int x = W / 2 - 16; x < W / 2 + 16; ++x) { int d = iabs(x - W / 2) * 2 + (H - y) * 3; if (d < 40) L[size_t(y * W + x)] = uint8_t(std::max<int>(L[size_t(y * W + x)], 255 - d * 5)); }
      glowOut(4, kv(kb, 3) ? kv(kb, 3) : 230);
      break;
    }
    default: break;
  }
}

// The title layer (43.10): the karaoke lines in SANS, antialiased over the picture with a black outline; line 1
// white, turning blue as it is sung (a letter at a time, split within the letter), line 2 grey and smaller
void titleDraw(const Title &tl, Picture &pic) {
  auto put = [&](int i, Rgb15 c, int a) {
    Rgb15 d = pic.px[size_t(i)];
    pic.px[size_t(i)] = rgb15(r15(d) + (r15(c) - r15(d)) * a / 255, g15(d) + (g15(c) - g15(d)) * a / 255, b15(d) + (b15(c) - b15(d)) * a / 255);
  };
  auto draw = [&](const std::string &s0, int base, int maxSize, bool first) {
    std::string s = s0.size() > 26 ? s0.substr(0, 26) : s0;
    if (s.empty()) return;
    int size = maxSize, w = widthOf(0, s, size);
    if (w > (W - 16) * 16) size = std::max(6, size * (W - 16) * 16 / w);
    int x16 = (W * 16 - widthOf(0, s, size)) / 2, cut = W * 16;
    if (first) {
      std::vector<int> xs;
      int xx = x16;
      for (char ch : s) xs.push_back(xx), xx += widthOf(0, std::string(1, ch), size);
      xs.push_back(xx);
      int k = clampi(tl.sung, 0, int(s.size()));
      cut = k < int(s.size()) ? xs[size_t(k)] + (xs[size_t(k + 1)] - xs[size_t(k)]) * clampi(tl.frac, 0, 255) / 256 : xx;
    }
    Mask m(size_t(PIXELS), 0);
    text(m, 0, s, x16, base, size, 0, 0);
    Mask o = m;
    spread(o, 1, true);
    blur(o, 1);
    spread(o, 1, true);
    const Rgb15 WHITE = rgb15(31, 31, 31), GREY = rgb15(22, 22, 24), SUNG = rgb15(4, 26, 31);
    for (int y = std::max(0, base - size * 2); y < std::min(H, base + size); ++y)
      for (int x = 0; x < W; ++x) {
        int i = y * W + x, a = m[size_t(i)], ao = o[size_t(i)];
        if (ao) put(i, 0, ao);
        if (a) put(i, first ? (x * 16 + 8 < cut ? SUNG : WHITE) : GREY, a);
      }
  };
  // the pitch bars: a dark band over the picture; the notes as bars by pitch across a window of two bars, now a
  // quarter of the way in; what has passed gold, what is coming blue, the note under the line lit
  if (!tl.bars.empty()) {
    const int y0 = 98 + (H - 200), y1 = 134 + (H - 200), x0 = 8, xw = W - 16, span = 32 * 16, back = 8 * 16;
    int lo = 127, hi = 0;
    for (auto &b : tl.bars) lo = std::min(lo, b.note), hi = std::max(hi, b.note);
    if (hi - lo < 12) { int m = (hi + lo) / 2; lo = m - 6, hi = m + 6; }
    for (int y = y0; y < y1; ++y)
      for (int x = 0; x < W; ++x) { Rgb15 &d = pic.px[size_t(y * W + x)]; d = rgb15(r15(d) / 3, g15(d) / 3, b15(d) / 3); }
    int nowX = x0 + back * xw / span;
    for (auto &b : tl.bars) {
      int bx0 = x0 + (b.start + back) * xw / span, bx1 = x0 + (b.start + b.len + back) * xw / span - 1;
      int by = y1 - 5 - (b.note - lo) * (y1 - y0 - 10) / (hi - lo);
      bool under = bx0 <= nowX && bx1 >= nowX;
      for (int x = std::max(bx0, x0); x <= std::min(bx1, x0 + xw - 1); ++x)
        for (int dy = -2; dy <= 2; ++dy) {
          int y = by + dy;
          if ((x == bx0 || x == bx1) && (dy == -2 || dy == 2)) continue;  // its corners rounded
          bool edge = dy == -2 || dy == 2 || x == bx0 || x == bx1;
          Rgb15 c = x < nowX ? (edge ? rgb15(20, 12, 0) : rgb15(31, 24, 4)) : (edge ? rgb15(2, 10, 20) : under ? rgb15(18, 30, 31) : rgb15(6, 18, 30));
          pic.px[size_t(y * W + x)] = c;
        }
    }
    for (int y = y0; y < y1; ++y) pic.px[size_t(y * W + nowX)] = rgb15(31, 31, 31);
  }
  draw(tl.line1, H - 32, 15, true);
  draw(tl.line2, H - 9, 11, false);
  for (int k = 0; k < (tl.dots > 4 ? 4 : tl.dots); ++k) {
    int x = W / 2 - 18 + k * 10, y = 140 + (H - 200);
    for (int yy = -1; yy < 5; ++yy)
      for (int xx = -1; xx < 5; ++xx)
        pic.px[size_t((y + yy) * W + x + xx)] = (yy < 0 || yy > 3 || xx < 0 || xx > 3) ? 0 : rgb15(31, 22, 0);
  }
}

// The crawl: the band filled, a rule of the text's colour along its top, the text in the chip's letters with a hard
// black shadow, at x = W - how far it has come, wrapped round once it has gone by (the text, then a gap of 40 px).
void crawlDraw(const Crawl &cr, int t, Picture &pic) {
  const Rgb15 bg = widen(cr.bg), fg = widen(cr.fg), shadow = rgb15(0, 0, 0);
  const int Y0 = Crawl::y0(), Y1 = Crawl::y1();
  for (int y = Y0; y < Y1; ++y)
    for (int x = 0; x < W; ++x) pic.px[size_t(y * W + x)] = y == Y0 ? fg : bg;
  const int len = int(cr.text.size()) * 6 + 40, run = W + len;
  const int moved = (t - cr.start) * cr.speed / 16, x0 = W - ((moved % run) + run) % run, base = Y0 + 3;
  for (int i = 0; i < int(cr.text.size()); ++i) {
    int cx = x0 + i * 6;
    if (cx + 6 < 0 || cx >= W) continue;
    for (int row = 0; row < 7; ++row) {
      uint8_t bits = glyphRow(cr.text[size_t(i)], row);
      for (int col = 0; col < 5; ++col) {
        if (!((bits >> (4 - col)) & 1)) continue;
        int X = cx + col, Y = base + row * 1 + row / 2;  // (7 rows drawn in 10 lines: every other row doubled)
        auto put = [&](int xx, int yy, Rgb15 c, int h) { for (int k = 0; k < h; ++k) if (xx >= 0 && xx < W && yy + k > Y0 && yy + k < Y1) pic.px[size_t((yy + k) * W + xx)] = c; };
        int h = (row & 1) ? 2 : 1;
        put(X + 1, Y + 1, shadow, h);
        put(X, Y, fg, h);
      }
    }
  }
}

// A CLIP's own settings (43.16), on its frame as it is copied: MIRROR (OFF, SIDES, UPSIDE, FOUR), TINT (OWN, SEPIA,
// MONO, GREEN, BLUE, AMBER), NEGATIVE (the colours turned over; black kept, so it still keys), DUST (film's dust and
// scratches, how much), WEAVE (the frame jumping in the gate, up to 8 px). All 0: the frame as it is.
void clipLook(Frame &f, int t, const Knobs *k) {
  if (!k) return;
  int mirror = kv(k, 0), tint = kv(k, 1), neg = kv(k, 2), dust = kv(k, 3), weave = kv(k, 4);
  if (!mirror && !tint && !neg && !dust && !weave) return;
  uint32_t q = uint32_t(t + 1) * 2654435761u;
  if (weave) {  // the whole frame up or down a little, a new place every other frame
    int dy = int(((uint32_t(t / 2) * 2246822519u) >> 27) % 9) - 4; dy = dy * weave / 255;
    if (dy > 0) { for (int y = H - 1; y >= dy; --y) std::copy_n(&f.px[size_t((y - dy) * W)], W, &f.px[size_t(y * W)]); std::fill_n(f.px.begin(), dy * W, uint8_t(0)); }
    else if (dy < 0) { for (int y = 0; y < H + dy; ++y) std::copy_n(&f.px[size_t((y - dy) * W)], W, &f.px[size_t(y * W)]); std::fill(f.px.begin() + (PIXELS + dy * W), f.px.begin() + PIXELS, uint8_t(0)); }
  }
  if (mirror == 1 || mirror == 3) for (int y = 0; y < H; ++y) for (int x = W / 2; x < W; ++x) f.px[size_t(y * W + x)] = f.px[size_t(y * W + W - 1 - x)];
  if (mirror == 2 || mirror == 3) for (int y = H / 2; y < H; ++y) std::copy_n(&f.px[size_t((H - 1 - y) * W)], W, &f.px[size_t(y * W)]);
  if (tint || neg)
    for (int i = 1; i < 256; ++i) {
      Rgb12 c = f.pal[size_t(i)];
      int r = (c >> 8) & 15, g = (c >> 4) & 15, b = c & 15, l = (r * 5 + g * 9 + b * 2) / 16;
      if (tint == 1) r = clampi(l + 3, 0, 15), g = clampi(l + 1, 0, 15), b = clampi(l - 2, 0, 15);
      else if (tint == 2) r = g = b = l;
      else if (tint == 3) r = l / 4, g = l, b = l / 4;
      else if (tint == 4) r = l / 4, g = l / 2, b = l;
      else if (tint == 5) r = l, g = l * 2 / 3, b = 0;
      if (neg) r = 15 - r, g = 15 - g, b = 15 - b;
      f.pal[size_t(i)] = rgb12(r, g, b);
    }
  if (dust) {  // specks, and a scratch or two down the frame: the palette's lightest and darkest
    int hi = 1, lo = 1, hv = -1, lv = 99;
    for (int i = 1; i < 256; ++i) { Rgb12 c = f.pal[size_t(i)]; int v = ((c >> 8) & 15) + ((c >> 4) & 15) + (c & 15); if (v > hv) hv = v, hi = i; if (v < lv) lv = v, lo = i; }
    int specks = dust / 8;
    for (int s = 0; s < specks; ++s) {
      q = q * 1103515245u + 12345u; int x = int((q >> 8) % W), y = int((q >> 20) % H), r = int(q & 1) + 1;
      uint8_t c = uint8_t((q >> 4) & 1 ? hi : lo);
      for (int yy = -r / 2; yy <= r / 2; ++yy) for (int xx = 0; xx < r; ++xx) { int X = x + xx, Y = y + yy; if (X >= 0 && X < W && Y >= 0 && Y < H) f.px[size_t(Y * W + X)] = c; }
    }
    uint32_t sc = uint32_t(t / 6) * 2654435761u;  // a scratch stays a few frames, wandering a pixel
    for (int s = 0; s < 1 + dust / 128; ++s) {
      sc = sc * 1103515245u + 12345u; if ((sc >> 28) > uint32_t(dust / 20)) continue;
      int x = int((sc >> 8) % W) + int(q >> 31);
      for (int y = 0; y < H; ++y) if (x >= 0 && x < W && ((y + int(sc)) & 31) < 28) f.px[size_t(y * W + x)] = uint8_t(hi);
    }
  }
}

}  // namespace vse88
