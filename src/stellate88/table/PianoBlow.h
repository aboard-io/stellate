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
    Rough<9, 36, 180> panel_;
    Rough<8, 59, 158> bed_;
    float load = 0, woodLoad = 0;
    float rate = 48000;
    float top = 0, falls = 0;                         // how high it has just been
    int near = 0;                                     // samples: the room
public:
    static constexpr float SAYS = 0.19f;              // how loud one newton second of it is
    static constexpr float ROOM = 1.3f, OVER = 0.22f; // kept for reference; final limiting happens once in Tabletop.cpp

    void provision(double sr) { rate = float(sr); falls = float(s88m::exp(-1 / (0.09 * sr))); wood_.provision(sr, 0.075f); panel_.provision(sr, 0.55f); bed_.provision(sr, .28f); reset(); }
    void reset() { wood_.reset(); panel_.reset(); bed_.reset(); load = woodLoad = top = 0; near = 0; }
    // so many newton seconds, with something so hard. shaky: how much on it is loose, 0..1. n: the blow's own number
    void panel(float ns, uint32_t n, int at = 0) {
        if (ns < .2f) return;
        // Calibrated for uncompressed small blows (<= 12 N s), scaling strongly into 36-180 Hz for heavy crashes.
        const float bent = ns <= 12.f ? 0.55f * ns / (8.f + ns) : (0.55f * 12.f / 20.f) * s88m::pow(ns / 12.f, 0.88f);
        const float damp = ns <= 12.f ? 1.f + load : 1.f + std::min(2.5f, load * 0.45f);
        panel_.contact(.11f * bent / damp, .36f, .16f, std::min(1.f, bent), n, at);
        load = std::min(8.f, load + std::min(1.5f, bent));
    }
    // After the first blow the felt and board bear the returning
    // weight. Slow returns move the board with little upper sound.
    void settles(float ns, float speed, uint32_t n, int at) {
        if (ns < .1f || speed >= 90 || speed < 10) return;
        const float how = ns / (.55f + ns) * (1 - speed / 90);
        bed_.contact(.30f * how / (1 + load), .5f, .1f, 1, n, at);
        load = std::min(8.f, load + how);
    }
    void wood(float ns, float hard, float shaky, uint32_t n, float less = 1, bool buried = false) {
        if (!(ns > 0)) return;
        hard = std::clamp(hard, 0.f, 1.f);
        const float shaped = ns <= 14.f ? s88m::pow(ns, 0.45f) : s88m::pow(14.f, 0.45f) * s88m::pow(ns / 14.f, 0.62f);
        const float base = less * SAYS * shaped, weight = std::min(1.f, s88m::pow(ns / 14, 0.4f));
        // Rapid multi-contacts on the same wooden case self-damp instead of stacking in-phase; single blows stay 1.0x.
        const float hitAmp = base / (1.f + 0.65f * woodLoad);
        woodLoad = std::min(6.f, woodLoad + 1.f);
        wood_.contact(hitAmp, 0.9f + 1.5f * hard - 0.7f * weight, hard, weight, n);
        if (buried && ns < 15.f) return;
        // (a kilogram at two metres a second, and the lid, the desk and the prop hop in their hinges)
        if (const float over = std::min(1.f, (ns - 1) / 8); over > 0) wood_.rattle(std::min(base, SAYS * 6.f) * (0.13f + 0.12f * shaky) * (0.4f + 0.6f * over), 0.3f + 0.5f * over + 0.6f * shaky, buried ? 2 : 2 + int(2.2f * over + 1.9f * shaky), n * 31u + 7u, int(rate * 0.02f));
    }
    // keys that go down all at once: each front on its felt, over a bed of pine, and what threw them on their tops. ns: newton seconds, n: how many keys
    void bed(float ns, int n, uint32_t who) {
        const float how = SAYS * s88m::pow(ns, 0.45f);
        wood_.contact(how * 0.8f, 0.35f, 0.15f, 0.9f, who + 5u);
        for (int i = 0; i < std::min(3, n / 4); ++i) wood_.contact(how * 0.35f, 2.6f + 0.4f * float(i), 0.6f, 0.2f, who * 31u + uint32_t(i), int(rate * (0.002f + 0.004f * World::some(who + uint32_t(i)))));
    }
    // a corner or body of it comes down on the floor. ns: impulse in newton seconds
    void falls_(uint32_t n, float ns) {
        panel(ns, n);
        const float how = SAYS * s88m::pow(std::max(0.1f, ns), 0.45f);
        wood_.contact(how * 0.9f, 0.42f, 0.50f, 1, n);
        wood_.rattle(std::min(how, SAYS * 6.f) * 0.22f, 1.2f, 2, n * 31u + 7u, int(rate * 0.03f));
        room(0.8f);
    }
    void room(float secs) { near = std::max(near, int(rate * secs)); }
    void play(float* l, float* r, int n, float /*loud*/) {
        wood_.play(l, r, n, 1, 0.94f);
        if (!bed_.quiet()) bed_.play(l, r, n, 1, .97f);
        if (!panel_.quiet()) panel_.play(l, r, n, 1, .96f);
        if (load > 0 || woodLoad > 0) {
            for (int i = 0; i < n; ++i) { load *= falls; woodLoad *= falls; }
            if (load < 1e-6f) load = 0;
            if (woodLoad < 1e-6f) woodLoad = 0;
        }
        if (near > 0) near = std::max(0, near - n);
    }
    bool quiet() const { return wood_.quiet() && bed_.quiet() && panel_.quiet() && near <= 0; }
};

} // namespace tabletop
} // namespace s88
