// A construction estimate, in joules. See SMASHING.md. No per-instrument
// strengths. The drawn envelopes include air, so scale their mass together
// to the measured weight before estimating the energy stored at yield.
#pragma once
#include "Bodies.h"

namespace s88::tabletop {
struct Strength {
    float marked, hurt, broken, crushed, stiffness;
    static float modulus(Stuff m) { return std::max(.25f, m.stiff); }
    static float scale(float kg) { return std::sqrt(std::sqrt(std::max(.001f, kg))); }
    static float springOf(Stuff m) { return std::sqrt(modulus(m) * m.across); }
    static Strength of(const Kind& k, bool bare) {
        float mass = 0, work = 0, spring = 0, joints = 0, straps = 0;
        for (int i = 0; i < k.parts; ++i) {
            if (bare && (i < 7 || i >= 18)) continue;
            const Stuff m = made(k.madeOf(i));
            const float g = k.solids[i].volume() * m.dense;
            // Estimate 0.043% elastic strain in the assembled frame.
            // Thin metal skins buckle well before a solid bar would yield.
            mass += g;
            work += g * modulus(m) / m.dense;
            spring += g * springOf(m);
        }
        for (int i = 0; i < k.forms; ++i) {
            const Form& f = k.form[i];
            // Estimate 0.35 J per unscrewed joint between sections
            // (a 350 N strap or peg pulling out one millimetre).
            if (!f.holds && f.solids) {
                joints += .35f * float(f.parts - 1);
                // A strapped bundle has a second load path. Allow 1.55 J
                // per tied member (310 N through 5 mm), spent once.
                if (f.bundled()) straps += 1.55f * float(f.parts - 1);
            }
            for (int h = 0; h < f.holds; ++h)
                joints += f.hold[h].force * 1e-8f; // 1 mm of withdrawal
        }
        const float kg = std::max(.001f, bare ? 1.5f : k.grams * .001f);
        // A tall, narrow frame buckles in bending. Use the square
        // of the support span divided by half the unsupported height.
        // A geared shaft held by two bearings is closer to a fixed-end
        // column. Estimate half the effective buckling length.
        const float span = std::min(k.w, k.d);
        const float height = k.gear.step > 0 ? .5f * k.h : k.h;
        const float brace = std::min(1.f, 2 * span / std::max(height, 1.f));
        const float yield = kg * (mass > 0 ? .092f * work / mass : 2.f) * brace * brace + joints;
        const float stiff = brace * (mass > 0 ? spring / mass : 1.f) * scale(kg);
        return { .00001f * yield, .16f * yield, yield + straps, 5.6f * yield + straps, stiff };
    }
    int level(float j) const {
        return j >= crushed ? CRUSHED : j >= broken ? BROKEN : j >= hurt ? HURT : j >= marked ? MARKED : 0;
    }
};
}
