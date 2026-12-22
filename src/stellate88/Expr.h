// THE EXPRESSION VALUES (docs/MODELLER.md 4): what one note is doing with its finger, whatever the controller. The
// MIDI side (MPE, channel controls, lanes, a drawn curve) fills one of these for each sounding note once a control
// block; a player and a patch's cables read it and nothing below it.
//
//   bend   semitones from the key, the sum of the note's own bend and the channel's
//   press  0..1  how hard the key is held now (MPE pressure, or aftertouch); 0 for a keyboard without it
//   slide  0..1  the place along the key (MPE CC74); its middle, .5, when there is none
//   lift   0..1  how fast the key was let go (release velocity), 0 while it is down
//
// and each one's rate of change, a second (an instrument hears a movement as much as a place: a bow's change, a scoop).
#pragma once
#include <algorithm>
#include <cmath>

namespace s88 {

struct ExprValues { float bend = 0, press = 0, slide = .5f, lift = 0; };

struct Expr {
    ExprValues now, rate; // rate: units a second
    bool moved = false;   // a slide or a press has arrived (false: a plain keyboard, whose sound is the patch's own)

    // a note's start: where the finger landed, at rest
    void start(const ExprValues& v) { now = clean(v); rate = { 0, 0, 0, 0 }; moved = false; }
    // the values `seconds` after the last call. The rates are smoothed over 10 ms, so a controller's steps are a movement
    void feed(const ExprValues& raw, double seconds) {
        const ExprValues v = clean(raw);
        const float dt = float(std::max(1e-5, seconds)), k = dt / (dt + .010f);
        auto one = [&](float& n, float& r, float to) { r += ((to - n) / dt - r) * k; if (std::fabs(r) < 1e-6f) r = 0; n = to; };
        if (v.press != now.press || v.slide != now.slide) moved = true;
        one(now.bend, rate.bend, v.bend); one(now.press, rate.press, v.press);
        one(now.slide, rate.slide, v.slide); one(now.lift, rate.lift, v.lift);
    }
    static ExprValues clean(const ExprValues& v) {
        auto in = [](float x, float a, float b, float d) { return std::isfinite(x) ? std::min(b, std::max(a, x)) : d; };
        return { in(v.bend, -96, 96, 0), in(v.press, 0, 1, 0), in(v.slide, 0, 1, .5f), in(v.lift, 0, 1, 0) };
    }
};

} // namespace s88
