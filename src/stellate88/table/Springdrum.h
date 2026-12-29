// The spring drum (ui/table/things/springdrum). In C++ and not in SPL because its spring is a line of waves in which high ones go
// slower than low ones, a sample at a time, and everything that shakes the table shakes it.
//
//   the spring  hangs from the middle of a skin. What is done to it runs down the wire and comes back, again and again, and
//               since its high part goes slower it comes back drawn out: that is the falling chirp every spring has.
//               Sixty steps that turn the phase and leave the size alone, in a loop with the time it takes to go and come
//   the skin    is what is heard. The spring pulls at its middle, so its round modes answer, and the shell under them
//   a hand      may pull the spring longer (it is tighter, quicker and higher), let it go, or close round it
//   the table   shakes it, a belt flicks it once in a turn, and sound led in shakes it too
#pragma once
#include "Board.h"
#include <vector>

namespace s88 {
namespace tabletop {

class Springdrum : public Thing {
    using D = dials::springdrum;
    static constexpr int TURNS = 56, SKIN = 10;
    struct Body { float pull = 0, belt = 0, rev = 0, shake = 0, wet = 0; double arm = 0; float hit = 0; int flicks = 0; } b;
    struct Flick { int at = -1; float how = 0; uint32_t n = 0; } due[8];
    std::vector<float> line, all; // the wire; what each of the steps that turn the phase still holds
    unit::ModeBank skin;
    Board shell;
    uint32_t at = 0, where[1] = {};
    int M = 6, lasted = STEP;
    float gone = 0, dull = 0, push = 0, pushed = 0, note = -1, loud = 0, go = 0, length = 0, thud = 0, slow = 0;
    bool sounding = false;
    double sr = 48000;

    void head(float to) {
        note = to;
        static constexpr double AT[SKIN] = { 1, 1.52, 2.06, 2.31, 2.78, 3.61, 4.18, 4.92, 6.2, 7.6 }; // (a drumhead's)
        const double hz = World::hertz(note);
        for (int i = 0; i < SKIN; ++i) {
            const double f = hz * AT[i];
            const float g = skin.mode(i, f, 15 + 0.045 * f);
            skin.b[0][i] = g * (i == 0 ? 0.55f : i == 3 || i == 5 || i == 7 ? 1.f : 0.5f);
            skin.op[0][i] = g * float(std::sqrt(AT[i])) * (i & 1 ? -1.f : 1.f);
            skin.oq[0][i] = 0;
        }
    }
    void flick(World& w, float how, uint32_t n, int when = 0) {
        ++b.flicks; b.hit = std::max(b.hit, how);
        w.hit(47, how, float(when));
        if (!w.unheard(when)) for (Flick& q : due) if (q.at < 0) { q = { when, how, n }; return; }
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override {
        sr = rate; M = std::max(1, int(rate / 9000 + 0.5));
        size_t n = 1024; while (double(n) < rate * 0.14) n *= 2;
        line.assign(n, 0.f); all.assign(size_t(TURNS) * 32, 0.f);
        skin.prepare(SKIN, rate); shell.prepare(rate, 190, 1.105, 34, 7000);
        reset();
    }
    void reset() override {
        std::fill(line.begin(), line.end(), 0.f); std::fill(all.begin(), all.end(), 0.f);
        skin.rest(); shell.rest(); skin.count(SKIN);
        for (Flick& q : due) q = {};
        at = where[0] = 0; gone = dull = push = pushed = loud = go = thud = slow = 0; note = -1; length = 0; lasted = STEP; sounding = false;
    }
    void begin(World& w) override { b = Body(); b.pull = w.dial(D::PULL); }
    void seam(World&) override { b.wet = 0; }
    void turned(World&, float rev) override { b.belt = rev; }
    float turns() const override { return b.rev; }
    void step(World& w) override {
        for (Flick& q : due) if (q.at >= 0) q.at = std::max(0, q.at - lasted);
        lasted = w.span;
        const float dt = float(w.span / w.sr), to = w.dial(D::PULL), fast = (to - b.pull) / dt;
        b.pull = to;
        if (!w.silent) go = fast; // (pulled, it is dragged at; let go of all at once, it is flicked)
        if (fast < -250) flick(w, std::min(1.f, -fast / 1600), uint32_t(w.now));
        b.rev += (b.belt - b.rev) * std::min(1.f, dt * 30); World::settle(b.rev);
        const double was = b.arm;
        b.arm += double(b.belt) * dt;
        b.belt = 0;
        if (std::floor(b.arm) != std::floor(was)) { const uint32_t n = uint32_t(int64_t(std::floor(b.arm))) * 71u + w.seed; flick(w, 0.5f + 0.25f * World::some(n), n); }
        b.hit *= 1 - std::min(1.f, dt * 3); World::settle(b.hit);
        b.shake *= 1 - std::min(1.f, dt * 5); World::settle(b.shake);
        b.wet *= 1 - dt * 0.05f; World::settle(b.wet);
    }
    void transmitted(World& w, const Blow&, float dv) override { knocked(w,dv); }
    void knocked(World& w, float how) override {
        b.shake = std::min(1.f, b.shake + how);
        const float felt = how * w.dial(D::FEELS) * 0.01f;
        if (felt > 0.01f) flick(w, std::min(1.f, felt * 1.4f), uint32_t(w.now) * 5u);
    }
    void key(World& w, int n, float how) override { flick(w, 0.2f + 0.7f * how, uint32_t(n) * 7u + uint32_t(b.flicks)); thud += w.silent ? 0 : how * 0.8f; }
    void wetted(World&, float grams) override { b.wet = std::min(1.f, b.wet + grams * 0.02f); }

    void play(World& w, const Sound& in, Sound& out, int n) override {
        if (w.into == 0 || note < 0) { const float want = w.dial(D::NOTE) + b.pull * 0.025f - 2 * b.wet; if (std::fabs(want - note) > 0.01f) head(want); }
        const float level = w.dial(D::LEVEL) * 0.01f, gain = level * level * 0.44f, grip = w.dial(D::GRIP) * 0.01f;
        const float want = float(w.dial(D::LENGTH) * 0.001 * sr) * (1 - 0.0035f * b.pull);
        const float back = -(0.965f - 0.90f * grip), a = 0.60f, soft = 1 - s88m::exp(float(-6.2831853 * (9000 - 7800 * grip) / sr));
        const float low = 1 - s88m::exp(float(-6.2831853 * 110 / sr));
        const float quick = 1 - s88m::exp(float(-1 / (0.0004 * sr))), gone_ = s88m::exp(float(-1 / (0.0007 * sr)));
        const uint32_t mask = uint32_t(line.size() - 1);
        if (length == 0) length = want;
        const float once = float(sr / 48000); // (a blow of one sample is as much at any rate)
        float peak = 0;
        for (int x = 0; x < n; ++x) {
            for (Flick& q : due) if (q.at >= 0 && q.at <= w.into + x) { push += q.how * (1 + 0.3f * (World::some(q.n) - 0.5f)); thud += q.how * 0.34f; q.at = -1; }
            // (a finger leaves the wire in a millisecond or so)
            pushed += (push - pushed) * quick; push *= gone_;
            slow += (go * 0.00005f - slow) * 0.002f / once;
            length += (want - length) * 0.0006f / once;
            const float d = std::clamp(length, 8.f, float(line.size() - 4));
            const uint32_t k = uint32_t(d); const float f = d - float(k);
            float v = line[(at - k) & mask] * (1 - f) + line[(at - k - 1) & mask] * f;
            dull += (v - dull) * soft;
            v = dull * back + pushed * 1.9f + slow + 0.5f * (in.l[0][x] + in.r[0][x]) * 0.55f;
            for (int i = 0; i < TURNS; ++i) { // (each holds what went in, less what came out, M samples ago)
                float* z = &all[size_t(i) * 32];
                float& held = z[where[0] % uint32_t(M)];
                const float y = held - a * v;
                held = v + a * y;
                v = y;
            }
            ++where[0];
            gone += (v - gone) * low; // (what does not move at all is not on the wire)
            line[at & mask] = v - gone;
            ++at;
            unit::Real e = (v - gone) * 2600 + thud * 16000 * once;
            float head_ = 0;
            skin.free(nullptr, 0);
            skin.step(&e, 1, &head_, 1, false);
            const float under = shell.tick(head_ * 1.6f + thud * 40 * once);
            thud = 0;
            const float y = (head_ * 1.0f + under * 0.7f + (v - gone) * w.dial(D::WIRE) * 0.018f) * gain;
            peak = std::max(peak, std::fabs(y));
            out.l[0][x] = out.r[0][x] = y;
        }
        loud = std::max(peak, loud * (1 - 0.0006f * float(n)));
        if (w.into + n >= w.span) { skin.still(); shell.still(); }
        const bool was = sounding;
        sounding = loud > 2e-6f;
        if (was && !sounding) { std::fill(line.begin(), line.end(), 0.f); std::fill(all.begin(), all.end(), 0.f); skin.rest(); shell.rest(); gone = dull = push = pushed = slow = 0; }
    }
    bool quiet() const override { for (const Flick& q : due) if (q.at >= 0) return false; return !sounding && std::fabs(b.rev) < 1e-4f && std::fabs(b.belt) < 1e-6f && thud == 0; }
    // the last flick, dying; how far it is pulled; the arm, in turns, and how fast it goes; the shaking; water
    int tell(float* to) const override { to[0] = b.hit; to[1] = b.pull; to[2] = float(b.arm - std::floor(b.arm)); to[3] = b.rev; to[4] = b.shake; to[5] = b.wet; return 6; }
};

} // namespace tabletop
} // namespace s88
