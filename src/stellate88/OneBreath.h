// TONGUED ON ONE BREATH (docs/WIND.md). A quick run of separate notes on a pipe is one long breath, and the tongue only touches it: each
// note a clean start that was never a whole start. Begun afresh every time, twelve of them in a second are twelve identical coughs.
//
// Two things are kept apart here. WHETHER a player goes on with a breath is one decision for all of them (Synth.cpp breathGoesOn): the
// last note let go only just now, some of its air left, no accent, no new phrase. HOW an instrument answers the tongue is its own
// (Brass.cpp, Reed.cpp, Flue.cpp), and how much tongue its players use is in the table below.
#pragma once
#include "Kinds.h"
#include "Maths.h"
#include "Model.h"

namespace s88 {
namespace wind {

struct Tonguing {
    float shut;          // how far the tongue shuts the way for the air, 0..1, on a strong note
    float hold;          // how long it stays there, seconds
    float off;           // how long it takes to come away, seconds
    float between;       // how much lighter the notes between the beats are, 0..1 ("te-re")
    float soon = 0;      // only notes that follow within so many seconds (0: any that are on one breath)
    bool finger = false; // the finger says a repeated note again, not the tongue
};
constexpr double GAP = .07;     // seconds of silence a player goes over without taking the breath away: longer, and it is a rest
constexpr double LEFT = .05;    // and the least of the breath that must be left

// by WIND's and BRASS's models (Kinds.cpp); null: no tongue goes on with a breath there (a drone, a row of pipes, a bottle)
inline const Tonguing* tonguingOf(bool brass, int wave) {
    // Let the last wave die against the tongue before releasing a long bore.
    static constexpr Tonguing LONG_BORE { .94f, .016f, .006f, .18f, .25f };
    static constexpr Tonguing BAG { .65f, .009f, .006f, .2f, 0, true };
    static constexpr Tonguing TRUMPET { .80f, .009f, .004f, .30f }, FLUGEL { .70f, .009f, .006f, .30f }, CORNETT { .80f, .008f, .004f, .35f }; // (the cornett's "te-re")
    static constexpr Tonguing SAX { .75f, .012f, .007f, .30f }, DOUBLE { .80f, .011f, .004f, .25f }, LOW { .80f, .018f, .005f, .25f };
    static constexpr Tonguing CLARINET { .78f, .009f, .004f, .25f }, FLUTE { .75f, .010f, .006f, .30f }, DUCT { .95f, .014f, .003f, .22f }, TIN { .95f, .014f, .003f, .12f };
    static constexpr Tonguing BREATH { .70f, .010f, .012f, .30f, 0, true }, NEY { .65f, .012f, .011f, .30f, .25f, true }, WHISTLED { .80f, .012f, .006f, .30f };
    if (brass && wave >= 2 && wave <= 4) return &LONG_BORE;
    if (brass) return wave == 0 ? &TRUMPET : wave == 1 ? &FLUGEL : wave == 5 ? &CORNETT : nullptr;
    switch (wave) {
    case 0: case 1: case 2: case 3: return &SAX;
    case 4: case 5: case 17: return &DOUBLE;      // (the oboes and the shehnai)
    case 6: case 7: return &LOW;                  // (the bassoons)
    case 8: case 9: return &CLARINET;
    case 10: case 11: return &FLUTE;
    case 12: case 15: return &DUCT;               // (recorder, ocarina: a duct is always aimed)
    case 24: return &TIN;
    case 14: return &BREATH;                      // (shakuhachi)
    case 16: return &BAG;
    case 20: return &WHISTLED;
    case 21: case 22: case 23: return &NEY;       // (ney, kaval, quena)
    default: return nullptr;
    }
}

// how long a player's breath lasts once a note is let go, seconds, from the release as written, ms (to a hundredth of it). Over a
// reed three times as long: the lips close on it, and do most of the note's ending
inline double breathOut(bool brass, int wave, float r) {
    const bool reed = !brass && (wave < 10 || wave == 16 || wave == 17 || wave == 25);
    return (reed ? 3 : 1) * double(r < 5 ? 5 : r) / 1000;
}

// one note of a run: how much of a run it is, how strong a place it has, and what the tongue does. The dice are the player's
struct Touch {
    float run = 0;                       // 0 a note on its own .. 1 as quick as they come
    float weight = 1;                    // 1 on the beat, .8 half way, .5 between
    float shut = 0, hold = 0, off = 0;
    uint32_t dice = 1;
    float toss(uint32_t k) const {       // -1..1
        uint32_t h = dice ^ k * 2246822519u;
        h ^= h >> 15; h *= 0x85EBCA77u; h ^= h >> 13; h *= 0xC2B2AE3Du; h ^= h >> 16;
        return float(h >> 8) / float(1 << 23) - 1;
    }
};
// `since`: seconds since the last note began; `who`, `count`: the breath's dice and the note's place in it
inline Touch touchOf(const kind::Ctl& c, const Tonguing& t, double since, uint32_t who, uint32_t count) {
    Touch u;
    u.dice = who ^ (count * 2654435761u + uint32_t(c.note) * 3266489917u);
    u.run = kind::clip(float((.36 - since) / .2), 0, 1);
    const double in = c.beat - double(int64_t(c.beat));
    const auto by = [in](double at) { const double d = in > at ? in - at : at - in; return d < .06 || d > .94; };
    u.weight = !c.running || by(0) ? 1.f : by(.5) ? .8f : .5f;
    // (TONGUE: at 50 as in the table, none at all still a touch)
    const float asked = .35f + 1.3f * kind::clip(c.op->cons / 100, 0, 1);
    const float hard = asked * (1 - t.between * 2 * (1 - u.weight)) * (1 + .08f * u.toss(5));
    u.shut = kind::clip(t.shut * hard, 0, .97f); u.hold = t.hold * kind::clip(.6f + .4f * hard, .7f, 1.1f); u.off = t.off;
    return u;
}

} // namespace wind
} // namespace s88
