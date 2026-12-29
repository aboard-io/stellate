// The VSE-88's pixel microcode (docs/STELLATE88.md 43.20): a USER generator, a USER effect and a USER wipe, each a
// short straight-line program run once a pixel. Integer only (32-bit, wrapping), as the rest of the chip, so a frame is
// the same everywhere; ui/os/core/micro-pix.js runs the same programs written out in JavaScript (the preview on DESIGN)
// and compiles them from DESIGN's patches. The instruction table is held to the core's by tests/vse88.cpp.
#pragma once
#include <cstdint>
#include <memory>
#include <vector>

namespace vse88 {

struct Frame;

// What a program is for: GEN draws a channel's frame (an index a pixel, its palette named), FX remaps the frame the
// channel's source drew (READ reads it), WIPE gives each pixel its place in a wipe, 0..255 (drawn once, so it reads the
// pixel and the picture's size alone).
enum class PixKind : uint8_t { GEN, FX, WIPE };
constexpr int PIX_REGS = 16, PIX_MAX = 64;

// The instructions: [op, d, a, b, imm]; R[d] = ... of R[a], R[b] or imm. The result is R0 when the program ends.
enum PixOp : uint8_t {
  PX_CONST, PX_IN, PX_ADD, PX_SUB, PX_MUL, PX_MULS, PX_DIV, PX_MOD, PX_AND, PX_OR, PX_XOR, PX_SHL, PX_SHR, PX_SHRU, PX_MIN, PX_MAX,
  PX_ABS, PX_SIN, PX_DIST, PX_ANGLE, PX_HASH, PX_LT, PX_SEL, PX_READ, PX_WIPE, PX_BOX2, PX_ROLL, PX_AVG, PX_HASHLOW, PX_FIT, PX_HASHMOD, PX_RAMP, PIX_OPS
};
// IN's inputs: the pixel, the time in frame periods, the channel's last note (-1 none) and speed (64 1x), the picture's
// size, the channel's seed and its eight settings (0..255)
enum PixIn : uint8_t { I_X, I_Y, I_T, I_NOTE, I_SPEED, I_W, I_H, I_SEED, I_K0, PIX_INS = I_K0 + 8 };

struct PixInstr { uint8_t op = 0, d = 0, a = 0, b = 0; int32_t imm = 0; };
// FIT maps a static wipe's first and last values onto the full cue. Widen
// before subtracting so a map spanning INT_MIN to INT_MAX also works.
struct PixRange {
  int32_t lo = INT32_MAX, hi = INT32_MIN;
  int32_t scale(int32_t v) const {
    return lo == hi ? 0 : int32_t((int64_t(v) - lo) * 255 / (int64_t(hi) - lo));
  }
};
struct PixProg {
  PixKind kind = PixKind::GEN;
  int pal = 0;  // GEN: the palette, 0 the seed's own (as PLASMA's), 1..8 the named (FIRE .. EARTH)
  bool black = false;  // GEN: keep index zero black when a note rotates the palette
  std::vector<PixInstr> code;
  mutable PixRange bounds[2]{};  // immutable code, one lazy measurement per display size
  uint32_t id = 0;  // a hash of the whole: a wipe's ramp is drawn again only when it changes
};
/// Validate a pixel program before assigning it to a layer. Check its
/// length, operands, inputs, shifts and permitted instructions for its kind.
/// @return Empty string on success, otherwise a diagnostic message.
const char *pixVerify(const PixProg &p);

inline bool pixBox2(const PixProg &p) { return !p.code.empty() && p.code.back().op == PX_BOX2; }
/// Estimate cycles per pixel. Four instructions fit in a cycle, rounded
/// up to at least one cycle. A per-pixel BOX2 counts as four instructions.
/// Work shared across a frame, column or row costs one instruction in total.
int pixCost(const PixProg &p);
/// Decode a sequence of 32-bit integers. Start with the program kind,
/// palette (bit 4 reserves black) and instruction count. Append one
/// `[op, d, a, b, imm]` tuple for each instruction.
/// @param w Input buffer, borrowed for this call.
/// @param count Buffer length in integers.
/// @return Immutable program, or null if decoding or verification fails.
std::shared_ptr<const PixProg> pixFrom(const int32_t *w, int count);

// What one pixel's run sees
struct PixCtx {
  int t = 0, note = -1, speed = 64;
  uint32_t seed = 1;
  const int *knob = nullptr;    // 8 settings, or none (0 each)
  const Frame *src = nullptr;   // FX: the frame READ reads
};
int32_t pixRun(const PixProg &p, const PixCtx &c, int x, int y);

}  // namespace vse88
