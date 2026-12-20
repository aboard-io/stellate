#pragma once
#include "Kinds.h"
#include "Maths.h"
#include <cmath>
namespace s88::kind {
// A damped rotating mode. Retuning changes the rotation, preserving stored energy.
// A body driven continuously uses a normalized input. A strike supplies an impulse.
struct AcousticMode {
    float re, im, a, b, loss;
    double frequency, time;
    void tune(double hz, double sr, double decay) {
        if (hz == frequency && decay == time) return;
        frequency = hz;
        time = decay;
        const double angle = 6.283185307179586 * hz / sr;
        const double r = hz < .46 * sr ? s88m::exp(-1 / (sr * decay)) : 0;
        a = float(r * s88m::cos(angle));
        b = float(r * s88m::sin(angle));
        loss = float(1 - r);
    }
    float tick(float force) {
        const float x = a * re - b * im + force;
        im = snap0(b * re + a * im);
        re = snap0(x);
        return im;
    }
    float driven(float force) { return tick(2 * loss * force); }
};
}
