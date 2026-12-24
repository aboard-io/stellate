// The film's breaker: a real baseline JPEG codec that is meant to be damaged, and the parts of a moving-picture codec that
// a datamosh needs (vectors by block matching, and pictures moved by them). It is the browser's module ui/video-glitch.wasm
// (wasm/build_glitch.sh), and tests/video-breaker.test.mjs tries it.
//
// The damage is done to the file: bytes of the scan are flipped, dropped and spliced, restart segments change places, the
// coded DC steps and the quantisation tables are altered. Then the file is decoded, and what that spreads to is what is seen.
// The same picture, settings and seed always give the same bytes. gl_file() gives the damaged file whole, with its headers,
// so that any other decoder can be asked what it makes of it.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <vector>
#include "glitch/jpeg_dct.hpp"
#include "glitch/motion_search.hpp"

#if defined(__wasm__)
#define KEEP extern "C" __attribute__((used, visibility("default")))
#else
#define KEEP extern "C"
#endif

namespace {
using std::vector;
constexpr int PICS = 6;  // 0 the first picture, 1 the second, 2 what comes out, 3 the moshed one, 4 and 5 the last two frames

const uint8_t ZIG[64] = {0,  1,  8,  16, 9,  2,  3,  10, 17, 24, 32, 25, 18, 11, 4,  5,  12, 19, 26, 33, 40, 48,
                         41, 34, 27, 20, 13, 6,  7,  14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23,
                         30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63};
const uint8_t LUMA_Q[64] = {16, 11, 10, 16, 24,  40,  51,  61,  12, 12, 14, 19, 26,  58,  60,  55,
                            14, 13, 16, 24, 40,  57,  69,  56,  14, 17, 22, 29, 51,  87,  80,  62,
                            18, 22, 37, 56, 68,  109, 103, 77,  24, 35, 55, 64, 81,  104, 113, 92,
                            49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99};
const uint8_t CHROMA_Q[64] = {17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99,
                              99, 99, 47, 66, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99,
                              99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99};
// the standard's own code tables (Annex K): how many codes of each length, then what they stand for
const uint8_t DC_BITS[2][16] = {{0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0}, {0, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0}};
const uint8_t AC_BITS[2][16] = {{0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 0x7d}, {0, 2, 1, 2, 4, 4, 3, 4, 7, 5, 4, 4, 0, 1, 2, 0x77}};
const uint8_t AC_L[162] = {
    0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21, 0x31, 0x41, 0x06, 0x13, 0x51, 0x61, 0x07, 0x22, 0x71, 0x14, 0x32, 0x81,
    0x91, 0xa1, 0x08, 0x23, 0x42, 0xb1, 0xc1, 0x15, 0x52, 0xd1, 0xf0, 0x24, 0x33, 0x62, 0x72, 0x82, 0x09, 0x0a, 0x16, 0x17, 0x18,
    0x19, 0x1a, 0x25, 0x26, 0x27, 0x28, 0x29, 0x2a, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48,
    0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x73, 0x74, 0x75,
    0x76, 0x77, 0x78, 0x79, 0x7a, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89, 0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99,
    0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3,
    0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda, 0xe1, 0xe2, 0xe3, 0xe4, 0xe5,
    0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf1, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8, 0xf9, 0xfa};
const uint8_t AC_C[162] = {
    0x00, 0x01, 0x02, 0x03, 0x11, 0x04, 0x05, 0x21, 0x31, 0x06, 0x12, 0x41, 0x51, 0x07, 0x61, 0x71, 0x13, 0x22, 0x32, 0x81, 0x08,
    0x14, 0x42, 0x91, 0xa1, 0xb1, 0xc1, 0x09, 0x23, 0x33, 0x52, 0xf0, 0x15, 0x62, 0x72, 0xd1, 0x0a, 0x16, 0x24, 0x34, 0xe1, 0x25,
    0xf1, 0x17, 0x18, 0x19, 0x1a, 0x26, 0x27, 0x28, 0x29, 0x2a, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47,
    0x48, 0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x73, 0x74,
    0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x82, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89, 0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97,
    0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba,
    0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda, 0xe2, 0xe3, 0xe4,
    0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8, 0xf9, 0xfa};

uint32_t mixed(uint32_t a, uint32_t b, uint32_t c = 0) {
  uint32_t h = a * 0x9E3779B1u ^ (b + 0x7F4A7C15u) * 0x85EBCA77u ^ (c + 0x165667B1u) * 0xC2B2AE3Du;
  h ^= h >> 15;
  h *= 0x2C1B3C6Du;
  h ^= h >> 12;
  h *= 0x297A2D39u;
  return h ^ (h >> 15);
}
float chance(uint32_t a, uint32_t b, uint32_t c = 0) { return static_cast<float>(mixed(a, b, c) >> 8) / 16777216.0f; }
int hold(int v, int lo, int hi) { return v < lo ? lo : v > hi ? hi : v; }

/** a code table, both ways: code and length of each symbol, and what the next 16 bits begin with */
struct Codes {
  uint16_t code[256] = {};
  uint8_t len[256] = {};
  vector<uint16_t> look = vector<uint16_t>(65536);  // length << 8 | symbol; 0: no code begins so
  Codes(const uint8_t* bits, const uint8_t* what) {
    int c = 0, k = 0;
    for (int l = 1; l <= 16; ++l) {
      for (int i = 0; i < bits[l - 1]; ++i, ++k, ++c) {
        code[what[k]] = static_cast<uint16_t>(c);
        len[what[k]] = static_cast<uint8_t>(l);
        const int from = c << (16 - l), many = 1 << (16 - l);
        for (int q = 0; q < many; ++q) look[static_cast<size_t>(from + q)] = static_cast<uint16_t>(l << 8 | what[k]);
      }
      c <<= 1;
    }
  }
};
const uint8_t DC_WHAT[12] = {0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11};
const Codes& dcCodes(int chroma) {
  static const Codes luma(DC_BITS[0], DC_WHAT), colour(DC_BITS[1], DC_WHAT);
  return chroma ? colour : luma;
}
const Codes& acCodes(int chroma) {
  static const Codes luma(AC_BITS[0], AC_L), colour(AC_BITS[1], AC_C);
  return chroma ? colour : luma;
}

// ---- the transform, after Arai, Agui and Nakajima: eight columns at once, so that the machine does four or eight together
const float AAN[8] = {1.0f, 1.387039845f, 1.306562965f, 1.175875602f, 1.0f, 0.785694958f, 0.541196100f, 0.275899379f};
void turned(float* b) {
  for (int y = 0; y < 8; ++y)
    for (int x = y + 1; x < 8; ++x) std::swap(b[y * 8 + x], b[x * 8 + y]);
}
void forward(float* b) {
  for (int x = 0; x < 8; ++x) {
    const float s07 = b[x] + b[56 + x], d07 = b[x] - b[56 + x], s16 = b[8 + x] + b[48 + x], d16 = b[8 + x] - b[48 + x];
    const float s25 = b[16 + x] + b[40 + x], d25 = b[16 + x] - b[40 + x], s34 = b[24 + x] + b[32 + x], d34 = b[24 + x] - b[32 + x];
    const float e0 = s07 + s34, e3 = s07 - s34, e1 = s16 + s25, e2 = s16 - s25, z1 = (e2 + e3) * 0.707106781f;
    b[x] = e0 + e1;
    b[32 + x] = e0 - e1;
    b[16 + x] = e3 + z1;
    b[48 + x] = e3 - z1;
    const float o0 = d34 + d25, o1 = d25 + d16, o2 = d16 + d07, z5 = (o0 - o2) * 0.382683433f;
    const float z2 = 0.541196100f * o0 + z5, z4 = 1.306562965f * o2 + z5, z3 = o1 * 0.707106781f;
    const float z11 = d07 + z3, z13 = d07 - z3;
    b[40 + x] = z13 + z2;
    b[24 + x] = z13 - z2;
    b[8 + x] = z11 + z4;
    b[56 + x] = z11 - z4;
  }
}
void backward(float* b) {
  for (int x = 0; x < 8; ++x) {
    const float a = b[x] + b[32 + x], c = b[x] - b[32 + x], d = b[16 + x] + b[48 + x];
    const float e = (b[16 + x] - b[48 + x]) * 1.414213562f - d, t0 = a + d, t3 = a - d, t1 = c + e, t2 = c - e;
    const float z13 = b[40 + x] + b[24 + x], z10 = b[40 + x] - b[24 + x], z11 = b[8 + x] + b[56 + x], z12 = b[8 + x] - b[56 + x];
    const float t7 = z11 + z13, z5 = (z10 + z12) * 1.847759065f, t10 = z5 - z12 * 1.082392200f, t12 = z5 - z10 * 2.613125930f;
    const float t6 = t12 - t7, t5 = (z11 - z13) * 1.414213562f - t6, t4 = t10 - t5;
    b[x] = t0 + t7;
    b[56 + x] = t0 - t7;
    b[8 + x] = t1 + t6;
    b[48 + x] = t1 - t6;
    b[16 + x] = t2 + t5;
    b[40 + x] = t2 - t5;
    b[24 + x] = t3 + t4;
    b[32 + x] = t3 - t4;
  }
}

// ---- the bits
struct Writer {
  vector<uint8_t>& out;
  uint32_t held = 0;
  int many = 0;
  void put(uint32_t v, int n) {
    held = held << n | (v & ((1u << n) - 1u));
    many += n;
    while (many >= 8) {
      const auto b = static_cast<uint8_t>(held >> (many - 8));
      out.push_back(b);
      if (b == 0xFF) out.push_back(0);
      many -= 8;
    }
  }
  void end() {
    if (many) put((1u << (8 - many)) - 1u, 8 - many);
  }
};
struct Reader {
  const uint8_t *p, *end;
  uint64_t held = 0;
  int many = 0, past = 0;  // (past: how many of the bytes it took were made up, for want of any more)
  void fill() {
    while (many <= 48) {
      uint32_t b = 0;
      // FF 00 is FF. An FF before anything else is a marker, which damage has made here: the data ends at it
      if (p < end && *p == 0xFF && (p + 1 >= end || p[1] != 0)) end = p;
      if (p < end) {
        b = *p;
        p += b == 0xFF ? 2 : 1;
      } else {
        ++past;
      }
      held = held << 8 | b;
      many += 8;
    }
  }
  uint32_t peek16() {
    if (many < 16) fill();
    return static_cast<uint32_t>(held >> (many - 16)) & 0xFFFFu;
  }
  uint32_t take(int n) {
    if (!n) return 0;
    if (many < n) fill();
    many -= n;
    return static_cast<uint32_t>(held >> many) & ((1u << n) - 1u);
  }
  /** nothing true is left: what it would read is made up */
  bool out() const { return past > 0 && past * 8 >= many; }
};

struct File {
  vector<uint8_t> scan;
  vector<int> from, to;  // each restart segment's bytes, without the marker
};
struct Codec {
  int w = 0, h = 0, cols = 0, rows = 0, run = 0;  // (run: MCUs between restarts)
  vector<uint8_t> pic[PICS];
  uint8_t q[2][64] = {}, qRead[2][64] = {};
  File made[2], broken;
  vector<int> clean;       // for each segment of the broken file: the first of its bytes that is not as it was, or -1
  vector<uint8_t> source;  // and whose it was: 0 the first picture's, 1 the second's
  vector<uint8_t> state;   // each MCU: 0 as the first picture, 1 as the second, 2 broken
  vector<uint8_t> file;
  vector<int16_t> vx, vy;
  vector<uint8_t> small[2];
} K;

int sizeOf(int v) {
  v = v < 0 ? -v : v;
  int n = 0;
  while (v) {
    ++n;
    v >>= 1;
  }
  return n;
}
void tables(int quality) {
  quality = hold(quality, 1, 100);
  const int s = quality < 50 ? 5000 / quality : 200 - quality * 2;
  for (int i = 0; i < 64; ++i) {
    K.q[0][i] = static_cast<uint8_t>(hold((LUMA_Q[i] * s + 50) / 100, 1, 255));
    K.q[1][i] = static_cast<uint8_t>(hold((CHROMA_Q[i] * s + 50) / 100, 1, 255));
  }
  std::memcpy(K.qRead, K.q, sizeof K.q);
}
void block(Writer& w, const float* px, int chroma, const float* scale, int& last, int shove) {
  float b[64];
  std::memcpy(b, px, sizeof b);
  forward(b);
  turned(b);
  forward(b);
  turned(b);
  int c[64];
  for (int i = 0; i < 64; ++i) {
    const float v = b[i] * scale[i];
    c[i] = static_cast<int>(v < 0 ? v - 0.5f : v + 0.5f);
  }
  const Codes &dc = dcCodes(chroma), &ac = acCodes(chroma);
  const int d = hold(c[0] - last + shove, -2047, 2047), n = sizeOf(d);
  last = c[0];
  w.put(dc.code[n], dc.len[n]);
  if (n) w.put(static_cast<uint32_t>(d < 0 ? d - 1 : d), n);
  int zeros = 0, end = 63;
  while (end > 0 && !c[ZIG[end]]) --end;
  for (int k = 1; k <= end; ++k) {
    const int v = hold(c[ZIG[k]], -1023, 1023);
    if (!v) {
      ++zeros;
      continue;
    }
    for (; zeros > 15; zeros -= 16) w.put(ac.code[0xF0], ac.len[0xF0]);
    const int s = sizeOf(v), sym = zeros << 4 | s;
    w.put(ac.code[sym], ac.len[sym]);
    w.put(static_cast<uint32_t>(v < 0 ? v - 1 : v), s);
    zeros = 0;
  }
  if (end < 63) w.put(ac.code[0], ac.len[0]);
}
/** a picture into a file. drift: how many of its MCUs, 0 to 1, have a false step of the DC coded into them */
void encode(int which, int run, float drift, uint32_t seed) {
  const uint8_t* src = K.pic[which].data();
  File& f = K.made[which & 1];
  f.scan.clear();
  f.from.clear();
  f.to.clear();
  K.run = run;
  float scale[2][64];
  for (int t = 0; t < 2; ++t)
    for (int i = 0; i < 64; ++i) scale[t][i] = 1.0f / (static_cast<float>(K.q[t][i]) * AAN[i >> 3] * AAN[i & 7] * 8.0f);
  Writer w{f.scan};
  int last[3] = {0, 0, 0};
  const int all = K.cols * K.rows;
  for (int m = 0; m < all; ++m) {
    if (m % run == 0) {
      if (m) {
        w.end();
        f.to.push_back(static_cast<int>(f.scan.size()));
        f.scan.push_back(0xFF);
        f.scan.push_back(static_cast<uint8_t>(0xD0 + (m / run - 1) % 8));
      }
      w.held = 0;
      w.many = 0;
      f.from.push_back(static_cast<int>(f.scan.size()));
      last[0] = last[1] = last[2] = 0;
    }
    float y[4][64], cb[64] = {}, cr[64] = {};
    const int mx = (m % K.cols) * 16, my = (m / K.cols) * 16;
    for (int j = 0; j < 16; ++j) {
      const uint8_t* row = src + static_cast<size_t>(std::min(my + j, K.h - 1)) * static_cast<size_t>(K.w) * 4;
      for (int i = 0; i < 16; ++i) {
        const uint8_t* p = row + std::min(mx + i, K.w - 1) * 4;
        const float r = p[0], g = p[1], b = p[2];
        y[(j >> 3) * 2 + (i >> 3)][(j & 7) * 8 + (i & 7)] = 0.299f * r + 0.587f * g + 0.114f * b - 128.0f;
        const int c = (j >> 1) * 8 + (i >> 1);
        cb[c] += (-0.168736f * r - 0.331264f * g + 0.5f * b) * 0.25f;
        cr[c] += (0.5f * r - 0.418688f * g - 0.081312f * b) * 0.25f;
      }
    }
    int shove[3] = {0, 0, 0};
    if (drift > 0 && chance(seed, 71, static_cast<uint32_t>(m)) < drift) {
      const int c = static_cast<int>(mixed(seed, 72, static_cast<uint32_t>(m)) % 3u);
      const float far = (chance(seed, 73, static_cast<uint32_t>(m)) - 0.5f) * 1500.0f;
      shove[c] = static_cast<int>(far / static_cast<float>(K.q[c ? 1 : 0][0]));
    }
    for (int k = 0; k < 4; ++k) block(w, y[k], 0, scale[0], last[0], k ? 0 : shove[0]);
    block(w, cb, 1, scale[1], last[1], shove[1]);
    block(w, cr, 1, scale[1], last[2], shove[2]);
  }
  w.end();
  f.to.push_back(static_cast<int>(f.scan.size()));
}

bool readBlock(Reader& r, int chroma, const float* scale, int& last, float* out) {
  const Codes &dc = dcCodes(chroma), &ac = acCodes(chroma);
  std::memset(out, 0, 64 * sizeof(float));
  bool more = false;
  if (!r.out()) {
    const uint16_t e = dc.look[r.peek16()];
    r.many -= e ? e >> 8 : 16;
    const int n = e & 15;
    if (n) {
      const auto v = static_cast<int>(r.take(n));
      last += v < (1 << (n - 1)) ? v - (1 << n) + 1 : v;
      last = hold(last, -32768, 32767);
    }
    for (int k = 1; k < 64; ++k) {
      const uint16_t s = ac.look[r.peek16()];
      if (!s) {  // (no code begins so: the rest of this block is lost)
        r.many -= 1;
        break;
      }
      r.many -= s >> 8;
      const int skip = (s >> 4) & 15, many = s & 15;
      if (!many) {
        if (skip != 15) break;
        k += 15;
        continue;
      }
      k += skip;
      const auto v = static_cast<int>(r.take(many));
      if (k > 63) break;
      const int at = ZIG[k];
      out[at] = static_cast<float>(v < (1 << (many - 1)) ? v - (1 << many) + 1 : v) * scale[at];
      more = true;
    }
  }
  out[0] = static_cast<float>(last) * scale[0];
  if (!more) {
    std::fill(out + 1, out + 64, out[0]);
    return false;
  }
  backward(out);
  turned(out);
  backward(out);
  turned(out);
  return true;
}
uint8_t byteOf(float v) { return static_cast<uint8_t>(v < 0 ? 0 : v > 255 ? 255 : v); }
/** the broken file into the picture that comes out. Its alpha is nought where nothing was broken */
void decode(float whole) {
  float scale[2][64];
  for (int t = 0; t < 2; ++t)
    for (int i = 0; i < 64; ++i) scale[t][i] = static_cast<float>(K.qRead[t][i]) * AAN[i >> 3] * AAN[i & 7] / 8.0f;
  uint8_t* out = K.pic[2].data();
  const int segs = static_cast<int>(K.broken.from.size()), all = K.cols * K.rows;
  const auto faint = static_cast<uint8_t>(hold(static_cast<int>(whole * 255.0f + 0.5f), 0, 255));
  for (int s = 0; s < segs; ++s) {
    const uint8_t* base = K.broken.scan.data();
    Reader r{base + K.broken.from[s], base + K.broken.to[s]};
    int last[3] = {0, 0, 0};
    for (int m = s * K.run; m < std::min(all, (s + 1) * K.run); ++m) {
      // (what it has taken in, less what it still holds, is where the reader is)
      const int clean = K.clean[s];
      float y[4][64], cb[64], cr[64];
      for (int k = 0; k < 4; ++k) readBlock(r, 0, scale[0], last[0], y[k]);
      readBlock(r, 1, scale[1], last[1], cb);
      readBlock(r, 1, scale[1], last[2], cr);
      const bool whole1 = clean < 0 || static_cast<int>(r.p - base) - K.broken.from[s] < clean;
      K.state[m] = whole1 ? K.source[s] : 2;
      const uint8_t alpha = whole1 ? faint : 255;
      const int mx = (m % K.cols) * 16, my = (m / K.cols) * 16;
      for (int j = 0; j < 16 && my + j < K.h; ++j) {
        uint8_t* p = out + (static_cast<size_t>(my + j) * static_cast<size_t>(K.w) + static_cast<size_t>(mx)) * 4;
        for (int i = 0; i < 16 && mx + i < K.w; ++i, p += 4) {
          const int c = (j >> 1) * 8 + (i >> 1);
          const float l = y[(j >> 3) * 2 + (i >> 3)][(j & 7) * 8 + (i & 7)] + 128.5f, u = cb[c], v = cr[c];
          p[0] = byteOf(l + 1.402f * v);
          p[1] = byteOf(l - 0.344136f * u - 0.714136f * v);
          p[2] = byteOf(l + 1.772f * u);
          p[3] = alpha;
        }
      }
    }
  }
}
/** false tables: `far` 0 to 1 is how many of their numbers are wrong, and by how much */
void wrongTables(float far, uint32_t seed) {
  std::memcpy(K.qRead, K.q, sizeof K.q);
  if (far <= 0) return;
  for (int t = 0; t < 2; ++t) {
    for (int i = 0; i < 64; ++i) {
      const auto n = static_cast<uint32_t>(t * 64 + i);
      if (chance(seed, 81, n) > far * 0.7f) continue;
      const float by = 1.0f + far * far * 14.0f * chance(seed, 82, n) * (i ? 1.0f : 0.12f);
      K.qRead[t][i] = static_cast<uint8_t>(hold(static_cast<int>(static_cast<float>(K.q[t][i]) * by), 1, 255));
    }
  }
}
void endSegment(int s) {
  K.broken.to.push_back(static_cast<int>(K.broken.scan.size()));
  if (s < 0) return;
  K.broken.scan.push_back(0xFF);
  K.broken.scan.push_back(static_cast<uint8_t>(0xD0 + s % 8));
}
void beginFile(size_t room) {
  K.broken.scan.clear();
  K.broken.scan.reserve(room);
  K.broken.from.clear();
  K.broken.to.clear();
  K.clean.clear();
  K.source.clear();
}
/** bits turned over in the last segment written. Its first bytes are left, so there is something for it to spread from */
void flip(int from, int many, uint32_t seed, int s, int& clean) {
  const int len = static_cast<int>(K.broken.scan.size()) - from;
  if (len < 4) return;
  for (int k = 0; k < many; ++k) {
    const auto n = static_cast<uint32_t>(s * 97 + k);
    const int at = static_cast<int>(chance(seed, 91, n) * static_cast<float>(len));
    uint8_t& b = K.broken.scan[static_cast<size_t>(from + at)];
    const uint32_t bit = mixed(seed, 92, n);
    const auto a = static_cast<uint8_t>(b ^ (1u << (bit & 7u))), c = static_cast<uint8_t>(b ^ (1u << ((bit + 1) & 7u)));
    // (an FF would be a marker, and end the segment there: another bit is turned over)
    b = a == 0xFF ? c : a;
    if (clean < 0 || at < clean) clean = at;
  }
}
void copied(const File& f, int a, int b) {
  if (b > a) K.broken.scan.insert(K.broken.scan.end(), f.scan.begin() + a, f.scan.begin() + b);
}
}  // namespace

/** pictures of w by h. Everything before is gone */
KEEP void gl_size(int w, int h) {
  if (K.w == w && K.h == h) return;
  K.w = w;
  K.h = h;
  K.cols = (w + 15) / 16;
  K.rows = (h + 15) / 16;
  for (auto& p : K.pic) p.assign(static_cast<size_t>(w) * static_cast<size_t>(h) * 4, 0);
  K.state.assign(static_cast<size_t>(K.cols * K.rows), 0);
  K.vx.assign(K.state.size(), 0);
  K.vy.assign(K.state.size(), 0);
  for (auto& s : K.small) s.assign(static_cast<size_t>((w / 2) * (h / 2)), 0);
}
KEEP uint8_t* gl_pic(int i) { return K.pic[hold(i, 0, PICS - 1)].data(); }
KEEP uint8_t* gl_state() { return K.state.data(); }
KEEP int gl_cols() { return K.cols; }
KEEP int gl_rows() { return K.rows; }

/** one picture broken: picture 0 in, picture 2 out.
 *  flips: bits turned over, for each segment. drift: false DC steps. table: wrong tables. swaps: segments in each other's
 *  places. lost: bytes dropped. Each 0 to 1. run: MCUs from restart to restart, which is how far damage can go */
KEEP void gl_break(int quality, int run, float flips, float drift, float table, float swaps, float lost, uint32_t seed) {
  run = hold(run, 1, K.cols * K.rows);
  tables(quality);
  encode(0, run, drift, seed);
  const File& a = K.made[0];
  const int segs = static_cast<int>(a.from.size());
  beginFile(a.scan.size() + 64);
  for (int s = 0; s < segs; ++s) {
    const auto n = static_cast<uint32_t>(s);
    int from = s, clean = -1;
    if (swaps > 0 && chance(seed, 11, n) < swaps * 0.6f) from = static_cast<int>(mixed(seed, 12, n) % static_cast<uint32_t>(segs));
    if (from != s) clean = 0;
    const int start = static_cast<int>(K.broken.scan.size());
    K.broken.from.push_back(start);
    int x = a.from[static_cast<size_t>(from)];
    const int y = a.to[static_cast<size_t>(from)];
    if (lost > 0 && chance(seed, 13, n) < lost) {
      const int cut = x + static_cast<int>(chance(seed, 14, n) * static_cast<float>(y - x));
      const int gone = 1 + static_cast<int>(chance(seed, 15, n) * lost * 0.5f * static_cast<float>(y - cut));
      copied(a, x, cut);
      x = std::min(y, cut + gone);
      clean = clean < 0 ? cut - a.from[static_cast<size_t>(from)] : clean;
    }
    copied(a, x, y);
    const float many = flips * flips * 0.09f * static_cast<float>(run) + flips * 3.0f;
    if (flips > 0 && chance(seed, 16, n) < 0.2f + flips) {
      flip(start, static_cast<int>(many * chance(seed, 17, n) + chance(seed, 18, n)), seed, s, clean);
    }
    if (drift > 0) clean = 0;
    K.clean.push_back(clean);
    K.source.push_back(0);
    endSegment(s + 1 < segs ? s : -1);
  }
  wrongTables(table, seed);
  decode(table > 0 ? 1.0f : 0.0f);
}

/** one picture's file taken over by another's: 0 becomes 1 as t goes from 0 to 1, and picture 2 is what decodes.
 *  spread: how long each segment is broken, 0 to 1. down: 0 anywhere, 1 from the top as a file arrives */
KEEP void gl_take(int quality, int run, float t, float spread, float flips, float drift, float table, float down, uint32_t seed) {
  run = hold(run, 1, K.cols * K.rows);
  tables(quality);
  const float hump = t <= 0 || t >= 1 ? 0 : 4 * t * (1 - t);
  encode(0, run, drift * hump, seed);
  encode(1, run, drift * hump, seed + 1);
  const File &a = K.made[0], &b = K.made[1];
  const int segs = static_cast<int>(a.from.size());
  spread = std::max(0.02f, spread);
  beginFile(a.scan.size() + b.scan.size());
  for (int s = 0; s < segs; ++s) {
    const auto n = static_cast<uint32_t>(s);
    const float place = (static_cast<float>(s) + 0.5f) / static_cast<float>(segs);
    const float when = (chance(seed, 21, n) * (1 - down) + place * down) * (1 - spread);
    const float u = t >= 1 ? 1 : t <= 0 ? 0 : (t - when) / spread;
    const int start = static_cast<int>(K.broken.scan.size());
    K.broken.from.push_back(start);
    const int a0 = a.from[static_cast<size_t>(s)], a1 = a.to[static_cast<size_t>(s)];
    const int b0 = b.from[static_cast<size_t>(s)], b1 = b.to[static_cast<size_t>(s)];
    int clean = -1;
    if (u <= 0) {
      copied(a, a0, a1);
    } else if (u >= 1) {
      copied(b, b0, b1);
    } else {
      // the second's bytes run on from where the first's stop, in the middle of a code: they are read as nonsense until the
      // reader falls into step, and then the picture is there with the wrong colour under it and in the wrong place
      const float keep = 1 - u;
      const int ca = a0 + static_cast<int>(keep * static_cast<float>(a1 - a0));
      const float slip = (chance(seed, 22, n) - 0.5f) * 0.3f * keep;
      const int cb = hold(b0 + static_cast<int>((keep + slip) * static_cast<float>(b1 - b0)), b0, b1);
      copied(a, a0, ca);
      copied(b, cb, b1);
      clean = ca - a0;
      const float many = flips * 4 * u * (1 - u) * (1.0f + 0.06f * static_cast<float>(run));
      flip(start, static_cast<int>(many + chance(seed, 23, n)), seed, s, clean);
    }
    if (drift > 0 && hump > 0) clean = 0;
    K.clean.push_back(clean);
    K.source.push_back(u >= 1 ? 1 : 0);
    endSegment(s + 1 < segs ? s : -1);
  }
  wrongTables(table * hump, seed);
  decode(std::min(1.0f, table * hump * 4));
}

/** the broken file, whole: its headers, its false tables and its damaged scan */
KEEP uint8_t* gl_file() {
  auto& f = K.file;
  f.assign({0xFF, 0xD8});
  const auto two = [&](int v) {
    f.push_back(static_cast<uint8_t>(v >> 8));
    f.push_back(static_cast<uint8_t>(v));
  };
  for (int t = 0; t < 2; ++t) {
    two(0xFFDB);
    two(67);
    f.push_back(static_cast<uint8_t>(t));
    for (const uint8_t z : ZIG) f.push_back(K.qRead[t][z]);
  }
  two(0xFFC0);
  two(17);
  f.push_back(8);
  two(K.h);
  two(K.w);
  f.insert(f.end(), {3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1});
  for (int t = 0; t < 2; ++t) {
    two(0xFFC4);
    two(19 + 12);
    f.push_back(static_cast<uint8_t>(t));
    f.insert(f.end(), DC_BITS[t], DC_BITS[t] + 16);
    f.insert(f.end(), DC_WHAT, DC_WHAT + 12);
    two(0xFFC4);
    two(19 + 162);
    f.push_back(static_cast<uint8_t>(0x10 | t));
    f.insert(f.end(), AC_BITS[t], AC_BITS[t] + 16);
    f.insert(f.end(), t ? AC_C : AC_L, (t ? AC_C : AC_L) + 162);
  }
  two(0xFFDD);
  two(4);
  two(K.run);
  two(0xFFDA);
  two(12);
  f.insert(f.end(), {3, 1, 0, 2, 0x11, 3, 0x11, 0, 63, 0});
  f.insert(f.end(), K.broken.scan.begin(), K.broken.scan.end());
  two(0xFFD9);
  return f.data();
}
KEEP int gl_fileSize() { return static_cast<int>(K.file.size()); }

// ======================================================================= the moving parts
namespace {
/** the light of a picture at half its size */
void shrink(int pic, vector<uint8_t>& to) {
  const int w = K.w / 2, h = K.h / 2;
  const uint8_t* p = K.pic[pic].data();
  for (int y = 0; y < h; ++y) {
    const uint8_t *a = p + static_cast<size_t>(y) * 2 * static_cast<size_t>(K.w) * 4, *b = a + K.w * 4;
    uint8_t* o = to.data() + static_cast<size_t>(y) * static_cast<size_t>(w);
    for (int x = 0; x < w; ++x, a += 8, b += 8) {
      const int r = a[0] + a[4] + b[0] + b[4], g = a[1] + a[5] + b[1] + b[5], l = a[2] + a[6] + b[2] + b[6];
      o[x] = static_cast<uint8_t>((r * 77 + g * 150 + l * 29) >> 10);
    }
  }
}
int unlike(const uint8_t* a, const uint8_t* b, int stride, int most) {
  int sum = 0;
  for (int y = 0; y < 8; ++y, a += stride, b += stride) {
    for (int x = 0; x < 8; ++x) sum += std::abs(a[x] - b[x]);
    if (sum >= most) return sum;
  }
  return sum;
}
}  // namespace
/** where each block of picture 5 came from in picture 4: block matching, by a diamond from the likeliest of its neighbours' */
KEEP void gl_motion() {
  shrink(4, K.small[0]);
  shrink(5, K.small[1]);
  const int w = K.w / 2, h = K.h / 2, far = 28;
  const uint8_t *was = K.small[0].data(), *now = K.small[1].data();
  for (int by = 0; by < K.rows; ++by) {
    for (int bx = 0; bx < K.cols; ++bx) {
      const int x = std::min(bx * 8, w - 8), y = std::min(by * 8, h - 8), i = by * K.cols + bx;
      const uint8_t* here = now + y * w + x;
      int mx = 0, my = 0;
      const auto cost = [&](int dx, int dy, int most) {
        if (x + dx < 0 || y + dy < 0 || x + dx > w - 8 || y + dy > h - 8 || std::abs(dx) > far || std::abs(dy) > far) return 1 << 20;
        return unlike(here, was + (y + dy) * w + x + dx, w, most) + (std::abs(dx) + std::abs(dy)) * 2;
      };
      int best = cost(0, 0, 1 << 20) - 24;  // (standing still is liked, so flat ground does not wander)
      const auto attempt = [&](int dx, int dy) {
        const int c = cost(dx, dy, best);
        if (c >= best) return false;
        best = c;
        mx = dx;
        my = dy;
        return true;
      };
      const auto near = [&](int j) { attempt(K.vx[static_cast<size_t>(j)] / 2, K.vy[static_cast<size_t>(j)] / 2); };
      if (best > 0) {
        near(i);  // (as it went in the frame before)
        if (bx) near(i - 1);
        if (by) near(i - K.cols);
        if (by && bx + 1 < K.cols) near(i - K.cols + 1);
        for (int s = 8; s > 0; s >>= 1)
          for (int go = 0; go < 6; ++go) {
            const int cx = mx, cy = my;
            const bool a = attempt(cx + s, cy), b = attempt(cx - s, cy), c = attempt(cx, cy + s), d = attempt(cx, cy - s);
            if (!(a || b || c || d)) break;
          }
      }
      K.vx[static_cast<size_t>(i)] = static_cast<int16_t>(mx * 2);
      K.vy[static_cast<size_t>(i)] = static_cast<int16_t>(my * 2);
    }
  }
}
KEEP int16_t* gl_vectors(int axis) { return axis ? K.vy.data() : K.vx.data(); }
/** picture 3 moved by those vectors, as a decoder moves the last picture it has: into itself. gain: how far, 1 as they are.
 *  rest: how much of what the vectors missed is added, 1 as a decoder does. fresh: how many blocks, 0 to 1, are sent whole */
KEEP void gl_move(float gain, float rest, float fresh, uint32_t seed) {
  auto &acc = K.pic[3], &out = K.pic[2];
  const uint8_t *was = K.pic[4].data(), *now = K.pic[5].data();
  const int w = K.w, h = K.h, add = hold(static_cast<int>(rest * 256.0f), 0, 256);
  for (int by = 0; by < K.rows; ++by) {
    for (int bx = 0; bx < K.cols; ++bx) {
      const auto i = static_cast<size_t>(by * K.cols + bx);
      const int dx = K.vx[i], dy = K.vy[i];
      // (what moves is sent whole before what is still, and blocks go in little crowds)
      const auto n = static_cast<uint32_t>(i), crowd = static_cast<uint32_t>((by / 2) * K.cols + bx / 3);
      const float order = chance(seed, 31, n) * 0.4f + chance(seed, 32, crowd) * 0.4f + (dx || dy ? 0.0f : 0.2f);
      const bool sent = fresh > 0 && (fresh >= 1 || order < fresh);
      const int ax = static_cast<int>(std::lround(static_cast<float>(dx) * gain)), ay = static_cast<int>(std::lround(static_cast<float>(dy) * gain));
      const int x1 = std::min(w, bx * 16 + 16), y1 = std::min(h, by * 16 + 16);
      for (int y = by * 16; y < y1; ++y) {
        uint8_t* o = out.data() + (static_cast<size_t>(y) * static_cast<size_t>(w) + static_cast<size_t>(bx * 16)) * 4;
        const uint8_t* q = now + (y * w + bx * 16) * 4;
        if (sent) {
          std::memcpy(o, q, static_cast<size_t>(x1 - bx * 16) * 4);
          continue;
        }
        const uint8_t *arow = acc.data() + hold(y + ay, 0, h - 1) * w * 4, *prow = was + hold(y + dy, 0, h - 1) * w * 4;
        for (int x = bx * 16; x < x1; ++x, o += 4, q += 4) {
          const uint8_t *a = arow + hold(x + ax, 0, w - 1) * 4, *p = prow + hold(x + dx, 0, w - 1) * 4;
          for (int c = 0; c < 3; ++c) o[c] = static_cast<uint8_t>(hold(a[c] + (((q[c] - p[c]) * add) >> 8), 0, 255));
          o[3] = 255;
        }
      }
    }
  }
  acc = out;
}
/** picture a over picture b */
KEEP void gl_copy(int from, int to) { K.pic[hold(to, 0, PICS - 1)] = K.pic[hold(from, 0, PICS - 1)]; }

/** runs of picture 0 between two lights, put in order of light into picture 2. far: the longest run, in pixels */
KEEP void gl_sort(int lo, int hi, int far, int upright, uint32_t seed) {
  auto& out = K.pic[2];
  out = K.pic[0];
  const int lines = upright ? K.w : K.h, len = upright ? K.h : K.w, step = (upright ? K.w : 1) * 4;
  const auto light = [](const uint8_t* p) { return (p[0] * 77 + p[1] * 150 + p[2] * 29) >> 8; };
  vector<uint32_t> held(static_cast<size_t>(len));
  for (int l = 0; l < lines; ++l) {
    uint8_t* row = out.data() + (upright ? l * 4 : l * K.w * 4);
    // (a line keeps to its neighbours' length, so the runs lie together as cloth does)
    const float reach = 0.35f + 0.65f * chance(seed, 41, static_cast<uint32_t>(l / 5));
    const int most = std::max(2, static_cast<int>(static_cast<float>(far) * reach));
    for (int i = 0; i < len;) {
      const int v = light(row + i * step);
      if (v < lo || v > hi) {
        ++i;
        continue;
      }
      int e = i, count[257] = {};
      while (e < len && e - i < most) {
        const int q = light(row + e * step);
        if (q < lo || q > hi) break;
        ++count[q + 1];
        ++e;
      }
      for (int q = 0; q < 256; ++q) count[q + 1] += count[q];
      for (int k = i; k < e; ++k) {
        uint32_t px = 0;
        std::memcpy(&px, row + k * step, 4);
        held[static_cast<size_t>(count[light(row + k * step)]++)] = px;
      }
      for (int k = i; k < e; ++k) std::memcpy(row + k * step, &held[static_cast<size_t>(k - i)], 4);
      i = e;
    }
  }
}

// ======================================================================= ui/lib/glitch bit-exact kernels
namespace {
struct LibState {
  int w = 0, h = 0, cols = 0, rows = 0;
  vector<uint8_t> rgba0, rgba1;
  vector<uint8_t> yP, cbP, crP, yTmp, cbTmp, crTmp;
  vector<int16_t> vx, vy;
  vector<uint32_t> sad;
  int32_t mulY[64] = {}, mulC[64] = {}, scY[64] = {}, scC[64] = {};
} L;

void shiftPlane(const uint8_t* src, uint8_t* dst, int w, int h, int dx, int dy) {
  for (int y = 0; y < h; ++y) {
    const int sy0 = y + dy < h ? y + dy : h - 1;
    const uint8_t* sRow = src + static_cast<size_t>(sy0) * static_cast<size_t>(w);
    uint8_t* dRow = dst + static_cast<size_t>(y) * static_cast<size_t>(w);
    if (dx == 0) {
      std::memcpy(dRow, sRow, static_cast<size_t>(w));
    } else {
      std::memcpy(dRow, sRow + dx, static_cast<size_t>(w - dx));
      dRow[w - 1] = sRow[w - 1];
    }
  }
}
}  // namespace

KEEP void gl_lib_size(int w, int h) {
  if (w <= 0 || h <= 0) return;
  if (L.w == w && L.h == h) return;
  L.w = w;
  L.h = h;
  L.cols = (w + 15) >> 4;
  L.rows = (h + 15) >> 4;
  const size_t n = static_cast<size_t>(w) * static_cast<size_t>(h);
  const size_t mb = static_cast<size_t>(L.cols) * static_cast<size_t>(L.rows);
  L.rgba0.resize(n * 4);
  L.rgba1.resize(n * 4);
  L.yP.resize(n);
  L.cbP.resize(n);
  L.crP.resize(n);
  L.yTmp.resize(n);
  L.cbTmp.resize(n);
  L.crTmp.resize(n);
  L.vx.resize(mb);
  L.vy.resize(mb);
  L.sad.resize(mb);
}

KEEP void* gl_lib_ptr(int id) {
  switch (id) {
    case 0: return L.rgba0.data();
    case 1: return L.rgba1.data();
    case 2: return L.yP.data();
    case 3: return L.cbP.data();
    case 4: return L.crP.data();
    case 5: return L.vx.data();
    case 6: return L.vy.data();
    case 7: return L.sad.data();
    case 8: return L.mulY;
    case 9: return L.mulC;
    case 10: return L.scY;
    case 11: return L.scC;
    default: return nullptr;
  }
}

KEEP void gl_lib_rgba_to_ycbcr() {
  if (L.w <= 0 || L.h <= 0) return;
  s88_glitch::rgbaToYCbCr(L.rgba0.data(), L.w, L.h, L.yP.data(), L.cbP.data(), L.crP.data());
}

KEEP void gl_lib_ycbcr_to_rgba() {
  if (L.w <= 0 || L.h <= 0) return;
  s88_glitch::yCbCrToRgba(L.yP.data(), L.cbP.data(), L.crP.data(), L.w, L.h, L.rgba0.data());
}

KEEP void gl_lib_dct_pass(int sx, int sy, int shiftDx, int shiftDy) {
  if (L.w <= 0 || L.h <= 0) return;
  const uint8_t* srcY = L.yP.data();
  const uint8_t* srcCb = L.cbP.data();
  const uint8_t* srcCr = L.crP.data();
  if (shiftDx || shiftDy) {
    shiftPlane(L.yP.data(), L.yTmp.data(), L.w, L.h, shiftDx, shiftDy);
    shiftPlane(L.cbP.data(), L.cbTmp.data(), L.w, L.h, shiftDx, shiftDy);
    shiftPlane(L.crP.data(), L.crTmp.data(), L.w, L.h, shiftDx, shiftDy);
    srcY = L.yTmp.data();
    srcCb = L.cbTmp.data();
    srcCr = L.crTmp.data();
  }
  s88_glitch::dctQuantPass(
      srcY, srcCb, srcCr, L.yP.data(), L.cbP.data(), L.crP.data(),
      L.w, L.h, sx, sy, L.mulY, L.mulC, L.scY, L.scC);
}

KEEP void gl_lib_motion(int range, int doHalf, int stride) {
  if (L.w <= 0 || L.h <= 0) return;
  s88_glitch::extractLuma(L.rgba0.data(), L.w, L.h, L.yP.data());
  s88_glitch::extractLuma(L.rgba1.data(), L.w, L.h, L.cbP.data());
  s88_glitch::estimateMotion(
      L.yP.data(), L.cbP.data(), L.w, L.h, range, doHalf != 0, stride,
      L.vx.data(), L.vy.data(), L.sad.data());
}
