// The rubbed drum (ui/table/things/rubdrum). In C++ and not in SPL because what a wet cloth does to a stick hangs on how the skin moves
// within the same sample, and is solved here with all of its modes at once, as in the hand's cuica (../Cuica.cpp).
//
//   the stick   is tied to the middle of the skin from inside. A crank draws a wet cloth along it, out and back, once in so many
//               steps. The cloth holds on until the skin pulls harder than it can hold, then slips, and catches again
//   the skin    answers with the modes that move at its middle, 1 : 2.3 : 3.6 : 4.9, and it is a soft thing: they die at once
//   the thumb   presses it from outside, which makes it tighter and its note higher, by as much as an octave. A player's thumb
//               bobs with the arm, and that is how it laughs
//   the shell   is a short tube of brass, open below
#pragma once
#include "Pins.h"

namespace s88 {
namespace tabletop {

class Rubdrum : public Thing {
    using D = dials::rubdrum;
    static constexpr int SKIN = 4, TUBE = 5;
    struct Body { pins::Shaft shaft; float swift = 0, was = 0, note = 60, slid = 0, wet = 0, shake = 0; } b;
    // each of the skin's shapes: where it is and how fast, a turn of it in a sample, what it loses, and how much of the stick it has
    double x[SKIN] = {}, v[SKIN] = {}, c[SKIN] = {}, t[SKIN] = {}, w_[SKIN] = {}, fall[SKIN] = {};
    float b0[TUBE] = {}, a1[TUBE] = {}, a2[TUBE] = {}, s1[TUBE] = {}, s2[TUBE] = {};
    static constexpr double WEIGHT[SKIN] = { 1, 0.62, 0.38, 0.24 };
    double was = 0, Y = 0;
    double rough = 0;
    float tuned = -1, loud = 0, tap = 0, soft = 0;
    uint32_t grain = 1;
    bool sounding = false;
    double sr = 48000;

    void head(float note) {
        static constexpr double AT[SKIN] = { 1, 2.295, 3.598, 4.903 }, Q[SKIN] = { 20, 14, 11, 10 };
        tuned = note;
        const double hz = World::hertz(note);
        Y = 0;
        for (int i = 0; i < SKIN; ++i) {
            const double w = std::min(6.283185307179586 * hz * AT[i], 2.6 * sr);
            w_[i] = w; c[i] = s88m::cos(w / sr); t[i] = s88m::sin(w / sr); fall[i] = s88m::exp(-w / (2 * Q[i]) / sr);
            Y += WEIGHT[i] / sr;
        }
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override {
        static constexpr double HZ[TUBE] = { 265, 470, 930, 1720, 2900 }, Q[TUBE] = { 3.5, 3.5, 4, 5, 4 };
        static constexpr float SIZE[TUBE] = { 0.55f, 0.75f, 1.0f, 0.75f, 0.45f };
        sr = rate;
        for (int i = 0; i < TUBE; ++i) {
            const double w = 6.283185307179586 * HZ[i] / rate, al = s88m::sin(w) / (2 * Q[i]), a0 = 1 + al;
            b0[i] = float(al / a0) * SIZE[i]; a1[i] = float(2 * s88m::cos(w) / a0); a2[i] = float(-(1 - al) / a0);
        }
        reset();
    }
    void rest() { for (int i = 0; i < SKIN; ++i) x[i] = v[i] = 0; for (int i = 0; i < TUBE; ++i) s1[i] = s2[i] = 0; was = rough = 0; soft = 0; }
    void reset() override { rest(); tuned = -1; loud = tap = 0; grain = 1; sounding = false; }
    static float noteOf(const World& w) { return w.degree(int(w.dial(D::DEGREE)) - 1, int(w.dial(D::OCTAVE))); }
    void begin(World& w) override { b = Body(); b.note = noteOf(w) + w.dial(D::THUMB); }
    void turned(World&, float rev) override { b.shaft.belt = rev; }
    float turns() const override { return b.shaft.rev; }
    void drive(World& w, double& from, double& to) override { b.shaft.drive(w, from, to); }
    void step(World& w) override {
        const float dt = float(w.span / w.sr);
        b.shaft.step(w);
        const double turn = b.shaft.at / double(w.me().steps());
        const float u = float(turn - std::floor(turn)) * 6.2831853f, arm = s88m::cos(u); // (how fast the crank draws the cloth, out and back)
        const int64_t stroke = int64_t(std::floor(turn * 2 + 0.5));                  // (and no two strokes alike)
        const float some = w.dice(uint32_t(stroke) * 31u + 7u), fast = std::min(1.6f, std::sqrt(std::fabs(b.shaft.pace) / 7));
        // (the hand that guides the cloth leans on it as it likes, and never twice alike)
        const float lean = 1 + 0.28f * w.drift(21, turn * 6.3) + 0.14f * w.drift(41, turn * 17);
        const float want = w.dial(D::TOUCHES) > 0 ? arm * std::sqrt(std::sqrt(std::fabs(arm))) * fast * (0.5f + 0.8f * some) * lean : 0.f;
        b.was = b.swift;
        b.swift += (want - b.swift) * std::min(1.f, dt * 110);
        b.slid = 0.5f + 0.5f * s88m::sin(u);
        // the thumb: where it is held, how it bobs with the arm, and a little of its own
        const float bob = w.dial(D::LAUGHS) * 0.01f * (arm > 0 ? 2.5f + 6 * some : -1.5f - 5 * some) * std::fabs(arm);
        const float to = noteOf(w) + w.dial(D::THUMB) + bob + 1.3f * w.drift(3, turn * 4.7) + 0.35f * w.drift(71, turn * 13) - 1.5f * b.wet;
        b.note += (to - b.note) * std::min(1.f, dt * 24);
        b.wet *= 1 - dt * 0.05f;
        b.shake *= 1 - std::min(1.f, dt * 8);
    }
    void knocked(World& w, float how) override { b.shake = std::min(1.f, b.shake + how); if (!w.silent) tap = std::max(tap, how); }
    void wetted(World&, float grams) override { b.wet = std::min(1.f, b.wet + grams * 0.03f); }

    void play(World& w, const Sound&, Sound& out, int n) override {
        if ((w.into == 0 || tuned < 0) && b.note != tuned) head(b.note);
        const float hold = w.dial(D::HOLD) * 0.01f, level = w.dial(D::LEVEL) * 0.01f, gain = level * level * 0.72f, body = w.dial(D::SHELL) * 0.01f;
        const double hz = World::hertz(tuned), wet = 0.35 + 0.5 * double(b.wet), knee = 0.035 + 0.14 * wet;
        const float dark = 1 - s88m::exp(float(-6.2831853 * 6000 / sr));
        float peak = 0;
        for (int n_ = 0; n_ < n; ++n_) {
            const float f = float(w.into + n_) / float(std::max(1, w.span)), swift = b.was + (b.swift - b.was) * f, fast = std::fabs(swift);
            double free = 0;
            for (int i = 0; i < SKIN; ++i) {
                const double at = (x[i] * c[i] + v[i] / w_[i] * t[i]) * fall[i], go = (v[i] * c[i] - x[i] * w_[i] * t[i]) * fall[i];
                x[i] = at; v[i] = go; free += go;
            }
            grain = grain * 1664525u + 1013904223u;
            const double some = double(int32_t(grain)) * (1.0 / 2147483648.0), cloth = swift * (1 + 0.05 * some + 1.1 * rough);
            rough += (some * 0.5 - rough) * 0.012; // (it is a cloth, and wet in places)
            // the push that would hold the stick to the cloth; past what the cloth can hold it slips, and drags less
            const double most = (0.25 + 2.1 * hold) * std::min(1.f, 3 * fast) * (0.25 + 0.75 * fast) * hz * 5.4, drag = most * (0.18 + 0.22 * wet);
            double push = (cloth - free) / Y;
            const bool slips = std::fabs(push) > most;
            if (slips) { // gap - Y f = d; f = drag + (most - drag) knee / (knee + d)
                const double gap = std::fabs(cloth - free), k = knee + gap + Y * drag, q = drag * (knee + gap) + (most - drag) * knee, root = k * k - 4 * Y * q;
                push = std::copysign(root > 0 ? 2 * q / (k + std::sqrt(root)) : most, push);
            }
            if (tap > 0) { push += tap * sr * 0.5; tap = 0; }
            double out_ = 0;
            for (int i = 0; i < SKIN; ++i) { v[i] += push * WEIGHT[i] / sr; out_ += v[i] * (i & 1 ? -0.8 : 1); }
            const float y = float(0.45 * out_ + 0.8 * (out_ - was) * sr / w_[0]);
            was = out_;
            float shell = 0;
            for (int i = 0; i < TUBE; ++i) { const float o = b0[i] * y + s1[i]; s1[i] = a1[i] * o + s2[i]; s2[i] = -b0[i] * y + a2[i] * o; shell += o; }
            soft += dark * ((0.42f * (1 - 0.6f * body) * y + 1.5f * body * shell) - soft);
            const float s = soft * gain;
            peak = std::max(peak, std::fabs(s));
            out.l[0][n_] = out.r[0][n_] = s;
        }
        loud = std::max(peak, loud * (1 - 0.002f * float(n)));
        sounding = loud > 2e-6f || std::fabs(b.swift) > 1e-4f;
        if (!sounding) rest();
    }
    bool quiet() const override { return !sounding && tap == 0 && std::fabs(b.swift) < 1e-4f && b.shaft.still(); }
    // where its rim is and how fast it goes by; how far out the cloth is and how fast it goes; the note; water; the shaking
    int tell(float* to) const override { b.shaft.tell(to); to[2] = b.slid; to[3] = b.swift; to[4] = b.note; to[5] = b.wet; to[6] = b.shake; return 7; }
};

} // namespace tabletop
} // namespace s88
