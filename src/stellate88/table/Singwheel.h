// The singing wheel (ui/table/things/singwheel). In C++ and not in SPL because what the leather does hangs on how what it
// rubs moves within the same sample, and that is solved here with all of its modes at once (ModeBank.h).
//
//   the wheel   lies flat, turned by what touches its teeth. Leather goes round part of its rim, in the middle of that part
//               pressed hardest, and rises and sinks gently at both ends
//   the leather rubs: it holds on until it is pulled harder than it can hold, then it slips, and drags less the faster it slips.
//               That is all that makes a glass sing or a string saw. Nothing here is a tone that is faded in
//   two of them each with its own bank of modes and its own touch, a little out of tune, so they beat as slowly as one likes.
//               Glasses and bowls are never quite round, so each of their modes is two close ones as well
//   the strings pull on one spruce box, and it is the box that is heard
#pragma once
#include "Board.h"

namespace s88 {
namespace tabletop {

class Singwheel : public Thing {
    using D = dials::singwheel;
    enum What { GLASS, BAR, STRING, BOWL };
    static constexpr int MODES = 32;
    struct Body {
        double own = 0, at = 0;
        float belt = 0, rev = 0, pace = 0, wet = 0, shake = 0;
        float press = 0, was = 0, swift = 0, swiftWas = 0; // how hard the leather leans on them, and how fast it goes by: now and a step ago
        float note = 0, hit = 0;
        bool fresh = true;
    } b;
    unit::ModeBank bank[2];
    Board wood; // under the strings
    float Y[2] = {}, last[2] = {}, tuned = -1, apart = -1, rings = -1, touch = -1;
    int what = -1;
    double sr = 48000;
    float loud = 0, tink = 0, slow[2] = {}, grit = 0, hum[2] = {}, sand[2] = {};
    uint32_t grain = 1;
    bool sounding = false;

    static float pitch(const World& w) { // the degree of the song's scale, as a note
        const int degree = int(w.dial(D::DEGREE)), octave = int(w.dial(D::OCTAVE));
        int seen = 0, first = 0, many = 0;
        for (int i = 0; i < 12; ++i) if (w.scale >> i & 1) { ++many; }
        if (!many) return float(12 * (octave + 1) + w.key);
        const int go = (degree - 1) % many, over = (degree - 1) / many;
        for (int i = 0; i < 12; ++i) if (w.scale >> i & 1) if (seen++ == go) { first = i; break; }
        return float(12 * (octave + 1 + over) + w.key + first);
    }
    // the modes of what stands there, at this pitch
    void shape(int k, int of, float hz, float ring) {
        unit::ModeBank& m = bank[k];
        const double longer = double(s88m::pow(9.f, ring - 0.5f)); // (a third to three times as long)
        const auto put = [&](int i, double f, double loss, float grip, float out) {
            const float g = m.mode(i, f, loss);
            m.b[0][i] = grip * g;
            m.op[0][i] = out * g * std::min(1.f, float(std::sqrt(f / 260)));
            m.oq[0][i] = 0;
        };
        int n = 0;
        if (of == STRING) {
            // a string of so many partials, rubbed a ninth of the way along. What pulls on the box is the slope at its end
            const float where = k ? 0.115f : 0.108f;
            for (int j = 1; j <= MODES; ++j) {
                const double f = hz * float(j) * std::sqrt(1 + 0.00006 * j * j);
                put(n, f, (0.9 + 0.0011 * f + 0.0000004 * f * f) / longer, 1.4142f * s88m::sin(3.14159265f * float(j) * where), (j & 1 ? 1.f : -1.f) / std::max(1.f, float(std::sqrt(f / 260))));
                ++n;
            }
        } else {
            static constexpr float GLASSES[] = { 1, 2.32f, 3.07f, 4.25f, 5.36f, 6.63f, 9.38f }, BARS[] = { 1, 2.76f, 3.61f, 5.40f, 6.72f, 8.93f, 13.34f }, BOWLS[] = { 1, 2.01f, 2.71f, 4.13f, 5.08f, 6.62f, 8.0f };
            const float* list = of == BAR ? BARS : of == BOWL ? BOWLS : GLASSES;
            for (int j = 0; j < 7; ++j) {
                const double f = double(hz) * double(list[j]);
                const double loss = (of == BAR ? 0.55 + 0.0009 * f : of == BOWL ? 0.30 + 0.0007 * f : 1.1 + 0.0010 * f) / longer;
                const float grip = 1 / (1 + 0.55f * float(j)), out = 0.9f / (1 + 0.16f * float(j));
                if (of == BAR) { put(n++, f, loss, grip, out); continue; }
                const double split = (of == BOWL ? 0.16 : 0.05) * (1 + 0.45 * j) * (0.7 + 0.8 * World::some(uint32_t(j * 37 + k * 11 + of))); // Hz, half of it
                put(n++, f - split, loss, grip * 0.80f, out); put(n++, f + split, loss * 1.07, grip * 0.60f, out);
            }
        }
        m.count(n);
        Y[k] = float(m.Y(0, 0));
    }
    // the pull of the leather on it: held while it can be, else slipping. leans: the most it can pull
    static float rub(float gap, float y, float leans, float grip) { // (gap: how much faster the leather is than it, if it were left alone)
        if (leans <= 0 || !(y > 0)) return 0; // (so high that it has no mode left)
        const float held = gap / y;
        if (std::fabs(held) <= leans) return held;
        const float far = std::fabs(gap);
        float e = leans * 0.4f;
        for (int i = 0; i < 4; ++i) { const float v = std::max(0.f, far - y * e); e = leans * (0.16f + 0.84f / (1 + v * grip)); }
        return std::copysign(std::min(e, std::fabs(held)), gap);
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override {
        sr = rate;
        for (auto& m : bank) m.prepare(MODES, rate);
        wood.prepare(rate);
        reset();
    }
    void reset() override {
        for (auto& m : bank) m.rest();
        wood.rest();
        what = -1; tuned = apart = rings = touch = -1; loud = tink = grit = 0; grain = 1; sounding = false;
        for (int k = 0; k < 2; ++k) last[k] = slow[k] = hum[k] = sand[k] = 0;
    }
    void begin(World& w) override { b = Body(); b.note = pitch(w); }
    void seam(World&) override { b.wet = 0; }

    void turned(World&, float rev) override { b.belt = rev; }
    float turns() const override { return b.rev; }
    void drive(World& w, double& from, double& to) override {
        from = b.own;
        b.own += double(b.belt) * double(w.me().steps()) * w.span / w.sr;
        to = b.own;
        b.belt = 0;
    }
    void step(World& w) override {
        const double count = double(w.me().steps()), from = w.rim[w.self].from, to = w.rim[w.self].to;
        const float dt = float(w.span / w.sr), pace = float((to - from) / double(dt));
        b.at = b.own = to; // (taken out of the others' teeth it stays as it is)
        if (b.fresh) b.pace = pace;
        b.pace += (pace - b.pace) * std::min(1.f, dt * 30); World::settle(b.pace);
        b.rev = b.pace / float(count);
        const float whole = w.dial(D::LEATHER) * 0.01f;
        float lean = 1;
        if (whole < 0.995f) { // (how far in from the leather's nearer end the touch is, in steps)
            double u = std::fmod(to / count, 1.0); if (u < 0) u += 1;
            const float in = float(std::min(u, double(whole) - u) * count), slope = std::min(2.6f, whole * float(count) * 0.42f), x = std::clamp(in / slope, 0.f, 1.f);
            lean = x * x * (3 - 2 * x);
        }
        // no wheel is quite round, nor leather everywhere the same: it leans a little more here, less there, the same at each turn
        const double place = to * 0.75;
        lean *= 1 + 0.13f * w.drift(11, place) + 0.07f * w.drift(211, place * 3.1);
        b.was = b.press; b.swiftWas = b.swift;
        const float on = w.dial(D::TOUCHES) > 0 ? 1.f : 0.f, soon = std::min(1.f, dt * 90);
        b.press += (std::max(0.f, lean) * on - b.press) * (b.fresh ? 1 : soon);
        const float fast = std::min(1.7f, std::sqrt(std::fabs(b.pace) / 3.f));
        b.swift += ((b.pace < 0 ? -fast : fast) - b.swift) * (b.fresh ? 1 : soon);
        if (b.fresh) { b.was = b.press; b.swiftWas = b.swift; b.fresh = false; } // (begun in the middle of a song it goes at its speed already)
        World::settle(b.swift);
        if (b.press < 1e-5f) b.press = 0;
        b.wet *= 1 - dt * 0.05f; World::settle(b.wet);
        b.shake *= 1 - std::min(1.f, dt * 8); World::settle(b.shake);
        const float go = pitch(w);
        b.note += (go - b.note) * std::min(1.f, dt * 14);
        if (std::fabs(go - b.note) < 0.002f) b.note = go;
    }
    void knocked(World& w, float how) override { b.shake = std::min(1.f, b.shake + how); if (!w.silent) tink = std::max(tink, how * float(sr / 48000)); }
    void wetted(World&, float grams) override { b.wet = std::min(1.f, b.wet + grams * 0.03f); }

    void play(World& w, const Sound&, Sound& out, int n) override {
        const int of = std::clamp(int(w.dial(D::SINGS)), 0, 3);
        const float ring = w.dial(D::RING) * 0.01f, off = w.dial(D::APART);
        if (w.into == 0 || what < 0) {
            if (of != what) { for (auto& m : bank) m.rest(); wood.rest(); }
            if (of != what || b.note != tuned || off != apart || ring != rings) {
                what = of; tuned = b.note; apart = off; rings = ring;
                const float hz = 440 * s88m::pow(2.f, (tuned - 69) / 12);
                shape(0, of, std::max(20.f, hz - off * 0.5f), ring); shape(1, of, hz + off * 0.5f + 0.02f, ring);
            }
        }
        const float leans = w.dial(D::PRESS) * 0.01f, level = w.dial(D::LEVEL) * 0.01f;
        const float hz = 440 * s88m::pow(2.f, (tuned - 69) / 12);
        // what it can pull at most: a string wants the more the higher it is, for it has the less to give way
        const float most = (of == STRING ? hz * (1.1f + 4.2f * leans) : (of == BAR ? 80.f : of == BOWL ? 62.f : 105.f) * (0.35f + 1.7f * leans * leans + 0.6f * leans)) * (1 + 0.5f * b.wet);
        const float gain = level * level * (of == STRING ? 0.115f : of == BAR ? 0.30f : of == BOWL ? 0.30f : 0.27f);
        const float soft = 1 - s88m::exp(float(-6.2831853 * 900 / sr));
        // (noise is as strong and as dark at any rate)
        const float many = float(48000 / sr), hiss = std::sqrt(1 / many) * (1.f / 2147483648.f), k02 = 1 - s88m::pow(0.98f, many), k35 = 1 - s88m::pow(0.65f, many), k05 = 1 - s88m::pow(0.95f, many), k25 = 1 - s88m::pow(0.75f, many);
        float peak = 0;
        for (int x = 0; x < n; ++x) {
            const float f = float(w.into + x) / float(std::max(1, w.span)), press = b.was + (b.press - b.was) * f, swift = b.swiftWas + (b.swift - b.swiftWas) * f;
            float sum = 0;
            // the grain of the leather, a slow rumble that starts them off
            grain = grain * 1664525u + 1013904223u;
            grit += (float(int32_t(grain)) * hiss - grit) * k02;
            // and its grit, small sharp catches that set the high modes going, which then ring by themselves
            const float white = float(int32_t(grain * 48271u + 11)) * hiss;
            sand[0] += (white - sand[0]) * k35; sand[1] += (sand[0] - sand[1]) * k05;
            const float catches = (sand[0] - sand[1]) * std::fabs(sand[0]) * press * std::fabs(swift) * (0.4f + leans) * (of == STRING ? 0.f : of == BAR ? 650.f : of == BOWL ? 700.f : 420.f);
            for (int k = 0; k < 2; ++k) {
                float flow = 0, e = 0, v = 0;
                bank[k].free(&flow, 1);
                const float lean = most * press * (1 + 0.5f * grit);
                if (press > 0 && swift != 0) e = rub(swift - flow, Y[k], lean, 2.4f);
                e += k ? catches : -catches;
                if (tink > 0) e += tink * (k ? 900.f : 1100.f) * (of == STRING ? 3.f : 1.f);
                bank[k].step(&e, 1, &v, 1, false);
                // (and the wall it leans on hears the pull itself, when it jerks and not when it is steady)
                slow[k] += (e - slow[k]) * soft;
                hum[k] += (e - slow[k] - hum[k]) * k25;
                sum += v + (of == STRING ? 0.f : hum[k] * 0.0015f);
            }
            tink = 0;
            if (of == STRING) {
                sum = wood.tick(sum) + 0.6f * sum;
            }
            const float v = sum * gain;
            peak = std::max(peak, std::fabs(v));
            out.l[0][x] = out.r[0][x] = v;
        }
        loud = std::max(peak, loud * (1 - 0.0006f * float(n)));
        if (w.into + n >= w.span) { for (auto& m : bank) m.still(); wood.still(); }
        // (what rings is asked and not what is heard: two of them that beat are silent together for a while, and then not)
        sounding = (b.press > 0 && b.swift != 0) || bank[0].energy() + bank[1].energy() > 1e-11 || loud > 2e-6f;
        if (!sounding) { for (auto& m : bank) m.rest(); wood.rest(); grit = 0; }
    }
    bool quiet() const override { return !sounding && tink == 0; }
    // where its rim is and how fast it goes by; how hard it leans on them; water; the shaking
    int tell(float* to) const override { to[0] = float(std::fmod(b.at, 65536.)); to[1] = b.pace; to[2] = b.press * std::min(1.f, std::fabs(b.swift)); to[3] = b.wet; to[4] = b.shake; return 5; }
};

} // namespace tabletop
} // namespace s88
