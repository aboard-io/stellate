// A THROAT WITH AN OPEN END (docs/WILD.md): what shout and syrinx blow through. The resonances of a tube shut by the folds
// and open at the lips, moved where the word puts them, in a ModeBank, so a throat may change shape at any speed and never
// makes energy. All of them up to the top are here, not the first five: a throat's higher ones are what lift a shout over 5 kHz.
//
// What the folds let through is a flow, U. What leaves the lips is U times the product of w^2 / (w^2 - W^2) over the
// resonances; written as a sum, each has a share r. The bank is pushed by the flow's running total, which is what makes its
// speed at the lips that sum. The breath's steady part is taken off the total: a stream leaning on a resonance would strike
// it each time a word moved it. The lips are a port: the air's pressure there pushes back on every resonance.
#pragma once
#include "ModeBank.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace unit {

struct Throat {
    static constexpr int most = 16;
    ModeBank bank;
    double sr = 48000, Zc = 1e6, total = 0, slow = 0, keep = 1, was = 0, U = 0, src = 0, stray = 0;
    Real e0 = 0, f0[2] = {};
    double hz[most] = {}, wide[most] = {};
    int n = 0;
    void prepare(double rate, double impedance) { sr = rate; Zc = impedance; bank.prepare(most, rate); keep = s88m::exp(-2 * 3.14159265358979 * 12 / rate); }
    void rest() { bank.rest(); total = slow = was = U = src = stray = 0; e0 = 0; }
    double Y() const { return bank.Y(1, 1); }
    double nominalY() const { return 1 / Zc; }
    // the first `given` of hz[] and wide[] are the caller's; the rest of a tube of this length follow, a step apart
    void shape(int given, double step) {
        n = given;
        double f = std::max(hz[given - 1] + .6 * step, (given + .5) * step);
        for (; n < most && f < .44 * sr; ++n, f += step) { hz[n] = f; wide[n] = 60 + .06 * f; }
        for (int i = 1; i < n; ++i) hz[i] = std::max(hz[i], hz[i - 1] + .16 * step); // (two on one spot have no shares)
        const double lips = 2 * std::sqrt(step / Zc);
        const double T = 4 * 3.14159265358979 * 3.14159265358979;
        // resonances crowded far over where a tube of this length has them would be a gain no throat has: held to four times a tube's
        double held = 4;
        for (int k = 0; k < given; ++k) { const double u = (k + .5) * step / hz[k]; held *= u * u; }
        held = std::min(1.0, held);
        for (int k = 0; k < n; ++k) {
            const double w = hz[k] * hz[k];
            double r = held;
            for (int j = 0; j < n; ++j) if (j != k) { const double v = hz[j] * hz[j]; r *= v / (v - w); }
            const float on = bank.mode(k, hz[k], 3.14159265358979 * wide[k]);
            bank.b[1][k] = Real(on * lips); bank.b[0][k] = Real(on * T * w * r / lips);
        }
        bank.count(n);
    }
    // the free step, the folds letting U through on average over this sample (m^3/s): the lips' flow with nothing before them
    double free(double flow) {
        const double next = total * keep + flow / sr;
        slow += (next - slow) * (1 - keep);
        e0 = Real(.5 * (total + next) - slow); total = next;
        bank.free(f0, 2);
        const double own = bank.Y(0, 1) * e0;
        return f0[1] + own;
    }
    // the air's pressure at the lips found: the sound a metre off, about (the lips' flow's own slope), 1 for 10 Pa
    float speak(double effort, bool books) {
        const Real e[2] = { e0, Real(effort) };
        float none[1];
        bank.step(e, 2, none, 0, books);
        double at = 0, in = 0;
        for (int i = 0; i < bank.n; ++i) { at += double(bank.b[1][i]) * bank.pm[i]; if (books) in += double(bank.b[0][i]) * bank.pm[i]; }
        if (books) src += e0 * in / sr;
        U = at;
        const double p = (at - was) * sr; was = at;
        return float(p * .0095);
    }
    double energy() const { return bank.energy(); }
};

} // namespace unit
} // namespace s88
