// A ROLL OF PAPER WITH HOLES IN IT, which plays a piano: a plain struct for the body of the thing that has one (table/PianoLife.h).
// The holes are the song's (Put::roll): [where in the paper, which key, how long, how hard]. Where the paper is, is where the song is,
// and how far a hand has pushed it from there. So a jump, a loop and an export find the same hole over the same pipe.
//
//   held back        the holes that are open stay open, and what they play is held, as long as the pump goes
//   backwards        every note begins where it ended
//   let go           it is on time from there, or runs until it has caught up with the song, and plays all that on the way
//   torn across      from there on there is no more paper: the end of it goes round and slaps
//   keys 0 and 1     are the holes at its edge: the loud pedal and the soft one
#pragma once
#include "table/World.h"

namespace s88 {
namespace tabletop {

struct RollOfPaper {
    double off;                                      // sixteenths it is ahead of the song
    double at;                                       // where in the paper that is
    uint32_t open[4];
    float rate, turned;                              // how fast it goes, 1 with the song; how much has gone by since the last click
    uint8_t loose, pumps;                            // its end is off; the bellows are full

    void start(const World& w) { std::memset(static_cast<void*>(this), 0, sizeof *this); rate = 1; at = place(w, w.pos16); }
    static double place(const World& w, double pos) {
        const Roll& r = w.me().roll;
        double p = pos - double(r.from);
        if (r.again && r.length > 0) { p = std::fmod(p, double(r.length)); if (p < 0) p += double(r.length); }
        return p;
    }
    bool holds(int key) const { return open[key >> 5] >> (key & 31) & 1; }

    // hand: how fast it is pushed, 1 left alone. f(key, how hard): a hole has just come over its pipe. g(how): a click, or a slap
    template <class F, class G> void step(const World& w, float hand, bool catches, F&& f, G&& g) {
        const Roll& r = w.me().roll;
        uint32_t now[4] = {};
        if (r.many > 0) {
            const double d = w.inc16 * w.span;
            const bool rests = std::fabs(hand - 1) < 0.004f;
            double go = rests ? (w.running ? 1 : 0) : double(hand);
            if (rests && w.running && catches && off != 0) { const double most = std::min(std::fabs(off) / std::max(1e-12, d), 1.); go += off < 0 ? most : -most; }
            off += (go - 1) * d;
            if (rests && std::fabs(off) < 1e-9) off = 0;
            rate = float(go);
            at = place(w, w.pos16 + d + off);
            pumps = w.running || go != 0;
            const bool gone = r.parts >= 0 && at >= double(r.parts);
            if (gone != (loose != 0)) { loose = gone; g(gone ? 1.f : 0.3f); }
            if (loose) { turned += float(std::fabs(go) * d); if (turned >= 1.7f) { turned = 0; g(0.35f); } }
            else if (!rests) { turned += float(std::fabs(go) * d); if (turned >= 0.5f) { turned = 0; g(0.07f); } }
            if (pumps && !loose) {
                int lo = 0, hi = r.many; // (the first hole that could still be over the bar)
                const float from = float(at) - r.most - 0.01f;
                while (lo < hi) { const int m = (lo + hi) / 2; if (r.holes[m].at < from) lo = m + 1; else hi = m; }
                for (int i = lo; i < r.many && double(r.holes[i].at) <= at + 1e-6; ++i) {
                    const Hole& q = r.holes[i];
                    if (at >= double(q.at) + double(q.len) - 1e-6) continue;
                    now[q.key >> 5] |= 1u << (q.key & 31);
                    if (!holds(q.key)) f(int(q.key), q.how * std::clamp(0.55f + 0.45f * std::fabs(float(go)), 0.5f, 1.15f));
                }
            }
        }
        std::copy_n(now, 4, open);
    }
};

} // namespace tabletop
} // namespace s88
