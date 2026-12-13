// The VSE-88's pixel microcode (Pix.h; docs/STELLATE88.md 43.20). Integer only: 32-bit arithmetic wraps, a division
// by zero gives 0, MOD is floored (its sign the divisor's), so ui/os/core/micro-pix.js gets every pixel the same.
#include <utility>
#include "Pix.h"
#include "Vse88.h"

namespace vse88 {

namespace {
// (as Wipes.cpp's)
int isqrtP(int v) {
  int r = 0;
  for (int b = 1 << 28; b; b >>= 2) {
    if (v >= r + b) v -= r + b, r = (r >> 1) + b;
    else r >>= 1;
  }
  return r;
}
int iabsP(int v) { return v < 0 ? -v : v; }
int angleP(int dx, int dy) {  // 0..255 a turn, clockwise from up
  if (dx == 0 && dy == 0) return 0;
  int ax = iabsP(dx), ay = iabsP(dy), oct = ax >= ay ? 32 * ay / ax : 64 - 32 * ax / ay;
  int a = dx >= 0 ? (dy < 0 ? 64 - oct : 64 + oct) : (dy >= 0 ? 192 - oct : 192 + oct);
  return a & 255;
}
uint32_t hashP(uint32_t x, uint32_t y) {
  uint32_t h = x * 0x9E3779B1u ^ (y + 0x7F4A7C15u) * 0x85EBCA77u;
  h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 12;
  return h;
}
int clampP(int v, int lo, int hi) { return v < lo ? lo : v > hi ? hi : v; }
}  // namespace

const char *pixVerify(const PixProg &p) {
  if (p.code.empty()) return "no instructions";
  if (p.code.size() > size_t(PIX_MAX)) return "more than 64 instructions";
  if (p.black && p.kind != PixKind::GEN) return "only a source can reserve black";
  if (p.pal < 0 || p.pal > 8) return "no such palette";
  for (const PixInstr &q : p.code) {
    if (q.op >= PIX_OPS) return "no such instruction";
    if (q.d >= PIX_REGS || q.a >= PIX_REGS || q.b >= PIX_REGS) return "no such register";
    if (q.op == PX_IN) {
      if (q.imm < 0 || q.imm >= PIX_INS) return "no such input";
      if (p.kind == PixKind::WIPE && q.imm != I_X && q.imm != I_Y && q.imm != I_W && q.imm != I_H) return "a wipe reads the pixel and the picture's size alone";
    }
    if ((q.op == PX_SHL || q.op == PX_SHR || q.op == PX_SHRU) && (q.imm < 0 || q.imm > 31)) return "a shift of 0 to 31";
    if (q.op == PX_ROLL && (q.imm < 1 || q.imm > 8 || p.kind == PixKind::WIPE)) return "ROLL needs draw 1 to 8 on a source or effect";
    if (q.op == PX_SEL && (q.imm < 0 || q.imm >= PIX_REGS)) return "no such register";
    if (q.op == PX_FIT && (p.kind != PixKind::WIPE || q.d || &q != &p.code.back())) return "FIT must end a wipe";
    if (q.op == PX_HASHMOD && (q.imm < 1 || q.imm > 1000000)) return "HASHMOD needs a positive limit up to 1000000";
    if (q.op == PX_BOX2 && (q.d != 0 || &q != &p.code.back())) return "BOX2 must feed OUT directly";
    if ((q.op == PX_READ || q.op == PX_BOX2) && p.kind != PixKind::FX) return "only an effect reads the frame";
    if (q.op == PX_WIPE && (q.imm < 0 || q.imm >= wipeCount())) return "no such wipe";
  }
  return "";
}

// Bit 0 varies across a row, bit 1 down a column. READ sees a frozen
// source, so only its coordinates matter. A ROM wipe always uses both.
static int axes(const PixInstr &q, const int *reg) {
  switch (q.op) {
    case PX_CONST: return 0;
    case PX_IN: return q.imm == I_X ? 1 : q.imm == I_Y ? 2 : 0;
    case PX_WIPE: return 3;
    case PX_SHL: case PX_SHR: case PX_SHRU: case PX_ABS: case PX_SIN: case PX_FIT: case PX_RAMP: case PX_ROLL: return reg[q.a];
    case PX_SEL: return reg[q.imm] | reg[q.a] | reg[q.b];
    default: return reg[q.a] | reg[q.b];
  }
}

int pixCost(const PixProg &p) {
  int reg[PIX_REGS] = {}, hot = 0, setup = 0;
  for (const auto &q : p.code) {
    reg[q.d] = axes(q, reg);
    if (reg[q.d] == 3) hot += q.op == PX_BOX2 ? 4 : 1;
    else setup = 1;
  }
  return std::max(1, (hot + setup + 3) / 4);
}

std::shared_ptr<const PixProg> pixFrom(const int32_t *w, int count) {
  if (!w || count < 3) return nullptr;
  int n = w[2];
  if (w[0] < 0 || w[0] > 2 || n < 1 || n > PIX_MAX || count < 3 + n * 5) return nullptr;
  auto p = std::make_shared<PixProg>();
  p->kind = PixKind(w[0]);
  p->black = (w[1] & 16) != 0;
  p->pal = w[1] & ~16;
  uint32_t h = 2166136261u;
  for (int i = 0; i < 3 + n * 5; ++i) h = (h ^ uint32_t(w[i])) * 16777619u;
  p->id = h;
  for (int i = 0; i < n; ++i) {
    const int32_t *q = w + 3 + i * 5;
    if (q[0] < 0 || q[0] > 255 || q[1] < 0 || q[1] > 255 || q[2] < 0 || q[2] > 255 || q[3] < 0 || q[3] > 255) return nullptr;
    PixInstr in;
    in.op = uint8_t(q[0]); in.d = uint8_t(q[1]); in.a = uint8_t(q[2]); in.b = uint8_t(q[3]); in.imm = q[4];
    p->code.push_back(in);
  }
  if (*pixVerify(*p)) return nullptr;
  return p;
}

template<int Op = PIX_OPS>
static inline int32_t eval(const PixInstr &q, const PixCtx &c, int x, int y, int32_t a, int32_t b, int32_t condition) {
  const uint32_t ua = uint32_t(a), ub = uint32_t(b);
  int32_t v = 0;
  switch (Op == PIX_OPS ? q.op : Op) {
    case PX_CONST: v = q.imm; break;
    case PX_IN:
      switch (q.imm) {
        case I_X: v = x; break;
        case I_Y: v = y; break;
        case I_T: v = c.t; break;
        case I_NOTE: v = c.note; break;
        case I_SPEED: v = c.speed; break;
        case I_W: v = W; break;
        case I_H: v = H; break;
        case I_SEED: v = int32_t(c.seed & 0x7FFFFFFF); break;
        default: v = c.knob ? c.knob[q.imm - I_K0] : 0; break;
      }
      break;
    case PX_ROLL: {
      uint32_t state = c.seed ? c.seed : 1;
      for (int i = 0; i < q.imm; ++i) xorshift(state);
      v = a > 0 ? int32_t(state % ua) : 0;
      break;
    }
    case PX_AVG: v = int32_t((int64_t(a) + b) / 2); break;
    case PX_ADD: v = int32_t(ua + ub); break;
    case PX_SUB: v = int32_t(ua - ub); break;
    case PX_MUL: v = int32_t(ua * ub); break;
    case PX_MULS: v = int32_t((int64_t(a) * int64_t(b)) >> 8); break;
    case PX_DIV: v = b == 0 ? 0 : b == -1 ? int32_t(0u - ua) : a / b; break;
    case PX_MOD: if (b == 0 || b == -1) v = 0; else { v = a % b; if (v != 0 && ((v < 0) != (b < 0))) v += b; } break;
    case PX_AND: v = a & b; break;
    case PX_OR: v = a | b; break;
    case PX_XOR: v = a ^ b; break;
    case PX_SHL: v = int32_t(ua << q.imm); break;
    case PX_SHR: v = a >> q.imm; break;
    case PX_SHRU: v = int32_t(ua >> q.imm); break;
    case PX_MIN: v = a < b ? a : b; break;
    case PX_MAX: v = a > b ? a : b; break;
    case PX_ABS: v = a < 0 ? int32_t(0u - ua) : a; break;
    case PX_SIN: v = sin8(a & 255); break;
    case PX_DIST: { int dx = clampP(a, -23170, 23170), dy = clampP(b, -23170, 23170); v = isqrtP(dx * dx + dy * dy); break; }
    case PX_ANGLE: v = angleP(clampP(a, -65535, 65535), clampP(b, -65535, 65535)); break;
    case PX_RAMP: {
      // Start and length minus one occupy one byte each, then a signed rise.
      const int start = q.imm & 255, length = ((uint32_t(q.imm) >> 8) & 255) + 1;
      const int rise = int((uint32_t(q.imm) >> 16) ^ 0x8000) - 0x8000;
      v = a <= start ? 0 : a >= start + length ? rise : (a - start) * rise / length;
      break;
    }
    case PX_HASHMOD: v = int32_t(hashP(ua, ub) % uint32_t(q.imm)); break;
    case PX_HASHLOW: v = int32_t(hashP(ua, ub) & 255); break;
    case PX_HASH: v = int32_t(hashP(ua, ub) >> 24); break;
    case PX_LT: v = a < b ? 1 : 0; break;
    case PX_SEL: v = condition ? a : b; break;
    case PX_READ: v = c.src && a >= 0 && a < W && b >= 0 && b < H ? c.src->at(a, b) : 0; break;
    case PX_BOX2: {  // Four indices in reading order. The mixer knows the palette and the key.
      uint32_t samples = 0;
      if (c.src) for (unsigned j = 0; j < 4; ++j) {
        const unsigned sx = ua + (j & 1), sy = ub + (j >> 1);
        if (sx < unsigned(W) && sy < unsigned(H)) samples |= uint32_t(c.src->at(int(sx), int(sy))) << (8 * j);
      }
      v = int32_t(samples);
      break;
    }
    case PX_WIPE: v = wipeRamp(q.imm, x, y); break;
    default: break;
  }
  return v;
}

int32_t pixRun(const PixProg &p, const PixCtx &c, int x, int y) {
  int32_t R[PIX_REGS] = {};
  for (const auto &q : p.code) {
    if (q.op == PX_FIT) {
      const auto &bounds = p.bounds[W == MAX_W];
      if (bounds.lo > bounds.hi) PixRaster().begin(p, c);
      return bounds.scale(R[q.a]);
    }
    R[q.d] = eval(q, c, x, y, R[q.a], R[q.b], q.op == PX_SEL ? R[q.imm] : 0);
  }
  return R[0];
}

// Each value occupies a scanline. A scalar fills its first element only.
// The high bit on a slot selects vector addressing. Slot zero stays zero.
static constexpr int VECTOR = 128;
static int offset(int slot) { return (slot & (VECTOR - 1)) * MAX_W; }
template<size_t Op>
static void scan(const PixInstr &q, const PixCtx &c, int y, int32_t *data) {
  const int cond = Op == PX_SEL ? q.imm : 0;
  const int32_t *a = data + offset(q.a), *b = data + offset(q.b), *test = data + offset(cond);
  const int ma = -(q.a >> 7), mb = -(q.b >> 7), mt = -(cond >> 7);
  int32_t *out = data + offset(q.d);
  const int n = q.d & VECTOR ? W : 1;
  for (int x = 0; x < n; ++x)
    out[x] = eval<Op>(q, c, x, y, a[x & ma], b[x & mb], test[x & mt]);
}

// Dispatch once per row. The compiler can specialise the inner loop but
// every operation still shares its arithmetic with scalar pixel evaluation.
template<size_t... Op>
static constexpr auto scans(std::index_sequence<Op...>) {
  return std::array{&scan<Op>...};
}
static constexpr auto scanTable = scans(std::make_index_sequence<PIX_OPS>{});
static void span(const PixInstr &q, const PixCtx &c, int y, int32_t *data) {
  scanTable[q.op](q, c, y, data);
}

void PixRaster::begin(const PixProg &p, const PixCtx &c) {
  int reg[PIX_REGS] = {}, slot[PIX_REGS] = {}, next = 0;
  const size_t words = (p.code.size() + 1) * MAX_W;
  if (values.size() < words) values.resize(words);
  end = 0;
  fit = {};
  for (const auto &q : p.code) {
    if (q.op == PX_FIT) { slot[0] = slot[q.a]; break; }
    const int dep = axes(q, reg);
    PixInstr step = q;
    step.a = uint8_t(slot[q.a]);
    step.b = uint8_t(slot[q.b]);
    if (q.op == PX_SEL) step.imm = slot[q.imm];
    reg[q.d] = dep;
    slot[q.d] = ++next | ((dep & 1) ? VECTOR : 0);
    step.d = uint8_t(slot[q.d]);
    if (dep & 2) ops[end++] = step;
    else span(step, c, 0, values.data());
  }
  output = offset(slot[0]);
  mask = -(slot[0] >> 7);
  if (!p.code.empty() && p.code.back().op == PX_FIT) {
    auto &bounds = p.bounds[W == MAX_W];
    if (bounds.lo > bounds.hi) {
      PixRange range;
      for (int y = 0; y < H; ++y) {
        row(c, y);
        for (int x = 0; x < W; ++x) {
          const int32_t v = at(x);
          range.lo = std::min(range.lo, v);
          range.hi = std::max(range.hi, v);
        }
      }
      bounds = range;
    }
    fit = bounds;
  }
}

void PixRaster::row(const PixCtx &c, int y) {
  for (int i = 0; i < end; ++i) span(ops[i], c, y, values.data());
}

}  // namespace vse88
