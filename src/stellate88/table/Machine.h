// What the machines that hit things share (docs/TABLE-THINGS.md, "A machine"): the wheel that turns them, when they strike, what
// lets go of them, and the clatter of their own iron. What each is and does is in its own file.
//
//   turned      by the wheels it touches, by a belt, or, when nothing else does it, by a weight inside that keeps to the song
//   strikes     once every so many sixteenths of its rim, and later by a part of that if it is loose: each time its own part, and
//               always the same one. A rim that is turned back lifts the arm and strikes nothing
//   waits       for a knock on the table. One machine's blow is another one's knock, so they go off in turn. It has to be wound up
//               again first, which is what stops two of them going on for ever faster
#pragma once
#include "Pins.h"

namespace s88 {
namespace tabletop {
namespace machine {

// in a machine's body
struct Works {
    pins::Shaft shaft;
    float sprung = 0, wound = 0, hit = 0, left = 0, whole = 0; // seconds: until it falls, until it is wound up; a blow, dying; until the next one, of how many
    int strokes = 0, belted = 0; // which stroke comes next
    float roof = 0;              // how high what it hits stands, for the picture

    void turned(float rev) { shaft.belt = rev; belted = 1; }
    void drive(const World& w, double& from, double& to) {
        if (belted) { shaft.drive(w, from, to); belted = 0; return; }
        from = to = shaft.own;
        if (w.running) { from = w.pos16; to = w.pos16 + w.inc16 * w.span; } // (alone, a weight on a string does it)
    }
    // f(which stroke, samples into the step). In time with a rim it is counted from where that began, so a jump knows it; waiting, from when the round did
    template <class F> void step(World& w, float every, float at, float loose, bool waits, F&& f) {
        const World::Rim r = w.rim[w.self];
        shaft.step(w);
        const float dt = float(w.span / w.sr);
        hit *= 1 - std::min(1.f, dt * 5); World::settle(hit);
        wound = std::max(0.f, wound - dt);
        whole = std::fabs(shaft.pace) > 0.01f ? every / std::fabs(shaft.pace) : 0;
        if (waits) {
            left = sprung > 0 ? sprung : -1;
            if (sprung > 0 && (sprung -= dt) <= 0) { sprung = 0; wound = 1.6f; hit = 1; f(strokes++, 0); }
            return;
        }
        sprung = 0;
        const auto place = [&](double n) { return (n + double(at)) * double(every) + double(loose) * 0.42 * double(every) * double(w.dice(uint32_t(int64_t(n)) * 31u + 5u)); };
        const double first = std::floor(r.from / double(every) - double(at)) - 1;
        double next = 1e18;
        for (int i = 0; i < 4; ++i) {
            const double p = place(first + i);
            if (r.to > r.from && p >= r.from - pins::EDGE && p < r.to - pins::EDGE && p > -pins::EDGE) { hit = 1; f(int(first) + i, int((p - r.from) / (r.to - r.from) * w.span)); }
            if (p >= r.to - pins::EDGE && p > -pins::EDGE && p < next) { next = p; strokes = int(first) + i; }
        }
        left = shaft.pace > 0.01f && next < 1e17 ? float((next - r.to) / double(shaft.pace)) : -1;
    }
    void knocked(float how, bool waits, float falls) { if (waits && how > 0.02f && sprung <= 0 && wound <= 0) sprung = falls; }
    bool still() const { return shaft.still() && sprung <= 0 && hit < 1e-3f; }
    // the rim and how fast it goes; seconds until it strikes, -1 not known, and how many there are between two; which it will be; the last, dying; how high what it hits stands
    int tell(float* to) const { shaft.tell(to); to[2] = left; to[3] = whole; to[4] = float(strokes % 65536); to[5] = hit; to[6] = roof; return 7; }
    // from how high an arm comes down whose joint stands `over` what is highest there: under an open lid, if there is room
    static float joint(const World& w, Vec at, float over) { return std::max(38.f, w.roof(at)) + over; }
    void looks(const World& w, Vec at, float high = 1e4f) { Blow b; b.at = { at.x, at.y, 0 }; b.high = high; const Met m = w.meet(b); roof = m.on ? m.at.z : 0; } // (now and then: it is only for the picture)
};

// in what a machine counts: so many sixteenths, or three quarters of that where the song goes in three
inline float every(float steps, float k, float threes) { return steps * s88m::exp2(k) * (threes > 0 ? 0.75f : 1.f); }
// a place in front of a thing: so far out, so far to its left
inline Vec before(const Put& p, float out, float aside, float z) {
    const float c = s88m::cos(p.turn), s = s88m::sin(p.turn);
    return { p.x + out * c - aside * s, p.y + out * s + aside * c, z };
}
inline Vec ahead(const Put& p) { return { s88m::cos(p.turn), s88m::sin(p.turn), 0 }; }

// its own iron: a few short modes, struck by a pawl, a latch or a boot
class Clatter {
    static constexpr int MANY = 6;
    struct Ring { float re = 0, im = 0, c = 1, s = 0; } ring[MANY];
    struct Due { int at = -1; float how = 0, high = 0.5f; } due[6];
    float loud = 0;
    int lasted = STEP;
    double sr = 48000;
public:
    void provision(double rate, float size) { // size: 1 a clock, 3 a crane
        static constexpr float HZ[MANY] = { 212, 540, 1240, 2380, 3910, 6100 }, FALL[MANY] = { 0.055f, 0.030f, 0.022f, 0.016f, 0.010f, 0.005f };
        sr = rate;
        for (int i = 0; i < MANY; ++i) {
            const float a = 6.2831853f * std::min(HZ[i] / size, 0.42f * float(sr)) / float(sr), k = s88m::exp(-1.f / (FALL[i] * std::sqrt(size) * float(sr)));
            ring[i] = { 0, 0, s88m::cos(a) * k, s88m::sin(a) * k };
        }
        reset();
    }
    void reset() { for (Ring& r : ring) r.re = r.im = 0; for (Due& q : due) q = {}; loud = 0; lasted = STEP; }
    void step(const World& w) { for (Due& q : due) if (q.at >= 0) q.at = std::max(0, q.at - lasted); lasted = w.span; }
    // high: 0 a thud, 1 a click
    void click(const World& w, float how, float high, int at = 0) { if (!w.unheard(at)) for (Due& q : due) if (q.at < 0) { q = { at, how, high }; return; } }
    void play(const World& w, Sound& out, int n, float level) {
        float most = 0;
        for (int x = 0; x < n; ++x) {
            for (Due& q : due) if (q.at >= 0 && q.at <= w.into + x) {
                for (int i = 0; i < MANY; ++i) { const float far = float(i) / (MANY - 1) - q.high; ring[i].im += q.how * s88m::exp(-5 * far * far); }
                q.at = -1;
            }
            float v = 0;
            for (Ring& r : ring) { const float re = r.re * r.c - r.im * r.s; r.im = r.re * r.s + r.im * r.c; r.re = re; v += re; }
            most = std::max(most, std::fabs(v));
            out.l[0][x] = out.r[0][x] = v * level;
        }
        loud = std::max(most, loud * (1 - 0.002f * float(n)));
        for (Ring& r : ring) if (std::fabs(r.re) + std::fabs(r.im) < 1e-8f) r.re = r.im = 0; // (each by itself: the short ones are gone long before the others)
        if (loud < 1e-6f) loud = 0;
    }
    bool quiet() const { for (const Due& q : due) if (q.at >= 0) return false; return loud < 1e-5f; }
};

} // namespace machine
} // namespace tabletop
} // namespace s88
