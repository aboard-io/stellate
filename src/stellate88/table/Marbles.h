// The marble run (ui/table/things/marbles). In C++ and not in SPL because its wheel is turned from elsewhere within the same sixteen
// samples, and eight marbles may be on the stair at once, over twelve bars in one bank of modes (ModeBank.h).
//
//   the wheel   lifts the marbles, one to a pin, and lets each go over the stair. A high pin lets it go over the top bar, a low
//               one farther down. It lets go as much before the pin's own place as the marble takes to fall, so that the first
//               bar is struck where the pin is
//   the stair   goes down by the same height at each bar. A marble that takes so long from one to the next leaves the first
//               with a certain speed upwards and reaches the next with another: that is all falling is
//               (up = g t / 2 - h / t, down = g t / 2 + h / t), and what it strikes with is both of them together
//   the fork    over the stair sends a marble to one side or the other, and each side has bars of its own
//   no two      marbles weigh the same, and no two bars lie level: each marble's own size and each bar's own faults stay as they
//               are, and since nothing brings the same marble to the same pin every time round, no run is the last one again
//   the end     is a cup that the wheel fills itself from, or nothing: then they roll away over the table
#pragma once
#include "Board.h"
#include "Pins.h"

namespace s88 {
namespace tabletop {

class Marbles : public Thing {
    using D = dials::marbles;
    static constexpr int BARS = 6, SIDES = 2, EACH = 4, MOST = 8;
    static constexpr float DROP = 2.4f; // cm from bar to bar
    struct Marble { int bar = -1, side = 0; float left = 0, whole = 0; uint32_t n = 0; int which = 0; float off = 0; }; // the bar it comes to next; seconds until then, and from the last
    struct Body { pins::Shaft shaft; Marble m[MOST]; float hit = 0, shake = 0, hop = 0.15f; int gone = 0, struck = 0, next = 0; } b;
    struct Due { int at = -1, which = 0; float force = 0; uint32_t n = 0; float size = 1; } due[16];
    unit::ModeBank wood;
    Board box;
    float tuned[BARS * SIDES] = {}, loud = 0, thud = 0, ping[2] = {}, turnC = 1, turnS = 0;
    int of = -1, lasted = STEP;
    float ring = -1;
    bool sounding = false;
    double sr = 48000;

    static float noteOf(const World& w, int side, int bar) {
        static constexpr int LEAP[] = { 1, 2, 3, 4 };
        const int from = int(w.dial(side ? D::RIGHT : D::LEFT)) - 1;
        return w.degree(from + (BARS - 1 - bar) * LEAP[int(w.dial(D::LEAPS))], int(w.dial(D::OCTAVE)));
    }
    // a bar's own fault, a marble's own size
    static float fault(int which, uint32_t k) { return World::some(uint32_t(which) * 613u + k * 977u + 5u) * 2 - 1; }
    static float size(int marble) { return 1 + 0.32f * (World::some(uint32_t(marble) * 271u + 9u) * 2 - 1); }
    // how long from bar to bar
    static float hop(const World& w) {
        const int how = int(w.dial(D::HOPS));
        const double step = w.inc16 > 0 ? 1 / (w.inc16 * w.sr) : 0.125;
        const float t = how == 0 ? w.dial(D::FALLS) : float(step * (how == 1 ? 1 : how == 2 ? 4 / 3. : 2));
        return std::clamp(t, 0.075f, 0.6f);
    }
    void shape(World& w) {
        // bars cut under their middles, so that the second mode is two octaves over the first; steel that is not; and glass
        static constexpr double AT[3][EACH] = { { 1, 3.98, 9.3, 16.5 }, { 1, 2.76, 5.40, 8.93 }, { 1, 2.71, 5.15, 8.4 } };
        static constexpr double LOSS[3][2] = { { 5.5, 0.012 }, { 0.9, 0.0016 }, { 3.0, 0.0040 } };
        const int what = int(w.dial(D::MADE));
        const float want = w.dial(D::RING) * 0.01f;
        const bool all = what != of || want != ring;
        of = what; ring = want;
        const double longer = double(s88m::pow(12.f, ring - 0.5f));
        for (int k = 0; k < BARS * SIDES; ++k) {
            const float note = noteOf(w, k / BARS, k % BARS);
            if (!all && note == tuned[k]) continue;
            tuned[k] = note;
            const double hz = World::hertz(note + 0.07f * fault(k, 1));
            for (int j = 0; j < EACH; ++j) {
                const int i = k * EACH + j;
                const double f = hz * AT[of][j];
                const float g = wood.mode(i, f, (LOSS[of][0] + LOSS[of][1] * f) * (j ? 1.4 : 1) * (1 + 0.3 * double(fault(k, 2 + uint32_t(j)))) / longer);
                wood.b[0][i] = 0;
                wood.op[0][i] = g * (j == 0 ? 1.f : j == 1 ? 0.7f : 0.45f) * (1 + (j ? 0.35f : 0.12f) * fault(k, 8 + uint32_t(j)));
                wood.oq[0][i] = 0;
            }
        }
    }
    void strike(const Due& q) {
        const auto some = [&](uint32_t k) { return World::some(q.n * 31u + k * 977u) * 2 - 1; };
        const float place = 0.5f + 0.24f * fault(q.which, 20) + 0.2f * some(9); // (across the bar: in its middle its second mode has nothing of it)
        static constexpr float BITE[3][EACH] = { { 1, 0.62f, 0.42f, 0.24f }, { 1, 0.62f, 0.42f, 0.26f }, { 1, 0.55f, 0.36f, 0.22f } };
        for (int j = 0; j < EACH; ++j) {
            const int i = q.which * EACH + j;
            steel_(i, 0.55f);
            const float at = std::fabs(s88m::cos(3.14159265f * float(j) * (place - 0.5f)));
            wood.q[i] += q.force * BITE[of][j] * (0.35f + 0.65f * at) * (j ? 0.35f + 1.1f * q.force * q.force : 1.f) * (1 + (j ? 0.3f : 0.05f) * some(uint32_t(j)));
        }
        thud += q.force * (1 + 0.25f * some(70));
        // the marble itself is a ball of glass, and says so for a hundredth of a second
        ping[0] += q.force * q.force * 0.3f * (1 + 0.3f * some(33)) / q.size;
    }
    void steel_(int i, float k) { wood.p[i] *= k; wood.q[i] *= k; }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override {
        sr = rate; wood.prepare(BARS * SIDES * EACH, rate); box.prepare(rate, 180, 1.10, 16, 9000);
        const float a = float(6.2831853 * 4300 / rate), k = float(std::exp(-1 / (0.0045 * rate)));
        turnC = s88m::cos(a) * k; turnS = s88m::sin(a) * k;
        reset();
    }
    void reset() override { wood.rest(); box.rest(); wood.count(BARS * SIDES * EACH); for (float& t : tuned) t = -1; for (Due& q : due) q = {}; of = -1; ring = -1; loud = thud = ping[0] = ping[1] = 0; lasted = STEP; sounding = false; }
    void begin(World&) override { b = Body(); }
    void seam(World&) override {}
    void turned(World&, float rev) override { b.shaft.belt = rev; }
    float turns() const override { return b.shaft.rev; }
    void drive(World& w, double& from, double& to) override { b.shaft.drive(w, from, to); }

    void land(World& w, Marble& m, int at) {
        const float t = std::max(0.075f, m.whole), g = 981, hard = m.whole > 0 ? g * t / 2 + DROP / t : 150;
        const float force = std::clamp(std::sqrt(hard / 230) * 0.72f * size(m.which) * (0.94f + 0.2f * fault(m.side * BARS + m.bar, 30) + 0.08f * (World::some(m.n * 7u + uint32_t(m.bar) * 13u) * 2 - 1)), 0.1f, 1.f);
        const int which = m.side * BARS + m.bar;
        b.hit = force; ++b.struck;
        w.hit(int(noteOf(w, m.side, m.bar)), force, float(at));
        if (!w.unheard(at)) for (Due& q : due) if (q.at < 0) { q = { at, which, force, m.n * 91u + uint32_t(m.bar), size(m.which) }; break; }
        if (++m.bar < BARS) { // (a bar that does not lie level throws it a little higher or lower; over the whole stair it keeps its time)
            const float beat = hop(w), off = beat * std::clamp(0.06f * fault(m.side * BARS + m.bar, 31) + 0.05f * (World::some(m.n * 3u + uint32_t(m.bar)) * 2 - 1), -0.1f, 0.1f);
            m.whole = beat + off - m.off; m.off = off; m.left += m.whole;
            return;
        }
        m.bar = -1;
        if (w.dial(D::CUP) > 0) return;
        const Put& p = w.me();
        const float c = s88m::cos(p.turn), s = s88m::sin(p.turn), out = p.arm() + 27, side = m.side ? 3.f : -3.f, v = 38 + 14 * World::some(m.n);
        const float a = (World::some(m.n + 5u) - 0.5f) * 0.7f;
        Loose q;
        q.at = { p.x + c * out - s * side, p.y + s * out + c * side, 3.2f };
        q.v = { (c * s88m::cos(a) - s * s88m::sin(a)) * v, (s * s88m::cos(a) + c * s88m::sin(a)) * v, 45 };
        q.r = 0.8f; q.grams = 5; q.bounce = 0.55f; q.kind = 1;
        if (b.gone >= 6 || !w.letGo(q)) { Loose old; w.takeBack(old); w.letGo(q); } else ++b.gone; // (the first to have gone is picked up again)
    }
    void step(World& w) override {
        for (Due& q : due) if (q.at >= 0) q.at = std::max(0, q.at - lasted);
        lasted = w.span;
        const float dt = float(w.span / w.sr);
        b.shaft.step(w);
        b.hop = hop(w);
        b.hit *= 1 - std::min(1.f, dt * 8); World::settle(b.hit);
        b.shake *= 1 - std::min(1.f, dt * 8); World::settle(b.shake);
        if (w.dial(D::GATE) > 0) pins::pass(w, pins::gearOf(w.dial(D::GEAR)), 0, [&](const pins::Passed& q) {
            const int fork = int(w.dial(D::FORK));
            for (Marble& m : b.m) if (m.bar < 0) {
                m = { std::clamp(BARS - int(std::ceil(q.high * BARS - 0.005f)), 0, BARS - 1), fork == 2 ? q.which & 1 : fork, float(q.at / w.sr), 0, q.n, b.next++ % 7, 0 }; // (by turns: one pin's marbles go left, the next one's right)
                break;
            }
        });
        for (Marble& m : b.m) if (m.bar >= 0) {
            if (m.left < dt) land(w, m, std::clamp(int(m.left * w.sr), 0, w.span - 1));
            m.left -= dt;
        }
    }
    void knocked(World&, float how) override { b.shake = std::min(1.f, b.shake + how); }

    void play(World& w, const Sound&, Sound& out, int n) override {
        if (w.into == 0 || of < 0) shape(w);
        static constexpr float LOUD[3] = { 0.62f, 0.36f, 0.42f };
        const float level = w.dial(D::LEVEL) * 0.01f, gain = level * level * LOUD[of];
        const float knock = 60 * float(sr / 48000); // (a blow of one sample is as much at any rate)
        float peak = 0;
        for (int x = 0; x < n; ++x) {
            for (Due& q : due) if (q.at >= 0 && q.at <= w.into + x) { strike(q); q.at = -1; }
            unit::Real nothing = 0;
            float v = 0;
            wood.free(nullptr, 0);
            wood.step(&nothing, 1, &v, 1, false);
            const float a = ping[0] * turnC - ping[1] * turnS; ping[1] = ping[0] * turnS + ping[1] * turnC; ping[0] = a;
            const float under = box.tick(v * 0.35f + thud * knock);
            thud = 0;
            v = (v + 0.55f * under + a) * gain;
            peak = std::max(peak, std::fabs(v));
            out.l[0][x] = out.r[0][x] = v;
        }
        loud = std::max(peak, loud * (1 - 0.0008f * float(n)));
        if (w.into + n >= w.span) { wood.still(); box.still(); }
        sounding = loud > 2e-6f;
        if (!sounding) { wood.rest(); box.rest(); ping[0] = ping[1] = 0; }
    }
    bool quiet() const override { for (const Due& q : due) if (q.at >= 0) return false; for (const Marble& m : b.m) if (m.bar >= 0) return false; return !sounding && b.shaft.still(); }
    // where its rim is and how fast it goes by; the last blow, the shaking; how long a hop is. (Where each marble is follows from these)
    int tell(float* to) const override { b.shaft.tell(to); to[2] = b.hit; to[3] = b.shake; to[4] = b.hop; return 5; }
};

} // namespace tabletop
} // namespace s88
