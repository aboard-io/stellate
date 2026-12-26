// THE FOURTH HAND's movement (docs/FOURTH-HAND.md): an escapement lets a shaft go a tooth at a time, a spring and a
// flywheel carry that on, two pin wheels turn, their pins lift steel tongues on one sprung comb, and a longer pin lifts a
// hammer. No sound here: it says when each thing let go, and how hard.
//
// Time. One release of the escapement is one sixteenth of the song, and 0.2 s to the watch. The movement is solved in the
// watch's own time, so the song's tempo, the sample rate and the size of a block cannot change what it does.
// It is worked out four releases at a time. Each piece starts from a wheel turning evenly some releases earlier, long
// enough for that beginning to be forgotten, so any place in a song can be had without the bars before it.
//
// Lengths are millimetres and forces are in units of one tongue bent by 1 mm.
#pragma once
#include "../Maths.h"
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace s88 {
namespace fourth {

constexpr int WHEELS = 2, PINS = 48, TONGUES = 25, DRUM = TONGUES; // (a pin's lane: a tongue, or the hammer)
constexpr double SECONDS = 0.2;          // one release, to the watch
constexpr int STEPS = 400, PIECE = 4;    // steps in a release (0.5 ms), releases in a piece
constexpr int EVERY = 16, SEEN = PIECE * STEPS / EVERY; // the movement is kept for the picture every 16th step
constexpr double PITCH = 4;              // mm of rim to a release, the same on every wheel: they share a tooth size
constexpr double SLOPE = 0.35;           // how steeply a pin's face climbs
constexpr double DROP = 0.06;            // how long the shaft takes to fall one tooth, in releases
constexpr double LEVER = 8;              // the hammer rises 8 mm for each mm of pin
constexpr double HAMMER_GAP = 0.02;
constexpr double WEIGHT = 1000;          // mm/s2: what is left of the hammer's weight, balanced on its arm
constexpr double STOCK_SPRING = 40000;   // mm/s2: the hammer's spring as it comes
constexpr double HEARD = 0.004;          // a tongue bent less than this is not heard

struct Pin {
    float turn = 0, high = 0.2f;
    int lane = 0;
    bool operator==(const Pin& o) const { return turn == o.turn && high == o.high && lane == o.lane; }
};
struct Wheel { int teeth = 16, pins = 0; float start = 0; Pin pin[PINS]; };
struct Works {
    Wheel wheel[WHEELS];
    double gap = 0.04;                   // from the tongues to the wheel's surface
    double stiff = 2;                    // the comb's mounting, in tongues
    bool clamped = false, direct = false;
    double fly = 14;                     // how fast the flywheel swings on its spring, rad/s: heavy is slow
    double late = 0;                     // how late every second release is, in releases (beat error)
    double spring = STOCK_SPRING;        // the hammer's
    // the same movement: whatever else was turned, it need not be worked out again
    bool operator==(const Works& o) const {
        for (int q = 0; q < WHEELS; ++q) {
            const Wheel &a = wheel[q], &b = o.wheel[q];
            if (a.teeth != b.teeth || a.start != b.start || a.pins != b.pins || !std::equal(a.pin, a.pin + a.pins, b.pin)) return false;
        }
        return gap == o.gap && stiff == o.stiff && clamped == o.clamped && direct == o.direct && fly == o.fly && late == o.late && spring == o.spring;
    }
};

enum Kind : uint8_t { TOUCH, LIFTED, PLUCK, MISS, STRIKE, RATTLE }; // LIFTED: the comb took the tongue off its pin. RATTLE: the hammer's bounce
struct Event {
    double at = 0;                       // releases from the start of the song
    double meant = 0;                    // where the pin stands on an even wheel
    float how = 0;                       // PLUCK: mm. MISS: mm it was short by. STRIKE, RATTLE: mm/s
    int16_t pin = 0, lane = 0;
    uint8_t wheel = 0;
    Kind kind = PLUCK;
};
struct Frame { float turned = 0, shaft = 0, comb = 0, hammer = 0; }; // releases (from the frame's own time), mm

// beat error, in degrees of a balance that swings 270: how much later than even the second of two releases comes
inline double beatError(double degrees) {
    return 2 * s88m::asin(std::clamp(degrees, 0., 190.) / 270) / 3.14159265358979323846;
}

struct Piece {
    static constexpr int MOST = 640;
    long number = -1;
    uint32_t serial = 0;
    int events = 0;
    Event event[MOST];
    Frame frame[SEEN + 1];
};

class Train {
public:
    // everything that happens in releases number * 4 .. number * 4 + 4
    static void solve(const Works& w, long number, Piece& out) {
        pieces(w, number, number, [&](long) -> Piece& { return out; }, [](const Piece&) {});
    }
    // several in one go, which warm up once: `place` says where each is put, `done` has it when it is there
    template <class P, class D> static void pieces(const Works& w, long first, long last, P&& place, D&& done) {
        Train t(w);
        const long from = first * PIECE, lead = t.warm();
        t.begin(from - lead);
        for (long k = from - lead; k < from; ++k) t.release(k, nullptr, nullptr);
        for (long number = first; number <= last; ++number) {
            Piece& out = place(number);
            out.number = number;
            out.events = 0;
            for (int k = 0; k < PIECE; ++k) t.release(number * PIECE + k, &out, out.frame + k * STEPS / EVERY);
            out.frame[SEEN] = t.frame(double((number + 1) * PIECE));
            // (a hammer's blow is found after the pins of its step, so one may be a place or two late. In place: the
            // library's stable sort asks for memory, and this is the audio thread)
            for (int i = 1; i < out.events; ++i) {
                const Event e = out.event[i];
                int k = i;
                for (; k > 0 && e.at < out.event[k - 1].at; --k) out.event[k] = out.event[k - 1];
                out.event[k] = e;
            }
            done(static_cast<const Piece&>(out));
        }
    }
    // the same with no pieces: from a release to another in one go, to compare
    template <class F> static void through(const Works& w, long from, long to, Piece& scratch, F&& tell) {
        Train t(w);
        const long lead = t.warm();
        t.begin(from - lead);
        for (long k = from - lead; k < from; ++k) t.release(k, nullptr, nullptr);
        for (long k = from; k < to; ++k) {
            scratch.events = 0;
            t.release(k, &scratch, nullptr);
            for (int i = 0; i < scratch.events; ++i) tell(scratch.event[i]);
        }
    }
    int warm() const { return w.direct ? 4 : std::clamp(int(std::ceil(20 / (w.fly * SECONDS))), 6, 24); }

private:
    struct Near { const Pin* pin; int16_t index; uint8_t wheel; bool on, done; double meant, edge, high, from; };

    explicit Train(const Works& works) : w(works) {
        const double k = w.stiff;
        mass = 2 / (90. * 90.); // (on a mounting of two tongues it swings 14 times a second)
        loss = 2 * 0.35 * std::sqrt(k * mass);
        drag = 2 * 0.9 * w.fly;
        // the governor holds the wheels this far behind the shaft, so the watch is set that much ahead of the song
        lag = w.direct ? 0 : drag / (w.fly * w.fly * SECONDS);
        set = w.direct ? 0 : behind();
        // (a stock blow from 2 mm lands on time: thrown up a little as the pin lets go, then down)
        const double up = LEVER * SLOPE * PITCH / SECONDS, down = WEIGHT + STOCK_SPRING;
        early = (up / down + std::sqrt(2 * (2 + up * up / down / 2) / down)) / SECONDS;
    }
    // The shaft goes by jumps, and the flywheel rounds them off, so it passes the moment of a release a little late, later
    // when the releases are uneven. That much is known beforehand and is set right on the arbor: a pin alone on an even
    // release lets go on it. What the pins themselves cost is not. (The jumps as sines, each through spring and flywheel)
    double behind() const {
        constexpr double PI = 3.14159265358979323846;
        const double own = w.fly * w.fly;
        double late = w.late / 2;
        for (int m = 1; m <= 12; ++m) { // (of two releases)
            const double by = PI * m / SECONDS, a = own - by * by, b = drag * by, size = a * a + b * b;
            const double re = own * a / size, im = -own * b / size;
            const double ahead = s88m::cos(PI * m * lag), by_ = s88m::sin(PI * m * lag); // (the watch is ahead)
            if (m % 2 == 0) late -= 2 / (PI * m) * (re * by_ + im * ahead);
            // each second tooth missing for as long as it is late
            const double x = PI * m, sign = m % 2 ? -1 : 1;
            const double c = -sign * s88m::sin(x * w.late) / x, d = sign * (1 - s88m::cos(x * w.late)) / x;
            late -= (c * ahead - d * by_) * re - (c * by_ + d * ahead) * im;
        }
        return late;
    }
    void begin(long k) {
        turned = double(k);
        speed = 1 / SECONDS;
        comb = combSpeed = hammer = hammerSpeed = 0;
        many = 0;
        for (auto& row : given) std::fill(row, row + PINS, -1e300);
    }
    double shaft(double t) { // the released shaft: one tooth a release, half of it either side
        const double k = std::floor(t + 0.5);
        if (k != tooth) {
            tooth = k;
            for (int i = 0; i < 3; ++i) falls[i] = k + i - 1 + (std::fmod(std::fabs(k + i - 1), 2) > 0.5 ? w.late : 0);
        }
        double at = k - 1.5;
        for (const double when : falls) {
            const double x = std::clamp((t - when) / DROP + 0.5, 0., 1.);
            at += x * x * (3 - 2 * x);
        }
        return at;
    }
    double wheelAt() const { return turned + set; }
    Frame frame(double t) { return { float(wheelAt() - t), float(shaft(t + lag) - t), float(comb), float(hammer) }; }

    // the pins that may reach the comb while the wheel goes from here to two releases on
    void gather() {
        const double here = wheelAt(), to = here + 2.6;
        int kept = 0;
        for (int i = 0; i < many; ++i) if (!near[i].done) near[kept++] = near[i];
        many = kept;
        reached = 0;
        soonest = 1e300;
        for (int q = 0; q < WHEELS; ++q) {
            const Wheel& g = w.wheel[q];
            for (int i = 0; i < g.pins; ++i) {
                const Pin& p = g.pin[i];
                const double early_ = p.lane == DRUM ? early : 0;
                const double first = (double(p.turn) - double(g.start)) * g.teeth;
                for (double n = std::max(given[q][i] + 1, std::floor((here - first) / g.teeth)); ; n += 1) {
                    const double meant = first + n * g.teeth, edge = meant - early_;
                    if (edge > to) break;
                    if (edge <= here) continue; // (it has let go)
                    if (many == NEAR) break;
                    given[q][i] = n;
                    near[many++] = { &p, int16_t(i), uint8_t(q), false, false, meant, edge, double(p.high), edge - double(p.high) / (SLOPE * PITCH) };
                }
            }
        }
        reach(here);
    }
    // the pins whose faces have come to the tongues, in their order: the rest need no looking at till the next does
    void reach(double here) {
        if (here < soonest && reached > 0) return;
        reached = 0;
        soonest = 1e300;
        for (int i = 0; i < many; ++i) {
            if (near[i].done) continue;
            if (near[i].from <= here) live[reached++] = int16_t(i);
            else soonest = std::min(soonest, near[i].from);
        }
    }
    void say(Piece* out, double at, const Near& n, Kind kind, double how) const {
        if (!out || out->events >= Piece::MOST) return;
        out->event[out->events++] = { at, n.meant, float(how), n.index, int16_t(n.pin->lane), n.wheel, kind };
    }

    void release(long k, Piece* out, Frame* frames) {
        gather();
        for (int i = 0; i < STEPS; ++i) {
            const double t = double(k) + double(i) / STEPS;
            if (frames && i % EVERY == 0) frames[i / EVERY] = frame(t);
            step(t, out);
        }
    }
    void step(double t, Piece* out) {
        constexpr double dt = SECONDS / STEPS;
        const double was = wheelAt();
        double push = 0, lift = 0, top = -1;
        // what each pin bears on, with the wheel and the comb where they are
        for (int i = 0; i < reached; ++i) {
            Near& n = near[live[i]];
            if (n.done) continue;
            const double x = (was - n.edge) * PITCH;
            if (x < -n.high / SLOPE) continue;
            const double z = n.high + SLOPE * x;
            if (n.pin->lane == DRUM) { top = std::max(top, LEVER * (z - HAMMER_GAP)); continue; }
            const double bent = z - w.gap - comb;
            if (bent > 0) {
                push += bent;
                if (!n.on) { n.on = true; say(out, t, n, TOUCH, 0); }
            } else if (n.on) { n.on = false; say(out, t, n, LIFTED, 0); }
        }
        // the hammer: on its pin, or on its way down
        const double force = WEIGHT + w.spring;
        if (top > 0 && hammer <= top) {
            hammerSpeed = std::max(0., (top - hammer) / dt);
            hammerSpeed = std::min(hammerSpeed, 200.);
            bounced = false;
            hammer = top;
            lift = LEVER * force * HAMMER_LOAD;
        } else if (hammer > 0 || hammerSpeed != 0) {
            const double before = hammer;
            hammerSpeed -= force * dt;
            hammer += hammerSpeed * dt;
            if (hammer <= 0) {
                const double f = std::clamp(before / std::max(1e-12, before - hammer), 0., 1.), v = -hammerSpeed;
                Near n = last;
                if (v > 15) say(out, t + f / STEPS, n, bounced ? RATTLE : STRIKE, v);
                hammer = 0;
                hammerSpeed = v * BOUNCE > 95 ? v * BOUNCE : 0; // (a stiff spring rattles)
                bounced = true;
            }
        }
        // the comb
        const double combWas = comb;
        if (w.clamped) comb = combSpeed = 0;
        else {
            combSpeed += (push - w.stiff * comb - loss * combSpeed) / mass * dt;
            comb += combSpeed * dt;
            if (comb < -0.8 * w.gap) { comb = -0.8 * w.gap; combSpeed = std::max(0., combSpeed); }
        }
        // the wheels
        if (w.direct) turned = shaft(t + 1. / STEPS);
        else {
            // The pins' pull winds the drive's spring back. The spring stiffens as it winds: a third of a tooth at most, or
            // a full chord would keep a light wheel waiting for the next release
            const double heavy = w.fly * w.fly, pull = push + lift;
            const double held = pull > 0 ? MOST_HELD * (1 - s88m::exp(-LOAD * SLOPE * pull / MOST_HELD)) : 0;
            speed += (heavy * (shaft(t + lag) - turned) - drag * speed - heavy * held) * dt;
            speed = std::max(0., speed);
            turned += speed * dt;
        }
        // what a pin let go of on the way
        const double is = wheelAt();
        if (is >= soonest) reach(is);
        for (int i = 0; i < reached; ++i) {
            Near& n = near[live[i]];
            if (n.done || n.edge > is) continue;
            const double f = is > was ? std::clamp((n.edge - was) / (is - was), 0., 1.) : 1;
            n.done = true;
            if (n.pin->lane == DRUM) { last = n; continue; }
            const double bent = n.high - w.gap - (combWas + (comb - combWas) * f);
            say(out, t + f / STEPS, n, bent > HEARD ? PLUCK : MISS, std::fabs(bent));
        }
    }

    // How much a bent tongue holds the flywheel back, and the hammer's spring: against the drive's own spring, in releases
    static constexpr double LOAD = 4, HAMMER_LOAD = 6e-7, MOST_HELD = 0.34;
    static constexpr double BOUNCE = 0.18;
    static constexpr int NEAR = 160;
    const Works& w;
    double mass = 0, loss = 0, drag = 0, lag = 0, set = 0, early = 0;
    double turned = 0, speed = 0, comb = 0, combSpeed = 0, hammer = 0, hammerSpeed = 0;
    Near near[NEAR], last {};
    int many = 0, reached = 0;
    int16_t live[NEAR];
    double soonest = 0, tooth = -1e300, falls[3] = {}, given[WHEELS][PINS]; // given: the last turn of each pin that is in `near`
    bool bounced = false;
};

} // namespace fourth
} // namespace s88
