// The music box (ui/table/things/comb). In C++ and not in SPL because where its disc is comes from another wheel within the same
// sixteen samples, and its teeth, the wood and a knock all meet in one bank of modes (ModeBank.h).
//
//   the disc    lies flat, turned by what touches its teeth. A pin's place round it is when, and how near the middle is which
//               tooth: the longest is at the rim, the shortest farthest in
//   a tooth     is a strip of steel held at one end and weighted under its tip: three modes, at 1, 6.2 and 17.1. A pin bends it
//               up and lets it go. Before it does, it has touched it, and that stills what still rang of it
//   the comb    is one piece of steel, so a little of every note goes into the other teeth
//   the wood    is what most of it is heard through (Board.h)
#pragma once
#include "Board.h"
#include "Pins.h"

namespace s88 {
namespace tabletop {

class Comb : public Thing {
    using D = dials::comb;
    static constexpr int MOST = 15, EACH = 3;
    struct Body {
        double own = 0, at = 0;
        float belt = 0, rev = 0, pace = 0, hit = 0, wet = 0, shake = 0;
        int tooth = 0, blows = 0;
    } b;
    struct Due { int at = -1, tooth = 0; float force = 0; uint32_t n = 0, peg = 0; } due[8];
    unit::ModeBank steel;
    Board wood;
    float tuned[MOST] = {}, rings = -1, hard = -1, shiver = 0, loud = 0, tap = 0;
    int lasted = STEP;
    double sr = 48000;
    bool sounding = false;

    static float noteOf(const World& w, int tooth) { return w.degree(int(w.dial(D::DEGREE)) - 1 + tooth, int(w.dial(D::OCTAVE))); }
    static int toothOf(const World& w, float high) { const int n = int(w.dial(D::TEETH)); return std::clamp(int(high * float(n) - 0.005f), 0, n - 1); }
    void shape(World& w) {
        static constexpr double AT[EACH] = { 1, 6.2, 17.1 }, SIZE[EACH] = { 1, 0.30, 0.13 };
        const float ring = w.dial(D::RING) * 0.01f, sharp = w.dial(D::HARD) * 0.01f;
        const bool all = ring != rings || sharp != hard;
        rings = ring; hard = sharp;
        const double longer = double(s88m::pow(16.f, ring - 0.5f));
        for (int k = 0; k < MOST; ++k) {
            const float note = noteOf(w, k);
            if (!all && note == tuned[k]) continue;
            tuned[k] = note;
            const double hz = 440 * std::pow(2.0, (double(note) - 69) / 12);
            for (int j = 0; j < EACH; ++j) {
                const int i = k * EACH + j;
                const double f = hz * AT[j] * (j ? 1 + 0.03 * (World::some(uint32_t(i) * 91u + 7u) - 0.5) : 1);
                const float g = steel.mode(i, f, (1.0 + 0.0016 * f + (j ? 5.0 * j : 0.0)) / longer);
                steel.b[0][i] = g * float(SIZE[j]);
                steel.op[0][i] = g * float(j == 0 ? 1 : j == 1 ? 0.8 : 0.6);
                steel.oq[0][i] = 0;
            }
        }
    }
    void pluck(int tooth, float force, uint32_t n, uint32_t peg) {
        const auto some = [&](uint32_t k) { return World::some(n * 31u + k * 977u) * 2 - 1; };
        for (int j = 0; j < EACH; ++j) {
            const int i = tooth * EACH + j;
            steel.p[i] *= 0.12f; steel.q[i] *= 0.12f;
            // (a round pin lets go slowly, and the high modes have settled by then)
            // (and one that bends it far lets go of it all at once: a loud note is a brighter one)
            const float bite = 0.35f + 1.5f * force * force, size = j == 0 ? 1.f : (j == 1 ? 0.16f + 0.75f * hard : 0.05f + 0.85f * hard * hard) * bite;
            steel.q[i] += force * size * (1 + (j ? 0.2f : 0.05f) * some(uint32_t(j)) + (j ? 0.6f * (World::some(peg + uint32_t(j) * 977u) * 2 - 1) : 0.f)); // (a pin's own edge, the same each time)
            steel.p[i] += force * size * 0.12f * some(uint32_t(j) + 9);
        }
        for (int i = 0; i < MOST * EACH; i += EACH) if (i != tooth * EACH) steel.p[i] += force * 0.022f * some(uint32_t(i) + 40);
        tap += force * (0.25f + 0.5f * hard) * (1 + 0.3f * some(77));
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { sr = rate; steel.prepare(MOST * EACH, rate); wood.prepare(rate, 172, 1.088, 14, 600); reset(); }
    void reset() override {
        steel.rest(); wood.rest(); steel.count(MOST * EACH);
        for (float& t : tuned) t = -1;
        for (Due& q : due) q = {};
        rings = hard = -1; shiver = loud = tap = 0; lasted = STEP; sounding = false;
    }
    void begin(World&) override { b = Body(); }
    void seam(World&) override { b.wet = 0; }
    void turned(World&, float rev) override { b.belt = rev; }
    float turns() const override { return b.rev; }
    void drive(World& w, double& from, double& to) override {
        from = b.own;
        b.own += double(b.belt) * double(w.me().steps()) * w.span / w.sr;
        to = b.own;
        b.belt = 0;
    }
    void step(World& w) override {
        for (Due& q : due) if (q.at >= 0) q.at = std::max(0, q.at - lasted);
        lasted = w.span;
        const double gear = pins::gearOf(w.dial(D::GEAR));
        const float worn = w.dial(D::WORN) * 0.01f, pace = float((w.rim[w.self].to - w.rim[w.self].from) * w.sr / w.span);
        b.at = b.own = w.rim[w.self].to;
        b.pace += (pace - b.pace) * std::min(1.f, w.dt * 30); World::settle(b.pace);
        b.rev = b.pace * float(gear) / float(w.me().steps());
        b.hit *= 1 - std::min(1.f, w.dt * 5); World::settle(b.hit);
        b.wet *= 1 - w.dt * 0.08f; World::settle(b.wet);
        b.shake *= 1 - std::min(1.f, w.dt * 8); World::settle(b.shake);
        if (w.dial(D::HAMMER) <= 0) return;
        pins::pass(w, gear, worn, [&](const pins::Passed& q) {
            const int tooth = toothOf(w, q.high);
            const bool beat = std::fabs(std::fmod(q.step, 4.f)) < 0.3f; // (those on the beat stand a little prouder)
            const float force = (beat ? 0.76f : 0.62f) * q.lift * (1 + (0.18f + 0.1f * worn) * q.own(1) + 0.05f * (World::some(q.n) * 2 - 1));
            b.hit = 1; b.tooth = tooth; ++b.blows;
            w.hit(int(noteOf(w, tooth)), force, float(q.at));
            if (!w.unheard(q.at)) for (Due& d : due) if (d.at < 0) { d = { q.at, tooth, force, q.n, q.peg() }; break; }
        });
    }
    void transmitted(World& w, const Blow&, float dv) override { knocked(w,dv); }
    void knocked(World& w, float how) override { b.shake = std::min(1.f, b.shake + how); if (!w.silent) shiver = std::max(shiver, how); }
    void wetted(World&, float grams) override { b.wet = std::min(1.f, b.wet + grams * 0.03f); }

    void play(World& w, const Sound&, Sound& out, int n) override {
        if (w.into == 0 || rings < 0) shape(w);
        const float level = w.dial(D::LEVEL) * 0.01f, box = w.dial(D::BOX) * 0.01f, gain = level * level * 0.62f;
        const float damp = b.wet > 0.01f ? 1 - 14 * b.wet * float(1 / sr) : 1;
        if (shiver > 0.01f) { for (int k = 0; k < MOST; ++k) steel.p[k * EACH] += shiver * 0.10f * (World::some(uint32_t(w.now) * 7u + uint32_t(k)) * 2 - 1); tap += shiver; shiver = 0; }
        const float knock = 26 * float(sr / 48000); // (a blow of one sample is as much at any rate)
        float peak = 0;
        for (int x = 0; x < n; ++x) {
            for (Due& q : due) if (q.at >= 0 && q.at <= w.into + x) { pluck(q.tooth, q.force, q.n, q.peg); q.at = -1; }
            float v = 0; const Real0 nothing;
            steel.free(nullptr, 0);
            steel.step(&nothing.is, 1, &v, 1, false);
            if (damp < 1) for (int i = 0; i < steel.n; ++i) { steel.p[i] *= damp; steel.q[i] *= damp; }
            const float board = wood.tick(v * 0.9f + tap * knock);
            tap = 0;
            v = (v * (1 - 0.72f * box) + board * box * 1.05f) * gain;
            peak = std::max(peak, std::fabs(v));
            out.l[0][x] = out.r[0][x] = v;
        }
        loud = std::max(peak, loud * (1 - 0.0008f * float(n)));
        if (w.into + n >= w.span) { steel.still(); wood.still(); }
        sounding = loud > 2e-6f;
        if (!sounding) { steel.rest(); wood.rest(); }
    }
    bool quiet() const override {
        for (const Due& q : due) if (q.at >= 0) return false;
        return !sounding && shiver <= 0.01f && std::fabs(b.rev) < 1e-4f && std::fabs(b.belt) < 1e-6f;
    }
    // where its rim is and how fast it goes by; the last tooth, and how it rings; how many there were; water; the shaking
    int tell(float* to) const override { to[0] = float(std::fmod(b.at, 65536.)); to[1] = b.pace; to[2] = float(b.tooth); to[3] = b.hit; to[4] = float(b.blows % 4096); to[5] = b.wet; to[6] = b.shake; return 7; }

private:
    struct Real0 { unit::Real is = 0; };
};

} // namespace tabletop
} // namespace s88
