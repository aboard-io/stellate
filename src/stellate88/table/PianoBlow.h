// WHAT A BLOW ON A PIANO SOUNDS LIKE BESIDE ITS STRINGS: the wood of its case, which is a dozen glued layers and says a short, dark word
// of its own between 160 and 700 Hz; and how much room a blow is given next to the music.
//
//   the wood     nine modes, set going by one push that is as long as what hits is soft
//   the room     for a moment after a blow what comes out is held at a height: a blow that is ten times as hard is louder, and not ten
//                times. Nothing is held when nothing was hit, so what is played is what it was
#pragma once
#include "World.h"

namespace s88 {
namespace tabletop {

class PianoBlow {
    static constexpr int WOOD = 9;
    static constexpr float HZ[WOOD] = { 163, 194, 238, 287, 341, 402, 486, 584, 703 }, SECS[WOOD] = { 0.42f, 0.36f, 0.31f, 0.27f, 0.23f, 0.20f, 0.16f, 0.13f, 0.10f },
                           SAYS[WOOD] = { 0.9f, 1, 0.85f, 0.95f, 0.7f, 0.62f, 0.45f, 0.33f, 0.22f };
    float a1[WOOD] = {}, a2[WOOD] = {}, in[WOOD] = {}, y1[WOOD] = {}, y2[WOOD] = {};
    float rate = 48000, push = 0, step = 0, turn = 0; // the push that goes on: how hard, and where in its half wave
    float top = 0, falls = 0;                         // how high it has just been
    int rings = 0, near = 0;                          // samples: the wood, the room
public:
    static constexpr float ROOM = 1.3f, OVER = 0.22f; // from where on it is held, and how much more ten times as much is

    void provision(double sr) {
        rate = float(sr); falls = float(s88m::exp(-1 / (0.09 * sr)));
        for (int i = 0; i < WOOD; ++i) {
            const double r = s88m::exp(-6.9078 / (SECS[i] * sr)), a = 6.2831853 * HZ[i] / sr;
            a1[i] = float(2 * r * s88m::cos(a)); a2[i] = float(-r * r); in[i] = float(s88m::sin(a) * SAYS[i] * 48000 / sr);
        }
        reset();
    }
    void reset() { std::fill(y1, y1 + WOOD, 0.f); std::fill(y2, y2 + WOOD, 0.f); push = step = turn = top = 0; rings = near = 0; }
    // so many newton seconds, with something so hard
    void wood(float ns, float hard) {
        if (!(ns > 0)) return;
        push = std::min(0.27f, push * (1 - turn) + 0.066f * s88m::pow(std::min(ns, 14.f), 0.45f)); turn = 0;
        step = 1 / (rate * (0.0034f - 0.0022f * std::clamp(hard, 0.f, 1.f)));
        rings = int(rate * 0.8f);
    }
    void room(float secs) { near = std::max(near, int(rate * secs)); }
    void play(float* l, float* r, int n, float loud) { // loud: how much louder it is made after this
        const float room = ROOM / std::max(0.05f, loud);
        if (rings > 0) {
            rings -= n;
            for (int i = 0; i < n; ++i) {
                float x = 0, y = 0;
                if (push > 0) { x = push * step * (1 - s88m::cos(6.2831853f * turn)); if ((turn += step) >= 1) push = 0; }
                for (int j = 0; j < WOOD; ++j) { const float v = a1[j] * y1[j] + a2[j] * y2[j] + in[j] * x; y2[j] = y1[j]; y1[j] = v; y += j & 1 ? -v : v; }
                l[i] += y; r[i] += y * 0.94f;
            }
            if (rings <= 0) { std::fill(y1, y1 + WOOD, 0.f); std::fill(y2, y2 + WOOD, 0.f); push = 0; }
        }
        if (near <= 0 && top < room) { top = 0; return; }
        near = std::max(0, near - n);
        for (int i = 0; i < n; ++i) {
            top = std::max(top * falls, near > 0 || top > room ? std::max(std::fabs(l[i]), std::fabs(r[i])) : 0.f);
            if (top > room) { const float g = room * (1 + OVER * s88m::log(top / room)) / top; l[i] *= g; r[i] *= g; }
        }
    }
    bool quiet() const { return rings <= 0 && near <= 0; }
};

} // namespace tabletop
} // namespace s88
