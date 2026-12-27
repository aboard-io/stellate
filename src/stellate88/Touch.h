// THE TOUCH (docs/PLAYER.md, "The touch"): what a player's hands and breath do that no score says, for every modelled instrument alike.
//
//   a STROKE  is one throw of an arm that drifts and puts itself right: how hard, with what, where. The next is a little like it.
//             Strokes one after the other go down and up, thumb and finger, right hand and left, and the second is the weaker.
//   a HELD    note is a breath or a bow: it comes on, leans, tires and tapers, and level, colour and a few cents go together,
//             because all that moves is the pressure.
//   a BELLOWS goes out and in, one for the whole instrument, and turns where it can.
//
// Everything is a function of the song's seed, the track, the note's place in the song and the seconds since it began. So a song is
// played the same each time and from any bar, and an export is the performance that was heard. PLAYER is how much of it there is; at 0 none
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

// What one partial is of what it was written, with `loose` dB of its own and the last stroke still moving in it (wet). Noughts in decibels
// add up to more than nothing in power, by .115 of their spread squared. It gives back half of that, so that neither mean moves by more than
// the ear hears; `back`: more, for a skin or a gong, whose many modes are heard as one lump of energy
inline double partial(double loose, double wet, Dice& d, double back = .5) {
    const double t = double(d.throw_());
    return s88m::pow(10., (loose * t - .1151 * back * loose * loose) / 20) * (1 + .3 * wet * double(d.bi())) / std::sqrt(1 + .015 * wet * wet);
}

// One stroke, in units of the hand's own spread.
struct Stroke {
    bool on = false;
    float force = 0, hard = 0, place = 0;
    bool weak = false;          // the up stroke, the finger after the thumb, the left hand
    float turn = 0;             // half a step to the weaker hand (.5) or to the stronger (-.5) while the two take turns, so a run is as
                                // loud as it is written; a stroke alone is neither (0)
    float wet = 0;              // how much the same key was still sounding from its last stroke, 0..1
    float length = 0;           // seconds the note is written to last (0: not known, a live one)
    uint32_t dice = 1;          // this note's own
    float since = 9;            // seconds since the stroke before it began
    float carry = 0;            // a slurred note: the push the last one ended on, in dB
    float deep = 0, peak = .5f, kept = 0; // (held(): how far it swells, where, and how long a live one is taken to be)
    // the note's own dice, and what is thrown for the whole of it
    void own(uint32_t seed) {
        dice = seed;
        Dice d(dice ^ 0x9E3779B9u);
        deep = 1.8f + 2.2f * d.uni();
        const float which = d.uni(), at = d.uni();
        // most notes swell and settle; some are leaned on at once and let go; some grow all the way
        peak = which < .55f ? .25f + .3f * at : which < .8f ? .06f + .1f * at : .7f + .22f * at;
        kept = d.uni();
    }
};

// A place in the song as a whole number, ninety-sixths of a sixteenth. (The odd bit over a half: no place that is written lies on the
// edge between two of them, so a place come to by adding, round a loop, is the same one)
inline uint32_t tick(double at) { return uint32_t(int64_t(std::floor(std::clamp(at, -1e9, 1e9) * 96 + .5013))); }

inline float pushAt(const Stroke& s, float t);

// The arm. How it drifts and what each stroke is are read off the note's place in the song, so nothing here is counted: playing
// from bar nine gives the strokes that playing from the top does. It keeps only what a hand feels: when the last stroke was, and
// which strings still move, by their written places if they have them. A new take starts it afresh; a jump does not, for a host's
// loop is a jump and ours is none, and the two are one thing to a player (Engine::relocate counts on).
struct Arm {
    struct Mark { double at = -1; uint64_t when = 0; bool on = false; }; // (at: sixteenths, under 0 a live note)
    Stroke last, sounding;      // the stroke under way, and the note a slur would leave
    uint64_t since = 0;         // when that one began
    uint32_t live = 0;          // (notes with no place in a song, played by hand: how many)
    int sound = -1;
    Mark before, struck[128];   // the last stroke, and each key's
    // seconds since then; nine if there was none
    static float ago(const Mark& m, double at, uint64_t now, double sr, float rate) {
        if (!m.on) return 9;
        if (m.at >= 0 && at >= 0) return std::clamp(float((at - m.at) / double(rate)), 0.f, 9.f);
        return now > m.when ? std::min(9.f, float(double(now - m.when) / sr)) : 0.f;
    }
    // a chord is what is written at one place, whatever sample its notes fall on; by hand, what is struck within 30 ms
    static constexpr double TOGETHER = .2;
    bool with(double at, uint64_t now, double sr) const {
        if (!before.on) return false;
        if (before.at >= 0 && at >= 0) return std::fabs(at - before.at) < TOGETHER;
        return now >= before.when && double(now - before.when) < .03 * sr;
    }

    static constexpr float QUICK = .34f; // strokes nearer than this are one going and coming
    // chord: another note of the same stroke; length: seconds; rate: sixteenths a second
    Stroke stroke(uint32_t seed, double at, int key, uint64_t now, double sr, bool chord, float length, float rate) {
        using bow::restless;
        const bool written = at >= 0;
        if (!chord) ++live;
        const double x = written ? at : double(live);
        const uint32_t here = seed ^ (tick(x) + (written ? 1u : 0x40000001u)) * 0x9E3779B9u;
        Dice d(here ^ (uint32_t(key) + 1) * 0x85EBCA6Bu);
        if (!chord) {
            Dice all(here);
            const float a = all.throw_(), b = all.throw_(), c = all.throw_();
            last.force = .9f * restless(seed ^ 0x11u, .17 * x) + .6f * a;
            last.hard = .45f * last.force + .9f * (.9f * restless(seed ^ 0x22u, .13 * x) + .6f * b);
            last.place = .9f * restless(seed ^ 0x33u, .11 * x) + .6f * c;
            // going on the beat, coming back off it, whatever the pace of the run
            const float gap = ago(before, at, now, sr, rate), step = written && before.at >= 0 ? float(std::clamp(at - before.at, 0., 99.)) : gap * rate;
            const float pace = step < .8f ? .5f : step < 1.6f ? 1.f : step < 2.6f ? 2.f : 3.f;
            last.since = gap;
            const bool turns = gap < QUICK;
            last.weak = turns && (written ? (std::llround(std::fmod(x, 48.) / double(pace)) & 1) != 0 : !last.weak);
            last.turn = turns ? last.weak ? .5f : -.5f : 0.f;
        }
        Stroke s = last; // (each finger is a little its own)
        s.force += .45f * d.throw_(); s.hard += .4f * d.throw_(); s.place += .4f * d.throw_();
        s.on = true; s.own(d.s); s.length = length; s.wet = 0; s.carry = 0;
        Mark& key_ = struck[size_t(key & 127)];
        if (key_.on) { const float t = ago(key_, at, now, sr, rate); s.wet = 1 / (1 + 9 * t * t); }
        key_ = { at, now, true };
        if (!chord) before = key_;
        return s;
    }
};

// A chord's fingers do not land as one: how late this one is, 0..1 of its family's spread (Ways::fingers). The lowest leads.
inline float lags(uint32_t seed, double at, int key) { Dice d(seed ^ tick(at) * 0x9E3779B9u ^ (uint32_t(key) + 1) * 0x27D4EB2Fu); return .15f + .85f * d.uni(); }

// How one family's strokes differ, at PLAYER 50. The first three are in units of the model's own knobs (0..1), a spread each.
struct Ways {
    float force = 0, hard = 0, place = 0;
    float loose = 0;                       // dB by which each partial is its own at each stroke
    float weakForce = 0, weakHard = 0, weakPlace = 0;
    float fingers = 0;                     // seconds over which a chord's fingers land
    float pairs = 0;                       // how much of each partial is its slightly split twin
    float under = 0;                       // how far under what is written the arm aims, in spreads: where a harder stroke gains more than a softer
                                           // one loses, so that the strokes together are as loud as they are written (under nought: where it gains less)
};

// A breath, a bow or a bellows on one held note, t seconds in.
struct Held { float push = 0, cents = 0; }; // push in dB of loudness
inline Held held(const Stroke& s, float t) {
    using bow::restless;
    const float deep = s.deep, peak = s.peak;
    const float whole = s.length > 0 ? s.length : 2.6f + 1.6f * s.kept;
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

// How a bow comes on, in dB under what it comes to: it takes the string at once, then the arm gathers speed over a quarter of a second,
// and no two strokes alike. Read off 360 notes of the violin, the viola and the cello in two libraries (tools/listen/spread.py comes): at 60 ms they are
// 6 to 9 dB under their loudest, at 100 ms 4 to 6, at 160 ms 3 to 4, and half of them are within 5 dB of each other. A quick stroke
// has no time for it. The arm gives back what the note loses by it, over the whole note: as long as it is written, or by hand half the time since the last.
inline float comes(const Stroke& s, float t, float depth, float quick) {
    Dice d(s.dice ^ 0x6217u);
    const float a = d.throw_(), b = d.throw_();
    const float room = (s.length > 0 ? std::clamp((s.length - .07f) / .2f, 0.f, 1.f) : 1.f) * (1 - quick);
    const float deep = std::clamp(depth * (1 + .5f * a - .15f * s.force), 0.f, 2.2f * depth), over = .34f * (1 + .22f * b);
    const float lasts = s.length > 0 ? s.length : std::min(1.5f, .55f * s.since), back = .34f * depth * std::min(1.f, .26f / std::max(lasts, .1f));
    const float x = std::max(0.f, 1 - t / over);
    return room * (back - deep * x * (.5f + .5f * x));
}

inline float pushAt(const Stroke& s, float t) { return held(s, t).push; }

// A brass preset's own vibrato (LFO 1), as a player has it: each note its own depth and pace. In an orchestra a trombone, a horn and a
// tuba are held almost straight: recorded, their pitch goes 1 to 1.5 cents from 3 to 8 times a second, and the LFO's went 3 on every
// note alike. less: the share of the preset's depth left out (what the wheel adds stays); rate: more or less of the LFO's own scale
struct Lipped { float less = 0, rate = 0; };
inline Lipped lipped(const Stroke& s, int model, float depth) {
    static constexpr float KEEPS[5] = { .65f, .65f, .3f, .3f, .3f };
    Dice d(s.dice ^ 0x2f6b1u);
    const float k = std::min(1.f, depth);
    return { k * (1 - KEEPS[std::clamp(model, 0, 4)] * (.4f + 1.2f * d.uni())), k * 2 * d.throw_() };
}

// Vibrato that is the player's: it waits for the note to settle, grows, and is never quite one speed. Cents.
inline float shake(const Stroke& s, float t, float cents, float rate) {
    using bow::restless;
    if ((s.length > 0 && s.length < .42f) || t < .22f) return 0;
    Dice d(s.dice ^ 0x51ED27u);
    const float waits = .22f + .38f * d.uni(), much = .45f + .75f * d.uni(), hz = rate * (1 + .09f * d.bi());
    const float x = std::clamp((t - waits) / .4f, 0.f, 1.f), grown = x * x * (3 - 2 * x) * (1 + .35f * restless(s.dice ^ 0x1f3u, .8 * double(t)));
    return cents * much * grown * s88m::sin(6.2831853f * (hz * (t - waits) + .45f * restless(s.dice ^ 0x3c1u, .9 * double(t))));
}

// The bellows: pressure in dB, `at` bellows-lengths along. They turn about once a length, not to the clock, and as they turn the
// air is gone for a moment.
struct Bellows { float push = 0; bool in = false; };
inline double turning(long k, uint32_t seed) { return double(k) + .11 * bow::restless(seed, double(k)); }
inline Bellows bellows(uint32_t seed, double at, float length) {
    const double x = std::clamp(at, 0., 1e6) + 1; // (whatever it is told, a place that fits a number)
    long k = std::max(1l, long(x) - 1); // (it stands ready at the song's start: the first way goes on from there)
    while (turning(k + 1, seed) <= x) ++k;
    const double a = k == 1 ? .9 : turning(k, seed), b = turning(k + 1, seed);
    const float u = float((x - a) / (b - a));
    const float edge = float(std::min(k <= 1 ? 9. : x - a, b - x)) * length; // seconds to the nearest turn (none before the first)
    Bellows h;
    h.in = k & 1;
    h.push = 1.7f * (1 - 2.2f * (u - .4f) * (u - .4f)) - 1.35f + .8f * bow::restless(seed ^ 0x77u, 2.3 * x) + (h.in ? -.35f : .35f);
    const float dip = std::clamp(1 - edge / .07f, 0.f, 1.f);
    const float out = dip * dip * (3 - 2 * dip);
    h.push = h.push * (1 - out) - 9.f * out;
    return h;
}

} // namespace touch
} // namespace s88
