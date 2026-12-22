// Converters with a sound of their own, for a song or a track that asks for one (song.machine.dac, song.limits.converter,
// track.dac). CLEAN, the default, is none of this: the mix as it is, in floating point.
//
// LADDER (PERIOD in an older song): a track's voices are mixed and converted once, through a model of a stereo 16-bit R-2R
// ladder clocked at 39.0625 kHz (10 MHz over 256), with no oversampling:
//
//   clock      the mix is taken at the chip clock's ticks (linear between the engine's samples), with no
//              anti-alias filter: what lies above 19.53 kHz folds down
//   ladder     the sample, as a 16-bit offset-binary word, into a ladder whose bits carry this track's own
//              resistor errors (a hash of its number, never a random number): the steps are uneven, worst at the
//              major carries, and the biggest of those is the zero crossing (0x7FFF to 0x8000), so a quiet signal
//              picks up crossover distortion. Each bit also switches a little early or late: a code change
//              leaves a glitch, an impulse the sum of the toggled bits' weights times their skews
//   hold       the ladder's level held until the next tick (a zero-order hold): sin(x)/x droop, -2.2 dB at 15 kHz,
//              and images at 39.0625 kHz +- f. The steps are drawn band-limited (two-sample polyBLEP: a sample of
//              delay), so the images that land below the engine's Nyquist are the ones such a converter's would
//   filter     the reconstruction filter: a 2-pole Sallen-Key at 17 kHz (Q 0.9, a gentle shelf of lift before
//              the corner, making up the hold's droop) and a pole at 21 kHz
//   output     the output amplifier: linear to the mix's 1.0, then a soft knee (tanh) to its rail at 2.0, which
//              is the ladder's full scale (a bit of headroom over the voices' nominal level)
//   floor      the ladder's noise (-96 dBFS, white, per tick) and the clock's feedthrough (an idle tone at the
//              clock over 4, 9.77 kHz, -110 dBFS) while the track plays and half a second after; then nothing
//
// The voice's BITS, LAW and RATE are its word (its samples' width, companding and clock) and belong to the voice with any
// of them.
//
// 8-BIT: the same model with coarser parts. An 8-bit
// word (offset binary, 64 steps to the mix's 1.0, so the same 2.0 rail) at 32 kHz, on an 8-bit ladder whose
// resistors are 25 times as loose (the steps visibly uneven, the zero crossing worst); the hold's images at 32 kHz +-
// f; a lower reconstruction filter (2 poles at 11 kHz, Q 0.8, a pole at 13 kHz) that lets the grain through; the
// floor its quantization (no dither: a fading note breaks into steps) plus the ladder's own noise at -66 dBFS and the
// clock's feedthrough at 8 kHz, -80 dBFS.
#pragma once
#include <cmath>
#include <cstdint>
#include "Maths.h"

namespace s88 {
namespace isd {

constexpr double CHIP_CLOCK = 10e6 / 256; // 39.0625 kHz
constexpr double CHIP_CLOCK_86 = 32000;  // 8-BIT's

// the ladder: a 16-bit word's level as two byte tables (the bits' weights are independent), and its glitch
struct Ladder {
    float lv[2][256] = {}; // [0] the high byte's weight, [1] the low byte's; the sum is the level (1.0 = 16384 LSB)
    float gl[2][256] = {}; // the skew-weighted sum of the bits that are set: a change's glitch is gl(new) - gl(old)
    float errLsb[16] = {}; // each bit's error, in LSBs (for the spec and the test)
    static Ladder make(int chip);
    static Ladder make8(int chip); // 8-BIT's ladder (its word in the high byte; the low byte weighs nothing)
    float level(uint32_t code) const { return lv[0][code >> 8] + lv[1][code & 255]; }
    float glitch(uint32_t code) const { return gl[0][code >> 8] + gl[1][code & 255]; }
};

struct Converter {
    const Ladder* lad = nullptr;
    uint64_t ph = 0, step = 1;  // the chip clock's phase, 32-bit fraction (an integer, so a span of silence skips exactly)
    float x1[2] = {}, x2[2] = {}, x3[2] = {}, o1[2] = {}, o2[2] = {}, held[2] = {}, pend[2] = {};
    float g1[2] = {};       // the glitch's share for the next sample
    uint32_t code[2] = { 32768, 32768 };
    // the reconstruction filter: TPT state-variable (two poles) then a TPT one-pole, per channel
    float a1 = 0, a2 = 0, a3 = 0;
    float G1 = 0;
    float ic1[2] = {}, ic2[2] = {};
    float s3[2] = {};
    uint32_t lfsr = 1, seed = 1, ticks = 0;
    int awake = 0, hang = 1;
    bool asleep = true;
    bool eight = false;     // 8-BIT, not LADDER
    float noise = 0, tone = 0, lift = 0;
    double sr = 48000;
    int chip = 0;

    void prepare(double sr, const Ladder* l, int chip);
    void setModel(bool eight8, const Ladder* l); // LADDER or 8-BIT: its clock, filter, floor
    void reset();
    bool busy() const { return !asleep; }
    // L and R from i0 to i1 in place; live: the voices played into this span (or the voices' DC blocker still rings)
    void process(float* L, float* R, int i0, int i1, bool live);
};

// the output amplifier: linear to 1, a tanh knee to the rail at 2
inline float opAmp(float x) {
    const float a = std::fabs(x);
    if (a <= 1) return x;
    const float y = 1 + s88m::tanh(a - 1);
    return x < 0 ? -y : y;
}

} // namespace isd
} // namespace s88
