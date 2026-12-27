// A ROLL OF PAPER WITH HOLES IN IT, which plays a piano: a plain struct for the body of the thing that has one (table/PianoLife.h).
// The holes are the song's (Put::roll): [where in the paper, which key, how long, how hard]. Where the paper is, is where the song is,
// and how far a hand has pushed it from there. So a jump, a loop and an export find the same hole over the same pipe.
//
//   held back        the holes that are open stay open, and what they play is held, as long as the pump goes
//   backwards        every note begins where it ended
//   let go           it is on time from there, or runs until it has caught up with the song, and plays all that on the way
//   torn across      from there on there is no more paper: the end of it goes round and slaps
//   keys 0 and 1     are the holes at its edge: the loud pedal and the soft one
//
// What is over the pipes is not looked for again in every step: Paper keeps, for each pipe, the last hole that came to it, and goes on
// from there. It follows from the paper and from where that is, so it is no part of the movement, and nothing needs to put it back.
#pragma once
#include "table/World.h"

namespace s88 {
namespace tabletop {

struct Paper {
    static constexpr int PIPES = 109;                // keys 0 and 1, and a piano's own, 21 to 108. No other has a pipe
    static bool pipe(int key) { return key == 0 || key == 1 || (key >= 21 && key < PIPES); }
    const Hole* holes = nullptr;
    int many = 0, past = 0;                          // how many of them have begun by where it is
    uint32_t cut = 0;
    int16_t last[PIPES], before[MOST_HOLES];         // the last that began over each pipe, -1 none; the one before each over the same pipe
    float ends[MOST_HOLES];                          // where each ends, with those that began while it was still open

    // another roll: each hole is looked at once. at: where the paper was before this step, so that what begins in it is still new.
    // The same roll in another copy of the song costs nothing
    void take(const Roll& r, double at) {
        if (many == std::min(r.many, MOST_HOLES) && cut == r.cut) { holes = r.holes; return; }
        holes = r.holes; many = std::min(r.many, MOST_HOLES); cut = r.cut; past = 0;
        std::fill_n(last, PIPES, int16_t(-1));
        for (int i = 0; i < many; ++i) {
            const Hole& q = holes[i];
            ends[i] = q.at + q.len; before[i] = -1;
            if (!pipe(q.key)) continue;
            const int was = last[q.key];
            if (was >= 0 && ends[was] >= q.at) ends[i] = std::max(ends[i], ends[was]);
            before[i] = int16_t(was); last[q.key] = int16_t(i);
        }
        std::fill_n(last, PIPES, int16_t(-1));
        to(at - 2e-6);
    }
    // on, or back, to a place: only what lies between is touched. Returns the first hole that is new
    int to(double at) {
        const int from = past;
        while (past < many && double(holes[past].at) <= at + 1e-6) { if (const int k = holes[past].key; pipe(k)) last[k] = int16_t(past); ++past; }
        while (past > 0 && double(holes[past - 1].at) > at + 1e-6) { --past; if (const int k = holes[past].key; pipe(k)) last[k] = before[past]; }
        return from;
    }
    bool open(int key, double at) const { return last[key] >= 0 && at < double(ends[last[key]]) - 1e-6; }
    // how hard: where more than one hole for it began at once, as hard as the hardest, and it is one stroke
    float how(int key, int from) const { float h = holes[last[key]].how; for (int i = before[last[key]]; i >= from; i = before[i]) h = std::max(h, holes[i].how); return h; }
};

struct RollOfPaper {
    double off;                                      // sixteenths it is ahead of the song
    double at;                                       // where in the paper that is
    uint32_t open[4];
    float rate, turned;                              // how fast it goes, 1 with the song; how much has gone by since the last click
    uint8_t loose, pumps;                            // its end is off; the bellows are full
    float owed, slip;                                // sixteenths: what a blow has still to take off it, and what it has lost to blows and not yet caught up

    void start(const World& w) { std::memset(static_cast<void*>(this), 0, sizeof *this); rate = 1; at = place(w, w.pos16); }
    static double place(const World& w, double pos) {
        const Roll& r = w.me().roll;
        double p = pos - double(r.from);
        if (r.again && r.length > 0) { p = std::fmod(p, double(r.length)); if (p < 0) p += double(r.length); }
        return p;
    }
    // a blow on the piano, or a corner of it coming down: the paper slips on its spool, and the pump sags for a moment
    void jolted(float by) { owed = std::min(1.5f, owed + by); }
    bool holds(int key) const { return key >= 0 && key < 128 && (open[key >> 5] >> (key & 31) & 1); }

    // hand: how fast it is pushed, 1 left alone. f(key, how hard): a hole has just come over its pipe. g(how): a click, or a slap
    template <class F, class G> void step(const World& w, Paper& paper, float hand, bool catches, F&& f, G&& g) {
        const Roll& r = w.me().roll;
        uint32_t now[4] = {};
        if (r.many > 0) {
            const double d = w.inc16 * w.span;
            const bool rests = std::fabs(hand - 1) < 0.004f;
            double go = rests ? (w.running ? 1 : 0) : double(hand);
            if (rests && w.running && catches && std::fabs(off + double(slip)) > 1e-7) { const double by = off + double(slip), most = std::min(std::fabs(by) / std::max(1e-12, d), 1.); go += by < 0 ? most : -most; }
            if (w.running && d > 0 && (owed > 0 || slip > 0)) { // (how fast it goes sags with it. It gets that back by going a little faster for a while)
                const float lost = std::min({ owed * std::min(1.f, w.dt * 8), float(d) * 0.85f, std::max(0.f, 1.5f - slip) });
                owed = owed < 1e-3f || slip >= 1.5f ? 0 : owed - lost;
                const float got = catches && lost < float(d) * 0.05f ? std::min(slip, float(d) * 0.12f) : 0.f;
                slip = std::max(0.f, slip + lost - got);
                go += double(got - lost) / d;
            }
            off += (go - 1) * d;
            if (rests && std::fabs(off) < 1e-9) off = 0;
            rate = float(go);
            const double was = at;
            at = place(w, w.pos16 + d + off);
            pumps = w.running || go != 0;
            const bool gone = r.parts >= 0 && at >= double(r.parts);
            if (gone != (loose != 0)) { loose = gone; g(gone ? 1.f : 0.3f); }
            if (loose) { turned += float(std::fabs(go) * d); if (turned >= 1.7f) { turned = 0; g(0.35f); } }
            else if (!rests) { turned += float(std::fabs(go) * d); if (turned >= 0.5f) { turned = 0; g(0.07f); } }
            if (pumps && !loose) {
                paper.take(r, was);
                const int fresh = paper.to(at);
                for (int k = 0; k < Paper::PIPES; ++k) {
                    if (!paper.open(k, at)) continue;
                    now[k >> 5] |= 1u << (k & 31);
                    if (!holds(k)) f(k, paper.how(k, fresh) * std::clamp(0.55f + 0.45f * std::fabs(float(go)), 0.5f, 1.15f));
                }
            }
        }
        std::copy_n(now, 4, open);
    }
};

} // namespace tabletop
} // namespace s88
