// PLACE (docs/STELLATE88.md section 67): a track put somewhere around the listener, cheaply. The track's two channels
// are summed to one source, which is then:
//   - PHONES: heard through a parametric head, no measured data: each ear's arrival time (the interaural time
//     difference, ITD: the spherical head's (a / c)(theta + sin theta) for the source's lateral angle), its shadow
//     (the interaural level difference, ILD: a one-pole, one-zero shelf per ear whose high gain goes from +6 dB facing
//     the source to -19 dB behind the head, as the rigid sphere's does) and the pinna's notch (a notch whose frequency
//     climbs with elevation, 6 to 11 kHz, and a little dulling for a source behind)
//   - SPEAKERS: positioned by phase and delay across two speakers, the early-90s way: a constant-power pan inside the
//     speakers; beyond them, the far speaker gets the source inverted, a fraction of a millisecond late and dulled, which
//     cancels some of what that ear hears of the near speaker and throws the image wider than the pair
// Either way, distance lowers the level (2 m is as it was) and, with AIR, dulls it (a one-pole whose corner falls with
// distance), and with DOPPLER delays it (distance / c): a moving source bends its pitch. Every value glides across a
// block of 16 samples.
#pragma once
#include "Model.h"
#include <vector>

namespace s88 {

struct Spatial {
    static constexpr double HEAD = 0.0875, C = 343; // the head's radius (m), the speed of sound (m/s)
    // the ITD (s) for a direction: positive, the right ear hears it first
    static double itdOf(double azDeg, double elDeg);
    // the shadow's high-frequency gain at an ear (the sphere's alpha), for the angle between the source and the ear's axis
    static double shadowOf(double angleDeg);
    // an ear's angle to the source (degrees, 0 on its axis), right ear or left
    static double earAngle(double azDeg, double elDeg, bool right);
    static double gainOf(double dist) { return dist <= 1 ? 2.0 : 2.0 / dist; } // (2 m: unity; nearer, up to +6 dB)
    static double airHzOf(double dist);
    static double notchHzOf(double elDeg); // (6.3 .. 10 kHz up the elevations)

    void prepare(double sr);
    void reset();
    // (bend: how much of the true Doppler shift, 1 as it is; dist * bend at most 50)
    // in place: L and R summed, then placed, by render (PLACE_PHONES or PLACE_SPEAKERS), at az, el, dist
    void process(int render, float az, float el, float dist, bool doppler, bool air, float* L, float* R, int n, float bend = 1);
    bool fresh = true;

private:
    struct One { float b0 = 1, b1 = 0, a1 = 0, x1 = 0, y1 = 0; float run(float x) { const float y = b0 * x + b1 * x1 - a1 * y1; x1 = x; y1 = y; return y; } };
    struct Bq { float b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, z1 = 0, z2 = 0; float run(float x) { const float y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; return y; } };
    struct Target { float dL = 0, dR = 0, gL = 1, gR = 1, cross = 0, crossD = 0, notchDepth = 0, back = 0; One shL, shR; float air = 1, notchW = 0; };
    void targets(int render, float az, float el, float dist, bool doppler, bool air, float bend, Target& t) const;
    double sr = 48000;
    std::vector<float> line; // the source, for the ears' and the distance's delays
    int w = 0;
    Target now;              // where the last block ended
    One shL, shR, airLp, xLp, backL, backR;
    Bq ntL, ntR;
    float ntW = -1;
    float airK = 1;
};

} // namespace s88
