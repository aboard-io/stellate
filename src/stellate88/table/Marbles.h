// The marble run (ui/table/things/marbles). In C++ and not in SPL because its wheel is turned from elsewhere within the same sixteen
// samples, and eight marbles may be on the stair at once, over twelve bars in one bank of modes (ModeBank.h).
//
//   the wheel   lifts the marbles, one to a pin, and lets each go over the stair. A high pin lets it go over the top bar, a low
//               one farther down. It lets go as much before the pin's own place as the marble takes to fall, so that the first
//               bar is struck where the pin is
//   the stair   goes down by the same height at each bar. How a marble falls, when it meets a bar and how hard is the engine's
//               (Bodies.h). The bars are on springs: each sends it up so that it comes down on the next one a hop later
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
    static constexpr float DROP = 2.4f, WIDE = 3.5f, R = 0.8f; // cm from bar to bar, down and along; a marble
    struct Marble { int body = -1, bar = 0, side = 0, which = 0; uint32_t n = 0; float off = 0; }; // the bar it struck last, -1 none yet
    struct Body { pins::Shaft shaft; Marble m[MOST]; double seen = 0; float hit = 0, shake = 0, hop = 0.15f, out = 0; int bar = 0; Vec at; float turn = 0; int gone = 0, struck = 0, next = 0, stair = -1, fresh = 1; } b;
    struct Due { int at = -1, which = 0; float force = 0; uint32_t n = 0; float size = 1; } due[16];
    unit::ModeBank wood;
    Board box;
    float tuned[BARS * SIDES] = {}, loud = 0, thud = 0;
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
    }
    void steel_(int i, float k) { wood.p[i] *= k; wood.q[i] *= k; }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override {
        sr = rate; wood.prepare(BARS * SIDES * EACH, rate); box.prepare(rate, 180, 1.10, 16, 9000);
        reset();
    }
    void reset() override { wood.rest(); box.rest(); wood.count(BARS * SIDES * EACH); for (float& t : tuned) t = -1; for (Due& q : due) q = {}; of = -1; ring = -1; loud = thud = 0; lasted = STEP; sounding = false; }
    void begin(World& w) override { b = Body(); stands(w); }
    void builds(World& w) override { stands(w); b.stair = w.bodies->put(w, forms::marbles::LIST[forms::marbles::STAIR], { b.at, about({ 0, 0, 1 }, b.turn) }, Held::LED); }
    void seam(World&) override {}
    bool carries() const override { return true; }
    void turned(World&, float rev) override { b.shaft.belt = rev; }
    float turns() const override { return b.shaft.rev; }
    void drive(World& w, double& from, double& to) override { b.shaft.drive(w, from, to); }

    // where the stair is, beyond the wheel's rim, and where on the table a marble strikes a bar of it
    void stands(const World& w) { b.out = w.me().arm() + 0.4f; b.at = w.me().place({ b.out, 0, 0 }); b.turn = w.me().turn; }
    Vec over(const World& w, int side, int bar, float r) const { return w.me().place({ b.out + 4.6f + float(bar) * WIDE, side ? 3.f : -3.f, 4.2f + float(BARS - 1 - bar) * DROP + r }); }
    // the wheel lets one go, to strike that bar in so many seconds
    void lets(World& w, int bar, int side, uint32_t n, float secs) {
        for (Marble& m : b.m) if (m.body < 0) {
            const int which = b.next++ % 7;
            const float t = hop(w), down = 0.5f * Bodies::G * t + DROP / t, r = R * std::sqrt(std::sqrt(size(which)));
            const Vec to = over(w, side, bar, r), way = (over(w, side, bar + 1, r) - over(w, side, bar, r)) * (1 / t);
            Vec at = to - way * secs; at.z = to.z + down * secs - 0.5f * Bodies::G * secs * secs;
            m = { w.bodies->ball(w, r, 5.4f * size(which), Of::GLASS, at, { way.x, way.y, Bodies::G * secs - down }), -1, side, which, n, 0 };
            return;
        }
    }
    bool met(World& w, const Strike& s) override {
        if (s.body == b.stair) return s.part < BARS * SIDES; // (a bar has its own sound)
        Marble* m = nullptr;
        for (Marble& q : b.m) if (q.body == s.body) m = &q;
        if (!m || s.rub || s.other != b.stair) return false;
        if (s.on >= BARS * SIDES) { if (w.dial(D::CUP) > 0) { w.bodies->take(m->body); m->body = -1; } return false; }
        const int bar = s.on % BARS;
        if (bar <= m->bar) return false;
        m->bar = bar; m->side = s.on / BARS;
        const float force = std::clamp(std::sqrt(s.push / (5.4f * 1.6f * 230)) * 0.72f * (0.94f + 0.2f * fault(s.on, 30) + 0.08f * (World::some(m->n * 7u + uint32_t(bar) * 13u) * 2 - 1)), 0.1f, 1.f);
        b.hit = force; b.bar = s.on; ++b.struck;
        w.hit(int(noteOf(w, m->side, bar)), force, s.when);
        if (!w.unheard(int(s.when))) for (Due& q : due) if (q.at < 0) { q = { int(s.when), s.on, force, m->n * 91u + uint32_t(bar), size(m->which) }; break; }
        if (bar + 1 >= BARS) return false;
        // (a bar that does not lie level throws it a little higher or lower; over the whole stair it keeps its time)
        const float beat = hop(w), off = beat * std::clamp(0.06f * fault(s.on, 31) + 0.05f * (World::some(m->n * 3u + uint32_t(bar)) * 2 - 1), -0.1f, 0.1f);
        w.bodies->sends(s, Bodies::reaches(s.from, over(w, m->side, bar + 1, w.bodies->of(m->body).r), beat + off - m->off));
        m->off = off;
        return false;
    }
    // out beyond the stair and no cup there: it is the table's
    void rolls(World& w, Marble& m) {
        const Moving q_ = w.bodies->of(m.body);
        if (!q_.on) { m.body = -1; return; }
        if (w.me().local(q_.is.at).x < w.me().arm() + 30) return;
        w.bodies->take(m.body); m.body = -1;
        Loose q;
        q.at = q_.is.at; q.v = q_.v; q.spin = q_.spin; q.r = q_.r; q.grams = q_.grams; q.bounce = 0.55f; q.kind = 1;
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
        const Vec was = b.at; const float turned_ = b.turn;
        stands(w);
        if (length(b.at - was) > 1e-3f || std::fabs(b.turn - turned_) > 1e-4f) w.bodies->lead(b.stair, { b.at, about({ 0, 0, 1 }, b.turn) });
        // the wheel looks as far ahead as a marble falls
        const World::Rim r = w.rim[w.self];
        const double pace = (r.to - r.from) / dt, down = 0.5 * Bodies::G * b.hop + DROP / b.hop;
        if (b.fresh || pace <= 0 || std::fabs(b.seen - r.to) > w.me().steps()) { b.seen = r.from; b.fresh = pace <= 0; }
        const double ahead = std::max(b.seen, r.to + std::max(0., pace) * std::min(0.12, down / Bodies::G));
        if (w.dial(D::GATE) > 0 && ahead > b.seen) {
            w.rim[w.self] = { b.seen, ahead };
            pins::pass(w, pins::gearOf(w.dial(D::GEAR)), 0, [&](const pins::Passed& q) {
                const int fork = int(w.dial(D::FORK)); // (by turns: one pin's marbles go left, the next one's right)
                lets(w, std::clamp(BARS - int(std::ceil(q.high * BARS - 0.005f)), 0, BARS - 1), fork == 2 ? q.which & 1 : fork, q.n, float((b.seen + q.when * (ahead - b.seen) - r.from) / pace));
            });
            w.rim[w.self] = r;
        }
        b.seen = ahead;
        for (Marble& m : b.m) if (m.body >= 0) rolls(w, m);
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
            const float under = box.tick(v * 0.35f + thud * knock);
            thud = 0;
            v = (v + 0.55f * under) * gain;
            peak = std::max(peak, std::fabs(v));
            out.l[0][x] = out.r[0][x] = v;
        }
        loud = std::max(peak, loud * (1 - 0.0008f * float(n)));
        if (w.into + n >= w.span) { wood.still(); box.still(); }
        sounding = loud > 2e-6f;
        if (!sounding) { wood.rest(); box.rest(); }
    }
    bool quiet() const override { for (const Due& q : due) if (q.at >= 0) return false; for (const Marble& m : b.m) if (m.body >= 0) return false; return !sounding && b.shaft.still(); }
    // where its rim is and how fast it goes by; the last blow, the shaking; how long a hop is; which bar that blow was on
    int tell(float* to) const override { b.shaft.tell(to); to[2] = b.hit; to[3] = b.shake; to[4] = b.hop; to[5] = float(b.bar); return 6; }
};

} // namespace tabletop
} // namespace s88
