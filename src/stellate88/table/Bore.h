// A tube that nobody blows, and what it answers when something sounds into it: the air in it rings where the tube is as long as the wave, as it stands
// at that moment (slide, fingers, holes, dents, water). One line that holds the trip out and back, with the same Walls on it (Deeds.h) as the model that is blown.
//
//   as a horn or a cone   every harmonic of the trip           (sign 1)
//   as a cylinder         the odd ones of half the pitch       (sign -1: what comes back from the open end is turned over)
//   shut by water         the end does not turn it over, and the tube has the other row
//
// It gives back at the most what tune() is told to, at its loudest partial, so that no ring of things that hear each other can grow.
#pragma once
#include "World.h"
#include "../Deeds.h"
#include <vector>

namespace s88 {
namespace tabletop {

struct Bore {
    std::vector<float> line;
    int mask = 0, at = 0;
    double sr = 48000;
    float trip = 400, to = 400, end = 1, endTo = 1, keeps = 0.9f, corner = 0.1f, lp = 0, slow = 0, slowIn = 0, most = 0.5f, loud = 0;
    Walls walls {};
    bool wall = false;

    void provision(double rate, double lowest) { // hz of the longest trip it will have
        sr = rate; int n = 256; while (n < rate / lowest + 64) n *= 2;
        line.assign(size_t(n), 0.f); mask = n - 1; rest();
    }
    float surge = 0;
    int after = 0;
    void jar(const Blow& q, float dv) {
        surge = std::max(surge,4*dv);
        after = int(q.when);
        loud = std::max(loud,surge);
    }
    void rest() { surge = 0; std::fill(line.begin(), line.end(), 0.f); at = 0; lp = slow = slowIn = loud = 0; walls = {}; trip = to; end = endTo; }
    // once a step. hz: how often a wave goes out and back in a second. from, keep: how much of it is there (Walls). open: what it loses at the open end over that hz.
    void tune(const Deeds& d, double hz, float sign, double keep, double open, float gives) {
        settle(); // (here, and not where a run of samples ends: those are cut where a block ends, and lips make much of little)
        corner = float(1 - s88m::exp(-2 * 3.14159265 * open / sr));
        const double less = double(d.shut > 0.5f ? d.shorter : 0.f) * 0.02 / 343 * sr; // (water has filled the end of it)
        to = float(std::clamp(sr / hz * keep - less - (1 - double(corner)) / double(corner), 24., double(mask) - 8)); // (the low-pass is a part of the way)
        endTo = sign * (1 - 2 * std::clamp(d.shut, 0.f, 1.f)); most = gives; wall = d.shut > 0.5f;
        walls.set(d, double(to), 0, keep, 1, sr);
    }
    // x: what sounds into it. What comes out of it again
    float tick(float x) {
        if (surge > 0 && after-- <= 0) {
            x += surge;
            surge *= .985f;
            if (surge < 1.e-6f) surge = 0;
        }
        trip += (to - trip) * 0.002f; end += (endTo - end) * 0.004f;
        slow += (x - slow) * 0.004f; // (a breath of air is no sound)
        const int k = int(trip); const float f = trip - float(k);
        if (walls.n) walls.run([&](int back) -> float& { return line[size_t((at - back) & mask)]; }, wall ? 1.f : -1.f);
        const float back = line[size_t((at - k) & mask)] * (1 - f) + line[size_t((at - k - 1) & mask)] * f;
        lp += corner * (back - lp);
        const float in = (x - slow) * (1 - std::fabs(keeps));
        const float v = in + keeps * end * lp;
        line[size_t(at)] = std::fabs(v) < 1e-12f ? 0.f : v; at = (at + 1) & mask;
        const float y = most * (v - in + 0.7f * (walls.n ? walls.heard() : 0.f)) / keeps;
        loud = std::max(loud * 0.9998f, std::fabs(v));
        return y;
    }
    void settle() { World::settle(lp); World::settle(slow); if (loud < 1e-7f) loud = 0; }
    bool quiet() const { return loud == 0; }
};

} // namespace tabletop
} // namespace s88
