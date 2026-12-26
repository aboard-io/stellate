// THE BOW'S PLAYER, apart from the string (docs/MODELLER.md): the arm (BowHand: how the bow is moving, kept by the track
// from one note to the next), the ear (Listener: how hard to lean), and the hands' unsteadiness on a held note. Bowed.cpp
// has the string and the friction; UnitsPlay.cpp's bow has the same ear.
#pragma once
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace s88 {
namespace bow {

// The bow as the last note on the track left it. A string is a voice and keeps its own waves; what goes from string to
// string is the arm: its speed, its weight as a share of the most the string bears, the rosin's heat, and the loudness.
struct BowHand {
    int model = -1;
    uint64_t when = 0;             // the last control block it was on a string
    float vel = 0, up = 0, load = 0, heat = 0, env = 0;
    float hz = 0;                  // (a cuica's thumb, Cuica.cpp: the pitch it was left at)
    bool taken = false;            // (the note that is starting has taken it up)
    static constexpr double LIFTED = .03; // seconds off the string that still count as one stroke
    bool moving(int m, uint64_t now, double sr) const { return model == m && now >= when && double(now - when) < LIFTED * sr && up > .25f; }
};

// How a bow leaves the string: its weight comes off in so many seconds, and then the string rings, for so many milliseconds. Measured on 270
// short strokes of a cello and the ends of a violin's long notes: 10 dB down in a tenth of a second, 20 in a quarter.
constexpr float LEAVES = .0025f, RING = 2000, FREE = .15f;

// The player hears two slips a cycle and leans in, or a string held fast and lets up, before a listener would.
struct Listener {
    float lean = 1;
    int cycle = 0, slips = 0;
    enum Heard { Nothing, Fast, Fine };
    void begin(double period) { cycle = -int(period); slips = 0; } // (a cycle to begin in)
    // a sample: the string has just begun to slip, or is sliding; the note's period in samples; whether the hand is free to move,
    // the heaviest it may lean and a step towards it (in the call, not kept: a voice's memory begins as zeros)
    Heard hear(bool slipped, bool sliding, double period, bool free, float most = 4, float more = 1.12f) {
        slips += slipped;
        if (++cycle < 2 * int(period)) return Nothing;
        const bool fast = slips == 0 && !sliding, many = slips > 3 || (slips == 0 && sliding);
        cycle = slips = 0;
        if (fast) { lean = std::max(.1f, lean * .8f); return Fast; }
        if (free) lean = std::clamp(lean * (many ? more : lean > 1 ? .985f : 1.004f), .1f, most);
        return Fine;
    }
};

// A held note is never still. tools/model_lab/unsteady.py on 400 recorded notes: the level drifts .2 to .4 dB under 3 Hz
// and trembles .1 dB over it, the pitch 1 to 1.8 cents and .5. Two slow noises off the note's seed and the clock.
inline float restless(uint32_t seed, double at) {
    const uint64_t n = uint64_t(at);
    const auto dice = [seed](uint64_t i) {
        uint32_t x = seed ^ uint32_t(i) * 0x9E3779B9u;
        x ^= x >> 16; x *= 0x7FEB352Du; x ^= x >> 15; x *= 0x846CA68Bu; x ^= x >> 16;
        return float(x >> 8) * (2.f / 16777216.f) - 1;
    };
    const float f = float(at - double(n)), a = dice(n);
    return a + (dice(n + 1) - a) * f * f * (3 - 2 * f);
}

// An even hand. The violin's wood lifts F#4 to C5 by 5 to 11 dB over its other notes and leaves the top under them, every key 3.4 dB
// from the next: a spread of 5 dB, where one recorded note by note has 3. A player who hears a note jump out of a line leans less on
// it. Decibels, by key from 62: a little under half of what a jumping note is over, a quarter of what a weak one is under.
inline float even(int model, int note) {
    static constexpr float V[] = { 0, -1, -1, -1.2f, -4, -3.5f, -.5f, -5, -3.6f, -3.6f, -2.3f, .3f, .8f, 0, .5f, .7f, -2.5f, -1.5f, .5f, -2.2f, -.4f,
        .4f, -.6f, 1.5f, 2, 2, 1.4f, 1.6f, .4f, .3f, 1 };
    return model != 0 || note < 62 || note > 92 ? 0.f : V[note - 62];
}

// The hands on a held note: the bow's speed and the pitch drift, and once the finger is settled it rocks, five and a half
// times a second (tools/model_lab/bow_score.py). The lowest open string has no finger on it.
// (Rock: how this one note is rocked. Said nothing, every note the same)
struct Hands { float speed = 1; double pitch = 1; };
struct Rock { float waits = .22f, grows = 2.6f, deep = 1, hz = 5.4f; };
inline Hands hold(int model, int note, float vel, uint32_t seed, double seconds, float time, float amount, float sings = 0, const Rock& r = {}) {
    static constexpr int low[] = { 55, 48, 36, 28 };
    const auto ramp = [](float v) { return std::clamp(v, 0.f, 1.f); };
    const float in = amount * ramp((time - .05f) * 5);
    Hands h;
    h.speed = 1 + in * (.16f * restless(seed, 1.3 * seconds) + .05f * restless(seed ^ 0x5bd1u, 7 * seconds));
    h.pitch = s88m::exp2(in * .0024f * (restless(seed ^ 0x77u, 1.4 * seconds) + .5f * restless(seed ^ 0xa11u, 8 * seconds)));
    if (note > low[model]) {
        const float rock = amount * r.deep * ramp((time - r.waits + .12f * sings) * r.grows) * (.55f + .45f * vel) * (1 + .9f * sings);
        h.pitch *= s88m::exp2((model == 3 ? .011f : .0155f) * rock * s88m::sin(6.2831853f * (r.hz * time + .4f * restless(seed ^ 0x3c1u, .8 * seconds))));
    }
    return h;
}
} // namespace bow
} // namespace s88
