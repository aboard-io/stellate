// THE HAND THAT SLIDES (docs/MORE-INSTRUMENTS.md). A bar on a resonator, a thumb on a guqin, a finger on an erhu: a glide that
// is the same curve every time is heard as a machine, so each move here is drawn afresh. When it sets off, how long it takes,
// where on the way it is quickest, whether it goes a little past the note or stops a little short before it settles, and
// how the hand rocks once it is there. A plucked note may also be come up to from under.
//
// What never varies is where it ends: every move comes to rest on the note itself, and the hand rocks about it evenly.
//
// A move is a function of the seconds since it began, so it is the same at any block size and any sample rate. Its dice are the
// song's seed, the track, and how many moves that track has made since PLAY: a song is played the same way each time.
#pragma once
#include "BowPlayer.h"
#include "Guitar.h"
#include "Maths.h"
#include "Model.h"
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace s88 {
namespace hand {

// How one kind of player gets about. Guesses from how these are taught and heard: no recording of a slide was to be had.
struct Manner {
    float past;           // the most a quick move goes past its note, cents
    float under;          // how often a plucked note is come up to from under it, 0..1
    float shake, rate;    // how far the hand rocks on a held note, cents either way, and how often a second
    float still;          // how often it does not
    float slow = 1;       // how long it takes over a way, against the bar
    bool pedals = false;  // some moves are a pedal's: the bar stays, and the string is pulled up to a stop
    bool scoop = false;   // approach the end of a slide from below
};

// the patch's sliding player, or null: its glide is then the plain curve it always was. `open`: the note is an open string
inline const Manner* mannerOf(const Patch& P, int note, bool& open) {
    static constexpr Manner BAR { 24, .30f, 16, 5.2f, .25f }, STEEL { 20, .22f, 18, 4.6f, .2f, 1, true };
    static constexpr Manner THUMB { 24, .22f, 15, 3.6f, .35f, 1.7f }, FINGER { 18, 0, 0, 5, 1 };
    static constexpr Manner BASS { 12, 0, 0, 4.6f, 1, 1.2f, false, true };
    enum { FRETLESS = 16, GUQIN = 22, RESONATOR = 32, PEDAL_STEEL = 33 }; // (GUITAR's models)
    open = false;
    if (const int k = soloPlucked(P); k >= 0) {
        const Op& o = P.ops[size_t(k)];
        if (o.wave == PEDAL_STEEL) return &STEEL; // (the bar is always down)
        open = guitar::placeOf(guitar::profOf(o.wave), note, double(o.posZ) / 127).fret <= 0;
        if (o.wave == FRETLESS) return &BASS;
        return o.wave == RESONATOR ? &BAR : o.wave == GUQIN ? &THUMB : &FINGER;
    }
    // (the sarangi, the jinghu and the erhu rock their fingers already: BowPlayer.h. The rest of the bowed family stays as it is)
    enum { SARANGI = 5, ERHU = 7 };
    if (!bowedOnly(P)) return nullptr;
    for (const Op& o : P.ops) if (o.type != OP_OFF && (kind::bowedOf(o.wave) < SARANGI || kind::bowedOf(o.wave) > ERHU)) return nullptr;
    return &FINGER;
}

struct Dice {
    uint32_t s;
    float uni() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return float(s >> 8) / float(1 << 24); }
    float bi() { return uni() + uni() - 1; }                         // -1..1, mostly near the middle
};

struct Move {
    bool on = false;
    uint64_t t0 = 0;                   // the sample it began on
    float from = 0;                    // where the hand was, a fractional key
    float wait = 0, run = 0, late = 1; // seconds before it goes and on its way; over 1 it gathers speed late, under 1 early
    float past = 0, settle = .1f;      // how far past the note (under 0: short of it), semitones, and the seconds to put that right
    float deep = 0, rate = 5, in = .2f, grow = .3f; // the rocking: semitones, times a second, how long after it arrives, how long to grow
    uint32_t seed = 1;
    float glide = 0;                   // the GLIDE it was drawn for, seconds
    double ahead = 0;                  // seconds it is further on than its age, by GLIDE having been moved

    static float ease(float x) { x = std::clamp(x, 0.f, 1.f); return x * x * (3 - 2 * x); }
    // where the hand is t seconds in, on its way to `to`
    double at(double t, double to) const {
        const float go = float(t + ahead) - wait;
        if (go <= 0) return from;
        const double dir = to > from ? 1 : -1, top = to + dir * past;
        if (go < run) { const float x = go / run; return from + (top - from) * double(ease(x / (x + (1 - x) * late))); }
        const float there = go - run;
        return top + (to - top) * double(ease(there / settle)) + rock(there);
    }
    double rock(float there) const {
        const float t = there - in;
        if (deep <= 0 || t <= 0) return 0;
        const float swell = ease(t / grow) * (1 + .3f * bow::restless(seed, .9 * double(t)));
        return double(deep * swell * s88m::sin(6.2831853f * (rate * t + .3f * bow::restless(seed ^ 0x3c1u, .8 * double(t)))));
    }
    bool over(double t) const { return deep <= 0 && float(t + ahead) > wait + run + settle; }
    // GLIDE turned while it is on its way: what is left of the way is gone at the new pace, from where the hand is now. At none it is there
    void pace(double t, float now) {
        if (now == glide || glide <= 0) return;
        const float quicker = std::max(now, 1e-4f) / glide;
        const double go = t + ahead - double(wait);
        glide = std::max(now, 1e-4f);
        if (go >= double(run)) return;                               // (it has arrived: what comes after is not the glide's)
        if (go > 0) ahead += go * double(quicker) - go;
        run *= quicker;
    }
};

// what a move is given: the glide's time in seconds, how long the note is written to last and how long ago the last one began (0: not known)
struct Asked { float from, to, glide, length, since; bool plucked, chord; };

// a move from one note to another
inline Move slide(const Manner& m, const Asked& a, uint32_t seed) {
    Dice d { seed | 1u }; for (int i = 0; i < 4; ++i) (void)d.uni();
    Move v; v.on = true; v.from = a.from; v.seed = seed; v.glide = a.glide;
    const float far_ = std::fabs(a.to - a.from), room = a.length > 0 ? a.length : .6f;
    const float which = d.uni(), pace = d.bi(), start = d.uni(), lean = d.bi(), end = d.bi(), slow = d.uni();
    // the way takes longer the further it is, but not as much longer as it is further; and no more than the notes leave
    v.run = 1.5f * m.slow * a.glide * s88m::pow(std::max(far_, .5f) / 2, .4f) * s88m::exp(.42f * pace);
    v.late = s88m::exp(.7f * lean);
    v.wait = .03f * start * start;
    if (m.pedals && far_ < 2.5f && (a.chord || which < .55f)) { // a foot: quick, and it stops where the pedal stops
        v.run = (.06f + .09f * d.uni()) * (a.glide > .05f ? 1 : a.glide / .05f); v.late = s88m::exp(-.25f + .35f * lean);
    } else {
        if (far_ < 2.5f && which > .8f) v.run *= .4f;               // (now and then a short way is all but a jump)
        else if (room > .5f && which < .25f) v.run *= 1.25f;         // (or a long note is taken slowly)
        // a quick hand is the likelier to go past; one in three stops short and creeps up
        const float speed = far_ / std::max(v.run, .02f);
        v.past = m.past / 100 * end * (end > 0 ? std::min(1.f, speed / 25) : .8f);
        if (m.scoop) v.past = std::copysign(std::fabs(v.past), a.from - a.to);
        v.settle = .05f + .1f * slow;
    }
    if (a.since > 0) v.run = std::min(v.run, .6f * a.since);         // (a hand in a hurry is in a hurry all the way)
    v.run = std::max(v.run, .02f);
    // (all of it done with well before the note is: a slide that never arrives is a wrong note. A live note may last as long as it likes)
    if (a.length > 0) { v.run = std::min(v.run, .3f * room); v.settle = std::min(v.settle, .2f * room); v.wait = std::min(v.wait, .05f * room); }
    return v;
}
// the hand rocking on a note it holds
inline void rocking(Move& v, const Manner& m, uint32_t seed) {
    Dice d { (seed ^ 0x9E3779B9u) | 1u }; for (int i = 0; i < 4; ++i) (void)d.uni();
    if (d.uni() < m.still) return;
    v.deep = m.shake / 100 * (.4f + .6f * d.uni());
    v.rate = m.rate * (1 + .16f * d.bi());
    v.in = .07f + .22f * d.uni(); v.grow = .15f + .3f * d.uni();
}
// a note that is plucked, not slid to: come up to from under, now and then; else simply there
inline Move land(const Manner& m, const Asked& a, uint32_t seed) {
    Dice d { (seed ^ 0x51ED27u) | 1u }; for (int i = 0; i < 4; ++i) (void)d.uni();
    Move v; v.on = true; v.from = a.to; v.seed = seed;
    const float which = d.uni(), deep = d.uni(), time = d.uni(), lean = d.bi();
    if (which < m.under && (a.length <= 0 || a.length > .25f)) {
        v.from = a.to - (.25f + .6f * deep); v.run = .045f + .08f * time; v.late = s88m::exp(.5f * lean);
    }
    return v;
}
} // namespace hand
} // namespace s88
