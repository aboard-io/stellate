// The engine's filters (spec section 12): every mode is zero-delay-feedback (topology-preserving
// transform), so it stays stable however fast its cutoff moves, and its coefficients glide sample by sample
// across a control block instead of stepping every 16 samples (no zipper under fast envelopes and LFOs).
//
//   LOW 12, BAND, HIGH, NOTCH  a TPT state-variable filter (Simper/Zavalishin), states in double
//   LOW 24                     a ZDF transistor ladder: four TPT one-poles and their feedback solved without a
//                              delay; the solved input saturates (tanh), so the resonance sings without blowing up
//   ACID 24                    the same ladder made nonlinear in every stage (each stage an OTA, its gain the
//                              saturator's slope at the last sample, the cheap way of solving a nonlinear ZDF):
//                              the resonance squelches and compresses with level as an acid bass's does, and it is
//                              stable at any setting because every stage's gain is at most the linear one
//
// The mapping is rev A's, unchanged: the caller turns cut (0..127) into Hz as 20 * 2^(c / 127 * 9.8), and res
// (0..1) into the SVF's damping k = 2 - 1.92 res and the ladders' feedback K = 4.3 res (self-oscillation from
// about 93%). GRIT (the fixed-point DSP) rounds the SVF's states to 1/2048, as rev A did.
//
// Every type after ACID 24 (LOW 6 .. CRUSH 24, spec section 50) is the library's (FilterLib.h): an XFilter, with SHAPE.
#pragma once
#include <cmath>
#include "FilterLib.h"
#ifndef S88_INLINE
#if defined(__GNUC__) || defined(__clang__)
#define S88_INLINE __attribute__((always_inline)) inline
#else
#define S88_INLINE __forceinline
#endif
#endif

namespace s88 {
namespace isd {

struct Filter {
    int mode = FILTER_OFF;
    bool grit = false;
    // the coefficients now, and their step per sample towards the targets set() was given
    float g = 0, k = 2, dg = 0, dk = 0;
    int left = 0;
    double a1 = 1, a2 = 0, a3 = 0; // SVF, from g and k
    double tanX = -1; float tanY = 0; // set()'s last tan
    float G = 0, inv = 1;           // ladder: the one-pole's gain and the feedback solve's 1 / (1 + K G^4)
    double s[2][2] = {};  // SVF integrators, per channel
    float z[2][4] = {};   // ladder integrators, per channel
    float nd[2][5] = {};  // ACID: the nodes (input and the four stages) at the last sample, for the stages' gains
    XFilter xf;           // the library's types (mode >= FILTER_FIRST_X)

    // fc in Hz, res 0..1; ramp: samples to glide over (0: jump, as at a note's start); shape 0..1 (the library's types)
    void set(int m, double fc, double res, double sr, bool gritOn, int ramp = 0, double shape = 0.5);
    void reset();
    void flush(); // states that have decayed into denormal range go to zero
    void coeffs() { // the mode's own (ACID works its gains out every sample)
        if (mode == FILTER_LP24) {
            G = g / (1 + g);
            const float G2 = G * G;
            inv = 1 / (1 + k * G2 * G2);
        } else if (mode != FILTER_ACID) {
            const double gg = g, kk = k;
            a1 = 1 / (1 + gg * (gg + kk));
            a2 = gg * a1;
            a3 = gg * a2;
        }
    }
    S88_INLINE void step() {
        if (left > 0) { g += dg; k += dk; --left; if (mode != FILTER_ACID) coeffs(); }
        if (mode >= FILTER_FIRST_X) xf.step();
    }
    S88_INLINE void tick(float& L, float& R) {
        step();
        L = run(0, L);
        R = run(1, R);
    }
    // a voice that has been mono so far (left = right): one channel's work, both channels' output
    S88_INLINE float tickMono(float x) {
        step();
        return run(0, x);
    }
    // from mono to stereo: the right channel takes up from the left's state (they were the same signal)
    void split() {
        s[1][0] = s[0][0]; s[1][1] = s[0][1];
        for (int q = 0; q < 4; ++q) z[1][q] = z[0][q];
        for (int q = 0; q < 5; ++q) nd[1][q] = nd[0][q];
        if (mode >= FILTER_FIRST_X) xf.split();
    }
    S88_INLINE float run(int c, float in) {
        switch (mode) {
        case FILTER_LP24: return ladder(c, in);
        case FILTER_ACID: return acid(c, in);
        case FILTER_OFF: return in;
        case FILTER_LP12: case FILTER_BAND: case FILTER_HIGH: case FILTER_NOTCH: return svf(c, in);
        default: return xf.run(c, in);
        }
    }

private:
    S88_INLINE float svf(int c, float in) {
        const double x = in;
        double& ic1 = s[c][0];
        double& ic2 = s[c][1];
        const double v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
        ic1 = 2 * v1 - ic1;
        ic2 = 2 * v2 - ic2;
        if (grit) { ic1 = std::round(ic1 * 2048) / 2048; ic2 = std::round(ic2 * 2048) / 2048; }
        return float(mode == FILTER_LP12 ? v2 : mode == FILTER_BAND ? v1 : mode == FILTER_HIGH ? x - k * v1 - v2 : x - k * v1);
    }
    static float sat(float x) { // tanh, as a rational (rev A's ftanh)
        if (x > 4.97f) return 1;
        if (x < -4.97f) return -1;
        const float x2 = x * x;
        return x * (135135 + x2 * (17325 + x2 * (378 + x2))) / (135135 + x2 * (62370 + x2 * (3150 + x2 * 28)));
    }
    S88_INLINE float ladder(int c, float x) {
        const float G2 = G * G, G3 = G2 * G, K = k;
        float* zz = z[c];
        const float Sg = (G3 * zz[0] + G2 * zz[1] + G * zz[2] + zz[3]) * (1 - G);
        float y = sat((x - K * Sg) * inv);
        for (int q = 0; q < 4; ++q) {
            const float vv = (y - zz[q]) * G;
            const float yy = vv + zz[q];
            zz[q] = yy + vv;
            y = yy;
        }
        return y * (1 + K * 0.3f);
    }
    // a stage's saturator is x / sqrt(1 + x^2); linearised at its last value v it is a gain of 1 / sqrt(1 + v^2)
    static float slope(float x) { return 1 / std::sqrt(1 + x * x); }
    float acid(int c, float x) {
        const float gg = g, K = k;
        float* zz = z[c];
        float* n = nd[c];
        // each stage: y_n = (s_n + g T_{n-1} y_{n-1}) / (1 + g T_n). The T's come first from the last sample's
        // nodes, then once more from the nodes that solve gives (a second pass: without it the loop can ring at
        // the top of the band when the cutoff is high)
        float a[4], b[4], y = 0;
        for (int pass = 0; pass < 2; ++pass) {
            float T[5];
            for (int q = 0; q < 5; ++q) T[q] = slope(n[q]);
            for (int q = 0; q < 4; ++q) {
                const float d = 1 / (1 + gg * T[q + 1]);
                a[q] = gg * T[q] * d;
                b[q] = zz[q] * d;
            }
            // y4 = A u + B, and u = x - K y4, solved without a delay
            const float A = a[0] * a[1] * a[2] * a[3];
            const float B = ((b[0] * a[1] + b[1]) * a[2] + b[2]) * a[3] + b[3];
            y = x - K * (A * x + B) / (1 + A * K);
            n[0] = y;
            for (int q = 0; q < 4; ++q) {
                y = a[q] * y + b[q];
                n[q + 1] = y;
            }
        }
        for (int q = 0; q < 4; ++q) zz[q] = 2 * n[q + 1] - zz[q];
        return y * (1 + K * 0.3f);
    }
};

} // namespace isd
} // namespace s88
