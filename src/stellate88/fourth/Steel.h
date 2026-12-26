// THE FOURTH HAND's sound (docs/FOURTH-HAND.md): steel tongues, a comb of them for each disc of pins, a sounding board they
// share, and what the hammers fall on: a round skin, a bell, a block of wood. Each is a set of modes with a frequency, a loss and a weight. A pluck is added to what a
// tongue is doing already, so one that still rings is met wherever it is.
#pragma once
#include "../Maths.h"
#include "Train.h"
#include <algorithm>
#include <cmath>
#include <cstring>

namespace s88 {
namespace fourth {

constexpr float TURN = 6.28318531f, SILENT = 1e-7f;

// one mode: a turning, shrinking arrow
struct Mode {
    float re = 0, im = 0, c = 1, s = 0, hz = 0, ring = 1;
    void tune(float f, float t60, double sr) {
        hz = f;
        ring = t60;
        const float k = s88m::exp(float(-6.9077553 / (double(std::max(t60, 0.002f)) * sr)));
        c = k * s88m::cos(TURN * f / float(sr));
        s = k * s88m::sin(TURN * f / float(sr));
    }
    float run() { const float a = re * c - im * s; im = re * s + im * c; re = a; return im; }
    float power() const { return re * re + im * im; }
    // (what has died away is nothing, not a number too small to be quick)
    void rest() { if (power() < SILENT * SILENT) re = im = 0; }
    // n samples on, at once
    void skip(double n, double sr) {
        n = std::max(0., n);
        const float k = s88m::exp(float(-6.9077553 * n / (double(std::max(ring, 0.002f)) * sr)));
        const float a = float(6.283185307179586 * std::fmod(double(hz) * n / sr, 1.0));
        const float x = k * s88m::cos(a), y = k * s88m::sin(a), r = re * x - im * y;
        im = re * y + im * x;
        re = r;
    }
};

// what a mode answers to a steady push at `hz`, added to x + iy: p / (1 - p z) and its mirror, p the mode's own turn
inline void answer(const Mode& m, float weight, float hz, double sr, float& x, float& y) {
    const float a = TURN * hz / float(sr), zr = s88m::cos(a), zi = -s88m::sin(a);
    const auto part = [&](float im, float sign) {
        const float dr = 1 - (m.c * zr - im * zi), di = -(m.c * zi + im * zr), d = 0.5f * sign * weight / (dr * dr + di * di);
        const float r = m.c * dr + im * di, i = im * dr - m.c * di; // (p / (1 - p z), then / 2i)
        x += i * d;
        y -= r * d;
    };
    part(m.s, 1);
    part(-m.s, -1);
}

struct Tongue {
    static constexpr int MODES = 6;
    Mode mode[MODES];
    float weight[MODES] = {}, left = 1, right = 1, touched = 1;
    int used = 0;
    bool awake = false, held = false;

    // A clamped bar's modes stand at 1, 6.27, 17.5 and 34.4. The long tongues carry lead at the tip, which lowers the
    // first most and spreads them; two are twists
    void make(float hz, float lead, float felt, double sr) {
        const float at[MODES] = { 1, 6.267f * (1 + 0.22f * lead), 17.55f * (1 + 0.26f * lead), 34.39f * (1 + 0.28f * lead),
                                  4.13f * (1 + 0.30f * lead), 12.9f * (1 + 0.24f * lead) };
        const float strong[MODES] = { 1, 0.62f, 0.4f, 0.26f, 0.13f, 0.12f };
        const float open = std::clamp(4.6f * s88m::pow(262 / hz, 0.85f), 0.35f, 6.f);
        used = 0;
        for (int i = 0; i < MODES; ++i) {
            const float f = hz * at[i];
            if (f > 17500 || f > 0.46f * float(sr)) continue;
            const float own = open * s88m::pow(hz / f, 0.62f);
            const float under = std::clamp(0.085f * s88m::pow(262 / f, 0.42f), 0.012f, 0.085f);
            const float t60 = own * s88m::pow(under / own, s88m::pow(std::clamp(felt, 0.f, 1.f), 0.6f));
            mode[used].tune(f, t60, sr);
            weight[used++] = strong[i];
        }
        for (int i = used; i < MODES; ++i) { mode[i] = Mode {}; weight[i] = 0; }
    }
    // let go from `bent` mm. A small bend slides off a round edge, a large one snaps: the highs come with it
    void pluck(float bent) {
        const float slip = 0.00021f / (1 + s88m::pow(bent / 0.10f, 1.6f));
        const float loud = 3.5f * bent;
        for (int i = 0; i < used; ++i) {
            const float x = TURN * mode[i].hz * slip;
            mode[i].re += loud * weight[i] / std::sqrt(1 + x * x);
        }
        held = false;
        awake = true;
    }
    // steel on steel: it stops what rings, with a small tick
    void touch() {
        held = true;
        const float rings = std::sqrt(power());
        if (rings < 1e-6f) return;
        const float tick = 0.006f * rings / (rings + 0.003f); // (less of one the less it rings: no edge to fall either side of)
        for (int i = 2; i < used; ++i) mode[i].re += tick * weight[i];
        awake = true;
    }
    float power() const { float p = 0; for (int i = 0; i < used; ++i) p += mode[i].power(); return p; }
    float run(float shaken, float stop) {
        if (!awake) {
            mode[0].re += shaken;
            const float out = mode[0].run();
            if (held) { mode[0].re *= stop; mode[0].im *= stop; }
            return out;
        }
        float out = 0;
        mode[0].re += shaken;
        for (int i = 0; i < used; ++i) {
            out += mode[i].run();
            if (held) { mode[i].re *= stop; mode[i].im *= stop; }
        }
        return out;
    }
    void rest() {
        mode[0].rest();
        if (!awake) return;
        float high = 0;
        for (int i = 1; i < used; ++i) high += mode[i].power();
        if (high > SILENT * SILENT) return;
        for (int i = 1; i < used; ++i) mode[i].re = mode[i].im = 0;
        awake = false;
    }
    void still() { for (Mode& m : mode) m.re = m.im = 0; held = awake = false; }
};

struct Board {
    static constexpr int MODES = 12;
    Mode mode[MODES];
    float weight[MODES] = {};
    void make(double sr) {
        const float hz[MODES] = { 212, 318, 457, 611, 803, 1040, 1370, 1720, 2190, 2810, 3560, 4600 };
        for (int i = 0; i < MODES; ++i) {
            mode[i].tune(hz[i], 6.9f * 17 / (3.14159f * hz[i]), sr);
            weight[i] = (i % 2 ? -1.f : 1.f) * 13.8f / (mode[i].ring * float(sr)); // (each gives back what it is given)
        }
    }
    float run(float force) {
        float out = 0;
        for (int i = 0; i < MODES; ++i) { mode[i].re += force * weight[i]; out += mode[i].run(); }
        return out;
    }
    // how much of a steady sound at `hz` it gives back
    float gain(float hz, double sr) const {
        float x = 0, y = 0;
        for (int i = 0; i < MODES; ++i) answer(mode[i], weight[i], hz, sr, x, y);
        return std::sqrt(x * x + y * y);
    }
    void rest() { for (Mode& m : mode) m.rest(); }
    float power() const { float p = 0; for (const Mode& m : mode) p += m.power(); return p; }
};

struct Skin {
    static constexpr int MODES = 8;
    Mode mode[MODES];
    float weight[MODES] = {}, hz = 62, tight = 0, slack = 1, slap = 0, slapBy = 0, low = 0, dull = 0.29f, grain = 1;
    uint32_t dice = 1;
    double rate = 48000;
    void make(float f, float pad, double sr) {
        const float at[MODES] = { 1, 1.594f, 2.136f, 2.296f, 2.653f, 2.918f, 3.156f, 3.501f };
        const float strong[MODES] = { 1, 0.52f, 0.36f, 0.42f, 0.24f, 0.2f, 0.2f, 0.16f };
        rate = sr;
        hz = f;
        const float open = std::clamp(0.95f * s88m::pow(70 / f, 0.35f), 0.4f, 1.1f);
        for (int i = 0; i < MODES; ++i) {
            const float own = open / (1 + 0.55f * float(i)), under = 0.11f / (1 + 0.3f * float(i));
            mode[i].tune(f * at[i], own * s88m::pow(under / own, pad), sr);
            weight[i] = strong[i];
        }
        slack = s88m::exp(float(-1 / (0.028 * sr)));
        slapBy = s88m::exp(float(-1 / (0.011 * sr)));
        // (as much noise in what can be heard, at any rate)
        dull = 1 - s88m::pow(1 - 14000 / 48000.f, float(48000 / sr));
        grain = std::sqrt(float(sr / 48000));
    }
    // struck at `v` mm/s. A hard blow is a short one: it reaches the high modes, and stretches the skin
    void strike(float v, uint32_t seed) {
        const float how = std::min(1.6f, v / 400), contact = 0.0017f / (0.35f + how);
        for (int i = 0; i < MODES; ++i) {
            const float x = TURN * mode[i].hz * contact;
            mode[i].re += 0.62f * how * weight[i] / (1 + x * x);
        }
        tight = std::min(1.2f, tight + how);
        if (slap <= 1e-6f) low = 0;
        slap += 0.17f * how * how;
        dice = seed | 1;
    }
    float run() {
        // the skin is tighter while it is far out: the pitch starts high and falls
        const float turn = TURN * hz * 0.75f * tight * tight / float(rate);
        const float c = 1 - turn * turn * 0.5f, s = turn;
        float out = 0;
        for (int i = 0; i < MODES; ++i) {
            out += mode[i].run();
            if (tight > 1e-4f) {
                Mode& m = mode[i];
                const float a = m.re * c - m.im * s;
                m.im = m.re * s + m.im * c;
                m.re = a;
            }
        }
        tight *= slack;
        if (slap > 1e-6f) {
            dice = dice * 1664525u + 1013904223u;
            const float x = float(int32_t(dice)) * 4.6566e-10f;
            low += (x - low) * dull;
            out += (x - low) * slap * grain;
            slap *= slapBy;
        }
        return out;
    }
    void rest() {
        for (Mode& m : mode) m.rest();
        if (tight < 1e-6f) tight = 0;
        if (slap < 1e-6f) slap = 0;
    }
    // n samples on, at once: the falling pitch adds up to a turn that can be known
    void skip(double n) {
        n = std::max(0., n);
        const float left = s88m::exp(float(-n / (0.028 * rate)));
        const float turned = TURN * hz * 0.75f * tight * tight * (1 - left * left) / (1 - slack * slack) / float(rate);
        const float c = s88m::cos(turned), s = s88m::sin(turned);
        for (Mode& m : mode) {
            m.skip(n, rate);
            const float a = m.re * c - m.im * s;
            m.im = m.re * s + m.im * c;
            m.re = a;
        }
        tight *= left;
        slap *= s88m::exp(float(-n / (0.011 * rate)));
    }
    float power() const { float p = slap * slap; for (const Mode& m : mode) p += m.power(); return p; }
    void still() { for (Mode& m : mode) m.re = m.im = 0; tight = slap = low = 0; }
};

// A bell and a block of wood: a few modes, a soft or a hard head. A clock's bell is thin at the lip, so its low modes come in
// pairs a little apart, which beat; its hum is an octave under what one hears as its note. A block is short, and hollow under
struct Struck {
    static constexpr int MODES = 13;
    Mode mode[MODES];
    float weight[MODES] = {}, contact = 0.001f;
    int used = 0;
    void add(float f, float t60, float w, double sr) { if (used < MODES && f < 16000 && f < 0.45f * float(sr)) { mode[used].tune(f, t60, sr); weight[used++] = w; } }
    void bell(float hz, float pad, double sr) {
        clear();
        const float at[8] = { 0.5f, 1, 1.19f, 1.51f, 2, 2.67f, 3.02f, 4.1f }, strong[8] = { 0.5f, 0.62f, 0.55f, 0.3f, 0.62f, 0.26f, 0.22f, 0.13f }, rings[8] = { 7, 4.4f, 3.4f, 1.9f, 2.2f, 1.1f, 0.8f, 0.5f };
        const float size = s88m::pow(520 / hz, 0.6f), shut = 1 - 0.93f * pad;
        for (int i = 0; i < 8; ++i) {
            const float t = rings[i] * size * shut, apart = 0.35f + 0.25f * float(i);
            if (i < 5) { add(hz * at[i] - apart, t, strong[i] * 0.56f, sr); add(hz * at[i] + apart, t * 0.9f, strong[i] * 0.44f, sr); }
            else add(hz * at[i], t, strong[i], sr);
        }
        contact = 0.00022f;
    }
    void block(float hz, float pad, double sr) {
        clear();
        const float at[6] = { 0.41f, 1, 1.62f, 2.74f, 4.3f, 6.1f }, strong[6] = { 0.75f, 1, 0.34f, 0.3f, 0.14f, 0.08f }, rings[6] = { 0.12f, 0.15f, 0.07f, 0.045f, 0.03f, 0.02f };
        for (int i = 0; i < 6; ++i) add(hz * at[i], rings[i] * (1 - 0.6f * pad) * s88m::pow(620 / hz, 0.4f), strong[i] * 1.5f, sr);
        contact = 0.0003f;
    }
    // (no two blows are quite alike: each mode has a little more or less of this one)
    void strike(float v, uint32_t dice) {
        const float how = std::min(1.6f, v / 400), soft = contact / (0.35f + how);
        for (int i = 0; i < used; ++i) {
            dice = dice * 1664525u + 1013904223u;
            const float x = TURN * mode[i].hz * soft, own = 1 + 0.16f * float(int32_t(dice)) * 4.6566e-10f;
            mode[i].re += 0.36f * how * own * weight[i] / (1 + x * x);
        }
    }
    float run() { float out = 0; for (int i = 0; i < used; ++i) out += mode[i].run(); return out; }
    void rest() { for (Mode& m : mode) m.rest(); }
    void skip(double n, double sr) { for (int i = 0; i < used; ++i) mode[i].skip(n, sr); }
    float power() const { float p = 0; for (int i = 0; i < used; ++i) p += mode[i].power(); return p; }
    void still() { for (Mode& m : mode) m.re = m.im = 0; }
    void clear() { used = 0; for (Mode& m : mode) m = Mode {}; }
};

} // namespace fourth
} // namespace s88
