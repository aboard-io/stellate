// The buses (Song::buses, docs/machine/mixer.md): what each one runs on, made off the audio thread for a song that has it
// (Parts.cpp) and gone with it. A bus hears two things: what plays into it, as the console sums it (ConsoleColor.h), and what
// is sent to it, as it is. They meet, go through its effects, its EQ and its strip, and on to the master or another bus.
//
// In time (section 69): a bus is fed as late as it can be with nothing waiting for it. A track or a bus that plays into one
// place and sends to another, which want it at different times, leaves at the earlier; what goes to the later waits in a
// BusLate, one for each such pair of places, whoever's sound it holds.
#pragma once
#include "Eq.h"
#include "Insert.h"
#include "Model.h"
#include "Pdc.h"
#include <memory>
#include <vector>

namespace s88 {

constexpr int busPlaces = numBuses + 1; // where a sound goes: 0 the master, 1.. a bus

struct BusRun {
    StripEq eq;
    TrackStrip strip;
    float dc[2] = {};       // its feedback tap's DC blocker (x1, y1)
    bool fresh = true;      // no block has gone through it yet
    std::vector<float> in;  // played into it, L and R, then sent to it, L and R: a block each
    BusRun(double sr, int block) { prepare(sr, block); }
    void prepare(double sr, int block) { eq.prepare(sr); in.assign(size_t(4 * block), 0.f); reset(); }
    void reset() { eq.reset(); strip.reset(); dc[0] = dc[1] = 0; }
};

// what waits between two places
struct BusLate {
    int from, to; // the place it left in time with, the place it goes to
    bool sent;    // a send's, or what is played into it
    PdcLine line;
    std::vector<float> buf; // this block's, L and R
    BusLate(int f, int t, bool s, int room, int block) : from(f), to(t), sent(s), line(2, room), buf(size_t(2 * block), 0.f) {}
};
struct BusLates {
    std::vector<std::unique_ptr<BusLate>> all;
    BusLate* find(int from, int to, bool sent) const { for (const auto& l : all) if (l->from == from && l->to == to && l->sent == sent) return l.get(); return nullptr; }
    void follow(const BusLates& o) { for (auto& l : all) if (const BusLate* was = o.find(l->from, l->to, l->sent)) l->line.follow(was->line); }
};

// a track whose operators go to buses by themselves (Op::out): a side for each bus, at unity, in time with it and under the
// track's mute and solo
struct OpOuts {
    std::vector<float> buf; // numBuses * 2 * block
    TrackStrip strip[numBuses];
    explicit OpOuts(int block) : buf(size_t(numBuses * 2 * block), 0.f) {}
    void prepare(int block) { buf.assign(size_t(numBuses * 2 * block), 0.f); for (auto& s : strip) s.reset(); }
};

} // namespace s88
