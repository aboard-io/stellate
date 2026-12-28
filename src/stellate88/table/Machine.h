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
#include "Rough.h"

namespace s88 {
namespace tabletop {
namespace machine {

// in a machine's body
struct Works {
    pins::Shaft shaft;
    float sprung = 0, wound = 0, hit = 0, left = 0, whole = 0; // seconds: until it falls, until it is wound up; a blow, dying; until the next one, of how many
    int strokes = 0, belted = 0; // which stroke comes next
    float roof = 0;              // how high what it hits stands, for the picture
    float owed = 0, lag = 0, rest = 0; // sixteenths: what a blow beside it is still to take off its wheel, how far that is behind, and how much of it is a tooth it will not get back
    float ran = 0, coast = 0, ticks = 0, over = 0; // the song has stopped: how fast it went, how long it still runs, until the next click, and how far that took it

    // the next round begins as the first did: what a blow took off its wheel is back, and a latch that waits counts from nothing. So a loop and a jump agree
    void seam() { owed = lag = rest = sprung = wound = 0; strokes = 0; }
    void turned(float rev) { shaft.belt = rev; belted = 1; }
    void drive(const World& w, double& from, double& to) {
        if (belted) { shaft.drive(w, from, to); belted = 0; return; }
        from = to = shaft.own;
        if (w.running) { from = w.pos16; to = w.pos16 + w.inc16 * w.span; } // (alone, a weight on a string does it)
    }
    // a blow near by: its wheel slips and its speed sags, and in a second or two it has caught up; what is loose loses a tooth for good
    void jarred(const World& w, float how, float loose) {
        if (how < 0.08f || !w.running) return;
        owed = std::min(0.9f, owed + 0.7f * how);
        if (loose > 0.02f && how > 0.2f) rest = std::min(0.75f, rest + 0.25f * std::min(1.f, 2 * loose));
    }
    // where its rim is, with what it has lost
    World::Rim slips(const World& w) {
        World::Rim r = w.rim[w.self];
        const double d = r.to - r.from;
        r.from -= double(lag);
        if (d > 0 && (owed > 0 || lag != rest)) {
            const float lost = std::min(owed * std::min(1.f, w.dt * 9), float(d) * 0.8f);
            owed = owed < 1e-3f ? 0 : owed - lost;
            lag += lost;
            if (lost < float(d) * 0.05f) lag = lag > rest ? std::max(rest, lag - 0.14f * float(d)) : std::min(rest, lag + 0.14f * float(d));
        }
        r.to -= double(lag);
        return r;
    }
    // stopped, it runs on by its own weight, slower and slower, and each machine for another while. click(how): a tooth goes by. True while it does
    template <class C> void runsDown(const World& w, C&& click) {
        const float dt = float(w.span / w.sr);
        if (w.running) { ran = std::fabs(shaft.pace); coast = over = 0; return; }
        if (ran > 0.2f) { coast = 0.45f + 0.9f * w.dice(71u); ticks = 0.05f; ran = -std::min(ran, 8.f) / coast; }
        if (coast <= 0) { shaft.at += double(over); return; }
        const float was = coast;
        coast = std::max(0.f, coast - dt);
        over -= ran * (was * was - coast * coast) * 0.5f; shaft.at += double(over); // (its speed goes down evenly)
        if ((ticks -= dt) <= 0) { ticks = 0.055f / std::max(0.12f, coast * -ran / 8 + 0.1f) * (0.85f + 0.3f * w.dice(uint32_t(coast * 1000))); click(std::min(1.f, coast * 1.5f)); }
        if (coast <= 0) ran = 0;
    }
    // f(which stroke, samples into the step). In time with a rim it is counted from where that began, so a jump knows it; waiting, from when the round did
    template <class F> void step(World& w, float every, float at, float loose, bool waits, F&& f) {
        shaft.step(w);
        const World::Rim r = slips(w);
        shaft.at = r.to;
        const float dt = float(w.span / w.sr);
        hit *= 1 - std::min(1.f, dt * 5); World::settle(hit);
        wound = std::max(0.f, wound - dt);
        whole = std::fabs(shaft.pace) > 0.01f ? every / std::fabs(shaft.pace) : 0;
        if (waits) {
            left = sprung > 0 ? sprung : -1;
            if (sprung > 0 && (sprung -= dt) <= 0) { sprung = 0; left = -1; wound = 1.6f; hit = 1; f(strokes++, 0); } // (the next is not on its way yet)
            return;
        }
        sprung = 0;
        const auto place = [&](double n) { return (n + double(at)) * double(every) + double(loose) * 0.42 * double(every) * double(w.dice(uint32_t(int64_t(n)) * 31u + 5u)); };
        const double first = std::floor(r.from / double(every) - double(at)) - 1;
        double next = 1e18;
        for (int i = 0; i < 4; ++i) {
            const double p = place(first + i);
            if (r.to > r.from && p >= r.from - pins::EDGE && p < r.to - pins::EDGE && p > -pins::EDGE) {
                if (w.players[w.self].missesTooth()) continue;
                hit = 1;
                f(int(first) + i, int((p - r.from) / (r.to - r.from) * w.span));
            }
            if (p >= r.to - pins::EDGE && p > -pins::EDGE && p < next) { next = p; strokes = int(first) + i; }
        }
        left = shaft.pace > 0.01f && next < 1e17 ? float((next - r.to) / double(shaft.pace)) : -1;
    }
    void knocked(float how, bool waits, float falls) { if (waits && how > 0.02f && sprung <= 0 && wound <= 0) sprung = falls; }
    bool still() const { return shaft.still() && coast <= 0 && sprung <= 0 && hit < 1e-3f; }
    // the rim and how fast it goes; seconds until it strikes, -1 not known, and how many there are between two; which it will be; the last, dying; how high what it hits stands
    int tell(float* to) const { shaft.tell(to); to[2] = left; to[3] = whole; to[4] = float(strokes % 65536); to[5] = hit; to[6] = roof; return 7; }
    // from how high an arm comes down whose joint stands `over` what is highest there: under an open lid, if there is room
    static float joint(const World& w, Vec at, float over) { return std::max(38.f, w.roof(at)) + over; }
    // how high the joint of an arm must stand to pass over what lies between it and the place it comes down on, such as the rim of a piano: its
    // end is then `end` over that. far: from the joint to there. least: how far over it, at the least
    static float clears(const World& w, Vec from, Vec to, float land, float end, float least) {
        float high = land + least;
        const float far = std::hypot(to.x - from.x, to.y - from.y);
        for (float d = 6; d < far - 3; d += 3) {
            const float u = d / far, over = w.roof(from + (to - from) * u) + 1.8f;
            high = std::max(high, std::min((over - (land + end) * u) / (1 - u), land + least + 30));
        }
        return high;
    }
    void looks(const World& w, Vec at, float high = 1e4f) { Blow b; b.at = { at.x, at.y, 0 }; b.high = high; const Met m = w.meet(b); roof = m.on ? m.at.z : 0; } // (now and then: it is only for the picture)
};

// what is only for the picture is looked at now and then, and not at all on the way to a place in the song: `now` is true at once when somebody looks again
struct Looks {
    bool missed = true;
    bool now(const World& w, int each) {
        if (w.silent) { missed = true; return false; }
        const bool yes = missed || w.now % each == 0;
        missed = false;
        return yes;
    }
};

// in what a machine counts: so many sixteenths, or three quarters of that where the song goes in three
inline float every(float steps, float k, float threes) { return steps * s88m::exp2(k) * (threes > 0 ? 0.75f : 1.f); }
// a place in front of a thing: so far out, so far to its left
inline Vec before(const Put& p, float out, float aside, float z) {
    const float c = s88m::cos(p.turn), s = s88m::sin(p.turn);
    return { p.x + out * c - aside * s, p.y + out * s + aside * c, z };
}
inline Vec ahead(const Put& p) { return { s88m::cos(p.turn), s88m::sin(p.turn), 0 }; }

// its own iron: a pawl, a latch or a boot, each touch of it another (Rough.h)
class Clatter {
    Rough<10> rough;
    struct Due { int at = -1; float how = 0, high = 0.5f; uint32_t n = 0; } due[8];
    float big = 1;
    int lasted = STEP;
public:
    void provision(double rate, float size) { big = s88m::log(size) / 0.6931472f; rough.provision(rate, 0.034f * std::sqrt(size)); reset(); } // size: 1 a clock, 3 a crane
    void reset() { rough.reset(); for (Due& q : due) q = {}; lasted = STEP; }
    void step(const World& w) { for (Due& q : due) if (q.at >= 0) q.at = std::max(0, q.at - lasted); lasted = w.span; }
    // high: 0 a thud, 1 a click
    void click(const World& w, float how, float high, int at = 0) { if (!w.unheard(at)) for (Due& q : due) if (q.at < 0) { q = { at, how, high, uint32_t(w.now) * 61u + uint32_t(at) + uint32_t(high * 100) * 7919u }; return; } }
    void play(const World& w, Sound& out, int n, float level) {
        for (Due& q : due) if (q.at >= 0 && q.at < w.into + n) { rough.contact(0.8f * q.how, std::clamp(0.7f + 3.4f * q.high - 0.6f * big, 0.2f, 4.2f), 0.4f + 0.6f * q.high, 0.55f * (1 - q.high) * (1 - q.high), q.n, std::max(0, q.at - w.into)); q.at = -1; }
        std::fill_n(out.l[0], n, 0.f); std::fill_n(out.r[0], n, 0.f);
        rough.play(out.l[0], out.r[0], n, level, level);
    }
    bool quiet() const { for (const Due& q : due) if (q.at >= 0) return false; return rough.quiet(); }
};

} // namespace machine
} // namespace tabletop
} // namespace s88
