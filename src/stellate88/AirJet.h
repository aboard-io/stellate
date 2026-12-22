// THE AIR JET (docs/WIND.md 11): a jet of air across the mouth of a pipe, shared by the flutes (Flue.cpp) and the organ's
// pipes (Organ.cpp). The air moving in the mouth pushes the jet as it leaves; the push travels to the edge, where the jet
// blows into the pipe or out of it, and the change of that flow drives the air column (Verge 1995; Auvray et al. 2014).
// The push saturates as the jet swings clear of the edge: that sets the level and the harmonics. Eddies shed at the edge
// take a share that grows as the square of the air's speed. The pipe is a delay there and back, open or stopped.
#pragma once
#include "Bore.h"

namespace s88 {
namespace wind {
inline float softJet(float x) { // tanh to 0.4 %, odd, 1 past 4.97 (a rational of the seventh order)
    if (x > 4.97f) return 1;
    if (x < -4.97f) return -1;
    const float s = x * x;
    return x * (135135 + s * (17325 + s * (378 + s))) / (135135 + s * (62370 + s * (3150 + 28 * s)));
}
struct AirJet {
    Line pipe, jet;           // where its two delays live in the operator's memory
    double d = 64;            // the pipe's delay now (samples)
    float jg = 1, kd = 1, kv = 0.3f, norm = 1, jk = 1; // the swing, the push, the eddies, the period, what the jet follows
    float q1 = 0, l1 = 0, l2 = 0;
    bool stopped = false;
    Biquad endLp;
    WallLoss loss;
    // the pipe for a note: hz, cents to take off, the end's cutoff, the bore's radius (m). Returns the delay wanted
    double tune(double hz, double cents, double fc, double radius, double sr) {
        const double wv = 2 * PI * hz / sr, P = sr / hz * (stopped ? 0.5 : 1) * s88m::pow(2.0, cents / 1200);
        endLp.lowpass(fc < 2.2 * hz ? 2.2 * hz : fc, 0.6, sr);
        const double len = C_AIR / (stopped ? 4 : 2) / hz;
        loss.fit(2 * 3e-5 / radius * len, hz, hz * 4 < sr * 0.4 ? hz * 4 : sr * 0.4, sr);
        double re, im;
        endLp.response(wv, re, im);
        const double D = P - Biquad::phaseDelayOf(re, im, wv) - loss.phaseDelay(wv), most = pipe.mask - 4;
        norm = float(sr / hz / (2 * PI));
        return D < 3 ? 3 : D > most ? most : D;
    }
    void follow(double hz, double sr) { jk = float(1 - s88m::exp(-2 * PI * (hz < sr * 0.4 ? hz : sr * 0.4) / sr)); }
    // the push of a jet of speed u, `aim` off the edge (its eddies in that), read jd samples after it left
    float push(const float* b, int w, float u, double jd, float aim) {
        const float q = u * softJet(jg * lagrange(b, jet, w, jd) + aim), dp = kd * norm * (q - q1);
        q1 = q;
        return dp;
    }
    // the air moving in the mouth, for the jet to feel (a fast swing dies on the way: two poles)
    void feel(float* b, int w, float v) {
        l1 = kind::snap0(l1 + (v - l1) * jk);
        l2 = kind::snap0(l2 + (l1 - l2) * jk);
        wr(b, jet, w, l2);
    }
    // the air column's answer to that push: the mouth's air v; tx, the far end's. rel fades a pipe let go
    float column(float* b, int w, float dp, float rel, float& tx) {
        const float xb = lagrange(b, pipe, w, d), low = loss.run(endLp.run(xb)) * rel, pin = stopped ? low : -low;
        const float A = dp - 2 * pin, aA = A < 0 ? -A : A;
        float v = 2 * aA / (1 + std::sqrt(1 + 4 * kv * aA)); // (v + kv v^2 = A)
        if (A < 0) v = -v;
        v = v > 8 ? 8 : v < -8 ? -8 : v;
        wr(b, pipe, w, kind::snap0(v + pin));
        tx = stopped ? 0 : xb + low;
        return v;
    }
};
} // namespace wind
} // namespace s88
