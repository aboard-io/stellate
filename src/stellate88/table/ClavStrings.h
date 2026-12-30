// The clavkeys's strings as they answer: sixty of them, four shapes each, that whatever sounds near them sets going. One that lies in the yarn
// answers nothing. Free are a string whose key is held, between its anvil and the bridge, and with the yarn off all of them, each whole and so a
// little lower. The two pickups hear them where they stand, as they do a string that is struck.
#pragma once
#include "World.h"
#include "../ClavHarp.h"
#include "../ModeBank.h"

namespace s88 {
namespace tabletop {

struct ClavStrings {
    static constexpr int MANY = 60, EACH = 4, LOW = 29;
    static constexpr float BEHIND = 2.5f;    // cm between the anvil and the yarn (StruckKeys.cpp)
    unit::ModeBank bank;
    struct As { int8_t held = -1; float cents = 0, dull = 0; } as[MANY]; // (held: 0 in the yarn, 1 its key down, 2 whole)
    float seen[4] = { -1, -1, -1, -1 };      // the panel, as it was
    uint64_t free = 0;
    bool awake = false;
    double sr = 48000;

    void provision(double rate) {
        sr = rate; bank.prepare(MANY * EACH, sr);
        for (int i = 0; i < MANY * EACH; ++i) { bank.mode(i, 200, 400); bank.b[0][i] = 0; bank.op[0][i] = 0; }
        bank.count(MANY * EACH); rest();
    }
    void rest() { bank.rest(); for (As& a : as) a.held = -1; seen[0] = -1; free = 0; awake = false; }
    // the panel: under, over, both or against each other; and the four switches, bright to soft. As much of a shape as is heard
    void panel(int pick, int up, float mute, bool wet) {
        const float now[4] = { float(pick), float(up), mute, wet ? 1.f : 0.f };
        if (std::equal(now, now + 4, seen)) return;
        std::copy_n(now, 4, seen);
        for (int i = 0; i < MANY; ++i) {
            const float note = float(LOW + i), l = clavharp::length(note), under = 0.16f, over = std::min(0.5f, under + 5 / l);
            for (int k = 0; k < EACH; ++k) {
                const float u = s88m::sin(3.14159265f * float(k + 1) * under), o = s88m::sin(3.14159265f * float(k + 1) * over), hz = float(World::hertz(note) * float(k + 1));
                const float two = pick == 0 ? u : pick == 1 ? o : pick == 2 ? 0.6f * (u + o) : 1.4f * (o - u);
                float has = 0; static constexpr float AT[4] = { 4200, 1900, 800, 260 }; // (brilliant, treble, medium, soft: an octave or so each)
                for (int q = 0; q < 4; ++q) if (up >> q & 1) { const float off = s88m::log2(hz / AT[q]) * (q == 3 && hz < AT[q] ? 0.2f : q == 0 && hz > AT[q] ? 0.3f : 0.8f); has += 1 / (1 + off * off); }
                bank.op[0][i * EACH + k] = two * std::min(1.f, has);
            }
            as[i].held = -1;
        }
    }
    // each string: 0, 1 or 2 (held), how many cents its pin was turned, how a finger or the mute dulls it (0 not at all)
    void string(int i, int held, float cents, float dull) {
        As& a = as[i];
        if (a.held == held && a.cents == cents && a.dull == dull) return;
        const bool shorter = a.held == 2 && held == 1; // (the tip comes up under it: most of what it had is gone)
        a = { int8_t(held), cents, dull };
        const float note = float(LOW + i), l = clavharp::length(note);
        const double f = 440 * double(s88m::exp2((note - 69 + cents * 0.01f) / 12)) * (held == 2 ? double(l / (l + BEHIND)) : 1.);
        for (int k = 0; k < EACH; ++k) {
            const int m = i * EACH + k;
            const double s = held ? (2.2 + 0.0022 * f * (k + 1) + 1.2 * k) + 90 * double(dull) : 160.;
            const float g = bank.mode(m, f * (k + 1) * (1 + 0.00012 * k * k), s);
            bank.b[0][m] = held ? float(2 * (s + (dull > 0 ? 0. : 5.))) * g * (0.62f / (1 + 0.45f * float(k))) * (1 - std::min(1.f, dull)) : 0.f;
            if (shorter) { bank.p[m] *= 0.3f; bank.q[m] *= 0.3f; }
        }
        if (held) free |= uint64_t(1) << i; else free &= ~(uint64_t(1) << i);
    }
    // a string is let go, or plucked, with no yarn on it
    void given(int i, float how, float at) {
        awake = true;
        for (int k = 0; k < EACH; ++k) bank.q[i * EACH + k] += how * s88m::sin(3.14159265f * float(k + 1) * at) / float(k + 1);
    }
    float tick(float x) {
        if (!awake) { if (!free || std::fabs(x) < 1e-6f) return 0; awake = true; }
        bank.free(nullptr, 0); const unit::Real e = x; float o[1]; bank.step(&e, 1, o, 1, false);
        return o[0];
    }
    float swing(int i) const { float e = 0; for (int k = 0; k < EACH; ++k) { const float p = bank.p[i * EACH + k], q = bank.q[i * EACH + k]; e += p * p + q * q; } return std::sqrt(e); }
    void settle() { if (awake) { bank.still(); if (bank.energy() < 1e-11) { awake = false; bank.rest(); } } }
    bool quiet() const { return !awake; }
};

} // namespace tabletop
} // namespace s88
