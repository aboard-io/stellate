// What a drum does when somebody plays beside it. The upper skin swings with what comes to it, most on the notes that fit it; the air in the
// shell pushes the lower one; and on that lie the wires.
//
//   a wire      is a weight on a spring that holds it to the skin. While the skin takes it along, nothing is heard of it. When the skin falls
//               away faster than the spring can follow, the wire flies, and comes back down on it: a knock, a fifth of a thousandth of a second
//               long, as loud as the two are fast. So the buzz begins late, goes at the pace of the note, and ends when the skin has calmed
//   ten of them each held a little otherwise, for no two wires of one set are drawn alike
//   a knock     rings in the coils and in the lower skin. There is no noise in here
// Nothing in it can run away: the skins only lose, and a wire that lands keeps a third of its speed.
#pragma once
#include "World.h"
#include "../ModeBank.h"

namespace s88 {
namespace tabletop {

struct Wires {
    static constexpr int UP = 24, LOW = 8, COILS = 16, SETS = 10;
    static constexpr float OWN = 1.58e6f;                 // (what a swing of 1 at 200 Hz pulls, 1/s2: all pulls are told against it)
    static constexpr float LOWER[LOW] = { 247, 318, 402, 486, 575, 668, 815, 1010 }, COIL[COILS] = { 840, 1130, 1470, 1850, 2290, 2710, 3190, 3720, 4310, 4930, 5610, 6340, 7180, 8090, 9150, 10300 };
    unit::ModeBank upper, lower, coil;
    double sr = 48000;
    float into = 0;                                       // the air between the skins
    float low = 0, tilt = 0;                              // how far the lower skin is out, in its middle and how it leans
    struct Set { float up = 0, way = 0, lean = 0, hold = 1, skin[2] = {}, part = 0, knock = 0; bool flies = false; } set[SETS]; // (part: how far through its touch it is, 0 when it flies or lies)
    float pull = 0.05f * OWN, spring = 0, lift = 0, hum = 0;
    bool on = true, awake = false;
    int since = 0;

    static float loses(float at, double loss) { return float(std::clamp(0.3 * loss, 6., 16.) * (0.8 + 0.2 * double(at) / 200)); }
    void provision(double rate) {
        sr = rate; upper.prepare(UP, sr); lower.prepare(LOW, sr); coil.prepare(COILS, sr);
        for (int k = 0; k < COILS; ++k) {
            const float g = coil.mode(k, double(COIL[k]), 190 + 0.055 * double(COIL[k]));
            coil.b[0][k] = g * (0.55f + 0.45f * float(k % 3 == 0)) * (k & 1 ? -1.f : 1.f); coil.b[1][k] = g * s88m::cos(1.7f * float(k)); // (from the middle of the wires, and from their two sides)
            coil.op[0][k] = k < 3 ? 0.4f : k < 6 ? 0.8f : 1.7f; coil.op[1][k] = 0;
        }
        coil.count(COILS);
        for (int k = 0; k < SETS; ++k) { Set& s = set[k]; s.lean = 2 * (float(k) + 0.5f) / SETS - 1; s.hold = 0.72f + 0.62f * float((k * 7) % SETS) / (SETS - 1); }
        rest();
    }
    void rest() { upper.rest(); lower.rest(); coil.rest(); for (Set& s : set) s.up = s.way = s.part = s.knock = s.skin[0] = s.skin[1] = 0, s.flies = false; lift = hum = into = low = tilt = 0; since = 0; awake = false; }
    // the skins as they are now. hz, loss: the upper one's shapes; tune: how much higher all of it is drawn; ring 0..1
    void skins(const double* hz, const double* loss, int n, double tune, float ring) {
        const int many = std::min(n, UP);
        const double shorter = double(s88m::exp2(1.6f * (0.5f - ring)));
        for (int k = 0; k < many; ++k) {
            const double f = hz[k] * tune, s = loses(float(f), loss[k]) * shorter;
            const float g = upper.mode(k, f, s) * (hz[k] < 130 ? 0.1f : hz[k] < 260 ? (k == 0 || k == 4 ? 0.8f : 0.12f) : 0.9f / (1 + float(hz[k] * hz[k]) / 2.5e5f)); // (two shapes in which all of it goes one way, and the rest)
            upper.b[0][k] = float(2 * s) * g; upper.op[0][k] = 1; upper.op[1][k] = k & 1 ? -0.8f : 1.f; upper.oq[0][k] = 0; upper.oq[1][k] = 0;
        }
        upper.count(many);
        for (int k = 0; k < LOW; ++k) {
            const double f = double(LOWER[k]) * (0.5 + 0.5 * tune), s = (22 + 0.02 * f) * shorter;
            const float g = lower.mode(k, f, s) / (1 + 0.25f * float(k));
            lower.b[0][k] = float(2 * s) * g; lower.op[0][k] = k & 1 ? -0.6f : 1.f; lower.op[1][k] = 0;
            lower.oq[0][k] = lower.oq[1][k] = 0;
        }
        lower.count(LOW);
    }
    // tight 0..1: as they lie on the skin
    void drawn(bool lies, float tight) {
        pull = 0.0013f * OWN * s88m::exp2(4.5f * tight);
        const float w = 6.2831853f * (40 + 130 * tight); spring = w * w;
        if (lies == on) return;
        on = lies;
        // (let go they are off the skin at once; thrown on they come up from below and slap it, one after another)
        for (int k = 0; k < SETS; ++k) { Set& s = set[k]; s.part = 0; s.up = s.skin[0] + (lies ? 0.004f + 0.0011f * float((k * 3) % SETS) : 0.f); s.way = 0; s.flies = lies; }
        awake = true; since = 0;
    }
    struct Out { float hum, buzz; };
    Out tick(float x) {
        if (!awake) { if (std::fabs(x) < 1e-6f) return { 0, 0 }; awake = true; since = 0; }
        const float dt = float(1 / sr);
        float skin[2], under[2], rings[1];
        upper.free(nullptr, 0); { const unit::Real e = x; upper.step(&e, 1, skin, 2, false); }
        // the air between them is a spring, and not a stiff one
        into += 0.16f * (skin[1] + 0.06f * x - into);
        lower.free(nullptr, 0); { const unit::Real e = into; lower.step(&e, 1, under, 1, false); }
        const float moves = under[0] + 0.55f * into; // (cm a second, as it were)
        float push[2] = { 0, 0 };
        low += dt * 1256.6f * moves; low -= low * 60 * dt; tilt += dt * 1256.6f * into; tilt -= tilt * 60 * dt;
        if (on) for (Set& s : set) {
            const float z = low + 0.3f * s.lean * tilt, fast = (z - s.skin[0]) * float(sr); s.skin[0] = z;
            if (s.part > 0) { // it lies there while it touches
                push[0] += s.knock * 0.5f * (1 - s88m::cos(6.2831853f * s.part)); push[1] += s.knock * s.lean * 0.5f * (1 - s88m::cos(6.2831853f * s.part));
                s.part += dt * 4800; s.up = z;
                if (s.part >= 1) { s.part = 0; s.way = fast + s.skin[1]; }
                continue;
            }
            const float was = s.up - (z - fast * dt);
            s.way -= dt * (pull * s.hold + spring * (s.up - z)); s.up += dt * s.way;
            const float over = s.up - z;
            if (over > 0) { s.flies = true; lift = std::max(lift, over); continue; }
            const float meet = fast - s.way; s.up = z;
            if (s.flies) { s.flies = false;  const float late = std::clamp(-over / std::max(1e-12f, was - over), 0.f, 1.f); s.part = std::max(1e-4f, late * dt * 4800); s.knock = meet; s.skin[1] = 0.33f * meet; }
            else s.way = fast;
        }
        coil.free(nullptr, 0); { const unit::Real e[2] = { push[0], push[1] }; coil.step(e, 2, rings, 1, false); }
        hum = std::max(std::fabs(skin[0]), hum * (1 - 12 * dt)); lift *= 1 - 12 * dt;
        return { 0.38f * (skin[0] + 0.5f * under[0]), 1.1f * rings[0] }; // (what fits comes back a third as loud, and what does not a tenth or less)
    }
    void settle() {
        if (!awake) return;
        upper.still(); lower.still(); coil.still();
        if (upper.energy() + lower.energy() + coil.energy() < 1e-13 && lift < 1e-6f) { if (++since > 400) rest(); } else since = 0;
    }
    bool quiet() const { return !awake; }
};

} // namespace tabletop
} // namespace s88
