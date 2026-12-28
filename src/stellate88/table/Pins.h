// Which pegs of a turning wheel went by in this step, and when. For everything on the Table that has them (Pegwheel.h, Comb.h).
//   a gear inside may turn the plate of pegs slower or faster than the teeth
//   a nose that has had no time to come down is not lifted as far: the second of two close pegs is softer
//   worn pegs stand a little late, each by its own amount, and always by the same one
//   a nose that has just dropped off a peg lets the wheel leap on by the play in its teeth: one close behind comes a little early
//   and every peg has faults of its own, whittled as it was: Passed::own says them, the same at every turn
#pragma once
#include "World.h"

namespace s88 {
namespace tabletop {
namespace pins {

constexpr double EDGE = 1e-6; // (a peg just where two steps of sixteen samples meet always belongs to the second, however the blocks fall)
constexpr float GEARS[8] = { 0.25f, 1 / 3.f, 0.5f, 2 / 3.f, 0.75f, 1, 1.5f, 2 };
inline double gearOf(float k) { return double(GEARS[std::clamp(int(k), 0, 7)]); }

// an axle in a thing's body: turned by the wheels its own teeth are in, or by a belt, or by nothing
struct Shaft {
    double own = 0, at = 0;          // where it is when only a belt turns it; where it is, in steps of its rim
    float belt = 0, rev = 0, pace = 0; // turns a second, asked and gone; steps a second
    void drive(const World& w, double& from, double& to) {
        from = own;
        own += double(belt) * double(w.me().steps()) * w.span / w.sr;
        to = own;
        belt = 0;
    }
    void step(const World& w) {
        const World::Rim r = w.rim[w.self];
        at = own = r.to; // (taken out of the others' teeth it stays as it is)
        pace += (float((r.to - r.from) * w.sr / w.span) - pace) * std::min(1.f, w.dt * 30);
        World::settle(pace);
        rev = pace / w.me().steps();
    }
    bool still() const { return std::fabs(rev) < 1e-4f && std::fabs(belt) < 1e-6f; }
    int tell(float* to) const { to[0] = float(std::fmod(at, 65536.)); to[1] = pace; return 2; }
};

struct Passed {
    int at; float high, lift; uint32_t n; float step; bool back; int which; // samples into the step; how high; how freely it rose; the stroke's own number
    uint32_t wheel;                                                         // the wheel's own number
    double when;                                                            // how much of the step was over, 0..1
    uint32_t peg() const { return wheel + uint32_t(step * 100) * 131u; }
    // a fault of the peg's own, -1..1, for as long as it stands there. Pegs a beat or half a bar apart are never whittled alike
    float own(uint32_t k) const {
        static constexpr double APART[4] = { 0.2954, 0.3391, 0.4142, 0.2087 };
        const double v = double(World::some(wheel + k * 977u)) + double(step) * APART[k & 3];
        return float(v - std::floor(v)) * 2 - 1;
    }
};
template <class F> void pass(World& w, double gear, float worn, F&& met) {
    const Put& p = w.me();
    const double count = double(p.steps()), f = w.rim[w.self].from * gear, t = w.rim[w.self].to * gear;
    const bool back = t < f;
    const double lo = (back ? t : f) - EDGE, hi = (back ? f : t) - EDGE;
    if (!(hi > lo) || hi - lo > count) return;
    const double least = hi - lo + 0.04, most = count - 0.06 - 0.24 * double(worn * worn);
    int many = p.pins;
    while (many > 0 && double(p.pin[many - 1][0]) >= count) --many;
    for (int i = 0; i < many; ++i) {
        const double at = double(p.pin[i][0]);
        const double ahead = at - lo - std::floor((at - lo) / count) * count;
        if (ahead > least && ahead < most) continue; // (however late it is, not in this step)
        // (to the peg before it: how long the nose has had to come down. They stand in their order, so it is the next one that is not beside it)
        double gap = count;
        for (int k = 1; k < many; ++k) {
            const double d = (back ? 1 : -1) * (double(p.pin[(i + (back ? k : many - k)) % many][0]) - at);
            if (d != 0) { gap = d < 0 ? d + count : d; break; }
        }
        const float loose = std::min(1.f, worn * 8), late = (worn * worn * 0.24f + loose * 0.05f) * w.dice(uint32_t(at * 100) + 977u);
        const double place = at + double(late) - 0.03 * double(loose) * std::exp(-std::max(0., gap - 1));
        const double lap = back ? std::floor((hi - place) / count) : std::ceil((lo - place) / count), x = place + lap * count;
        if (back ? !(x > lo && x <= hi) : !(x >= lo && x < hi)) continue;
        const uint32_t n = uint32_t(int64_t(std::floor(x * 16 + 0.5))) * 73u + uint32_t(w.self) * 7919u + w.seed * 104729u;
        const double when = back ? (hi - x) / (hi - lo) : (x - lo) / (hi - lo);
        if (w.players[w.self].missesTooth()) continue;
        met(Passed { int(when * w.span), p.pin[i][1], std::sqrt(std::clamp(float(gap) / 0.6f, 0.12f, 1.f)) * (back ? 0.6f : 1.f), n, p.pin[i][0], back, i, uint32_t(w.self) * 7919u + w.seed * 15485863u, when });
    }
}

} // namespace pins
} // namespace tabletop
} // namespace s88
