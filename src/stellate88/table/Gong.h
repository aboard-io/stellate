// The gong and the water (ui/table/things/gong). In C++ and not in SPL because each of its modes goes lower as the water comes up
// it, by its own amount, while it rings, and the same energy goes on in it (ModeBank.h).
//
//   the gong    hangs over a glass tank. Its lower modes are the bossed gong's of Struck.h, each of them two that are not quite as one. Those
//               above are a plate's and nowhere near in tune: the blow hardly moves them, and they grow for a while after it, as
//               the plate hands them what the lower ones have
//   the water   goes with what moves in it, and is heavy: the deeper it hangs the lower it sounds, and the sooner it is still. Where
//               a mode swings most at the rim's lower edge it feels the water first
//   the wave    that a gong makes as it comes and goes runs up and down the tank, and the note with it
//   the beater  hangs before it. A hand pulls it back and lets it go, or a cam on the belt's wheel does, once to four times a turn
#pragma once
#include "World.h"
#include "Press.h"
#include "../Struck.h"

namespace s88 {
namespace tabletop {

class Gong : public Thing {
    using D = dials::gong;
    static constexpr int FITTED = 15, LIST = 27, MODES = LIST * 2, THUD = 4;
    static constexpr float OVER = 2, FAR = 31;    // cm: its lower edge over the water, and how far it is let down (look.js has them too)
    static constexpr float SWINGS = 5.72f;       // rad/s: the beater on its arm of 30 cm
    static constexpr float AHEAD = 0.298f;       // s: from where it is let go to the gong
    struct Body {
        float low = 0, sinks = 0;             // how far it is let down, cm, and how fast
        float wave = 0, runs = 0, water = 0;  // the water at the gong, cm over where it rests; what was poured in
        float y = 0.12f, v = 0;               // the beater: 0 on the gong, 1 pulled back
        float belt = 0, rev = 0, hit = 0;
        double arm = 0;
        uint32_t blows = 0;
        bool done = false;                    // it has struck, and is caught
        bool falls = false;                   // the cam has let go of it: nothing lifts it before it has struck
        int lobe = 0;
        float half = 24;                      // the gong, cm
        bool fresh = true;
    } b;
    struct Due { int at = -1; float force = 0; uint32_t n = 0; } due[4];
    unit::ModeBank bronze;
    Press<MODES> press;
    double base[MODES] = {}, loss[MODES] = {};
    float grow[MODES] = {}, size[LIST][2] = {}, sinksBy[MODES] = {}, sooner[MODES] = {};
    float at[MODES] = {}; // how deep each mode was last told it is
    float tuned = -1, ring = -1, under = -1, loud = 0;
    int lasted = STEP;
    bool sounding = false;

    static float noteOf(const World& w) { return w.degree(int(w.dial(D::DEGREE)) - 1, int(w.dial(D::OCTAVE))); }
    // half as wide as such a gong is: the one that was measured gives 98 Hz and is 48 cm across. Lower ones than a man can lift are thinner, not wider
    static float half(float note) { return std::clamp(24 * std::sqrt(98 / float(World::hertz(note))), 12.f, 27.f); }
    float deep() const { return std::clamp((b.low + b.wave + b.water - OVER) / (2 * b.half), 0.f, 1.f); } // how much of it is under
    void shape(World& w) {
        const float note = noteOf(w), want = w.dial(D::RING) * 0.01f, now = deep();
        const bool all = note != tuned || want != ring;
        if (!all && std::fabs(now - under) < 2e-4f) return;
        if (all) {
            tuned = note; ring = want;
            static constexpr double PLATE[LIST - FITTED] = { 10.37, 11.52, 12.71, 13.83, 15.34, 16.47, 18.21, 19.58, 21.67, 23.92, 26.31, 29.05 };
            const struck::Skin& s = struck::skinOf(51);
            const double hz = World::hertz(note), longer = double(s88m::pow(12.f, ring - 0.5f));
            for (int j = 0; j < LIST; ++j) for (int e = 0; e < 2; ++e) {
                const int i = j * 2 + e;
                base[i] = hz * (j < FITTED ? s.hz[j] / s.hz[0] : PLATE[j - FITTED]) + (e ? 0.35 + (0.7 + 0.12 * j) * World::some(uint32_t(j) * 57u + 3u) : 0);
                loss[i] = (0.34 + base[i] / 900 + base[i] * base[i] * 9e-8) / longer * (e ? 1.1 : 1);
                // (at the rim every one of them moves; at the boss it is the round ones, and the note is clear)
                const float upper = 0.055f * (0.4f + 0.6f * World::some(uint32_t(j) * 43u + 1u)) * (j & 1 ? 1.f : -1.f);
                size[j][0] = j < FITTED ? float(s.g[0][j]) : 1.7f * upper; size[j][1] = j < FITTED ? float(s.g[1][j]) : upper;
                sinksBy[i] = 1.55f / (1 + 0.06f * float(j)) * (e ? 1.12f : 0.94f);     // how much water goes with it when it is all under
                sooner[i] = 0.75f + 1.1f * World::some(uint32_t(i) * 71u + 9u);
            }
        }
        // (the beater's own head, and the frame it shakes)
        static constexpr double KNOCK[THUD] = { 131, 214, 352, 590 };
        for (int j = 0; j < THUD; ++j) bronze.op[0][MODES + j] = bronze.mode(MODES + j, KNOCK[j], 48 + 0.09 * KNOCK[j]);
        bool left = false;
        // (a few of them at each step while the water moves: every one is set some hundred times a second)
        const float x = std::min(1.f, now / 0.8f), s = x * x * (3 - 2 * x);
        for (int i = 0; i < MODES; ++i) {
            if (all || i % 16 == int(w.now % 16)) at[i] = now; else if (at[i] == now) continue; else { left = true; continue; }
            const float part = now > 0 ? s88m::pow(s, sooner[i]) : 0.f;
            const double f = base[i] / std::sqrt(1 + double(sinksBy[i] * part));
            const float g = bronze.mode(i, f, loss[i] * (1 + double(part) * (2.2 + base[i] / 160)));
            bronze.op[0][i] = g * std::min(1.f, float(std::sqrt(f / 200))) * (1 - 0.35f * now);
        }
        under = left ? -1 : now;
    }
    void strike(World& w, const Due& q) {
        const auto some = [&](uint32_t k) { return World::some(q.n * 31u + k * 977u) * 2 - 1; };
        const float place = std::clamp(w.dial(D::PLACE) * 0.01f + 0.3f * some(1), 0.f, 1.f), hard = w.dial(D::HARD) * 0.01f + 0.16f * some(2);
        const float corner = float(base[0]) * 1.5f * s88m::pow(13.f, 0.45f * hard + 0.38f * q.force);
        float* kick = press.start(bronze, 0, MODES, 1.4 / corner, w.sr); // (felt on what is swinging)
        for (int i = 0; i < MODES; ++i) {
            const int j = i / 2;
            const float g = size[j][0] * (1 - place) + size[j][1] * place;
            const float slow = j < 4 ? 0.f : j < FITTED ? 0.10f * float(j) * (0.3f + 0.9f * q.force) : (0.8f + 1.8f * q.force) * (0.6f + 0.4f * World::some(uint32_t(i) * 67u));
            bronze.p[i] *= 0.7f; bronze.q[i] *= 0.7f;
            kick[i] = q.force * g * (i & 1 ? 0.55f : 1.f) * (1 + 0.40f * some(uint32_t(i) + 9)) * s88m::exp(-slow);
            grow[i] = slow * 1.35f;
        }
        for (int j = 0; j < THUD; ++j) bronze.q[MODES + j] += q.force * (0.55f - 0.4f * deep()) * (1 + 0.35f * some(uint32_t(j) + 60)) / (1 + float(j) * (0.9f - 0.8f * hard));
    }
    void meet(World& w, float force, int when = 0) {
        ++b.blows;
        b.hit = std::max(b.hit, force);
        b.runs += 3 * force * std::min(1.f, 4 * deep());
        w.hit(int(noteOf(w) + 0.5f), force, float(when));
        if (!w.unheard(when)) for (Due& q : due) if (q.at < 0) { q = { when, force, b.blows * 2654435761u + w.seed }; return; }
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { bronze.prepare(MODES + THUD, rate); (void)struck::skinOf(51); reset(); }
    void reset() override { bronze.rest(); press.rest(); bronze.count(MODES + THUD); for (float& g : grow) g = 0; for (Due& q : due) q = {}; tuned = ring = under = -1; loud = 0; lasted = STEP; sounding = false; }
    void begin(World&) override { b = Body(); }
    void seam(World&) override { b.water = 0; }
    void turned(World&, float rev) override { b.belt = rev; }
    float turns() const override { return b.rev; }
    void step(World& w) override {
        for (Due& q : due) if (q.at >= 0) q.at = std::max(0, q.at - lasted);
        lasted = w.span;
        const float dt = float(w.span / w.sr), want = (1 - w.dial(D::UP) * 0.01f) * FAR;
        // ---- the crank: a rope that takes its time
        b.half = half(noteOf(w));
        if (b.fresh) { b.low = want; b.fresh = false; }
        b.sinks += (110 * (want - b.low) - 21 * b.sinks) * dt;
        const float was = deep(), by = b.sinks * dt;
        b.low += by;
        World::settle(b.sinks);
        // ---- the water it pushes up runs to the walls and back
        const float in = deep() - was;
        b.runs += in * 2 * b.half * 4;
        b.runs += (-46 * b.wave - 0.85f * b.runs) * dt;
        b.wave = std::clamp(b.wave + b.runs * dt, -2.2f, 2.2f);
        World::settle(b.wave); World::settle(b.runs);
        b.water *= 1 - dt * 0.02f; World::settle(b.water);
        // ---- the beater
        b.rev += (b.belt - b.rev) * std::min(1.f, dt * 30); World::settle(b.rev);
        b.arm += double(b.belt) * dt; b.belt = 0;
        if (b.arm > 4096) b.arm -= 4096;
        float lift = w.dial(D::HAND) * 0.01f;
        if (std::fabs(b.rev) > 1e-3f) {
            const double many = double(w.dial(D::STROKES)), u = (b.arm + double(b.rev * AHEAD)) * many, x = u - std::floor(u);
            // (no lobe of the cam is filed quite like the next)
            const float tall = 0.62f + 0.38f * w.dice(uint32_t(int64_t(std::floor(u)) % 64) + 300u), y = std::clamp(float(b.rev > 0 ? x : 1 - x) / 0.8f, 0.f, 1.f);
            const int lobe = int(int64_t(std::floor(u)) % 4096);
            if (lobe != b.lobe && b.y > 0.4f) b.falls = true;
            b.lobe = lobe;
            if (!b.falls) lift = std::max(lift, tall * y * y * (3 - 2 * y));
        }
        b.v += (-SWINGS * SWINGS * (b.y - 0.12f) - (b.done ? 13.f : 0.25f) * b.v) * dt;
        b.y += b.v * dt;
        if (lift > 0 && b.y < lift) { b.y = lift; b.v = std::max(b.v, 0.f); }
        if (b.y > 0.3f) b.done = false;
        if (b.y <= 0) {
            b.y = 0;
            const float how = std::min(1.f, -b.v / (SWINGS * 0.9f)) * (1 - 0.45f * deep());
            b.v *= -0.45f; b.done = true; b.falls = false;
            if (how > 0.04f) meet(w, how);
        }
        b.hit *= 1 - std::min(1.f, dt * 3); World::settle(b.hit);
    }
    void transmitted(World& w, const Blow& q, float dv) override {
        meet(w,.7f*dv,int(q.when));
    }
    void key(World& w, int, float how) override { b.y = 0; b.v = 4; b.done = true; meet(w, (0.2f + 0.8f * how) * (1 - 0.45f * deep())); }
    void knocked(World&, float how) override { b.v += 5 * how; b.done = false; b.runs += 9 * how; }
    void wetted(World&, float grams) override { b.water = std::min(6.f, b.water + grams / 200); b.runs += std::min(6.f, grams * 0.08f); }

    void play(World& w, const Sound&, Sound& out, int n) override {
        if (w.into == 0 || tuned < 0) shape(w);
        const float level = w.dial(D::LEVEL) * 0.01f, gain = level * level * 0.5f;
        float peak = 0;
        for (int x = 0; x < n; ++x) {
            for (Due& q : due) if (q.at >= 0 && q.at <= w.into + x) { strike(w, q); q.at = -1; }
            unit::Real nothing = 0;
            float v = 0;
            press.tick(bronze);
            bronze.free(nullptr, 0);
            bronze.step(&nothing, 1, &v, 1, false);
            v *= gain;
            peak = std::max(peak, std::fabs(v));
            out.l[0][x] = out.r[0][x] = v;
        }
        loud = std::max(peak, loud * (1 - 0.0004f * float(n)));
        if (w.into + n >= w.span) {
            const float go = std::min(1.f, float(w.span / w.sr) * 4);
            for (int i = 0; i < MODES; ++i) if (grow[i] > 1e-4f) { const float g = grow[i] * go, by = 1 + g; bronze.p[i] *= by; bronze.q[i] *= by; grow[i] -= g; }
            bronze.still();
        }
        sounding = loud > 2e-6f || bronze.energy() > 1e-9;
        if (!sounding) bronze.rest();
    }
    bool quiet() const override { for (const Due& q : due) if (q.at >= 0) return false; return !sounding; }
    // how far it is let down, cm; the water at it; how high the tank stands; the beater, 0 on the gong; the belt's wheel, in turns, and how fast; the last blow; half its width
    int tell(float* to) const override { to[0] = b.low; to[1] = b.wave; to[2] = b.water; to[3] = b.y; to[4] = float(b.arm - std::floor(b.arm)); to[5] = b.rev; to[6] = b.hit; to[7] = b.half; return 8; }
};

} // namespace tabletop
} // namespace s88
