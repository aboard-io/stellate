// PLAYERS (docs/WIND.md 17): one simulated player heard as a section, at the price of a few reads of a line. Two people on
// one line differ in when they come in, in a pitch that wanders on its own, in a vibrato of their own once the note is
// settled, and in where they sit; a horn simulated twice agrees with itself in all four. So each further player is the
// first one read back from a line a few milliseconds late, at a delay that drifts (the drift's slope is the pitch) and
// through an all-pass of his own, so his partials are not in step with the others' and the sum neither combs nor
// sweeps as a chorus does. Shared: any model with a line of its sound, 20 ms long, can use it. Real-time rules as Kinds.h.
#pragma once
#include "Bore.h"
#include "Kinds.h"

namespace s88 {
namespace wind {
struct Players {
    static constexpr int MOST = 3; // (besides the first)
    struct One {
        float at = 0, step = 0, base = 0;    // the delay now and its step a sample; where he sits (samples)
        float p1 = 0, p2 = 0, pv = 0;        // the phases of his drift (two slow swings) and his vibrato (turns)
        float r1 = 0, r2 = 0, rv = 0, vib = 0; // their rates (turns in 16 samples), and how wide his vibrato is
        float a = 0, a2 = 0, x1 = 0, y1 = 0, x2 = 0, y2 = 0; // his all-passes
        float swing = 0, dark = 1, lp = 0;     // how far he drifts (samples), and his tone
    };
    One who[MOST];
    int n = 0;
    uint32_t clock = 0;
    float g = 1, rate = 48000;

    // the note begins: `count` players in all, 1 to 4, each drawn from the note's dice; `room`, the line's length (samples)
    void start(int count, kind::Rng& dice, double sr, int room) {
        n = count < 1 ? 0 : count > MOST + 1 ? MOST : count - 1;
        g = 1 / std::sqrt(float(n + 1)); rate = float(sr); clock = 0;
        const float ms = float(sr / 1000), t16 = float(16 / sr);
        const float span = float(room - 8) < 19 * ms ? float(room - 8) : 19 * ms;
        for (int i = 0; i < n; ++i) {
            One& w = who[i];
            w = One {};
            w.swing = (1.0f + .6f * dice.uni()) * ms; // (at .25 to .45 turns a second: 3 to 8 cents either way, and as much again from the quicker swing)
            const float edge = 1.5f * w.swing;        // (far enough from both ends of the line to drift)
            w.base = edge + (span - 2 * edge) * (float(i) + .7f * dice.uni()) / float(n);
            w.r1 = (.25f + .20f * dice.uni()) * t16; w.r2 = (.61f + .35f * dice.uni()) * t16; w.rv = (4.6f + 1.2f * dice.uni()) * t16;
            w.vib = (.08f + .10f * dice.uni()) * ms; // (4 to 9 cents)
            w.p1 = dice.uni(); w.p2 = dice.uni(); w.pv = dice.uni();
            // (a big low horn is worked out at a few thousand samples a second: past half of them the tangent turns over, and the
            // all-pass runs away)
            const auto ap = [&](double f) { const double t = s88m::tan(PI * std::min(f, .45 * sr) / sr); return float((t - 1) / (t + 1)); };
            w.a = ap(300 + 900 * double(dice.uni())); w.a2 = ap(1600 + 3200 * double(dice.uni()));
            w.dark = float(1 - s88m::exp(-2 * PI * (5000 + 5000 * double(dice.uni())) / sr));
            w.at = w.base + drift(w, 0);
        }
    }
    static float drift(const One& w, float settled) {
        const float tau = 2 * float(PI);
        return w.swing * (s88m::sin(tau * w.p1) + .35f * s88m::sin(tau * w.p2)) + settled * w.vib * s88m::sin(tau * w.pv);
    }
    // the section: `lead` the first player now, `line` his sound so far, w the place last written
    float run(const float* b, Line line, int w, float lead) {
        if (!n) return lead;
        if ((clock & 15) == 0) {
            const float t = float(clock) / rate, settled = t < .3f ? 0.f : t > .9f ? 1.f : (t - .3f) / .6f;
            for (int i = 0; i < n; ++i) {
                One& o = who[i];
                o.p1 += o.r1; o.p1 -= float(int(o.p1)); o.p2 += o.r2; o.p2 -= float(int(o.p2)); o.pv += o.rv; o.pv -= float(int(o.pv));
                const float to = kind::clip(o.base + drift(o, settled), 4, float(line.mask - 4));
                o.step = (to - o.at) / 16;
            }
        }
        ++clock;
        float sum = lead;
        for (int i = 0; i < n; ++i) {
            One& o = who[i];
            o.at += o.step;
            const float x = lagrange(b, line, w, double(o.at));
            const float y = o.a * x + o.x1 - o.a * o.y1; o.x1 = x; o.y1 = kind::snap0(y);
            const float z = o.a2 * y + o.x2 - o.a2 * o.y2; o.x2 = y; o.y2 = kind::snap0(z);
            o.lp = kind::snap0(o.lp + (z - o.lp) * o.dark);
            sum += o.lp;
        }
        return sum * g;
    }
};
} // namespace wind
} // namespace s88
