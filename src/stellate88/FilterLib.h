// The engine's filter library (spec section 50): every filter type after ACID 24, by technique. Filter.h has the first
// seven, and hands every later type to an XFilter here.
//
// One set of knobs for every type: CUTOFF (fc, Hz), RESONANCE (r, 0..1), the voice's DRIVE before it (Synth.cpp's ADAA
// tanh) and SHAPE (s, 0..1, the patch's `fshape` / 127): what SHAPE does is the type's own (FILTER_INFO's `shape`), so a
// song needs no new field per type. The control values glide sample by sample across a control block.
//
// The techniques:
//   - zero-delay feedback everywhere a loop has no delay of its own: trapezoidal (TPT) integrators, a loop's linear
//     part solved without a unit delay, and its nonlinearity applied to the solved value (the cheap way of solving a
//     nonlinear ZDF loop; the saturator bounds the loop, so no setting runs away)
//   - the ladders: four TPT one-poles; DIODE 24 the coupled (non-buffered) ladder, a tridiagonal system solved per
//     sample; LADDER 24's stages saturate each (its pairs); FOLD 24 runs at twice the rate (the folds make harmonics)
//   - the state-variable types: the TPT SVF with its band state softly (or, MULTI 12, asymmetrically) clipped
//   - CLIP 12: two one-poles with the resonance fed back through a high-pass, the summing node clipped by diodes
//   - the comb types: a 2048-sample line per channel read with linear interpolation, the loop saturated and damped
//   - the experimental ones fold, ring-modulate, crush or chaotically cross-modulate a bounded loop
//   - the chips' (section 68): CHIP 12, the early-80s 8-bit home computer's sound chip's multimode filter (a 12 dB
//     state-variable filter whose cutoff is an 11-bit register, 30 Hz to 12 kHz in even steps, so a slow sweep at the
//     bottom zips; a 4-bit resonance whose quirk is that it takes the passband down as it rises; its mixer's modes,
//     low, band, high and their sums, by SHAPE; and its distortion: the input bent one way, the band integrator
//     clipped harder one way than the other); LED 12, the late-80s 16-bit home computer's fixed output filter: its
//     one-pole RC at 4.4 kHz always, and its 12 dB Butterworth at 3.3 kHz with the power light on (SHAPE above half).
//     CUTOFF and RESONANCE do nothing to LED 12: it is fixed
//   - STEEP (section 71): cascades of TPT state-variable sections from analog prototypes: Butterworth of 2 to 8 poles,
//     a 6-pole equiripple (type I), a 6-pole elliptic (each section's notch the SVF's high-pass and low-pass mixed);
//     SCREAM 12 a Sallen-Key two-pole whose positive feedback runs through a one-pole high-pass and a diode limit
// Denormals: the states are flushed per block (flush()), the comb line as it is written.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#ifndef S88_INLINE
#if defined(__GNUC__) || defined(__clang__)
#define S88_INLINE __attribute__((always_inline)) inline
#else
#define S88_INLINE __forceinline
#endif
#endif

namespace s88 {
namespace isd {

// the patch's `filter` (every later type is appended)
enum FilterMode {
    FILTER_OFF, FILTER_LP12, FILTER_LP24, FILTER_BAND, FILTER_HIGH, FILTER_NOTCH, FILTER_ACID,
    FILTER_LOW6, FILTER_HIGH24, FILTER_BAND24, FILTER_PEAK, FILTER_TILT,
    FILTER_LADDER, FILTER_DIODE, FILTER_OTA, FILTER_POLEMIX,
    FILTER_SVFMORPH, FILTER_SVF24, FILTER_MULTI12, FILTER_CLIP12, FILTER_DUAL12,
    FILTER_LPG, FILTER_PHASER, FILTER_SLOPE,
    FILTER_VOWEL, FILTER_THROAT,
    FILTER_COMBP, FILTER_COMBN, FILTER_FLANGE, FILTER_RESON,
    FILTER_FOLD, FILTER_RING, FILTER_CHAOS, FILTER_FMCUT, FILTER_CRUSH,
    FILTER_CHIP12, FILTER_LED12, // (section 68: the chips' own, appended)
    FILTER_BUTTER, FILTER_RIPPLE, FILTER_ELLIPTIC, FILTER_SCREAM, // (section 71: the library's)
    FILTER_COUNT
};
constexpr int FILTER_FIRST_X = FILTER_LOW6; // the first type an XFilter runs

// name (the screen's), group (the picker's heading), cost (slots, section 22.10: s88filters bench's time a sample,
// gliding, a slot about 16 ns on its machine, ACID 24's 100 ns its 6), loud (the loudness compensation's
// table: 0 the 12 dB SVF's, 1 the ladder's, 2 ACID's; Mix.cpp), shape (what SHAPE does; nullptr: nothing)
struct FilterInfo { const char* name; const char* group; int cost; int loud; const char* shape; };
inline const FilterInfo& filterInfo(int m) {
    static const FilterInfo T[FILTER_COUNT] = {
        { "OFF", "", 0, 0, nullptr },
        { "LOW 12", "CLASSIC", 1, 0, nullptr }, { "LOW 24", "CLASSIC", 1, 1, nullptr }, { "BAND", "CLASSIC", 1, 0, nullptr },
        { "HIGH", "CLASSIC", 1, 0, nullptr }, { "NOTCH", "CLASSIC", 1, 0, nullptr }, { "ACID 24", "LADDERS", 6, 2, nullptr },
        { "LOW 6", "CLASSIC", 1, 0, nullptr }, { "HIGH 24", "CLASSIC", 3, 0, nullptr }, { "BAND 24", "CLASSIC", 3, 0, nullptr },
        { "PEAK", "CLASSIC", 1, 0, "GAIN" }, { "TILT", "CLASSIC", 1, 0, "TILT" },
        { "LADDER 24", "LADDERS", 4, 1, "POLES" }, { "DIODE 24", "LADDERS", 3, 1, "THIN" }, { "OTA 24", "LADDERS", 3, 1, "BASS" },
        { "POLE MIX", "LADDERS", 3, 1, "MODE" },
        { "SVF MORPH", "STATE VAR", 2, 0, "MORPH" }, { "SVF 24", "STATE VAR", 3, 0, "MORPH" }, { "MULTI 12", "STATE VAR", 1, 0, "MORPH" },
        { "CLIP 12", "STATE VAR", 2, 0, "CLIP" }, { "DUAL 12", "STATE VAR", 3, 0, "HIGH" },
        { "LPG", "CHARACTER", 2, 0, "VCA" }, { "PHASER", "CHARACTER", 3, 0, "STAGES" }, { "SLOPE", "CHARACTER", 3, 0, "SLOPE" },
        { "VOWEL", "VOCAL", 2, 0, "VOWEL" }, { "THROAT", "VOCAL", 3, 0, "VOWEL" },
        { "COMB +", "COMB/RESON", 1, 0, "DAMP" }, { "COMB -", "COMB/RESON", 1, 0, "DAMP" }, { "FLANGE", "COMB/RESON", 1, 0, "MIX" },
        { "RESONATOR", "COMB/RESON", 2, 0, "RATIOS" },
        { "FOLD 24", "EXPERIMENTAL", 6, 1, "FOLD" }, { "RING 24", "EXPERIMENTAL", 3, 1, "RATIO" }, { "CHAOS", "EXPERIMENTAL", 3, 0, "RATIO" },
        { "FM CUT", "EXPERIMENTAL", 1, 0, "DEPTH" }, { "CRUSH 24", "EXPERIMENTAL", 3, 1, "CRUSH" },
        { "CHIP 12", "CHIPS", 2, 0, "MODE" }, { "LED 12", "CHIPS", 1, 0, "LED" },
        { "BUTTER", "STEEP", 4, 0, "POLES" }, { "RIPPLE", "STEEP", 3, 0, "RIPPLE" }, { "ELLIPTIC", "STEEP", 4, 0, "STOP" },
        { "SCREAM 12", "CHARACTER", 2, 0, "SCREAM" },
    };
    return T[m >= 0 && m < FILTER_COUNT ? m : 0];
}

namespace fl {
// tanh as a rational (rev A's)
S88_INLINE float sat(float x) {
    if (x > 4.97f) return 1;
    if (x < -4.97f) return -1;
    const float x2 = x * x;
    return x * (135135 + x2 * (17325 + x2 * (378 + x2))) / (135135 + x2 * (62370 + x2 * (3150 + x2 * 28)));
}
// a cubic soft clip, flat from +-1.5 (at 1): the cheap saturator of the stages
S88_INLINE float csat(float x) {
    x = x > 1.5f ? 1.5f : x < -1.5f ? -1.5f : x;
    return x * (1 - x * x * (4.f / 27.f));
}
// 2^x, to about 1e-4 relative (the cutoff's audio-rate moves)
S88_INLINE float pow2f(float x) {
    x = x > 30.f ? 30.f : x < -30.f ? -30.f : x;
    const float fi = std::floor(x), f = x - fi;
    float p = 1 + f * (0.6951786f + f * (0.2261868f + f * 0.0781794f));
    int32_t b;
    std::memcpy(&b, &p, 4);
    b += int32_t(fi) * (1 << 23);
    std::memcpy(&p, &b, 4);
    return p;
}
// tan(x) for 0 <= x < 1.48 (a Pade form; an octave's warping near the top is no matter for these uses)
S88_INLINE float tanp(float x) {
    x = x < 0 ? 0.f : x > 1.45f ? 1.45f : x;
    const float x2 = x * x;
    return x * (15 - x2) / (15 - 6 * x2);
}
// a TPT one-pole low-pass: z its state, G = g / (1 + g)
S88_INLINE float lp1(float& z, float x, float G) {
    const float v = (x - z) * G, y = v + z;
    z = y + v;
    return y;
}
// a TPT state-variable step: s[0] the band state, s[1] the low; a1..a3 from g and k
S88_INLINE void svf(float* s, float x, float a1, float a2, float a3, float& lp, float& bp) {
    const float v3 = x - s[1], v1 = a1 * s[0] + a2 * v3, v2 = s[1] + a2 * s[0] + a3 * v3;
    s[0] = 2 * v1 - s[0];
    s[1] = 2 * v2 - s[1];
    lp = v2;
    bp = v1;
}
// sin(2 pi p) for any p, a parabola refined (about 1e-3)
S88_INLINE float sin2pi(double p) {
    float x = float(p - std::floor(p)) * 2 - 1; // -1..1, the sine of pi (x + 1) = -sin(pi x)
    const float y = 4 * x * (1 - std::fabs(x));
    return -(0.225f * (y * std::fabs(y) - y) + y);
}
// the triangle fold: the identity on -1..1, folded back past it
S88_INLINE float fold(float x) {
    float t = x * 0.25f + 0.25f;
    t -= std::floor(t);
    return 1 - 4 * std::fabs(t - 0.5f);
}
} // namespace fl

struct XFilter {
    static constexpr int NC = 8, LINE = 2048;
    int type = FILTER_OFF;
    float c[NC] = {}, dc[NC] = {}; // the control values now and their step per sample (c[0] g, c[1] r, c[2] s, the rest the type's)
    int left = 0;
    float sr = 48000;
    // what step() works out once a sample for both channels
    float q[16] = {};
    float aux[12] = {}; // what set() works out once a block and does not glide (SLOPE's shelves, RESONATOR's levels)
    double ph = 0;     // RING 24's carrier
    float light = 0;   // LPG: the vactrol's light (0..1)
    float st[2][16] = {}; // the states, per channel
    int lineSize = LINE;
    float* line = nullptr; // the comb types' lines, one channel after the other (2 * LINE, zero): lent by who has the filter
    int w = 0;
    bool lineUsed = false;
    bool ticks = false; // the type has state that moves every sample (tickState)
    static bool combs(int type) { return type == FILTER_COMBP || type == FILTER_COMBN || type == FILTER_FLANGE; } // (these need lines: without them they let the sound through)
    void lend(float* two,int length=LINE) { lineSize=length; line = two; lineUsed = false; if (two != nullptr) std::memset(two, 0, sizeof(float) * 2 * lineSize); }

    // fc Hz, r 0..1, s 0..1; ramp: the samples to glide over (0: jump, at a note's start)
    void set(int m, double fc, double r, double s, double rate, int ramp);
    void reset();
    void flush();
    void split(); // mono to stereo: the right channel takes up the left's state
    S88_INLINE void step() {
        if (left > 0) { for (int i = 0; i < NC; ++i) c[i] += dc[i]; --left; prep(); }
        if (ticks) tickState(); // (LPG, the combs, RING 24)
    }
    float run(int ch, float x);

private:
    void targets(int m, double fc, double r, double s, float* t) const;
    void prep();
    void prepB();
    void tickState();
};

} // namespace isd
} // namespace s88
