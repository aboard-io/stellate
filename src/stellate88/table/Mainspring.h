// The spring drive (ui/table/things/mainspring). In C++ and not in SPL because every wheel that touches it, and every wheel
// that touches those, takes its place in the song from here within the same sixteen samples.
//
//   the train   where the great wheel is, is where the song is: a step of its rim to a sixteenth. So a wheel of 16 goes round
//               once a bar and one of 5 crosses it, for as long as the song is, and a jump finds them all where they would be.
//               By itself it turns at its own speed, whether or not the song plays
//   out of beat the escapement of a clock that does not stand level: every second tick comes late, and all that the train
//               strikes with it
//   by hand     HAND turns the train on or back from where it is, and what the pegs pass meanwhile they strike
//   the tick    a tooth lands on a pallet and slides off it: two small blows some milliseconds apart, on a brass plate with
//               a wooden case under it. The pallets are not alike, so it says tick and then tock
#pragma once
#include "World.h"

namespace s88 {
namespace tabletop {

class Mainspring : public Thing {
    using D = dials::mainspring;
    struct Body {
        double at = 0;               // sixteenths, before the tick is put out of beat
        float hand = 0, rev = 0, pace = 0, wound = 1, shake = 0, belt = 0;
        int ticks = 0;
    } b;
    struct Ring { float re = 0, im = 0, c = 1, s = 0; };
    static constexpr int RINGS = 7, MOST = 4;
    Ring ring[RINGS];
    struct Blow { int at = -1; float how = 0; bool tock = false; } due[MOST];
    double sr = 48000;
    float loud = 0;
    double beat = 0.5;               // how late the second tick is, as it was last
    int lasted = STEP;               // samples

    // time put out of beat: the first tick of each pair takes `late` of the two, the second the rest
    static double beaten(double p, double late) {
        const double k = std::floor(p * 0.5), u = p * 0.5 - k;
        return 2 * (k + (u < late ? u / late * 0.5 : 0.5 + (u - late) / (1 - late) * 0.5));
    }
    double late(const World& w) const { return double(w.dial(D::BEAT)) * 0.01; }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { sr = rate; reset(); }
    void reset() override {
        static constexpr float HZ[RINGS] = { 236, 418, 1310, 2140, 3260, 4730, 6900 }, FALL[RINGS] = { 0.020f, 0.014f, 0.010f, 0.012f, 0.008f, 0.005f, 0.003f };
        for (int i = 0; i < RINGS; ++i) {
            const float a = 6.2831853f * HZ[i] / float(sr), k = s88m::exp(-1.f / (FALL[i] * float(sr)));
            ring[i] = { 0, 0, s88m::cos(a) * k, s88m::sin(a) * k };
            if (HZ[i] > 0.45f * float(sr)) ring[i].c = ring[i].s = 0;
        }
        for (Blow& q : due) q = {};
        loud = 0;
        lasted = STEP;
    }
    void begin(World& w) override {
        b = Body();
        b.hand = w.dial(D::HAND);
        b.at = w.pos16;
        if (w.dial(D::CLOCK) == 1) b.at = w.running && w.inc16 > 0 ? b.at * double(w.dial(D::SPEED)) / (w.inc16 * w.sr * 15) : 0;
    }
    void seam(World&) override {}
    // the song's place, or its own: from here on the wheels have it
    void drive(World& w, double& from, double& to) override {
        const int clock = int(w.dial(D::CLOCK));
        double next = b.at;
        if (clock == 0) { if (w.running) { b.at = w.pos16; next = b.at + w.inc16 * w.span; } }
        else if (clock == 1) next = b.at + double(w.dial(D::SPEED)) / 15 / w.sr * w.span;
        const double l = beat = late(w);
        const float hand = w.dial(D::HAND);
        from = beaten(b.at, l) + double(b.hand);
        to = beaten(next, l) + double(hand);
        b.at = next;
        b.hand = hand;
    }
    void step(World& w) override {
        const World::Rim r = w.rim[w.self];
        const float rate = float((r.to - r.from) / (w.span / w.sr));
        b.rev += (rate / w.put[w.self].steps() - b.rev) * std::min(1.f, w.dt * 30); World::settle(b.rev);
        b.pace += (rate - b.pace) * std::min(1.f, w.dt * 30); World::settle(b.pace);
        b.wound += ((std::fabs(rate) > 0.01f ? 1.f : 0.f) - b.wound) * w.dt * 3; World::settle(b.wound);
        b.shake *= 1 - std::min(1.f, w.dt * 9); World::settle(b.shake);
        for (Blow& q : due) if (q.at >= 0) q.at = std::max(0, q.at - lasted);
        lasted = w.span;
        const double lo = std::min(r.from, r.to) - 1e-6, hi = std::max(r.from, r.to) - 1e-6, k = std::ceil(lo); // (Pegwheel.h's EDGE)
        if (hi > lo && k < hi) {
            ++b.ticks;
            const float when = float((r.to < r.from ? hi - k : k - lo) / (hi - lo)) * float(w.span), how = 0.75f + 0.25f * w.dice(uint32_t(int64_t(k)) * 31u);
            const bool tock = (int64_t(k) & 1) != 0;
            if (!w.unheard(int(when))) put(int(when), how, tock);
            if (!w.silent) put(int(when) + int((tock ? 0.0052 : 0.0041) * sr), how * 0.42f, tock);
        }
    }
    void put(int at, float how, bool tock) { for (Blow& q : due) if (q.at < 0) { q = { at, how, tock }; return; } }
    void knocked(World&, float how) override { b.shake = std::min(1.f, b.shake + how * 2); }
    float turns() const override { return b.rev; }
    void play(World& w, const Sound&, Sound& out, int n) override {
        static constexpr float TICK[RINGS] = { 0.55f, 0.40f, 0.30f, 0.62f, 0.55f, 0.24f, 0.10f }, TOCK[RINGS] = { 0.70f, 0.60f, 0.62f, 0.30f, 0.26f, 0.12f, 0.04f };
        const float level = w.dial(D::TICK) * w.dial(D::TICK) * 0.55f;
        float most = 0;
        for (int x = 0; x < n; ++x) {
            for (Blow& q : due) if (q.at >= 0 && q.at <= w.into + x) {
                for (int i = 0; i < RINGS; ++i) ring[i].im += (q.tock ? TOCK : TICK)[i] * q.how;
                q.at = -1;
            }
            float v = 0;
            for (Ring& r : ring) {
                const float re = r.re * r.c - r.im * r.s;
                r.im = r.re * r.s + r.im * r.c;
                r.re = re;
                v += re;
            }
            most = std::max(most, std::fabs(v));
            out.l[0][x] = out.r[0][x] = v * level;
        }
        loud = std::max(most, loud * (1 - 0.002f * float(n)));
        if (loud < 1e-6f) for (Ring& r : ring) r.re = r.im = 0;
    }
    bool quiet() const override {
        for (const Blow& q : due) if (q.at >= 0) return false;
        return loud < 1e-5f && std::fabs(b.rev) < 1e-4f;
    }
    // where the rim is, in steps, and how many go by in a second; how far it is wound; the shaking
    int tell(float* to) const override {
        to[0] = float(std::fmod(beaten(b.at, beat) + double(b.hand), 65536.));
        to[1] = b.pace; to[2] = b.wound; to[3] = b.shake;
        return 4;
    }
};

} // namespace tabletop
} // namespace s88
