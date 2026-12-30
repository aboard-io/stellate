// The rack module's operator waves and two-decay envelope, shared by FM4 and FM6.
#pragma once
#include "FmVoice.h"
#include <algorithm>

namespace s88::fmv {

// waves 0..7, from a sine: whole, squared (its peaks narrowed), half, half squared, and the four again at twice the
// speed in the cycle's first half (the second half silent; the last two of them folded up). FM6 adds 8, the full rectified sine
inline float opWave(double x, int w, bool steps) {
    if (w == 0) return steps ? sinStep(x) : sinCycle(x);
    double f = x - double((long long)x);
    if (f < 0) f += 1;
    if (w >= 4 && w <= 7) { if (f >= 0.5) return 0; f *= 2; }
    const float s = steps ? sinStep(f) : sinCycle(f);
    const float a = s < 0 ? -s : s;
    switch (w) {
    case 1: case 5: return s * a;
    case 2: return s > 0 ? s : 0;
    case 3: return s > 0 ? s * s : 0;
    case 6: case 8: return a;
    case 7: return s * s;
    default: return s;
    }
}

struct Eg4 { float att; int ix; };    // dB down; 0 attack, 1 first decay, 2 second decay, 3 release, 4 done

// a rate (with the key's scaling in) as dB a second; the time it takes to fall the whole 96 dB halves every four
inline double dbPerSec(int r) { return r <= 0 ? 0 : 96.0 / (0.0067 * s88m::exp2((63 - std::min(63, r)) / 4.0)); }
inline int keyScale(int key, int rs) { return std::clamp((key - 12) / 3, 0, 31) >> (3 - std::clamp(rs, 0, 3)); }
inline int effRate(int r, int ks, int tOff) { return r <= 0 ? 0 : std::clamp(2 * r + ks - tOff, 1, 63); }
inline float susAtt(int d1l) { return d1l <= 0 ? 96.f : float(15 - std::min(15, d1l)) * 3.f; }

inline void egRun(Eg4& e, double dt, const uint8_t* o, int ks, int tOff, int rev) {
    while (dt > 0 && e.ix < 4) {
        switch (e.ix) {
        case 0: { // the attack: from far down quickly, slowing as it nears the top
            const int r = effRate(o[AR], ks, tOff);
            if (r >= 62) { e.att = 0; e.ix = 1; break; }
            if (r <= 0) return;
            const double k = 3.5 / (96.0 / dbPerSec(r) / 5); // (an attack takes about a fifth of the same rate's decay)
            e.att = float((e.att + 3) * s88m::exp(-k * dt) - 3);
            if (e.att <= 0) { e.att = 0; e.ix = 1; }
            return; }
        case 1: {
            const float s = susAtt(o[D1L]);
            if (e.att >= s) { e.ix = 2; break; }
            const double v = dbPerSec(effRate(o[D1R], ks, tOff));
            if (v <= 0) return;
            const double need = (s - e.att) / v;
            if (need > dt) { e.att += float(v * dt); return; }
            e.att = s; dt -= need; e.ix = 2;
            break; }
        case 2: {
            const double v = dbPerSec(effRate(o[D2R], ks, tOff));
            e.att = float(std::min(96.0, e.att + v * dt));
            if (e.att >= 96) e.ix = 4;
            return; }
        default: { // the release; past 24 dB down the reverb rate's slower tail, when it is set
            int r = std::min(63, 4 * std::clamp(int(o[RR4]), 0, 15) + 2 + ks - tOff);
            if (rev > 0 && e.att > 24) r = std::min(r, 32 - 3 * rev);
            e.att = float(std::min(96.0, e.att + dbPerSec(std::max(1, r)) * dt));
            if (e.att >= 96) e.ix = 4;
            return; }
        }
    }
}

} // namespace s88::fmv
