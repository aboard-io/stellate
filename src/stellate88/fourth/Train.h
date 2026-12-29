// THE FOURTH HAND's movement (docs/FOURTH-HAND.md): a weight pulls a train of gears, an escapement lets it go a tooth each
// sixteenth, and what the arbors carry does the work: pins lift the tongues of the comb, cams lift hammers and the boards of
// bellows, a cross steps, ovals lean, a clutch lets go, a differential adds two trains. No sound here: it says when each thing let go, and how hard.
//
// Every arbor is a body with an angle and a speed of its own. Teeth push while they touch and never pull; what a pin or a cam
// takes is felt all the way up to the weight, which has one force and no more. A load past that stops the train.
//
// Time. A release of the escapement is one sixteenth of the song, and 0.2 s to the clock. Steps lie on the song's own grid, 400
// to a sixteenth, so its tempo, the sample rate and the size of a block cannot change what it does. Where the first wheel should
// be is worked out from the song's place, never added up, and the escapement draws it there: so nothing drifts.
//
// Lengths are millimetres, and forces are in units of one tongue bent by 1 mm. A mass is that force by s2/mm. Angles are radians,
// each arbor's forward the way it is driven.
#pragma once
#include "../Maths.h"
#include "Works.h"
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace s88 {
namespace fourth {

constexpr double PI_ = 3.14159265358979323846, ROUND = 2 * PI_;
constexpr double SECONDS = 0.2;          // one release, to the clock
constexpr int STEPS = 400;               // to a release: 0.5 ms each
constexpr double DT = SECONDS / STEPS;
constexpr int EVERY = STEPS / SEEN;      // the movement is kept for the picture 16 times a release
constexpr double FIRST = 8;              // the first wheel: 16 teeth of module 1, so a tooth a release is pi mm of its rim
constexpr double PACE = PI_ / SECONDS;   // mm/s of that rim, in time
constexpr double PLAY = 0.05;            // mm between the teeth of a mesh, with one flank touching
constexpr double STIFF = 40, SOFT = 0.01, WASTE = 0.015; // a tooth's spring, its loss, and what a mesh rubs away
constexpr double SPRING = 3;             // the escapement's: force for each mm the first wheel is behind
constexpr double HOLD = 2.5;             // it holds back with no more than this: past it the clutch on its arbor slips
constexpr double AIR = 3e-4;             // the fly: force by the square of the first wheel's speed
constexpr double RUB = 0.03 * 8;         // a bearing's friction, as a torque
constexpr double GRASP = 4, GRIP = 4;    // a finger: force for each mm it is ahead of the wheel, and the most it has
constexpr double SLOPE = 0.21;           // how steeply a pin's face climbs
constexpr double OUTER = 25, LANE = 0.36; // the disc: the lowest tongue's ring, and the way to the next one in
constexpr double DROP = 0.06;            // how long a tooth takes to fall, in releases
constexpr double LEVER = 8, HAMMER_GAP = 0.02; // the hammer rises 8 mm for each mm of step
constexpr double WEIGHT = 1000, STOCK_SPRING = 40000; // mm/s2 on the hammer: its own weight, balanced on its arm, and its spring
constexpr double HEAD = 2e-5;            // the hammer's mass
constexpr double BOUNCE = 0.18;
constexpr double BOARD = 6, SWELL = 0.06; // a bellows' board: its weight, and how much of a turn its cam takes to lift it, or let it down
constexpr double DRAG = 0.06;           // what the rod rubs, as a torque
constexpr double RUNOUT = 0.17;          // a wheel sits a hair off its middle: how much more, or less, a hammer is lifted as it goes round
constexpr double SHUTS = 0.06;           // a clutch: how much of its driver's turn its spring takes to shut it
constexpr double DRUMS = 0.02;           // what its drum weighs, on either side; and a step wheel's crank, and its star
constexpr double HEART = 0.01, REACH = 8, NOTCH = 0.1; // its heart piece draws what it drives true: in how many seconds, from no more than how many mm; and where it falls in
constexpr double HEARD = 0.004;          // a tongue bent less than this is not heard

// a gear of N teeth, as a rim: its inertia about its own middle
inline double gearWeighs(int teeth) { const double r = teeth / 2.; return 0.00004 * (0.3 + r / 8) * r * r; }

// beat error, in degrees of a balance that swings 270: how much later than even the second of two releases comes
inline double beatError(double degrees) { return 2 * s88m::asin(std::clamp(degrees, 0., 190.) / 270) / PI_; }

// THE CROSS: how far the star has turned, in turns, when its driver has made X, with a step at every whole X; and its slope
struct Star { double at, slope; };
inline Star star(double x, int slots) {
    const double k = std::floor(x + 0.5), a = ROUND * (x - k), own = PI_ / slots;
    if (std::fabs(a) >= PI_ / 2 - own) return { (k + (a < 0 ? -0.5 : 0.5)) / slots, 0 };
    const double q = s88m::sin(own), s = s88m::sin(a), c = s88m::cos(a);
    return { k / slots + s88m::atan2(q * s, 1 - q * c) / ROUND, q * (c - q) / (1 - 2 * q * c + q * q) };
}

// OVALS: two alike, each on an axle LEAN of its half length from its middle. A turn for a turn, now quicker and now slower
inline Star oval(double x, double lean) {
    const double k = std::floor(x + 0.5), a = PI_ * (x - k), much = (1 + lean) / (1 - lean), s = s88m::sin(a), c = s88m::cos(a);
    return { k + s88m::atan2(much * s, c) / PI_, much / (c * c + much * much * s * s) };
}
// A CLUTCH: of every SLOTS turns it holds the first HOLD, and what it drives stands for the rest
inline Star clutch(double x, int slots, int hold) {
    const double c = std::floor(x / slots), in = x - c * slots;
    return { c * hold + std::min(in, double(hold)), in < hold ? 1. : 0. };
}
inline Star way(const Link& l, double x) { return l.kind == OVAL ? oval(x, l.lean) : l.kind == CLUTCH ? clutch(x, l.slots, l.hold) : star(x, l.slots); }
// the most that a link's slope can be
inline double steepest(const Link& l) {
    if (l.kind == CLUTCH) return 1;
    if (l.kind == OVAL) return (1 + double(l.lean)) / (1 - double(l.lean));
    const double q = s88m::sin(PI_ / l.slots);
    return q / (1 - q);
}

// the shaft of the escapement: a tooth a release, half of it either side
inline double shaft(double t, double late) {
    const double k = std::floor(t + 0.5);
    double at = k - 1.5;
    for (int i = -1; i <= 1; ++i) {
        const double when = k + i + (std::fmod(std::fabs(k + i), 2) > 0.5 ? late : 0), x = std::clamp((t - when) / DROP + 0.5, 0., 1.);
        at += x * x * (3 - 2 * x);
    }
    return at;
}

// how fast what a link drives turns, for one turn of the first wheel
inline double ratio(const Link& l, const double* rate) {
    if (l.kind == ADDER) return rate[l.a] * l.ka + (l.b >= 0 ? rate[l.b] * l.kb : 0);
    if (l.kind == CROSS) return rate[l.a] / l.slots;
    if (l.kind == CLUTCH) return rate[l.a] * l.hold / l.slots;
    return l.kind == OVAL ? rate[l.a] : rate[l.a] * l.ra / l.rb;
}
inline bool same(const Link& x, const Link& y) {
    return x.kind == y.kind && x.slots == y.slots && x.hold == y.hold && x.ra == y.ra && x.rb == y.rb && x.when == y.when && x.ka == y.ka && x.kb == y.kb && x.lean == y.lean && x.grip == y.grip;
}

inline void Works::plan() {
    std::fill(rate, rate + ARBORS, 0.);
    std::fill(even, even + ARBORS, false);
    std::fill(from, from + ARBORS, int8_t(-1));
    for (int i = 0; i < links; ++i) from[link[i].to] = link[i].a;
    rate[0] = 1;
    even[0] = true;
    for (int i = 0; i < links; ++i) {
        Link& l = link[i];
        rate[l.to] = ratio(l, rate);
        if (ways(l.kind)) l.base = fourth::way(l, -l.when).at;
        else even[l.to] = even[l.a] && (l.kind != ADDER || l.b < 0 || even[l.b]);
    }
    // (light arbors have softer teeth: as stiff as steps of this size can follow, whatever is hung on what)
    for (int i = 0; i < links; ++i) {
        Link& l = link[i];
        const auto gives = [&](int k, double r) { return k < 0 ? 0 : r * r / std::max(1e-5, double(weighs[k])); };
        const double arm = 8;
        const double all = l.kind == ADDER ? gives(l.a, arm * l.ka) + gives(l.b, arm * l.kb) + gives(l.to, arm) : ways(l.kind) ? gives(l.a, arm * steepest(l)) + gives(l.to, arm) : gives(l.a, l.ra) + gives(l.to, l.rb);
        l.stiff = std::min(STIFF, 0.35 / (DT * DT * std::max(1e-9, all)));
        l.soft = std::min(SOFT, 0.2 / (DT * std::max(1e-9, all)));
        l.face = 0.2 / (DT * std::max(1e-9, all));
        l.heart = std::min(l.stiff, l.face / HEART);
        if (l.kind == CROSS) l.face = 0.2 / (DT * std::max(1e-9, gives(l.to, arm))); // (the star, locked on its hub: only it moves)
    }
    whole = wheel;
    rubs = AIR * PACE * PACE;
    for (int i = 0; i < arbors; ++i) { whole += weighs[i] * rate[i] * rate[i] / (FIRST * FIRST); rubs += RUB * std::fabs(rate[i]) / FIRST; }
    // (what the first arbor has by itself is less than all of it, where the train goes up in speed: a step may not more than stop it)
    loss = std::min(2 * 0.9 * std::sqrt(SPRING * whole), 0.6 * (wheel + weighs[0] / (FIRST * FIRST)) / DT);
    // the shaft's jumps, through a spring and a flywheel, till they are the same each time round
    const double own = fly * fly, drag = 2 * 0.9 * fly;
    const int most = 4 + int(std::ceil(12 / (0.9 * fly * 2 * SECONDS)));
    double x = 0, v = 0; // (releases, and releases a second)
    for (int turn = 0; turn < most; ++turn) for (int i = 0; i < 2 * STEPS; ++i) {
        if (i % (2 * STEPS / WAVE) == 0) { way[i / (2 * STEPS / WAVE)] = float(x); speed[i / (2 * STEPS / WAVE)] = float(v * PI_); }
        const double t = double(i) / STEPS;
        v += (own * (shaft(t, late) - t - x) - drag * v) * DT;
        x += v * DT;
    }
    way[WAVE] = way[0];
    speed[WAVE] = speed[0];
    // (it goes that much before the song, so that a pin on an even release is on it)
    const auto at = [&](const float* q, double t) { t = std::fmod(t + 200, 2) * WAVE / 2; const int i = int(t); return q[i % WAVE] + (q[i % WAVE + 1] - q[i % WAVE]) * (t - i); };
    double lo = -1, hi = 1;
    for (int i = 0; i < 40; ++i) { const double mid = (lo + hi) / 2; (mid + at(way, mid) < 0 ? lo : hi) = mid; }
    early = lo;
    float a[WAVE + 1], b[WAVE + 1];
    for (int i = 0; i <= WAVE; ++i) { const double t = 2. * i / WAVE; a[i] = float(at(way, t + early) + early); b[i] = float(at(speed, t + early)); }
    std::copy(a, a + WAVE + 1, way);
    std::copy(b, b + WAVE + 1, speed);
}

// what is asked of it from outside, a step at a time
struct Hand { int arbor = -1; double to = 0, far = 8; }; // a finger on an arbor's wheel, FAR mm out: where it wants that arbor, radians

class Train {
public:
    static constexpr int QUEUE = 192;
    // ---- what has happened and is not heard yet, in order
    Event event[QUEUE];
    int events = 0;
    // ---- the bodies. air: how high each bellows is, 0 to 1
    double angle[ARBORS] = {}, speed[ARBORS] = {}, comb = 0, combSpeed = 0, hammer[CAMS] = {}, hammerSpeed[CAMS] = {}, air[BELLOWS] = {};
    float load[ARBORS] = {};             // what passes to each arbor, as a share of the weight's force
    double force = 0, worked = 0;        // the escapement's now; and the work the weight and the finger have done
    int lost = 0;                        // whole turns of the escape wheel it has lost or been pushed on
    long at = 0;                         // the step to come
    bool frozen = false;                 // the song stands still: the escapement is off its wheel, which only rubs, and a finger can turn the train

    static int warm(const Works& w) { return std::clamp(int(std::ceil(10 / (std::min(w.fly, 0.9 * std::sqrt(SPRING / w.whole)) * SECONDS))), 4, 10); }

    // where the first wheel goes with no load, in mm of its rim, and how fast
    static double meant(const Works& w, long k, double* fast = nullptr, double* gains = nullptr) {
        constexpr int each = 2 * STEPS / Works::WAVE;
        const long in = ((k % (2 * STEPS)) + 2 * STEPS) % (2 * STEPS);
        const int i = int(in / each);
        const double f = double(in % each) / each;
        if (fast) *fast = PACE + w.speed[i] + (w.speed[i + 1] - w.speed[i]) * f;
        if (gains) *gains = (w.speed[i + 1] - w.speed[i]) / (each * DT);
        return (double(k) / STEPS + w.way[i] + (w.way[i + 1] - w.way[i]) * f) * PI_ ;
    }
    // every arbor where the first one has it
    static void lay(const Works& w, double first, double* to) {
        std::fill(to, to + ARBORS, 0.);
        to[0] = first;
        for (int i = 0; i < w.links; ++i) to[w.link[i].to] = laid(w.link[i], to);
    }
    // where a link has what it drives, by where its drivers are
    static double laid(const Link& l, const double* to) {
        if (l.kind == ADDER) return to[l.a] * l.ka + (l.b >= 0 ? to[l.b] * l.kb : 0);
        if (ways(l.kind)) return ROUND * (fourth::way(l, to[l.a] / ROUND - l.when).at - l.base);
        return to[l.a] * (double(l.ra) / l.rb);
    }
    // from an even turn at a step of the song
    void begin(const Works& w, long k) {
        double nextAngle[ARBORS];
        lay(w, meant(w, k) / FIRST, angle);
        lay(w, meant(w, k + 1) / FIRST, nextAngle);
        for (int i = 0; i < ARBORS; ++i) speed[i] = (nextAngle[i] - angle[i]) / DT;
        at = k;
        events = 0;
        owes = 0;
        lost = 0;
        frozen = false;
        force = worked = 0;
        comb = combSpeed = 0;
        std::fill(load, load + ARBORS, 0.f);
        std::fill(missed, missed + ARBORS, 0);
        std::fill(slips, slips + ARBORS, false);
        for (int i = 0; i < w.links; ++i) if (w.link[i].kind == CLUTCH) fast_[w.link[i].to] = holds(w.link[i]);
        std::fill(rubbed, rubbed + ARBORS, 0.);
        find(w);
        for (int c = 0; c < CAMS; ++c) { double slope; hammer[c] = std::max(0., rise(w, c, slope)); hammerSpeed[c] = 0; }
    }
    // the pins and steps that come next, for where the wheels are. What a pin held it holds no more
    void find(const Works& w) {
        for (int q = 0; q < DISCS; ++q) { std::fill(on[q], on[q] + PINS, int8_t(-1)); findPins(w, q, false); }
        for (int c = 0; c < CAMS; ++c) { thrown[c] = -1; loose[c] = bounced[c] = false; findStep(w, c, w.cam[c].arbor >= 0 && w.rate[w.cam[c].arbor] == 0); }
        for (int b = 0; b < BELLOWS; ++b) { full[b] = false; still[b] = 0; findLift(w, b, false); }
    }

    // The plate is another, WAS until now, and the train goes on. Whose arbor, hammer and bellows each is, it knows by their
    // names; FROM says where each was. What is driven as it was keeps its turn, its speed and what it was doing; what is not is
    // laid where its driver has it. Nothing that has let go lets go again, and nothing is left held
    struct From { int8_t arbor[ARBORS], cam[CAMS], bellow[BELLOWS]; bool goes[ARBORS] = {}; }; // goes: it turns as it did
    void graft(const Works& was, const Works& w, From& f) {
        const auto find_ = [](uint32_t name, int n, const auto& other) { for (int i = 0; i < n; ++i) if (other(i) == name) return int8_t(i); return int8_t(-1); };
        for (int i = 0; i < ARBORS; ++i) f.arbor[i] = i >= w.arbors ? int8_t(-1) : i == 0 ? int8_t(0) : find_(w.name[i], was.arbors, [&](int k) { return k ? was.name[k] : 0; });
        for (int c = 0; c < CAMS; ++c) f.cam[c] = w.cam[c].arbor < 0 ? int8_t(-1) : find_(w.cam[c].name, CAMS, [&](int k) { return was.cam[k].arbor < 0 ? 0 : was.cam[k].name; });
        for (int b = 0; b < BELLOWS; ++b) f.bellow[b] = w.bellow[b].arbor < 0 ? int8_t(-1) : find_(w.bellow[b].name, BELLOWS, [&](int k) { return was.bellow[k].arbor < 0 ? 0 : was.bellow[k].name; });
        const double when = double(at) / STEPS;
        // the arbors
        double turned[ARBORS] = {}, fast[ARBORS] = {};
        float bears[ARBORS] = {};
        for (int i = 0; i < w.arbors; ++i) if (const int o = f.arbor[i]; o >= 0) { turned[i] = angle[o]; fast[i] = speed[o]; bears[i] = load[o]; }
        for (int i = 0; i < w.arbors; ++i) f.goes[i] = f.arbor[i] >= 0 && w.from[i] < 0;
        for (int i = 0; i < w.links; ++i) {
            const Link& l = w.link[i];
            const int o = f.arbor[l.to];
            const Link* had = nullptr;
            for (int k = 0; k < was.links && o >= 0; ++k) if (was.link[k].to == o) had = &was.link[k];
            f.goes[l.to] = had && same(*had, l) && f.goes[l.a] && f.arbor[l.a] == had->a && (l.b < 0 ? had->b < 0 : f.goes[l.b] && f.arbor[l.b] == had->b);
            if (f.goes[l.to]) continue;
            turned[l.to] = laid(l, turned);
            fast[l.to] = l.kind == ADDER ? fast[l.a] * l.ka + (l.b >= 0 ? fast[l.b] * l.kb : 0) : ways(l.kind) ? fast[l.a] * fourth::way(l, turned[l.a] / ROUND - l.when).slope : fast[l.a] * l.ra / l.rb;
        }
        std::copy(turned, turned + ARBORS, angle);
        std::copy(fast, fast + ARBORS, speed);
        std::copy(bears, bears + ARBORS, load);
        // (a clutch that is as it was goes on slipping)
        {
            int had[ARBORS]; bool did[ARBORS], was_[ARBORS]; double much[ARBORS];
            std::copy(missed, missed + ARBORS, had); std::copy(slips, slips + ARBORS, did); std::copy(fast_, fast_ + ARBORS, was_); std::copy(rubbed, rubbed + ARBORS, much);
            for (int i = 0; i < ARBORS; ++i) { const int o = i < w.arbors && f.goes[i] ? f.arbor[i] : -1; missed[i] = o >= 0 ? had[o] : 0; slips[i] = o >= 0 && did[o]; fast_[i] = o >= 0 && was_[o]; rubbed[i] = o >= 0 ? much[o] : 0; }
            for (int i = 0; i < w.links; ++i) if (w.link[i].kind == CLUTCH && !f.goes[w.link[i].to]) fast_[w.link[i].to] = holds(w.link[i]);
        }
        // what is owed, by the arbors that will say when it is over
        for (int k = 0; k < owes; ++k) {
            if (owe[k].arbor < 0) continue;
            int to = -1;
            for (int i = 0; i < w.arbors; ++i) if (f.goes[i] && f.arbor[i] == owe[k].arbor) to = i;
            if (to < 0) owe[k].until = -1e300; else owe[k].arbor = int8_t(to);
        }
        // and what has happened and is not heard yet
        int kept = 0;
        for (int k = 0; k < events; ++k) {
            Event e = event[k];
            const bool blow = e.kind == STRIKE || e.kind == RATTLE, wind = e.kind == BREATH || e.kind == SHUT, rub = e.kind == SLIP || e.kind == GRIPS;
            int to = blow || wind || rub ? -1 : e.wheel;
            if (rub) for (int a = 0; a < w.arbors; ++a) if (f.goes[a] && f.arbor[a] == e.wheel) to = a;
            if (blow) for (int c = 0; c < CAMS; ++c) if (f.cam[c] == e.wheel) to = c;
            if (wind) for (int b = 0; b < BELLOWS; ++b) if (f.bellow[b] == e.wheel) to = b;
            if (to < 0) continue;
            e.wheel = uint8_t(to);
            event[kept++] = e;
        }
        events = kept;
        // the disc: a pin that is there still has its tongue still
        for (int q = 0; q < DISCS; ++q) {
            const Disc &d = w.disc[q], &o = was.disc[q];
            const bool goes = d.arbor >= 0 && o.arbor >= 0 && f.goes[d.arbor] && f.arbor[d.arbor] == o.arbor;
            bool alike = goes && d.pins == o.pins;
            for (int i = 0; i < d.pins && alike; ++i) alike = d.pin[i].turn == o.pin[i].turn && d.pin[i].lane == o.pin[i].lane;
            if (alike) continue;
            int8_t had[PINS];
            std::fill(had, had + PINS, int8_t(-1));
            for (int i = 0; i < o.pins && o.arbor >= 0; ++i) if (on[q][i] >= 0) {
                int to = -1;
                for (int k = 0; k < d.pins && goes; ++k) if (d.pin[k].turn == o.pin[i].turn && d.pin[k].lane == o.pin[i].lane) to = k;
                if (to >= 0) had[to] = on[q][i]; else say(when, when, w, 0, LIFTED, 0, o.pin[i].id, on[q][i], q);
            }
            std::copy(had, had + PINS, on[q]);
            findPins(w, q, true);
        }
        // the hammers
        {
            struct Was { double hammer, speed, thrownAt; long turn; int step; int16_t thrown; bool bounced, loose; } old[CAMS];
            for (int c = 0; c < CAMS; ++c) old[c] = { hammer[c], hammerSpeed[c], thrownAt[c], turn[c], step_[c], thrown[c], bounced[c], loose[c] };
            for (int c = 0; c < CAMS; ++c) {
                const Cam& m = w.cam[c];
                const int o = f.cam[c];
                const Was x = o >= 0 ? old[o] : Was { 0, 0, 0, 0, 0, -1, false, false };
                hammer[c] = x.hammer; hammerSpeed[c] = x.speed; thrownAt[c] = x.thrownAt; turn[c] = x.turn; step_[c] = x.step; thrown[c] = x.thrown; bounced[c] = x.bounced; loose[c] = x.loose;
                bool alike = o >= 0 && f.goes[m.arbor] && f.arbor[m.arbor] == was.cam[o].arbor && m.falls == was.cam[o].falls && w.rate[m.arbor] == was.rate[was.cam[o].arbor];
                for (int i = 0; i < m.falls && alike; ++i) alike = m.fall[i].turn == was.cam[o].fall[i].turn && m.fall[i].high == was.cam[o].fall[i].high;
                if (alike) continue;
                if (hammerSpeed[c] >= 0) thrown[c] = -1; // (one on its way down comes down)
                findStep(w, c, true);
            }
        }
        // the bellows: one that is up stays up while a step has it so
        {
            struct Was { double ends, air; long puff; int cam; uint32_t key; bool full; } old[BELLOWS];
            for (int b = 0; b < BELLOWS; ++b) old[b] = { ends[b], air[b], puff[b], cam_[b], breath[b], full[b] };
            for (int b = 0; b < BELLOWS; ++b) {
                const Bellow& m = w.bellow[b];
                const int o = f.bellow[b];
                const Was x = o >= 0 ? old[o] : Was { 0, 0, 0, 0, 0, false };
                ends[b] = x.ends; air[b] = x.air; puff[b] = x.puff; cam_[b] = x.cam; breath[b] = x.key; full[b] = x.full;
                bool alike = o >= 0 && f.goes[m.arbor] && f.arbor[m.arbor] == was.bellow[o].arbor && m.falls == was.bellow[o].falls;
                for (int i = 0; i < m.falls && alike; ++i) alike = m.fall[i].turn == was.bellow[o].fall[i].turn && m.fall[i].len == was.bellow[o].fall[i].len;
                if (alike) continue;
                findLift(w, b, true);
                if (!full[b]) continue;
                const double u = angle[m.arbor] / ROUND;
                full[b] = false;
                for (int i = 0; i < m.falls; ++i) {
                    const double from = std::floor(u - m.fall[i].turn) + m.fall[i].turn;
                    if (u < from + m.fall[i].len) { full[b] = true; ends[b] = from + m.fall[i].len; }
                }
                if (!full[b]) say(when, when, w, 0, SHUT, 0, 0, 0, b, breath[b]);
            }
        }
    }
    void frame(const Works& w, Frame& f) const {
        for (int i = 0; i < w.arbors; ++i) { const double u = angle[i] / ROUND; f.turn[i] = uint16_t(int((u - std::floor(u)) * 65536) & 65535); }
        const auto small = [](double v) { return int16_t(std::clamp(v * 1000, -32000., 32000.)); };
        f.comb = small(comb);
        { const double t = double(at) / STEPS + w.early; f.shaft = small(frozen ? 0 : shaft(t, w.late) - t); }
        for (int c = 0; c < CAMS; ++c) f.hammer[c] = small(hammer[c]);
        for (int b = 0; b < BELLOWS; ++b) f.air[b] = small(air[b]);
    }
    // what is kept in it: moving, and in springs
    double energy(const Works& w) const {
        double e = 0.5 * w.wheel * (speed[0] * FIRST) * (speed[0] * FIRST) + 0.5 * combMass * combSpeed * combSpeed + (w.clamped ? 0 : 0.5 * w.stiff * comb * comb);
        for (int i = 0; i < w.arbors; ++i) e += 0.5 * w.weighs[i] * speed[i] * speed[i];
        for (int i = 0; i < w.links; ++i) { double d, v; if (w.link[i].kind == CLUTCH) continue; away(w.link[i], d, v); e += 0.5 * w.link[i].stiff * d * d; }
        for (int c = 0; c < CAMS; ++c) e += HEAD * (0.5 * hammerSpeed[c] * hammerSpeed[c] + down(w, c) * hammer[c]);
        for (int b = 0; b < BELLOWS; ++b) e += 0.2 * BOARD * air[b];
        for (int q = 0; q < DISCS; ++q) if (w.disc[q].arbor >= 0) for (int i = 0; i < w.disc[q].pins; ++i) if (on[q][i] >= 0) { const double b = bent(w, q, i, angle[w.disc[q].arbor] / ROUND); if (b > 0) e += 0.5 * b * b; }
        return e;
    }

    // one step of the clock: 0.5 ms, a 400th of a sixteenth
    void step(const Works& w, const Hand& hand) {
        double turns[ARBORS] = {}, rubs[ARBORS];
        std::fill(rubs, rubs + w.arbors, RUB);
        const double when = double(at) / STEPS;
        // the escapement: what it lets through of the weight
        double fast = 0, gains = 0;
        if (frozen) force = std::clamp(-0.3 * w.loss * speed[0] * FIRST, -HOLD, HOLD);
        else {
            const double back = behind(w, &fast, &gains);
            force = std::clamp(w.whole * gains + w.rubs + SPRING * back + w.loss * (fast - speed[0] * FIRST), -HOLD, w.pull); // (what an empty train takes, and more as it falls behind)
            // (what it has let go is a tooth of sixteen: a whole turn behind is none. What stands with all the weight on it goes on standing so)
            if (back > 16 * PI_ + w.pull / SPRING) --lost; else if (back < -8 * PI_) ++lost;
        }
        const double first = speed[0] * FIRST;
        turns[0] += (force - AIR * first * std::fabs(first)) * FIRST;
        worked += std::max(0., force * first) * DT;
        // a finger
        if (hand.arbor >= 0 && hand.arbor < w.arbors) {
            const double r = std::max(4., hand.far), push = std::clamp(GRASP * (hand.to - angle[hand.arbor]) * r - 0.05 * speed[hand.arbor] * r, -GRIP, GRIP);
            turns[hand.arbor] += push * r;
            worked += std::max(0., push * r * speed[hand.arbor]) * DT;
        }
        // the teeth
        for (int i = 0; i < w.links; ++i) {
            const Link& l = w.link[i];
            if (l.kind == CLUTCH) { grips(w, l, when, turns); continue; }
            double d, v;
            const double slope = away(l, d, v);
            double push = l.stiff * d + (l.kind == CROSS && slope == 0 ? l.face : l.soft) * v; // (a star that has come to its place rubs on the hub that locks it)
            if (l.kind == TEETH) push = d > 0 ? std::max(0., push) : d < 0 ? std::min(0., push) : 0;
            if (l.kind == ADDER) {
                turns[l.to] += push * ARM;
                turns[l.a] -= push * ARM * l.ka;
                if (l.b >= 0) turns[l.b] -= push * ARM * l.kb;
            } else if (ways(l.kind)) {
                turns[l.to] += push * ARM;
                turns[l.a] -= push * ARM * slope;
            } else {
                turns[l.a] -= push * l.ra;
                turns[l.to] += push * l.rb;
                rubs[l.a] += WASTE * std::fabs(push) * l.ra;
                rubs[l.to] += WASTE * std::fabs(push) * l.rb;
            }
            const double share = std::fabs(push * (l.kind == TEETH || l.kind == CHAIN ? l.rb : ARM) * w.rate[l.to]) / (w.pull * FIRST);
            load[l.to] = float(std::max(share, load[l.to] * 0.997));
        }
        // what the pins bear on, with the discs and the combs where they are
        double lift = 0;
        for (int q = 0; q < DISCS; ++q) {
            const Disc& d = w.disc[q];
            if (d.arbor < 0 || !d.pins) continue;
            const double u = angle[d.arbor] / ROUND;
            int i = next[q];
            long p = pass[q];
            for (int n = 0; n < d.pins; ++n) {
                const Pin& pin = d.pin[i];
                const double r = OUTER - LANE * pin.lane, x = (u - double(p) - pin.turn) * ROUND * r;
                if (x < -0.42 / SLOPE) break;
                const double b = x < -pin.high / SLOPE ? -1 : pin.high + SLOPE * x - w.gap - comb;
                if (b > 0) {
                    if (on[q][i] < 0) {
                        on[q][i] = int8_t(pin.lane);
                        say(when, double(p) + pin.turn, w, d.arbor, TOUCH, 0, pin.id, pin.lane, q);
                    }
                    if (on[q][i] >= 0) { lift += b; turns[d.arbor] -= b * SLOPE * r; }
                } else if (on[q][i] >= 0) { say(when, double(p) + pin.turn, w, d.arbor, LIFTED, 0, pin.id, on[q][i], q); on[q][i] = -1; }
                if (++i == d.pins) { i = 0; ++p; }
            }
        }
        // the hammers: on their cams, or on their way down
        for (int c = 0; c < CAMS; ++c) {
            const Cam& m = w.cam[c];
            if (m.arbor < 0 || !m.falls) { hammer[c] = 0; continue; }
            double slope;
            const double top = rise(w, c, slope), g = down(w, c);
            // (let go, it falls clear of its cam till it has struck, however fast the next step comes or soft its spring)
            if (top > 0 && hammer[c] <= top && !loose[c]) {
                hammer[c] = top;
                hammerSpeed[c] = 0;
                bounced[c] = false;
                turns[m.arbor] -= HEAD * g * slope;
            } else if (hammer[c] > 0 || hammerSpeed[c] != 0) {
                const double was = hammer[c];
                hammerSpeed[c] -= g * DT;
                hammer[c] += hammerSpeed[c] * DT;
                if (hammer[c] <= 0) {
                    const double f = std::clamp(was / std::max(1e-12, was - hammer[c]), 0., 1.), v = -hammerSpeed[c];
                    if (v > 15 && thrown[c] >= 0 && (loose[c] || bounced[c])) { // (one lifted a little and let down again was not thrown)
                        blow(w, c, when + f / STEPS, v);
                    }
                    loose[c] = false;
                    hammer[c] = 0;
                    hammerSpeed[c] = v * BOUNCE > 95 ? v * BOUNCE : 0; // (a stiff spring rattles)
                    bounced[c] = true;
                }
            }
        }
        // the bellows: a cam lifts the board, and its weight presses the air out as it comes down
        for (int b = 0; b < BELLOWS; ++b) {
            const Bellow& m = w.bellow[b];
            if (m.arbor < 0 || !m.falls) { air[b] = 0; continue; }
            double slope;
            air[b] = lifts(w, b, angle[m.arbor] / ROUND, slope);
            turns[m.arbor] -= BOARD * std::max(0., slope); // (on its way down the weight is spent on the air)
        }
        // the rod only rubs: what it draws one way it lets go the other
        if (w.rod.arbor >= 0) rubs[w.rod.arbor] += DRAG * std::fabs(s88m::cos(angle[w.rod.arbor] - ROUND * w.rod.when));
        // the comb, on its mounting
        const double combWas = comb;
        if (w.clamped) comb = combSpeed = 0;
        else {
            combSpeed += (lift - w.stiff * comb - 2 * 0.35 * std::sqrt(w.stiff * combMass) * combSpeed) / combMass * DT;
            comb += combSpeed * DT;
            if (comb < -0.8 * w.gap) { comb = -0.8 * w.gap; combSpeed = std::max(0., combSpeed); }
        }
        // the arbors
        for (int i = 0; i < w.arbors; ++i) {
            const double own = w.weighs[i] + (i == 0 ? w.wheel * FIRST * FIRST : 0), rub = rubs[i] / own * DT;
            double v = speed[i] + turns[i] / own * DT;
            v = v > rub ? v - rub : v < -rub ? v + rub : 0;
            speed[i] = v;
        }
        // (a click on each cam's arbor, and on the first while a finger is at it: they do not go back)
        if (hand.arbor >= 0 || frozen) speed[0] = std::max(0., speed[0]);
        for (const Cam& m : w.cam) if (m.arbor >= 0) speed[m.arbor] = std::max(0., speed[m.arbor]);
        for (const Bellow& m : w.bellow) if (m.arbor >= 0) speed[m.arbor] = std::max(0., speed[m.arbor]);
        // what let go on the way
        for (int q = 0; q < DISCS; ++q) {
            const Disc& d = w.disc[q];
            if (d.arbor < 0 || !d.pins) continue;
            const double was = angle[d.arbor] / ROUND, is = was + speed[d.arbor] * DT / ROUND;
            for (int n = 0; n < d.pins; ++n) {
                const Pin& pin = d.pin[next[q]];
                const double here = double(pass[q]) + pin.turn;
                if (here > is) break;
                const double f = is > was ? std::clamp((here - was) / (is - was), 0., 1.) : 1;
                const double b = pin.high - w.gap - (combWas + (comb - combWas) * f);
                int8_t& held = on[q][next[q]];
                const bool plucks = held >= 0 && b > HEARD;
                say(when + f / STEPS, here, w, d.arbor, plucks ? PLUCK : MISS, std::fabs(b), pin.id, pin.lane, q, plucks ? owed(w, d.arbor, here + pin.len) : 0);
                held = -1;
                if (++next[q] == d.pins) { next[q] = 0; ++pass[q]; }
            }
            // (turned back by a finger: the pins slide back under their tongues)
            for (int n = 0; n < d.pins && speed[d.arbor] < 0; ++n) {
                const int back = next[q] ? next[q] - 1 : d.pins - 1;
                if (double(pass[q] - (next[q] ? 0 : 1)) + d.pin[back].turn <= is + 1e-7) break;
                if (!next[q]) --pass[q];
                next[q] = back;
            }
        }
        for (int c = 0; c < CAMS; ++c) {
            const Cam& m = w.cam[c];
            if (m.arbor < 0 || !m.falls) continue;
            const double is = (angle[m.arbor] + speed[m.arbor] * DT) / ROUND;
            for (int n = 0; n < m.falls && edge(w, c, turn[c], step_[c]) <= is; ++n) {
                // (still in the air from the step before: that one is struck here, as hard as it would have been, and this one has it now)
                const double g = down(w, c);
                if (loose[c]) blow(w, c, when, std::sqrt(hammerSpeed[c] * hammerSpeed[c] + 2 * g * std::max(0., hammer[c])));
                const double top = LEVER * m.fall[step_[c]].high * (1 + RUNOUT * lean(w, m.arbor, c)) - LEVER * HAMMER_GAP;
                if (top > 0) { hammer[c] = top; hammerSpeed[c] = 0; bounced[c] = false; }
                loose[c] = top > 0;
                thrown[c] = m.fall[step_[c]].id;
                thrownAt[c] = double(turn[c]) + m.fall[step_[c]].turn;
                if (++step_[c] == m.falls) { step_[c] = 0; ++turn[c]; }
            }
        }
        for (int b = 0; b < BELLOWS; ++b) {
            const Bellow& m = w.bellow[b];
            if (m.arbor < 0 || !m.falls) continue;
            const double was = angle[m.arbor] / ROUND, is = was + speed[m.arbor] * DT / ROUND;
            for (int n = 0; n < m.falls; ++n) {
                const Fall& f = m.fall[cam_[b]];
                const double here = double(puff[b]) + f.turn;
                if (here > is) break;
                const double part = is > was ? std::clamp((here - was) / (is - was), 0., 1.) : 1;
                if (full[b]) say(when + part / STEPS, here, w, m.arbor, SHUT, 0, 0, 0, b, breath[b]);
                breath[b] = ++keys;
                say(when + part / STEPS, here, w, m.arbor, BREATH, f.high / 0.4, f.id, 0, b, breath[b]);
                ends[b] = here + f.len;
                full[b] = true;
                if (++cam_[b] == m.falls) { cam_[b] = 0; ++puff[b]; }
            }
            // (its wheel stands, behind a clutch or set apart: in a beat it is out of breath, for whoever holds the note)
            still[b] = speed[m.arbor] * FIRST > 0.015 * PACE * std::fabs(w.rate[m.arbor]) && speed[m.arbor] > 1e-9 ? 0 : std::min(still[b] + 1, 4 * STEPS);
            if (full[b] && still[b] == 4 * STEPS) { full[b] = false; say(when, when, w, 0, SHUT, 0, 0, 0, b, breath[b]); }
            if (full[b] && ends[b] <= is) { full[b] = false; say(when + (is > was ? std::clamp((ends[b] - was) / (is - was), 0., 1.) : 1) / STEPS, ends[b], w, m.arbor, SHUT, 0, 0, 0, b, breath[b]); }
        }
        // the notes that have lasted as long as they are written, by the wheel that has them
        for (int k = 0; k < owes; ++k) {
            const Owe o = owe[k];
            const double was = o.arbor < 0 ? when : angle[o.arbor] / ROUND, is = o.arbor < 0 ? when + 1. / STEPS : was + speed[o.arbor] * DT / ROUND;
            if (o.until > is) continue;
            const double f = is > was ? std::clamp((o.until - was) / (is - was), 0., 1.) : 1;
            say(when + f / STEPS, when, w, 0, OVER, 0, 0, 0, 0, o.key);
            owe[k--] = owe[--owes];
        }
        for (int i = 0; i < w.arbors; ++i) angle[i] += speed[i] * DT;
        ++at;
    }
    // how far the first wheel is from where the escapement has it go, mm of its rim
    double behind(const Works& w, double* fast = nullptr, double* gains = nullptr) const { return meant(w, at, fast, gains) + lost * (16 * PI_) - angle[0] * FIRST; }
    // something still moves
    bool moves(const Works& w) const {
        for (int i = 0; i < w.arbors; ++i) if (std::fabs(speed[i]) > 1e-3) return true;
        for (double v : hammerSpeed) if (v != 0) return true;
        return std::fabs(combSpeed) > 0.05;
    }
    // what let go a hair before its place is told first, there
    void sooner(Event e, double when) { if (events == QUEUE) return; std::copy_backward(event, event + events, event + events + 1); e.at = when; event[0] = e; ++events; }
    // the oldest of what has happened has been heard
    void heard(int n) { n = std::min(n, events); std::copy(event + n, event + events, event); events -= n; }

private:
    static constexpr double ARM = 8;     // the length at which a cross, a clutch and a differential push
    static constexpr double STOPS = 120. * 120.; // how hard a clutch's stop is, for the wheel that comes to it
    int missed[ARBORS] = {};             // whole turns that what a clutch drives has not made
    bool slips[ARBORS] = {}, fast_[ARBORS] = {}; // fast_: its heart piece is in the notch
    bool holds(const Link& l) const { const double x = angle[l.a] / ROUND - l.when; return x - std::floor(x / l.slots) * l.slots < l.hold; }
    double rubbed[ARBORS] = {};
    static constexpr double combMass = 2 / (90. * 90.); // (on a mounting of two tongues it swings 14 times a second)
    static double down(const Works& w, int c) { return WEIGHT + STOCK_SPRING * w.cam[c].spring; }
    // how far a link's teeth are pressed into one another, mm (0 in the play between them), and how fast; a cross's slope
    double away(const Link& l, double& d, double& v) const {
        if (l.kind == ADDER) {
            d = (angle[l.a] * l.ka + (l.b >= 0 ? angle[l.b] * l.kb : 0) - angle[l.to]) * ARM;
            v = (speed[l.a] * l.ka + (l.b >= 0 ? speed[l.b] * l.kb : 0) - speed[l.to]) * ARM;
            return 0;
        }
        if (ways(l.kind)) {
            const Star s = fourth::way(l, angle[l.a] / ROUND - l.when);
            d = (ROUND * (s.at - l.base) - angle[l.to]) * ARM;
            v = (speed[l.a] * s.slope - speed[l.to]) * ARM;
            return s.slope;
        }
        d = angle[l.a] * l.ra - angle[l.to] * l.rb;
        v = speed[l.a] * l.ra - speed[l.to] * l.rb;
        if (l.kind == TEETH && d < 0) d = d < -PLAY ? d + PLAY : 0;
        return 0;
    }
    // A clutch. A spring shuts its faces at the start of the turns it holds for, and they rub: what they pass on is no more than the
    // spring presses them, so a heavy train is late to come up to speed. A heart piece on the axle then draws it true, and falls into
    // its notch: they turn as one, till what they drive is home, lets go, and stands on its stop. A load past the grip, and they slip again
    void grips(const Works& w, const Link& l, double when, double* turns) {
        const int a = l.a, to = l.to;
        const double x = angle[a] / ROUND - l.when, c = std::floor(x / l.slots), in = x - c * l.slots;
        double d = ROUND * (c * l.hold + std::min(in, double(l.hold)) - l.base - missed[to]) - angle[to];
        if (d > 0.75 * ROUND) { ++missed[to]; d -= ROUND; } else if (d < -0.75 * ROUND) { --missed[to]; d += ROUND; } // (it knows where it is in a turn, and not in which)
        const bool shut = in < l.hold, home = !shut && d <= 0;
        const double rub = (speed[a] - speed[to]) * ARM;
        double push;
        if (home) fast_[to] = false;
        if (home) push = std::min(0., STOPS * d * w.weighs[to] - 2 * std::sqrt(STOPS) * w.weighs[to] * speed[to]) / ARM; // (its stop: nothing of it reaches the driver)
        else {
            const double p = shut ? std::min(1., in / SHUTS) : 1, most = l.grip * p * p;
            const double far = d * ARM, ahead = shut ? rub : -speed[to] * ARM;
            if (!fast_[to] && std::fabs(far) < NOTCH && std::fabs(rub) < 0.15 * std::fabs(speed[a]) * ARM) fast_[to] = true;
            push = fast_[to] ? l.stiff * far + l.soft * ahead : l.heart * std::clamp(far, -REACH, REACH) + l.face * ahead;
            if (std::fabs(push) > most) { push = std::copysign(most, push); fast_[to] = false; }
            turns[a] -= push * ARM;
        }
        turns[to] += push * ARM;
        load[to] = float(std::max(std::fabs(push * ARM * w.rate[a]) / (w.pull * FIRST), load[to] * 0.997));
        const double much = std::fabs(rub) / ARM, fast = std::max(1e-6, PACE / FIRST * std::fabs(w.rate[a]));
        if (shut && !slips[to] && !fast_[to] && much > 0.1 * fast) { slips[to] = true; rubbed[to] = 0; say(when, when, w, 0, SLIP, much / (PACE / FIRST), 0, 0, to); }
        else if (slips[to] && (!shut || fast_[to])) { slips[to] = false; say(when, when, w, 0, GRIPS, rubbed[to], 0, 0, to); }
        if (slips[to]) rubbed[to] += std::fabs(push * rub) * DT;
    }
    // a hammer lands
    void blow(const Works& w, int c, double when, double v) {
        const int a = w.cam[c].arbor;
        const uint32_t key = bounced[c] ? 0 : owed(w, -1, when + 1);
        say(when, thrownAt[c], w, a, bounced[c] ? RATTLE : STRIKE, v, thrown[c], DRUM, c, key, float(lean(w, a, c + 0.25)));
    }
    // where a step of a cam lets go, in its arbor's turns: before its moment by as long as the hammer falls
    static double edge(const Works& w, int c, long t, int i) {
        const Cam& m = w.cam[c];
        const double high = LEVER * std::max(0., double(m.fall[i].high) - HAMMER_GAP), falls = std::sqrt(2 * high / (WEIGHT + STOCK_SPRING)) / SECONDS;
        return double(t) + m.fall[i].turn - falls * w.rate[m.arbor] / 16;
    }
    // How far off its middle the wheel that turns this arbor stands now, and the one that turns that: -1 to 1. They come round in their
    // own time, so the same step is struck a little otherwise each time, and at one place of the song always the same
    double lean(const Works& w, int arbor, double from) const {
        const int a = w.from[arbor] >= 0 ? w.from[arbor] : arbor, b = w.from[a] >= 0 ? w.from[a] : arbor;
        return 0.62 * s88m::sin(angle[a] + 2.4 * from) + 0.38 * s88m::sin(angle[b] * (a == b ? 2 : 1) + 1.7 * from + 1);
    }
    // how high a cam has its hammer, and its slope there, mm for a radian: gently from the last step, steepest before the next
    double rise(const Works& w, int c, double& slope) const {
        const Cam& m = w.cam[c];
        slope = 0;
        if (m.arbor < 0 || !m.falls) return -1;
        const int i = step_[c], b = i ? i - 1 : m.falls - 1;
        const double to = edge(w, c, turn[c], i), from = edge(w, c, i ? turn[c] : turn[c] - 1, b), wide = std::max(1e-4, to - from);
        const double x = std::clamp((angle[m.arbor] / ROUND - from) / wide, 0., 1.), high = LEVER * m.fall[i].high * (1 + RUNOUT * lean(w, m.arbor, c)), top = high * x * x - LEVER * HAMMER_GAP;
        if (top <= 0) return 0; // (the cam is short of its lever yet)
        slope = 2 * high * x / (wide * ROUND);
        return top;
    }
    // how high a cam has the board of its bellows, 0 to 1, and its slope there, for a radian. It is up from the cam's turn on, for its length
    static double lifts(const Works& w, int b, double u, double& slope) {
        const Bellow& m = w.bellow[b];
        double top = 0;
        slope = 0;
        for (int i = 0; i < m.falls; ++i) {
            const Fall& f = m.fall[i];
            double x = u - f.turn + SWELL;
            x -= std::floor(x);
            const double much = f.high / 0.4, down = SWELL + f.len, last = std::min(SWELL, std::max(0.005, 1 - down));
            const double up = x < SWELL ? x / SWELL : x < down ? 1 : x < down + last ? 1 - (x - down) / last : 0;
            const double way = x < SWELL ? 1 / SWELL : x < down || x >= down + last ? 0 : -1 / last;
            if (much * up * up * (3 - 2 * up) <= top) continue;
            top = much * up * up * (3 - 2 * up);
            slope = much * 6 * up * (1 - up) * way / ROUND * 0.2;
        }
        return top;
    }
    // where each stands: the next pin, step or lift after its arbor's place. AFTER: one that stands just there has been
    void findPins(const Works& w, int q, bool after) {
        const Disc& d = w.disc[q];
        if (d.arbor < 0 || !d.pins) return;
        const double u = angle[d.arbor] / ROUND + (after ? 1e-9 : -1e-9);
        pass[q] = long(std::floor(angle[d.arbor] / ROUND));
        for (next[q] = 0; next[q] < d.pins && double(pass[q]) + d.pin[next[q]].turn < u; ++next[q]) {}
        if (next[q] == d.pins) { next[q] = 0; ++pass[q]; }
    }
    void findStep(const Works& w, int c, bool after) {
        const Cam& m = w.cam[c];
        if (m.arbor < 0 || !m.falls) return;
        const double u = angle[m.arbor] / ROUND + (after ? 1e-9 : -1e-9);
        turn[c] = long(std::floor(angle[m.arbor] / ROUND)) - 1;
        step_[c] = 0;
        while (edge(w, c, turn[c], step_[c]) < u) if (++step_[c] == m.falls) { step_[c] = 0; ++turn[c]; }
    }
    void findLift(const Works& w, int b, bool after) {
        const Bellow& m = w.bellow[b];
        if (m.arbor < 0 || !m.falls) return;
        const double u = angle[m.arbor] / ROUND;
        puff[b] = long(std::floor(u));
        for (cam_[b] = 0; cam_[b] < m.falls && double(puff[b]) + m.fall[cam_[b]].turn < u + (after ? 1e-9 : -1e-9); ++cam_[b]) {}
        if (cam_[b] == m.falls) { cam_[b] = 0; ++puff[b]; }
        double slope;
        air[b] = lifts(w, b, u, slope);
    }
    // a note that is over when its arbor has turned to UNTIL (turns; with no arbor, releases); the key that will say so
    uint32_t owed(const Works& w, int arbor, double until) {
        if (owes == OWES) { // (too many at once: the oldest is over)
            say(double(at) / STEPS, 0, w, 0, OVER, 0, 0, 0, 0, owe[0].key);
            std::copy(owe + 1, owe + OWES, owe);
            --owes;
        }
        owe[owes++] = { until, ++keys, int8_t(arbor) };
        return keys;
    }
    double bent(const Works& w, int q, int i, double u) const {
        const Pin& pin = w.disc[q].pin[i];
        double x = u - pin.turn; // (the pin that is on is the nearest of them)
        x = (x - std::floor(x + 0.5)) * ROUND * (OUTER - LANE * pin.lane);
        return pin.high + SLOPE * x - w.gap - comb;
    }
    void say(double t, double turned, const Works& w, int arbor, Kind kind, double how, int pin, int lane, int wheel, uint32_t key = 0, float spot = 0) {
        if (events == QUEUE) return;
        Event e;
        e.at = t;
        e.meant = w.even[arbor] && w.rate[arbor] > 0 ? turned * 16 / w.rate[arbor] : t;
        e.how = float(how);
        e.key = key;
        e.spot = spot;
        e.dice = uint32_t(int64_t(std::floor(turned * 977 + 0.5)) * 31 + pin);
        e.pin = int16_t(pin);
        e.lane = int16_t(lane);
        e.wheel = uint8_t(wheel);
        e.kind = kind;
        // (two in one step may be told in the other order)
        int i = events++;
        for (; i > 0 && t < event[i - 1].at; --i) event[i] = event[i - 1];
        event[i] = e;
    }
    static constexpr int OWES = 64;
    struct Owe { double until; uint32_t key; int8_t arbor; } owe[OWES] = {};
    int owes = 0;
    uint32_t keys = 0, breath[BELLOWS] = {};
    long pass[DISCS] = {}, turn[CAMS] = {}, puff[BELLOWS] = {};
    int cam_[BELLOWS] = {};              // the bellows' next step
    double ends[BELLOWS] = {};
    int still[BELLOWS] = {};             // how long its wheel has stood
    bool full[BELLOWS] = {};             // it is up, and has yet to come down
    int next[DISCS] = {}, step_[CAMS] = {};
    int8_t on[DISCS][PINS] = {};         // the tongue a pin has, or -1
    int16_t thrown[CAMS] = {};           // whose step let a hammer go, or -1
    double thrownAt[CAMS] = {};
    bool bounced[CAMS] = {}, loose[CAMS] = {};
};

} // namespace fourth
} // namespace s88
