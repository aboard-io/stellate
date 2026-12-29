// The singing pipes (ui/table/things/pipes). In C++ and not in SPL because the flame and the air in the pipe are one loop, a
// sample at a time: how fast the air goes by the hot gauze says how much heat it takes, and the heat pushes the air.
//
//   a pipe      is open at both ends. Its air has the modes of such a pipe, 1, 2, 3 and so on, a little flat of that at the top (ModeBank.h)
//   how long    it is follows from its note: half as long as the sound is, less a little at each end. look.js draws it so
//   the gauze   is a quarter of the way up, made hot by a flame under it. It gives its heat by King's law, as the root of the speed,
//               and a sixth of a swing too late. That is all that makes it sing: from a certain heat on the lowest mode takes in more
//               than it loses, and grows by itself. The root makes it stop growing, and gives it its upper notes
//   the screen  is a disc with windows that a belt turns between the flames and the pipes, so they sing in turn
//   warmth      a pipe that has sung for a second or two is warmer, and sharper. No flame burns quite steadily
#pragma once
#include "World.h"
#include "../ModeBank.h"

namespace s88 {
namespace tabletop {

class Pipes : public Thing {
    using D = dials::pipes;
    static constexpr int MANY = 4, EACH = 8;
    static constexpr float WARMS = 56; // how much of its heat a gauze gives to the air that swings by it: at two thirds of a flame a pipe only just sings
    struct Body {
        float heat[MANY] = {}, was[MANY] = {}, warm[MANY] = {}, note[MANY] = {};
        float down[MANY] = {};       // held open by a key
        float belt = 0, rev = 0, wet = 0, shake = 0, gutter = 0;
        double disc = 0;
        bool fresh = true;
    } b;
    unit::ModeBank air[MANY];
    std::vector<float> line[MANY];
    size_t at = 0;
    float tuned[MANY] = {}, swirl[MANY] = {}, loud = 0;
    double sr = 48000, late[MANY] = {};
    bool sounding = false;

    static float noteOf(const World& w, int k) { return w.tuned(k, int(w.dial(D::TUNED)), int(w.dial(D::DEGREE)), int(w.dial(D::OCTAVE))); }
    void shape(int k, float note) {
        tuned[k] = note;
        const double hz = World::hertz(note);
        for (int j = 0; j < EACH; ++j) {
            const double n = j + 1, f = hz * n * (1 - 0.0016 * (n - 1)), x = 0.25 * n;
            const float g = air[k].mode(j, f, 2.2 * std::sqrt(hz / 260) * std::pow(n, 0.9)), s = float(sinPi(x)), c = float(cosPi(x));
            air[k].b[0][j] = g * s;
            air[k].op[0][j] = g * float(std::pow(n, 0.35)) * (j & 1 ? 0.8f : 1.f); // (what gets out at its two ends)
            air[k].oq[1][j] = -g * c;                                              // (how fast the air goes by the gauze)
        }
        late[k] = sr / hz / 6;
    }
    static double sinPi(double x) { return std::sin(3.141592653589793 * x); }
    static double cosPi(double x) { return std::cos(3.141592653589793 * x); }
    // how much of a pipe's flame the screen lets by
    float past(const World& w, int k) const {
        const int what = int(w.dial(D::SCREEN));
        if (what == 0) return 1;
        const double a = b.disc + double(k) / MANY;
        // (cut by hand: no window comes by quite like the last)
        const uint32_t n = uint32_t(int64_t(std::floor(a + 0.5)) % 64) * 4u + uint32_t(k);
        const auto window = [&](double middle, float wide) {
            middle += 0.09 * (w.dice(n + 900u) - 0.5); wide *= 0.75f + 0.5f * w.dice(n + 1700u);
            double d = a - middle; d -= std::floor(d + 0.5);
            const float x = std::clamp((wide - float(std::fabs(d))) / 0.10f + 0.5f, 0.f, 1.f);
            return x * x * (3 - 2 * x);
        };
        if (what == 1) return window(0, 0.16f);
        if (what == 2) return std::max(window(0, 0.12f), window(0.5, 0.12f));
        return 1 - window(0, 0.13f);
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override {
        sr = rate;
        size_t n = 64; while (double(n) < rate * 0.006) n *= 2;
        for (auto& l : line) l.assign(n, 0.f);
        for (auto& m : air) m.prepare(EACH, rate);
        reset();
    }
    void reset() override { for (int k = 0; k < MANY; ++k) { air[k].rest(); air[k].count(EACH); std::fill(line[k].begin(), line[k].end(), 0.f); tuned[k] = -99; swirl[k] = 0; } at = 0; loud = 0; sounding = false; }
    void begin(World&) override { b = Body(); }
    void seam(World&) override { b.wet = 0; }
    void turned(World&, float rev) override { b.belt = rev; }
    float turns() const override { return b.rev; }
    void step(World& w) override {
        const float dt = float(w.span / w.sr);
        const double t = double(w.now) * STEP / w.sr;
        b.rev += (b.belt - b.rev) * std::min(1.f, dt * 30); World::settle(b.rev);
        b.disc += double(b.belt) * dt; b.belt = 0;
        if (b.disc > 4096) b.disc -= 4096;
        b.wet *= 1 - dt * 0.12f; World::settle(b.wet);
        b.shake *= 1 - std::min(1.f, dt * 5); World::settle(b.shake);
        const Vec u = w.wind({ w.me().x, w.me().y, 10 }, w.self);
        b.gutter += (std::min(1.f, std::sqrt(u.x * u.x + u.y * u.y) / 160) - b.gutter) * std::min(1.f, dt * 5); World::settle(b.gutter);
        static constexpr int FLAME[MANY] = { D::ONE, D::TWO, D::THREE, D::FOUR };
        const bool keys = w.dial(D::KEYS) > 0, out = w.crushed(w.self); // (the burners are under it)
        for (int k = 0; k < MANY; ++k) {
            const uint32_t own = uint32_t(k) * 3001u;
            // (a flame breathes; in a wind it lies down and stands up again)
            // (and now and then it sinks for some seconds, and its pipe with it)
            const float low = std::clamp(2.4f * w.drift(own + 3011, t * (0.13 + 0.03 * k)) - 0.35f, 0.f, 1.f), burns = 1 - 0.8f * low * low + 0.34f * w.drift(own + 11, t * (0.37 + 0.11 * k)) + 0.12f * w.drift(own + 611, t * 2.9) + 0.12f * w.drift(own + 3611, t * 7.3) + 0.5f * b.shake * w.drift(own + 1211, t * 9);
            const float blown = 1 - b.gutter * (0.55f + 0.4f * w.drift(own + 1811, t * 3.4));
            const float go = w.dial(D::HEAT) * 0.01f * w.dial(FLAME[k]) * 0.01f * past(w, k) * (out ? 0.f : keys ? b.down[k] : 1.f) * burns * std::max(0.f, blown) * (1 - std::min(1.f, 1.4f * b.wet));
            b.was[k] = b.heat[k];
            b.heat[k] = b.fresh ? go : b.heat[k] + (go - b.heat[k]) * std::min(1.f, dt * (go > b.heat[k] ? 12.f - 2.2f * float(k) : 9.f));
            if (b.fresh) b.was[k] = go;
            if (b.heat[k] < 1e-5f) b.heat[k] = 0;
            b.warm[k] = b.fresh ? std::min(1.f, go) : b.warm[k] + (std::min(1.f, b.heat[k]) - b.warm[k]) * std::min(1.f, dt * 0.9f);
            const float note = noteOf(w, k) - 0.16f + 0.24f * b.warm[k] + 0.055f * w.drift(own + 2411, t * (0.6 + 0.2 * k)) + 0.03f * w.drift(own + 4211, t * 5.1) + 0.03f * (w.dice(own + 7) - 0.5f);
            b.note[k] = b.fresh ? note : b.note[k] + (note - b.note[k]) * std::min(1.f, dt * 14);
        }
        b.fresh = false;
    }
    void key(World& w, int note, float how) override {
        int best = 0; float off = 1e9f;
        for (int k = 0; k < MANY; ++k) { const float d = std::fabs(noteOf(w, k) - float(note)), e = std::fmod(d, 12.f), f = std::min(e, 12 - e) * 100 + d; if (f < off) { off = f; best = k; } }
        b.down[best] = 0.45f + 0.55f * how;
    }
    void held(World&, bool down) override { if (!down) for (float& d : b.down) d = 0; }
    void transmitted(World& w, const Blow&, float dv) override { knocked(w,dv); }
    void knocked(World&, float how) override { b.shake = std::min(1.f, b.shake + how); }
    void wetted(World&, float grams) override { b.wet = std::min(1.f, b.wet + grams * 0.04f); }

    void play(World& w, const Sound&, Sound& out, int n) override {
        const float level = w.dial(D::LEVEL) * 0.01f, gain = level * level * 0.11f, many = 1 / float(std::max(1, w.span));
        const size_t mask = line[0].size() - 1;
        for (int k = 0; k < MANY; ++k) if (std::fabs(b.note[k] - tuned[k]) > 0.0015f) shape(k, b.note[k]);
        float peak = 0;
        for (int x = 0; x < n; ++x) {
            const float f = float(w.into + x) * many;
            float sum = 0, side = 0;
            // (hot air does not rise evenly: it swirls, and the pipe picks its own notes out of that. No breath is heard, but no swing is quite like the last)
            const uint32_t now = uint32_t(w.now) * uint32_t(STEP) + uint32_t(w.into + x);
            for (int k = 0; k < MANY; ++k) swirl[k] += 0.35f * ((World::some(now * 4u + uint32_t(k)) * 2 - 1) - swirl[k]);
            for (int k = 0; k < MANY; ++k) {
                const float hot = b.was[k] + (b.heat[k] - b.was[k]) * f;
                // (how fast the air went by the gauze a sixth of a swing ago)
                const double p = double(at) - late[k];
                const int64_t i = int64_t(std::floor(p));
                const float e = float(p - double(i)), u = line[k][size_t(i) & mask] * (1 - e) + line[k][size_t(i + 1) & mask] * e;
                // (a flame is never without a flutter: it is what the pipe begins from)
                unit::Real push = hot * (WARMS * (std::sqrt(std::fabs(0.3333333f + u)) - 0.5773503f) + 24.f + 16.f * swirl[k]);
                float o[2] = {};
                air[k].free(nullptr, 0);
                air[k].step(&push, 1, o, 2, false);
                line[k][at & mask] = o[1];
                sum += o[0]; side += o[0] * (k == 1 ? 0.45f : k == 3 ? -0.45f : 0.f); // (they stand in a ring)
            }
            ++at;
            peak = std::max(peak, (std::fabs(sum) + std::fabs(side)) * gain);
            out.l[0][x] = (sum + side) * gain;
            out.r[0][x] = (sum - side) * gain;
        }
        loud = std::max(peak, loud * (1 - 0.0006f * float(n)));
        if (w.into + n >= w.span) for (auto& m : air) m.still();
        bool burns = false;
        for (int k = 0; k < MANY; ++k) burns = burns || b.heat[k] > 0;
        sounding = burns || loud > 2e-6f;
        if (!sounding) for (int k = 0; k < MANY; ++k) { air[k].rest(); std::fill(line[k].begin(), line[k].end(), 0.f); }
    }
    bool quiet() const override { if (sounding) return false; for (float h : b.heat) if (h > 0) return false; return true; }
    // each flame; each pipe's note, that says how long it is; where the screen is, in turns, and how fast it goes; how the wind has the flames; water
    int tell(float* to) const override { for (int k = 0; k < MANY; ++k) { to[k] = b.heat[k]; to[4 + k] = b.note[k]; } to[8] = float(b.disc - std::floor(b.disc)); to[9] = b.rev; to[10] = b.gutter; to[11] = b.wet; return 12; }
};

} // namespace tabletop
} // namespace s88
