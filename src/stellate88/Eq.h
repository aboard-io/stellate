// MXA-88 strip EQ (docs/STELLATE88.md 14.1): a low shelf, a bell and a high shelf per track, after the inserts and
// before the level and pan. Each band is a TPT (zero-delay-feedback) state-variable filter with Andrew
// Simper's mixes. The LOW shelf and the LOW CUT are the bilinear transform of the analog prototype (they sit where it is
// exact to 0.01 dB); the bell and the HIGH shelf are matched to the analog curve up to half the rate, so a boost at the
// top is the same shape at 44.1, 48 and 96 kHz (Eq.cpp). Every value is 0..127 as the perform controls: gains 64 = 0 dB, 0 = -15 dB, 127 = +15 dB; lowF 20..500 Hz,
// midF 200 Hz..8 kHz, highF 1.5..16 kHz; midQ 0.3..6 (log, through the defaults: 64 100 Hz, 55 1 kHz, 90 8 kHz, 51 Q 1). The coefficients glide in a line across each block
// (a ramp or a lane is heard a sample at a time). Flat (every gain 64, no LOW CUT, or off) is bypassed: the samples pass
// untouched. LOW CUT (cut, 0 off; 1..127 the LOW shelf's scale, 20..500 Hz through 100 at 64) is a 12 dB/octave
// Butterworth high-pass before the shelves (spec 14.1; SMART MIX's low end, 17.3). A second bell (mid2, mid2F, mid2Q: the first's
// scales, at rest on 3 kHz) and a HIGH CUT (top, 0 off; 1..127 from 20 kHz down to 2 kHz, 12 dB/octave), as a console's channel has:
// neither runs until it is set.
#pragma once
#include <cmath>
#include "Maths.h"

namespace s88 {

struct EqSettings {
    int on = 1;
    float low = 64, lowF = 64, mid = 64, midF = 55, midQ = 51, high = 64, highF = 90; // 100 Hz, 1 kHz, Q 1, 8 kHz exactly
    float cut = 0; // LOW CUT: 0 off
    float mid2 = 64, mid2F = 93, mid2Q = 51, top = 0; // the second bell (3 kHz, Q 1); HIGH CUT: 0 off
#ifdef __clang__
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wfloat-equal" // exact on purpose: knob values as stored, against their resting values
#endif
    bool flat() const { return !on || (low == 64 && mid == 64 && high == 64 && cut <= 0 && mid2 == 64 && top <= 0); }
    bool same(const EqSettings& o) const { return on == o.on && low == o.low && lowF == o.lowF && mid == o.mid && midF == o.midF && midQ == o.midQ && high == o.high && highF == o.highF && cut == o.cut && mid2 == o.mid2 && mid2F == o.mid2F && mid2Q == o.mid2Q && top == o.top; }
#ifdef __clang__
#pragma clang diagnostic pop
#endif
};

namespace eq {
inline double gainDb(double v) { return v >= 64 ? (v - 64) / 63 * 15 : (v - 64) / 64 * 15; }
// a log scale from lo (0) to hi (127) through mid at the default d: two log segments meeting there, so each default lands
// exactly (ui/model.js M.eqLowHz etc. are the same functions)
inline double logThrough(double v, double lo, double mid, double hi, double d) {
    return v <= d ? lo * s88m::pow(mid / lo, v / d) : mid * s88m::pow(hi / mid, (v - d) / (127 - d));
}
inline double lowHz(double v) { return logThrough(v, 20, 100, 500, 64); }
inline double midHz(double v) { return logThrough(v, 200, 1000, 8000, 55); }
inline double midQ(double v) { return logThrough(v, 0.3, 1, 6, 51); }
inline double highHz(double v) { return logThrough(v, 1500, 8000, 16000, 90); }
inline double cutHz(double v) { return v <= 0 ? 0 : lowHz(v); } // LOW CUT: 0 off
inline double topHz(double v) { return v <= 0 ? 0 : 20000 * s88m::pow(0.1, v / 127); } // HIGH CUT: 0 off (ui/model.js M.eqTopHz)
// one band's coefficients: g, k and the output mix m0 (input), m1 (band), m2 (low)
struct Band { double g = 0, k = 1.4142135623730951, m0 = 1, m1 = 0, m2 = 0; };
enum Kind { LOW_SHELF, BELL, HIGH_SHELF, HIGH_PASS, LOW_PASS };
// the power gain of a whole strip at f (every band, the LOW CUT's too; 1 when off or flat)
double stripPower(const EqSettings& s, double f, double sr = 48000);
Band design(int kind, double hz, double q, double db, double sr);
// what the band does at f, as a magnitude
double response(const Band& b, double f, double sr);
} // namespace eq

class StripEq {
public:
    void prepare(double sr);
    void reset();
    // L, R in place; s the settings for the block's end (the last block's are where it glides from)
    void process(const EqSettings& s, float* L, float* R, int n);

private:
    void designAll(const EqSettings& s, eq::Band* out) const;
    double sr = 48000;
    static constexpr int BANDS = 6;
    eq::Band prev[BANDS], next[BANDS]; // LOW, MID, HIGH, LOW CUT, MID 2, HIGH CUT
    EqSettings last;           // what prev was designed from: held still, it is not designed again
    double ic1[BANDS][2] = {}, ic2[BANDS][2] = {};
    bool live = false; // processing (not bypassed) since the last flat block
};

} // namespace s88
