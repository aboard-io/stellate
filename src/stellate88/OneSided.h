// ONE-SIDED CONTACT (docs/GUITAR.md section 10): a thing that swings and something close to it that it may hit but never
// hold. A string and a fret, a sitar's flat bridge, a fingerboard, a drum skin and its wires, a loose screw. The part
// knows nothing of what swings: it is told how far that has come and how fast it goes, and answers with a push.
//
// The obstacle is a spring of stiffness K that only pushes, with a loss. What it holds is kept as psi, the root of twice
// its energy, and moved by the work done on it and by nothing else:
//     push  J    = root (psi0 + psi1) / 2 + loss vm          root = sqrt(K)
//     store psi1 = psi0 + root vm                            vm = the mean of the speeds before and after the push
// So J vm is what the swinging thing gives, psi^2 / 2 what is stored, loss vm^2 what is lost, to the rounding of the
// numbers and for any stiffness: it cannot add energy and cannot blow up, and it is one division, no search (the scalar
// auxiliary variable of Bilbao, Ducceschi and Zama 2023; van Walstijn and Bridges 2016 for the strings).
//
// It does not alias where the thing hit is a set of modes: the push only ever sets modes ringing, and none lies over half
// the sample rate. What is left is when, within a sample, a hit falls. A spring at least `SOFTEST` samples soft spreads
// each hit over several, and that is under the modes' own ring (tests/one-sided.cpp measures it).
//
// Units: any, so long as they agree. Time is in samples: a speed is a distance a sample, `take` the speed a unit push
// takes away (one over the mass; for modes, the sum of shape^2 / mass).
//
// To hang a loose screw on any model: read its place and speed where the screw is, call push(), take the push off its
// speed there. A screw with a weight of its own is the same: give it the distance between the two, take = 1/m + 1/M.
#pragma once
#include <algorithm>
#include <cmath>

namespace s88::contact {

constexpr float SOFTEST = 3; // samples: the least time constant of a contact against a string

struct OneSided {
    float gap;  // how far off it rests
    float root; // the root of its stiffness
    float loss; // what it takes by speed
    float psi;  // the root of twice what it holds
    // place: how far the thing has come toward it; speed: how fast it comes, before the push. The push: take it off
    float push(float place, float speed, float take) {
        if (place <= gap) { psi = 0; return 0; }
        const float half = 0.5f * root * root + loss;
        const float J = (root * psi + half * speed) / (1 + 0.5f * half * take);
        if (!(J > 0)) { psi = 0; return 0; } // (it cannot pull: what it still held is lost)
        psi = std::max(0.f, psi + root * (speed - 0.5f * take * J));
        return J;
    }
    bool touching() const { return psi > 0; }
};

// an obstacle against something of wave impedance Z (force a speed, per second), with a time constant of `soft` seconds and
// a loss as a share of the impedance: the same contact at any sample rate
inline OneSided against(double Z, double gap, double soft, double loss, double sr) {
    const double t = std::max(soft, SOFTEST / sr);
    return { float(gap), float(std::sqrt(2 * Z / t) / sr), float(2 * loss * Z / sr), 0.f };
}

} // namespace s88::contact
