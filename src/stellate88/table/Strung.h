// The strings of an instrument that nobody plays, and its body, moved by what sounds near them (World.h heard). Each string is let ring at
// its own partials where it is stopped now, with what lies on it, for as long as nothing damps it. The body answers broadly, and is soon done.
// What damps a string takes it out of its reach as well: a push that built up for a second has no time to.
#pragma once
#include "Rung.h"
#include "../Deeds.h"

namespace s88 {
namespace tabletop {

template <int STRINGS, int PARTS = 12> struct Strung {
    static constexpr int WOOD = 8, MANY = STRINGS * PARTS + WOOD, FOURS = MANY / 4;
    static_assert(MANY % 4 == 0);
    static constexpr float PEAK = 0.3f, BROAD = 0.12f, GIVES = 0.9f; // (one partial, one shape of the body, and the most of what comes that goes out again: several fall together)
    static constexpr float STILL = 400;                             // what a finger takes, a second
    alignas(16) float cr[MANY] = {}, ci[MANY] = {}, in[MANY] = {}, re[MANY] = {}, im[MANY] = {};
    struct Line { double hz = 0; float secs = 0, damp = 0, reach = 0, sum = 0; int waits = 0; } line[STRINGS]; // (sum: how far it swings)
    float bodyDamp = -1, bodyLow = -1;
    double sr = 48000;
    bool rings = false, driven = false;
    float loud = 0;
    struct Due { int after = -1; float velocity = 0; uint32_t seed = 0; } due[STRINGS+1];
    int pending = 0;
    float pad[STRINGS] {};
    float freeR[STRINGS*PARTS] {}, freeI[STRINGS*PARTS] {};
    void contact(int s, float loss) {
        if (pad[s] == loss) return;
        const float scale = float(s88m::exp(-loss/sr));
        for (int k = s*PARTS; k < (s+1)*PARTS; ++k) {
            if (pad[s] == 0) { freeR[k] = cr[k]; freeI[k] = ci[k]; }
            cr[k] = freeR[k]*scale;
            ci[k] = freeI[k]*scale;
        }
        pad[s] = loss;
    }

    // A velocity discontinuity at the bridge. The initial displacement
    // stays continuous, including when a second blow reverses the motion.
    void jar(const Blow& q, float dv, float across, float cavity) {
        const float a = .26f * dv / std::sqrt(float(STRINGS));
        for (int s = 0; s <= STRINGS; ++s) {
            const bool box = s == STRINGS;
            const uint32_t seed = q.n + 977u * uint32_t(s);
            const float u = World::some(seed + 37);
            const float d = std::fabs((float(s)+.5f)/STRINGS - across);
            const float v = box ? .145f * dv * cavity :
                a * (.52f + 1.2f*u) * (.65f + .85f/(1 + 12*d*d));
            Due& p = due[s];
            if (p.after >= 0 && v < p.velocity) continue;
            if (p.after < 0) ++pending;
            p = {int(q.when + (box ? 0 : sr * (.002 + .021 * World::some(seed+79)))),v,seed};
        }
        driven = rings = true;
    }
    void arrive() {
        for (int s = 0; s <= STRINGS; ++s) {
            Due& p = due[s];
            if (p.after < 0 || p.after-- > 0) continue;
            --pending;
            const bool box = s == STRINGS;
            for (int k = 0; k < (box ? WOOD : PARTS); ++k) {
                const int j = s*PARTS+k;
                const float u = World::some(p.seed + uint32_t(k)*131u);
                const float gain = box ? std::min(1.f, 4000*in[j]) :
                    line[s].hz < 0 ? line[s].reach*in[j] :
                    line[s].reach * (.75f + .5f*u) / (1 + .52f*float(k));
                im[j] += (u < .5f ? -1.f : 1.f) * gain * p.velocity;
            }
        }
    }

    void provision(double rate) { sr = rate; rest(); }
    void rest() {
        driven = rings = false;
        loud = 0;
        pending = 0;
        for (auto& p : due) p = {};
        std::fill_n(re, MANY, 0.f); std::fill_n(im, MANY, 0.f);
        for (int s = 0; s < STRINGS; ++s) {
            line[s].sum = 0; line[s].waits = 0;
            contact(s,0);
        }
    }
    void body(const Rung::Shape* shape, float damp, float low) {
        if (damp == bodyDamp && low == bodyLow) return;
        bodyDamp = damp; bodyLow = low;
        for (int i = 0; i < WOOD; ++i) one(STRINGS * PARTS + i, double(shape[i].hz) * double(low), 6.9f / shape[i].secs * (1 + damp), 6.9f / shape[i].secs, BROAD * shape[i].loud);
    }
    // hz: as it is stopped now, over `length` of the whole. damp: what takes its ring, a second. reach: 0..1, how much gets to it
    void string(int s, double hz, float length, float secs, float damp, float reach, const Deeds& d) {
        pad[s] = 0;
        Line& l = line[s];
        if (l.hz > 0 && l.sum > 1e-6f && std::fabs(hz / l.hz - 1) > 0.02 && l.waits < 15) { ++l.waits; hz = l.hz; damp = STILL; } // (a finger comes down or leaves: what was there is over first)
        else l.waits = 0;
        l.hz = hz; l.secs = secs; l.damp = damp; l.reach = reach;
        for (int k = 1; k <= PARTS; ++k) {
            double f = hz * k; float rate = 6.9f / secs * (1 + 0.3f * float(k - 1)); const float free = rate;
            for (int i = 0; i < d.spots; ++i) { // (a mass takes a partial down by how far it swings there, never past the one under it, and rubs)
                const Deeds::Spot& q = d.spot[i]; if (q.what != Deeds::Spot::MASS || q.at >= length) continue;
                const float w = s88m::sin(3.14159265f * float(k) * q.at / length), on = w * w, m = std::max(q.share, q.wc > 0 && q.share <= 0 ? 100.f : 0.f);
                f = std::max(f / std::sqrt(1 + 2 * double(m * on)), hz * (double(k) - 0.98)); rate += 60 * std::min(0.9f, q.lost) * on;
            }
            one(s * PARTS + k - 1, f, rate + damp, free, PEAK * reach / (1 + 0.25f * float(k - 1)));
        }
    }
    void one(int j, double hz, float rate, float free, float peak) {
        if (hz > 0.4 * sr) { cr[j] = ci[j] = in[j] = 0; return; }
        const float r = s88m::exp2(-rate * 1.4426950f / float(sr)), a = 6.2831853f * float(hz / sr);
        cr[j] = r * s88m::cos(a); ci[j] = r * s88m::sin(a); in[j] = 2 * peak * (1 - s88m::exp2(-free * 1.4426950f / float(sr)));
    }
    void listen(World& w, Vec at, float level, const float* bridge, float* reply, int n) {
        const bool flying = w.bodies->flying(w.self);
        auto air = w.heard(at,GIVES*level/1.6f);
        if (!rings && !flying) {
            for (float x : air) if (std::fabs(x) >= 1e-7f) rings = true;
            if (!rings) return;
        }
        if (flying) for (int i = 0; i < n; ++i) air[i] += .4f*bridge[i];
        run(air.data(),reply,n,w.ends(n));
    }
    // adds what they give back to `out`
    void run(const float* x, float* out, int n, bool end) {
        int start = 0;
        if (!rings) {
            while (start < n && std::fabs(x[start]) < 1e-7f) ++start;
            if (start == n) return;
            rings = true;
        }
        for (int i = start; i < n; ++i) {
            loud = std::max(loud,std::fabs(x[i]));
            if (pending) arrive();
            float sum[4] = {};
            for (int g = 0; g < MANY; g += 4) for (int q = 0; q < 4; ++q) {
                const int j = g + q; const float a = cr[j] * re[j] - ci[j] * im[j] + in[j] * x[i], b = cr[j] * im[j] + ci[j] * re[j];
                re[j] = a; im[j] = b; sum[q] += a;
            }
            out[i] += sum[0] + sum[1] + sum[2] + sum[3];
        }
        if (!end) return;
        float most = 0;
        for (int s = 0; s < STRINGS; ++s) { float e = 0; for (int j = s * PARTS; j < (s + 1) * PARTS; ++j) e += re[j] * re[j] + im[j] * im[j]; line[s].sum = std::sqrt(e); most = std::max(most, e); }
        for (int j = STRINGS * PARTS; j < MANY; ++j) most = std::max(most, re[j] * re[j] + im[j] * im[j]);
        if (!pending && loud < 1e-7f && most < 1e-12f) rest();
        loud = 0;
    }
    bool quiet() const { return !rings; }
    float swings(int s) const { return std::min(1.f, 4 * line[s].sum); }
};

} // namespace tabletop
} // namespace s88
