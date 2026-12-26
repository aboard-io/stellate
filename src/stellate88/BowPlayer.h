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
    float stop = 0;                // where the left hand stands, semitones over the nut and one more (0: not yet known)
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
    float beyond = 0; // how far past the heaviest it has had to lean, for a string that would not come back to its note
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
        // At its heaviest and the string still slips twice a cycle, which is thin and scratched: a player leans past it until it speaks.
        beyond = many && lean >= .97f * most ? std::min(.6f, beyond + .06f) : beyond * .985f;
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

// An even hand. An instrument's wood makes some keys up to 11 dB louder than the next. One recorded note by note is as uneven as that,
// but a line is not: with every other note jumping out by 8 dB in 30 ms, a slur sounded like keys being struck, and a high note as
// though something had pipped before it. A player who hears a note jump leans less on it, and more on a dull one. Decibels by key,
// four fifths of what each is over or under its neighbours to the ear (A-weighted, as a score is played), from each lowest string up.
inline float even(int model, int note) {
    static constexpr float VIOLIN[] = {
        0.4f, 0, 0.6f, 0.6f, 0.1f, -0.2f, -0.2f, -0.1f, -0.2f, -0.4f, 1.6f, 0.9f, -0.2f, -1, 0.8f, -1, -1.5f, -0.4f, -0.6f, -0.3f,
        0.1f, 0.7f, 0.3f, 1.9f, -0.5f, -2.1f, 0.3f, 0.7f, 0.4f, 0, -1.2f, -1.2f, -0.9f, 0.9f, -1.1f, 3.4f, 1.3f, -1.6f, 0.7f },
    VIOLA[] = {
        0, 0.6f, 1.6f, -0.3f, 1.4f, 1, -2.4f, -0.2f, -0.5f, -0.3f, 0.4f, 0.4f, -1.1f, 0.2f, 2.5f, -1, 0.7f, 0.4f, -2.6f,
        -0.6f, -0.4f, -1.5f, -0.3f, 1.7f, 0.9f, 1.9f, 2.7f, -3.1f, -0.8f, -1.6f, -1.4f, -2.4f, 2.4f, 1.3f, 0.5f, 1, 0.6f },
    CELLO[] = {
        1.8f, -0.1f, 1.7f, 2.5f, -0.3f, 0, -0.7f, -0.6f, 0, 0.4f, 0.5f, 0.3f, 0, -0.4f, -0.5f, 0.3f, 1, -1.2f, -0.1f, 0.4f,
        -0.7f, 0.3f, 0.5f, -1.8f, -0.5f, 0.4f, 1.2f, 1.8f, 0.3f, -1.9f, -1.5f, -0.4f, -1.5f, -0.4f, 0.8f, -0.2f, -0.5f, 0,
        -0.1f, 0.9f, 0 };
    const auto at = [note](const float* t, int low, int n) { return note < low || note >= low + n ? 0.f : t[note - low]; };
    // (and those under the tune are heard: a violin was 8 to 12 dB over each of the others in a quartet)
    return model == 0 ? at(VIOLIN, 55, 39) - 3.5f : model == 1 ? at(VIOLA, 48, 37) + 2.5f : model == 2 ? at(CELLO, 36, 41) + 2 : 0.f;
}

// The finger rocks on a held note. Measured on 243 single notes of a violin, a viola and a cello (tools/model_lab/alive.py): it is there
// early, half as wide, and grows for most of a second; one note's is half again as wide as another's; and each turn differs from the last
// by an eighth to a fifth, slowly, a hand's unevenness and not a die's. A hand that rocks and goes on to the next note under one bow goes
// on rocking. Half the way from lowest to highest they are 7, 11 and 13 cents wide. A violin's 7 was tried in a tune and lost to a wider
// one in every hearing ("dead straight and piercing"), so ours keeps nearly the width it had.
// Cents, from where the finger stands. slurred: how closely the note goes on from the last, 0..1
inline float rocking(int model, float vel, uint32_t seed, double seconds, float time, float sings, float slurred) {
    static constexpr float WIDE[] = { 17, 14.5f, 15.5f, 12 }, RATE[] = { 5.25f, 5.4f, 5.15f, 5.1f };
    const auto one = [seed](uint32_t salt) { return restless(seed ^ salt, 0); }; // (a number of this note's own, -1 .. 1)
    const float from = .25f + .35f * slurred, begins = std::clamp((time - .05f * (1 - slurred)) * 9, 0.f, 1.f);
    const float grown = from + (1 - from) * (1 - float(s88m::exp(-double(time) / (.5 - .2 * double(sings)))));
    const float width = WIDE[model] * float(s88m::exp2(.55 * double(one(0x51edu)))) * (.6f + .5f * vel) * (1 + .5f * sings);
    const float uneven = 1 + .45f * restless(seed ^ 0x2c9u, 2.3 * seconds);
    const float turns = RATE[model] * (1 + .06f * one(0x9d3u)) * time + .5f * restless(seed ^ 0x3c1u, .9 * seconds) + .07f * restless(seed ^ 0x6f1u, 3 * seconds);
    return width * uneven * grown * begins * s88m::sin(6.2831853f * turns);
}

// The hands on a held note: the bow's speed and the pitch drift, and once the finger is settled it rocks. The lowest open string
// has no finger on it. who: as Kinds.h bowedOf numbers them; the four after the violin's family were not measured, and rock as they did.
struct Hands { float speed = 1; double pitch = 1; };
inline Hands hold(int who, int model, int note, float vel, uint32_t seed, double seconds, float time, float amount, float sings, float slurred) {
    static constexpr int low[] = { 55, 48, 36, 28 };
    const auto ramp = [](float v) { return std::clamp(v, 0.f, 1.f); };
    const float in = amount * ramp((time - .05f) * 5);
    Hands h;
    h.speed = 1 + in * (.16f * restless(seed, 1.3 * seconds) + .05f * restless(seed ^ 0x5bd1u, 7 * seconds));
    h.pitch = s88m::exp2(in * .0024f * (restless(seed ^ 0x77u, 1.4 * seconds) + .5f * restless(seed ^ 0xa11u, 8 * seconds)));
    if (note > low[model] && who < 4) h.pitch *= s88m::exp2(amount * rocking(model, vel, seed, seconds, time, sings, slurred) / 1200);
    else if (note > low[model]) {
        const float rock = amount * ramp((time - .22f + .12f * sings) * 2.6f) * (.55f + .45f * vel) * (1 + .9f * sings);
        h.pitch *= s88m::exp2((model == 3 ? .011f : .0155f) * rock * s88m::sin(6.2831853f * (5.4f * time + .4f * restless(seed ^ 0x3c1u, .8 * seconds))));
    }
    return h;
}
} // namespace bow
} // namespace s88
