// WHAT A BLOW ON A PIANO SOUNDS LIKE BESIDE ITS STRINGS: its case, which is a dozen glued layers and has no note of its own; what is
// loose on it, which rattles on; and how much room a blow is given next to the music.
//
//   the wood     its body over 150 Hz (Rough.h), woken once for every touch that the bodies' engine tells of
//   what hangs   the lid, the desk, the prop, the screws: after a hard blow they hop until they lie, and longer the more of it is broken
//   the room     for a moment after a blow what comes out is held at a height: a blow that is ten times as hard is louder, and not ten
//                times. Nothing is held when nothing was hit, so what is played is what it was
#pragma once
#include "Rough.h"

namespace s88 {
namespace tabletop {

class PianoBlow {
    Rough<22> wood_;
    Rough<9, 51, 218> panel_;
    float load = 0;
    float rate = 48000;
    float top = 0, falls = 0;                         // how high it has just been
    int near = 0;                                     // samples: the room
public:
    static constexpr float SAYS = 0.19f;              // how loud one newton second of it is
    static constexpr float ROOM = 1.3f, OVER = 0.22f; // from where on it is held, and how much more ten times as much is

    void provision(double sr) { rate = float(sr); falls = float(s88m::exp(-1 / (0.09 * sr))); wood_.provision(sr, 0.075f); panel_.provision(sr, 1.65f); reset(); }
    void reset() { wood_.reset(); panel_.reset(); load = top = 0; near = 0; }
    // so many newton seconds, with something so hard. shaky: how much on it is loose, 0..1. n: the blow's own number
    void panel(float ns, uint32_t n, int at = 0) {
        if (ns < .2f) return;
        // A load already bending the board leaves less travel for the next.
        const float bent = ns / (8 + ns);
        panel_.contact(.26f * bent / (1 + load), .6f, .2f, bent, n, at);
        load = std::min(8.f, load + bent);
    }
    void wood(float ns, float hard, float shaky, uint32_t n, bool buried) {
        if (!(ns > 0)) return;
        hard = std::clamp(hard, 0.f, 1.f);
        const float how = SAYS * s88m::pow(std::min(ns, 14.f), 0.45f), weight = std::min(1.f, s88m::pow(ns / 14, 0.4f));
        wood_.contact(buried ? .45f * how : how, 0.9f + 1.5f * hard - 0.7f * weight, hard, weight, n);
        if (buried) return;
        // (a kilogram at two metres a second, and the lid, the desk and the prop hop in their hinges)
        if (const float over = std::min(1.f, (ns - 1) / 8); over > 0) wood_.rattle(how * (0.13f + 0.12f * shaky) * (0.4f + 0.6f * over), 0.3f + 0.5f * over + 0.6f * shaky, 2 + int(2.2f * over + 1.9f * shaky), n * 31u + 7u, int(rate * 0.02f));
    }
    // a corner of it comes down on the floor
    void falls_(uint32_t n, float how) { // how hard: 1 as far as it can
        panel(how * 45, n);
        wood_.contact(how * SAYS * 2.f, 0.5f, 0.55f, 1, n);
        wood_.rattle(how * SAYS * 0.35f, 1.5f, 2, n * 31u + 7u, int(rate * 0.03f));
        room(0.8f);
    }
    void room(float secs) { near = std::max(near, int(rate * secs)); }
    void play(float* l, float* r, int n, float loud) { // loud: how much louder it is made after this
        const float room = ROOM / std::max(0.05f, loud);
        wood_.play(l, r, n, 1, 0.94f);
        if (!panel_.quiet()) panel_.play(l, r, n, 1, .96f);
        if (load > 0) {
            for (int i = 0; i < n; ++i) load *= falls;
            if (load < 1e-6f) load = 0;
        }
        if (near <= 0 && top < room) { top = 0; return; }

        for (int i = 0; i < n; ++i) {
            if (near > 0) --near;
            top = std::max(top * falls, near > 0 || top > room ? std::max(std::fabs(l[i]), std::fabs(r[i])) : 0.f);
            if (top > room) { const float g = room * (1 + OVER * s88m::log(top / room)) / top; l[i] *= g; r[i] *= g; }
        }
    }
    bool quiet() const { return wood_.quiet() && panel_.quiet() && near <= 0; }
};

} // namespace tabletop
} // namespace s88
