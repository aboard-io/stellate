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

// A drum: the skin, whose pitch falls as it calms; the shell and the air in it, which are the body of what one hears; and the
// head of the hammer on it, a knock of felt or wood. The noise is what little the skin itself makes
struct Skin {
    static constexpr int MODES = 14, OWN = 8; // OWN: the skin's. The rest are the shell's and the knock's
    Mode mode[MODES];
    float weight[MODES] = {}, hz = 62, tight = 0, slack = 1, slap = 0, slapBy = 0, low = 0, dull = 0.29f, grain = 1, noise = 0.05f;
    uint32_t dice = 1;
    double rate = 48000;
    // BODY: how much of the shell there is, by the skin
    void make(float f, float pad, float body, float hiss, double sr) {
        const float at[OWN] = { 1, 1.594f, 2.136f, 2.296f, 2.653f, 2.918f, 3.156f, 3.501f };
        const float strong[OWN] = { 1, 0.62f, 0.44f, 0.46f, 0.28f, 0.22f, 0.2f, 0.16f };
        rate = sr;
        hz = f;
        noise = hiss;
        const float open = std::clamp(1.25f * s88m::pow(70 / f, 0.45f), 0.4f, 1.5f);
        for (int i = 0; i < OWN; ++i) {
            const float own = open / (1 + 0.5f * float(i)), under = 0.2f / (1 + 0.3f * float(i));
            mode[i].tune(f * at[i], own * s88m::pow(under / own, pad), sr);
            weight[i] = strong[i];
        }
        // (a shell is about as deep as it is wide: its air stands where the skin puts it, and no lower than a hand can hear it)
        const float air = std::clamp(2.9f * f, 165.f, 420.f);
        const float where[MODES - OWN] = { air, air * 1.52f, air * 2.17f, air * 4.4f, air * 7.3f, air * 11.6f };
        const float much[MODES - OWN] = { 0.6f, 0.46f, 0.3f, 0.4f, 0.36f, 0.24f }, rings[MODES - OWN] = { 0.24f, 0.17f, 0.12f, 0.034f, 0.022f, 0.014f };
        for (int i = 0; i < MODES - OWN; ++i) { mode[OWN + i].tune(where[i], rings[i] * (1 - 0.45f * pad), sr); weight[OWN + i] = much[i] * body; }
        slack = s88m::exp(float(-1 / (0.036 * sr)));
        slapBy = s88m::exp(float(-1 / (0.005 * sr)));
        // (as much noise in what can be heard, at any rate)
        dull = 1 - s88m::pow(1 - 14000 / 48000.f, float(48000 / sr));
        grain = std::sqrt(float(sr / 48000));
    }
    // struck at `v` mm/s, SPOT off its middle. A hard blow is a short one: it reaches the high modes, and stretches the skin.
    // Near the middle the round modes sound, and further out the ones with a line across them
    void strike(float v, float spot, uint32_t seed) {
        const float how = std::min(1.6f, v / 400), contact = 0.0014f / (0.35f + how);
        for (int i = 0; i < MODES; ++i) {
            // (the shell gives as the skin does; the knock is the head's own, and as short as wood)
            const float x = TURN * mode[i].hz * (i < OWN + 3 ? contact : contact * 0.12f), side = i == 0 ? -0.12f : i == 1 || i == 4 ? 0.5f : i % 2 ? 0.34f : -0.3f;
            mode[i].re += 0.62f * how * weight[i] * (1 + side * spot) / (1 + x * x);
        }
        tight = std::min(1.2f, tight + how);
        if (slap <= 1e-6f) low = 0;
        slap += noise * how * how * (1 + 0.3f * spot);
        dice = seed | 1;
    }
    float run() {
        // the skin is tighter while it is far out: the pitch starts high and falls
        const float turn = std::min(0.7f, TURN * hz * 0.55f * tight * tight / float(rate));
        const float c_ = 1 - turn * turn * 0.5f, whole = 1 / std::sqrt(c_ * c_ + turn * turn), c = c_ * whole, s = turn * whole; // (it turns, and grows no louder)
        float out = 0;
        for (int i = 0; i < MODES; ++i) out += mode[i].run();
        if (tight > 1e-4f) for (int i = 0; i < OWN; ++i) {
            Mode& m = mode[i];
            const float a = m.re * c - m.im * s;
            m.im = m.re * s + m.im * c;
            m.re = a;
        }
        tight *= slack;
        if (slap > 1e-6f) {
            dice = dice * 1664525u + 1013904223u;
            const float x = float(int32_t(dice)) * 4.6566e-10f;
            low += (x - low) * dull;
            out += low * slap * grain;
            slap *= slapBy;
        }
        return out;
    }
    // which way it stands, -1 to 1, and how far
    float bows() const { const float p = std::sqrt(mode[0].power()); return p > 1e-6f ? mode[0].im / p : 0; }
    void rest() {
        for (Mode& m : mode) m.rest();
        if (tight < 1e-6f) tight = 0;
        if (slap < 1e-6f) slap = 0;
    }
    // n samples on, at once: the falling pitch adds up to a turn that can be known
    void skip(double n) {
        n = std::max(0., n);
        const float left = s88m::exp(float(-n / (0.036 * rate)));
        const float turned = TURN * hz * 0.55f * tight * tight * (1 - left * left) / (1 - slack * slack) / float(rate);
        const float c = s88m::cos(turned), s = s88m::sin(turned);
        for (int i = 0; i < MODES; ++i) {
            Mode& m = mode[i];
            m.skip(n, rate);
            if (i >= OWN) continue;
            const float a = m.re * c - m.im * s;
            m.im = m.re * s + m.im * c;
            m.re = a;
        }
        tight *= left;
        slap *= s88m::exp(float(-n / (0.005 * rate)));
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
    // (where the head lands, some modes have a line that stands still, and have less)
    void strike(float v, float spot) {
        const float how = std::min(1.6f, v / 400), soft = contact / (0.35f + how);
        for (int i = 0; i < used; ++i) {
            const float x = TURN * mode[i].hz * soft, own = 1 + 0.4f * spot * s88m::sin(1.9f * float(i) + 0.6f);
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

// noise with a colour, and a way of its own to die
struct Hiss {
    float low = 0, high = 0, by = 0.1f, cut = 0.5f, left = 0, dies = 0.999f;
    uint32_t dice = 1;
    // between LO and HI Hz, gone in T60 seconds
    void make(float lo, float hi, float t60, double sr) {
        by = 1 - s88m::exp(-TURN * lo / float(sr));
        cut = 1 - s88m::exp(-TURN * std::min(hi, 0.45f * float(sr)) / float(sr));
        dies = s88m::exp(float(-6.9077553 / (std::max(0.004, double(t60)) * sr)));
    }
    float run() {
        if (left < 1e-6f) return 0;
        dice = dice * 1664525u + 1013904223u;
        low += (float(int32_t(dice)) * 4.6566e-10f - low) * cut;
        high += (low - high) * by;
        const float out = (low - high) * left;
        left *= dies;
        return out;
    }
    void rest() { if (left < 1e-6f) left = low = high = 0; }
    void skip(double n) { left *= s88m::pow(dies, float(std::max(0., n))); }
    void still() { left = low = high = 0; }
};

// PLATES: a cymbal, a pair of hats, a tambourine's jingles, a cowbell. Many modes with no order between them: the sound is
// theirs, and the noise under it is a breath. A hard blow wakes the high ones, and they come a moment after the low, as the
// energy climbs through the metal
struct Plate {
    static constexpr int MODES = 44;
    Mode mode[MODES];
    float weight[MODES] = {}, contact = 0.0002f, wash = 0.3f, bloom = 0, shut = 1, climb = 0.99f, bang = 1;
    int used = 0;
    bool choked = false;
    Hiss hiss;
    void add(float f, float t60, float w, double sr) { if (used < MODES && f < 17000 && f < 0.45f * float(sr)) { mode[used].tune(f, t60, sr); weight[used++] = w; } }
    // N modes from LO to HI Hz, RING seconds for the lowest, which die sooner the higher they are (FALL). NOISE: how much, and AIR:
    // how long. PING: more of the modes about this many Hz, which a stick wakes
    void cymbal(float lo, float hi, int n, float ring, float fall, float noise, float air, float ping, float pad, double sr) {
        clear();
        uint32_t d = uint32_t(lo * 7919) | 1;
        for (int i = 0; i < n; ++i) {
            d = d * 1664525u + 1013904223u;
            const float x = (float(i) + 0.8f * float(d >> 8) / 16777216.f) / float(n);
            const float f = lo * s88m::pow(hi / lo, x), near = ping > 0 ? s88m::log2(f / ping) : 0, own = 0.7f + 0.6f * float((d >> 4) & 255) / 255;
            add(f, ring * s88m::pow(lo / f, fall) * (1 - 0.94f * pad), 0.5f / std::sqrt(float(n)) * own * (ping > 0 ? 0.45f + 1.5f / (1 + 5 * near * near) : 1), sr);
        }
        hiss.make(std::max(2500.f, lo * 6), 9500, air * (1 - 0.8f * pad), sr);
        wash = noise;
        contact = 0.00004f; // (the tip of a stick)
        climb = s88m::exp(float(-1 / (0.004 * sr)));
        shut = s88m::exp(float(-1 / (0.012 * sr)));
        bang = std::sqrt(float(sr / 48000));
    }
    void cowbell(float hz, float pad, double sr) {
        clear();
        const float at[6] = { 1, 1.48f, 2.73f, 3.9f, 5.12f, 6.7f }, strong[6] = { 0.9f, 1, 0.35f, 0.3f, 0.2f, 0.14f }, rings[6] = { 0.34f, 0.28f, 0.14f, 0.1f, 0.08f, 0.06f };
        for (int i = 0; i < 6; ++i) add(hz * at[i], rings[i] * (1 - 0.7f * pad), strong[i], sr);
        hiss.make(2500, 9000, 0.012f, sr);
        wash = 0.02f;
        contact = 0.00025f;
        shut = s88m::exp(float(-1 / (0.012 * sr)));
        bang = std::sqrt(float(sr / 48000));
    }
    void strike(float v, float spot, uint32_t dice) {
        const float how = std::min(1.6f, v / 400), soft = contact / (0.35f + how);
        choked = false;
        // (nearer the edge there is more of the low ones, nearer the bell more of the high)
        for (int i = 0; i < used; ++i) {
            const float x = TURN * mode[i].hz * soft, up = 2 * float(i) / float(used) - 1;
            const float own = (1 - 0.28f * spot * up) * (1 + 0.45f * spot * s88m::sin(2.3f * float(i) + 0.4f));
            mode[i].re += 0.5f * how * own * weight[i] / (1 + x * x);
        }
        hiss.dice = dice | 1;
        bloom += wash * how * (0.4f + 0.6f * how) * (1 + 0.3f * spot) * bang;
    }
    float run() {
        // (what a blow gave the noise goes over to it, a little at a time)
        if (bloom > 1e-6f) { const float some = bloom * (1 - climb); bloom -= some; hiss.left += some; }
        float out = hiss.run();
        for (int i = 0; i < used; ++i) out += mode[i].run();
        if (choked) { hiss.left *= shut; bloom *= shut; for (int i = 0; i < used; ++i) { mode[i].re *= shut; mode[i].im *= shut; } }
        return out;
    }
    void rest() { for (Mode& m : mode) m.rest(); hiss.rest(); if (bloom < 1e-6f) bloom = 0; }
    void skip(double n, double sr) { hiss.left += bloom; bloom = 0; hiss.skip(n); for (int i = 0; i < used; ++i) mode[i].skip(n, sr); }
    float power() const { float p = hiss.left * hiss.left + bloom * bloom; for (int i = 0; i < used; ++i) p += mode[i].power(); return p; }
    void still() { for (Mode& m : mode) m.re = m.im = 0; hiss.still(); bloom = 0; choked = false; }
    void clear() { used = 0; for (Mode& m : mode) m = Mode {}; hiss = Hiss {}; bloom = 0; contact = 0.0002f; climb = 0; choked = false; }
};

// A reed of the bellows: a tongue that the wind opens and shuts, so a wave with an edge, and a soft one when there is little wind.
// Its board comes down when it is shut: the wind runs out, the reed goes dull, and up a hair, as a reed does with less on it
struct Reed { // (the train pumps the air: where it stands, the wind runs out)
    float at = 0, step = 0, wind = 0, goal = 0, low = 0, round = 0, soft = 0.1f;
    // GLIDE, EBB: how fast the wind comes, and goes; FLOW: what the pump gives of it, 0 to 1
    float run(float glide, float ebb, float flow) {
        const float to = goal * flow;
        wind += (to - wind) * (to > wind ? glide : ebb);
        if (wind < 1e-5f && to < 1e-5f) { wind = low = round = 0; return 0; }
        const float by = step * (1.003f - 0.004f * wind);
        at += by;
        if (at >= 1) at -= 1;
        // (the edge rounded over a sample either side)
        float v = 2 * at - 1;
        if (at < by) { const float x = at / by; v -= x + x - x * x - 1; }
        else if (at > 1 - by) { const float x = (at - 1) / by; v -= x * x + x + x + 1; }
        const float open = soft * (0.25f + 0.75f * wind);
        low += (v - low) * open;
        round += (low - round) * open;
        return round * wind;
    }
};

} // namespace fourth
} // namespace s88
