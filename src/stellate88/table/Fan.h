// The fan (ui/table/things/fan). In C++ and not in SPL because its wind is a field that other things ask for, and because
// each blade is a moving wall: what is sung at it comes back over a path that shortens as the blade comes round, which is
// a delay that changes inside the sample and no effect of a named kind.
//
// Three blades, 13 cm long, pitched so that their faces are 3 cm deep. The high part of a sound goes only through the gaps;
// the low part goes round the blades, as it does in a room. What a blade sends back is as strong as the blade is broad
// there, so it is nothing at the edges and nothing clicks.
#pragma once
#include "World.h"
#include <vector>

namespace s88 {
namespace tabletop {

class Fan : public Thing {
    using D = dials::fan;
    static constexpr float REACH = 13, HUB = 27, DEEP = 3; // cm: a blade, the axle over the table, a blade's face
    static constexpr float WIND = 18;                      // cm a second of wind for a turn a second

    struct Body {
        double was = 0, angle = 0;  // turns, at this step's start and end
        float rev = 0;              // turns a second
        float head = 0;             // where it looks, beside the way it stands
        float belt = 0;             // what a belt asks of it
        float shake = 0;            // the grille, knocked
        float down = 0;             // a key is held
        int note = -1;
    } b;

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }

    void provision(double sr_) override {
        sr = sr_;
        fade = int(0.020 * sr);
        size_t n = 64;
        while (double(n) < sr * 0.002) n *= 2;
        for (auto& l : line) l.assign(n, 0.f);
        split = 1 - s88m::exp(float(-6.2831853 * 700 / sr));
        dull = 1 - s88m::exp(float(-6.2831853 * 900 / sr));
    }
    void reset() override {
        for (auto& l : line) std::fill(l.begin(), l.end(), 0.f);
        low[0] = low[1] = hush = hush2 = loud = 0;
        grain = 1;
        at = 0;
        nextBlade = previous = 0;
        blend = 0;
    }

    // ---- movement
    void begin(World& w) override { b = {}; b.rev = asks(w); b.head = looks(w); }
    void step(World& w) override {
        b.head = looks(w);
        const float want = asks(w), breeze = push(w);
        const float to = want > 0 ? want : breeze;
        const float heavy = w.dial(D::WEIGHT) * (to > b.rev ? 1.f : 2.5f); // (it takes longer to run down than up)
        b.rev += (to - b.rev) * std::min(1.f, w.dt / std::max(0.02f, heavy));
        if (b.rev < 0.002f && to <= 0) b.rev = 0;
        b.shake *= 1 - std::min(1.f, w.dt * 9);
        if (b.shake < 1e-4f) b.shake = 0;
        b.was = b.angle;
        b.angle += double(b.rev) * w.dt;
        if (b.angle > 4096) { b.angle -= 4096; b.was -= 4096; }
        b.belt = 0;
    }

    // ---- the five questions
    void knocked(World& w, float how) override {
        b.shake = std::min(1.f, b.shake + how);
        b.rev *= 1 - 0.25f * how;
        w.knock(0.3f * how, w.deep);
    }
    Vec blows(World& w, Vec p) const override {
        if (b.rev < 0.3f) return {};
        const float a = w.me().turn + b.head, c = s88m::cos(a), s = s88m::sin(a);
        const float ahead = p.x * c + p.y * s, side = p.y * c - p.x * s, up = p.z - HUB;
        if (ahead < 1) return {};
        const float broad = REACH + 0.14f * ahead, off = (side * side + up * up) / (broad * broad);
        if (off > 4) return {};
        const float u = WIND * b.rev * REACH / broad * s88m::exp(-off);
        const float eddy = w.drift(11, double(w.now) * double(w.dt) * 0.2 * u / 8 + ahead * 0.02);
        return { u * (c - 0.3f * eddy * s) * (1 + 0.25f * eddy), u * (s + 0.3f * eddy * c) * (1 + 0.25f * eddy), 0.08f * u * eddy };
    }
    void turned(World&, float rev) override { b.belt = std::fabs(rev); }
    float turns() const override { return b.rev; }

    // ---- played: the blades pass as often as the note swings
    void key(World&, int note, float) override { b.note = note; b.down = 1; }
    void held(World&, bool down) override { if (!down) b.down = 0; }

    // ---- sound
    void play(World& w, const Sound& in, Sound& out, int n) override {
        // The blades go back to zero. Crossfade the two paths for 20 ms
        // so a blade over a microphone needn't disappear in one sample.
        if (w.now == 1 && w.into == 0) {
            previous = nextBlade - std::floor(nextBlade);
            blend = previous == 0 ? 0 : fade;
        }
        const float blades = w.dial(D::BLADES), near = w.dial(D::NEAR) * 0.01f, air = w.dial(D::AIR) * 0.01f;
        const float aim = s88m::cos(b.head), depth = near * (0.3f + 0.7f * aim * aim), back = 0.5f * depth;
        const float up = 1 / std::sqrt(std::max(0.2f, 1 - 1.05f * depth + 0.42f * depth * depth));
        const size_t mask = line[0].size() - 1;
        const float cm = float(sr / 34300), rough = air * std::min(1.f, b.rev * b.rev / 400) * 0.02f;
        for (int i = 0; i < n; ++i) {
            const double a = b.was + (b.angle - b.was) * ((w.into + i) * (1. / STEP));
            const float x[2] = { in.l[0][i], in.r[0][i] };
            float blow = 0;
            if (rough > 0) { hush += dull * (w.some(++grain) * 2 - 1 - hush); hush2 += dull * (hush - hush2); blow = hush2 * rough * 6; }
            float o[2];
            for (int e = 0; e < 2; ++e) {
                line[e][at & mask] = x[e];
                low[e] += split * (x[e] - low[e]);
                const float high = x[e] - low[e];
                const auto hear = [&](double g) {
                    // where this ear is between two blades: 0..1, the first 0.6 of it a blade
                    const float f = float(g - std::floor(g)), on = std::min(1.f, f / 0.6f);
                    const float blade = f < 0.6f ? s88m::sin(3.14159265f * on) : 0.f, shut = blade * (2 - blade);
                    const float through = low[e] * (1 - 0.3f * depth * shut) + high * (1 - depth * shut);
                    const float path = 2 * (DEEP * (1 - on) + 1.2f) * cm;
                    return (through - back * blade * read(e, path, mask)) * up + blow * (1 - 0.6f * shut);
                };
                const double g = a * blades + (e ? 0.62 : 0.38);
                o[e] = hear(g);
                if (blend > 0) {
                    const float f = float(blend) / float(fade);
                    o[e] += (hear(g + previous) - o[e]) * (f * f * (3 - 2 * f));
                }
            }
            if (blend > 0) --blend;
            if (b.shake > 0) { const float z = b.shake * 0.05f * (w.some(++grain) * 2 - 1); o[0] += z; o[1] -= z; }
            out.l[0][i] = o[0];
            out.r[0][i] = o[1];
            ++at;
            loud = std::max(std::fabs(x[0]) + std::fabs(x[1]), loud * fall);
        }
        nextBlade = (b.was + (b.angle - b.was) * ((w.into + n) * (1. / STEP))) * blades;
    }
    bool quiet() const override { return loud < 1e-5f && b.shake <= 0 && b.rev < 0.3f; }
    int tell(float* t) const override { t[0] = float(b.angle - std::floor(b.angle)); t[1] = b.rev; t[2] = b.head; t[3] = b.shake; return 4; }

private:
    double sr = 48000;
    std::vector<float> line[2] = { std::vector<float>(64), std::vector<float>(64) };
    size_t at = 0;
    double nextBlade = 0, previous = 0;
    int blend = 0, fade = 0;
    float split = 0.1f, dull = 0.1f, low[2] = {}, hush = 0, hush2 = 0, loud = 0, fall = 0.9995f;
    uint32_t grain = 1;

    // the turns a second its motor, its key or its belt want of it
    float asks(const World& w) const {
        if (b.belt > 0) return b.belt;
        if (w.dial(D::KEYS) > 0) {
            if (b.down <= 0 || b.note < 0) return 0;
            float hz = 440 * s88m::exp2(float(b.note - 69) / 12);
            while (hz > 260) hz *= 0.5f;
            return hz / w.dial(D::BLADES);
        }
        return w.dial(D::SPEED);
    }
    // it turns its head, there and back, in bars of the song. It waits a little at each end, as they do
    float looks(const World& w) const {
        static constexpr float BARS[] = { 0, 1, 2, 4, 8 };
        const float bars = BARS[std::clamp(int(w.dial(D::SWEEP)), 0, 4)];
        if (bars <= 0) return 0;
        const float half = w.dial(D::WIDE) * 0.5f * 0.01745329f, q = s88m::sin(float(6.283185307 * std::fmod(w.pos16 / (16 * bars), 1.0)));
        return half * std::clamp(q * 1.15f, -1.f, 1.f);
    }
    // another's wind on its blades, when its own motor is off
    float push(World& w) const {
        const Vec v = w.wind({ w.me().x, w.me().y, HUB }, w.self);
        return std::fabs(v.x * s88m::cos(w.me().turn) + v.y * s88m::sin(w.me().turn)) * (0.35f / WIND);
    }
    float read(int e, float back, size_t mask) const {
        const double p = double(at) - back;
        const size_t k = size_t(int64_t(std::floor(p)));
        const float f = float(p - std::floor(p));
        return line[e][k & mask] * (1 - f) + line[e][(k + 1) & mask] * f;
    }
};

} // namespace tabletop
} // namespace s88
