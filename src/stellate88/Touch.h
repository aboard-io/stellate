// THE TOUCH (docs/PLAYER.md, "The touch"): what a player's hands and breath do that no score says, for every modelled instrument alike.
//
//   a STROKE  is one throw of an arm that drifts and puts itself right: how hard, with what, where. The next is a little like it.
//             Strokes one after the other go down and up, thumb and finger, right hand and left, and the second is the weaker.
//   a HELD    note is a breath or a bow: it comes on, leans, tires and tapers, and level, colour and a few cents go together,
//             because all that moves is the pressure.
//   a BELLOWS goes out and in, one for the whole instrument, and turns where it can.
//
// Everything is a function of the song's seed, the track, the note's place since PLAY and the seconds since something began. So a
// song is played the same each time, and an export is the performance that was heard. PLAYER is how much of it there is; at 0 none
// of this is reached. The spreads (Ways) were read off recordings with tools/listen/spread.py.
#pragma once
#include "BowPlayer.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace s88 {
namespace touch {

struct Dice {
    uint32_t s;
    explicit Dice(uint32_t seed) : s(seed * 2654435761u | 1u) { for (int i = 0; i < 3; ++i) (void)uni(); }
    float uni() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return float(s >> 8) / float(1 << 24); }
    float bi() { return uni() * 2 - 1; }
    float throw_() { return 2.449f * (uni() + uni() - 1); }              // about one either way, never over two and a half
};

// One stroke, in units of the hand's own spread.
struct Stroke {
    bool on = false;
    float force = 0, hard = 0, place = 0;
    bool weak = false;          // the up stroke, the finger after the thumb, the left hand
    float wet = 0;              // how much the same key was still sounding from its last stroke, 0..1
    float late = 0;             // in a chord: how long after the first finger this one lands, 0..1
    float length = 0;           // seconds the note is written to last (0: not known, a live one)
    uint32_t dice = 1;          // this note's own
    float carry = 0;            // a slurred note: the push the last one ended on, in dB
};

struct Stroke;
inline float pushAt(const Stroke& s, float t);

// The arm, kept by the track from stroke to stroke.
struct Arm {
    float lean[3] = {};         // where it has drifted to
    Stroke last;
    uint32_t strokes = 0;       // so far. A chord is one, in whatever order its notes come
    Stroke sounding;            // the note a slur would leave
    uint64_t since = 0;
    float bellows = 0;          // how far the bellows have travelled, in their own lengths
    uint64_t struck[128] = {};  // when each key was last struck (sample + 1)

    static constexpr float QUICK = .34f; // strokes nearer than this are one going and coming
    // gap: seconds since the last stroke began; chord: another note of the same stroke
    Stroke stroke(uint32_t seed, int key, uint64_t now, double sr, float gap, bool fresh, bool chord, float length) {
        if (!chord) ++strokes;
        Dice arm(seed ^ strokes * 0x9E3779B9u), d(seed ^ strokes * 0x9E3779B9u ^ (uint32_t(key) + 1) * 0x85EBCA6Bu);
        Stroke s;
        if (!chord) {
            for (float& x : lean) { if (fresh) x *= .4f; x += -.25f * x + .45f * arm.throw_(); }
            const float a = arm.throw_(), b = arm.throw_(), c = arm.throw_();
            last.force = lean[0] + .6f * a;
            last.hard = .45f * last.force + .9f * (lean[1] + .6f * b);
            last.place = lean[2] + .6f * c;
            last.weak = !fresh && gap < QUICK && !last.weak;
        }
        s = last; // (each finger is a little its own)
        s.force += .45f * d.throw_(); s.hard += .4f * d.throw_(); s.place += .4f * d.throw_();
        s.late = chord ? .15f + .85f * d.uni() : 0.f;
        s.on = true; s.dice = d.s; s.length = length; s.wet = 0;
        uint64_t& was = struck[size_t(key & 127)];
        if (was && now + 1 > was) { const float since = float(double(now + 1 - was) / sr); s.wet = 1 / (1 + 9 * since * since); }
        was = now + 1;
        return s;
    }
};

// How one family's strokes differ, at PLAYER 50. The first three are in units of the model's own knobs (0..1), a spread each.
struct Ways {
    float force = 0, hard = 0, place = 0;
    float loose = 0;                       // dB by which each partial is its own at each stroke
    float weakForce = 0, weakHard = 0, weakPlace = 0;
    float fingers = 0;                     // seconds over which a chord's fingers land
    float pairs = 0;                       // how much of each partial is its slightly split twin
};

// A breath, a bow or a bellows on one held note, t seconds in.
struct Held { float push = 0, cents = 0; }; // push in dB of loudness
inline Held held(const Stroke& s, float t) {
    using bow::restless;
    Dice d(s.dice ^ 0x9E3779B9u);
    const float deep = 1.8f + 2.2f * d.uni(), which = d.uni(), at = d.uni(), kept = d.uni();
    // most notes swell and settle; some are leaned on at once and let go; some grow all the way
    const float peak = which < .55f ? .25f + .3f * at : which < .8f ? .06f + .1f * at : .7f + .22f * at;
    const float whole = s.length > 0 ? s.length : 2.6f + 1.6f * kept;
    const float x = std::clamp(t / std::max(.05f, whole), 0.f, s.length > 0 ? 1.f : .85f);
    const float away = x < peak ? (peak - x) / peak : (x - peak) / (1 - peak);
    const float arch = .45f - away * away * (x < peak ? .75f : 1.f);
    const float in = std::clamp((t - .09f) * 4.f, 0.f, 1.f), room = std::clamp((whole - .18f) * 1.7f, 0.f, 1.f); // (a short note has no time for it)
    const double u = double(t);
    const float slow = restless(s.dice, 1.3 * u), quick = restless(s.dice ^ 0x5bd1u, 5.5 * u);
    Held h;
    h.push = room * (deep * arch * in + in * (.75f * slow + .22f * quick)) + s.carry * (1 - in);
    h.cents = in * (room * 1.3f * arch + 2.6f * restless(s.dice ^ 0x77u, 1.1 * u) + 1.1f * restless(s.dice ^ 0xa11u, 4.7 * u));
    return h;
}

inline float pushAt(const Stroke& s, float t) { return held(s, t).push; }

// Vibrato that is the player's: it waits for the note to settle, grows, and is never quite one speed. Cents.
inline float shake(const Stroke& s, float t, float cents, float rate) {
    using bow::restless;
    Dice d(s.dice ^ 0x51ED27u);
    const float waits = .22f + .38f * d.uni(), much = .45f + .75f * d.uni(), hz = rate * (1 + .09f * d.bi());
    if (s.length > 0 && s.length < .42f) return 0;
    const float x = std::clamp((t - waits) / .4f, 0.f, 1.f), grown = x * x * (3 - 2 * x) * (1 + .35f * restless(s.dice ^ 0x1f3u, .8 * double(t)));
    return cents * much * grown * s88m::sin(6.2831853f * (hz * (t - waits) + .45f * restless(s.dice ^ 0x3c1u, .9 * double(t))));
}

// The bellows: pressure in dB, `at` bellows-lengths along. They turn about once a length, not to the clock, and as they turn the
// air is gone for a moment.
struct Bellows { float push = 0; bool in = false; };
inline float turning(long k, uint32_t seed) { return float(k) + .32f * bow::restless(seed, double(k)); }
inline Bellows bellows(uint32_t seed, float at, float length) {
    const float x = at + 1;
    long k = long(x) - 1;
    while (turning(k + 1, seed) <= x) ++k;
    const float a = turning(k, seed), b = turning(k + 1, seed), u = (x - a) / (b - a);
    const float edge = std::min(k <= 1 ? 9.f : x - a, b - x) * length; // seconds to the nearest turn (none before the first)
    Bellows h;
    h.in = k & 1;
    h.push = 1.7f * (1 - 2.2f * (u - .4f) * (u - .4f)) - .9f + .8f * bow::restless(seed ^ 0x77u, 2.3 * double(x)) + (h.in ? -.35f : .35f);
    const float dip = std::clamp(1 - edge / .07f, 0.f, 1.f);
    h.push -= 9.f * dip * dip * (3 - 2 * dip);
    return h;
}

} // namespace touch
} // namespace s88
