// A STRING THAT HAS PARTED, for as long as it is seen to move and until it lies: two loose ends, each a chain of points that is made
// fast at its own pin. What it held, T² L / 2 E A, is how fast it goes: all of a string that lets go runs back to its pin at
// T / sqrt(mass a metre x E A), and as it cannot go on there it buckles, whips and lies down over its neighbours or on the plate.
// Everything after the first moment is the chain's own: its weight, the air, the coil that the wire was drawn off, what it falls on.
// It is told in the string's own measure: x along it from the pins at the keys, y across it, z over it. Centimetres.
#pragma once
#include "World.h"

namespace s88 {
namespace tabletop {

struct Whip {
    static constexpr int POINTS = 7, SAID = 4 + 2 * POINTS * 3;
    static constexpr float LIES = 0.15f, PLATE = -4.5f, GAP = 0.55f; // on its neighbours; on the plate, in the gap that it left
    int key = -1, one = 0; uint32_t n = 0;
    float cm = 0, grams = 0;            // of the whole string
    float from = -30, to_ = 30;         // how far across there is room, to the rim
    float secs = 0, parted = 0.5f; bool rests = false;
    Vec at[2][POINTS], was[2][POINTS];  // (0 is the point that is held)
    float each[2] = {}, bow[2] = {}, side[2] = {}, stiff[2] = {}; // a link's length; how it was coiled, up and across, radians a centimetre
    bool lay[2][POINTS] = {};

    void parts(int key_, int one_, float where, float cm_, float grams_, float fast, float bending, uint32_t n_, float lo, float hi) {
        *this = {};
        key = key_; one = one_; n = n_; cm = cm_; grams = grams_; from = lo; to_ = hi; parted = std::clamp(where, 0.02f, 0.98f);
        for (int e = 0; e < 2; ++e) {
            const float to = e ? 1.f : -1.f, held = e ? cm : 0.f, share = e ? 1 - parted : parted;
            each[e] = cm * share / float(POINTS - 1);
            // Bending stiffness EI / l³ per link, limited for the explicit time step.
            const float l = each[e] * 0.01f, kg = std::max(1e-6f, grams * 0.001f / (cm * 0.01f) * l); stiff[e] = std::min(0.3f, bending / (l * l * l * kg) * DT * DT);
            const float lean = (some(uint32_t(e) + 1) - 0.5f) * 1.7f, up = 0.42f + 0.4f * some(uint32_t(e) + 3);
            bow[e] = (0.012f + 0.045f * some(uint32_t(e) + 5)); side[e] = (some(uint32_t(e) + 7) - 0.5f) * 0.05f;
            for (int i = 0; i < POINTS; ++i) {
                const float u = float(i) / (POINTS - 1), s = s88m::sin(3.14159f * u * (1 + float(int(some(uint32_t(e) + 9) * 3)))); // (it buckles in one, two or three)
                at[e][i] = { held - to * each[e] * float(i), 0, 0 };
                // (as much in it as the string held: most of that goes up and across, where it is free to go)
                const float v = u;
                was[e][i] = Vec { to * v * 0.55f, v * (lean * 0.6f + 0.4f * s), v * up * (0.5f + 0.35f * s) };
            }
            // Equal link masses. Normalise the actual 3-D velocities so
            // both fragments together take the kinetic share of T²L/2EA.
            float sum = 0;
            for (int i = 1; i < POINTS; ++i) {
                const Vec d = was[e][i];
                sum += dot(d, d);
            }
            const float scale = fast * DT * std::sqrt(0.6f * (POINTS - 1) / std::max(1e-15f, sum));
            for (int i = 0; i < POINTS; ++i)
                was[e][i] = at[e][i] - was[e][i] * scale;
        }
    }
    static constexpr float DT = 0.001f;
    // a millisecond of it. meets(e, x, y, speed, grams, plate): a piece of it has come down there, so fast
    template <class F> void goes(F&& meets) {
        if (key < 0 || rests) return;
        secs += DT;
        float most = 0;
        for (int e = 0; e < 2; ++e) {
            const float piece = grams * each[e] / std::max(1.f, cm);
            for (int i = 1; i < POINTS; ++i) {
                Vec& p = at[e][i]; Vec v = (p - was[e][i]) * (lay[e][i] ? 0.90f : 0.991f);
                was[e][i] = p; p = p + v; p.z -= Bodies::G * DT * DT;
            }
            for (int round = 0; round < 3; ++round) {
                // its coil: the third of three points wants to be a little off the line of the two before it
                for (int i = 1; i + 1 < POINTS; ++i) {
                    const Vec off = ((at[e][i - 1] + at[e][i + 1]) * 0.5f - at[e][i] - Vec { 0, side[e], bow[e] } * (0.5f * each[e] * each[e])) * stiff[e];
                    at[e][i] = at[e][i] + off; at[e][i + 1] = at[e][i + 1] - off * 0.5f; if (i > 1) at[e][i - 1] = at[e][i - 1] - off * 0.5f;
                }
                for (int i = 1; i < POINTS; ++i) {
                    Vec d = at[e][i] - at[e][i - 1]; const float l = std::max(1e-4f, length(d));
                    d = d * ((l - each[e]) / l);
                    if (i == 1) at[e][i] = at[e][i] - d; else { at[e][i] = at[e][i] - d * 0.5f; at[e][i - 1] = at[e][i - 1] + d * 0.5f; }
                }
            }
            for (int i = 1; i < POINTS; ++i) {
                if (Vec& p = at[e][i]; p.y < from || p.y > to_) { const float v = p.y - was[e][i].y; p.y = std::clamp(p.y, from, to_); was[e][i].y = p.y + 0.3f * v; }
                Vec& p = at[e][i]; const float floor = std::fabs(p.y) < GAP ? PLATE : LIES;
                const bool on = p.z <= floor && was[e][i].z > PLATE - 1;
                if (on) {
                    const float fast = (was[e][i].z - p.z) / DT;
                    if (fast > 35 && !lay[e][i]) meets(p.x, p.y, fast, piece, floor < 0);
                    p.z = floor; was[e][i].z = floor - 0.25f * std::max(0.f, fast) * DT; // (wire on wire gives little back)
                }
                lay[e][i] = on;
                most = std::max(most, length(p - was[e][i]) / DT);
            }
        }
        rests = secs > 0.2f && (most < 4 || secs > 1.2f);
    }
    // for its picture: its key from 1, which of the three, where it parted, how it lies; and every point: along, a 255th of its length; across, half centimetres; over it, quarters
    void tell(uint8_t* to) const {
        const auto byte = [](float v) { return uint8_t(std::clamp(v + 0.5f, 0.f, 255.f)); };
        std::fill_n(to, SAID, uint8_t(0));
        if (key < 0) return;
        to[0] = uint8_t(key + 1); to[1] = uint8_t(one); to[2] = byte(parted * 255); to[3] = rests ? 1 : 2;
        uint8_t* q = to + 4;
        for (int e = 0; e < 2; ++e) for (int i = 0; i < POINTS; ++i) { const Vec& p = at[e][i]; *q++ = byte(20 + 215 * p.x / cm); *q++ = byte(128 + 2 * p.y); *q++ = byte(24 + 4 * p.z); }
    }
private:
    float some(uint32_t i) const { return World::some(n * 2654435761u + i * 977u); }
};

} // namespace tabletop
} // namespace s88
