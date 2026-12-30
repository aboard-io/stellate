// THE TABLE (docs/TABLE.md, docs/TABLE-THINGS.md): things that stand on one table and act on each other. A USER insert
// whose slot holds `tabletop`, the table as text (ui/os/core/tabletop.js writes it), is one: Insert.cpp gives the track's
// sound and notes to a Unit here. Each thing is one file in src/stellate88/table/; this is what is between them.
//
// Time. A step of movement is 16 samples. While the song plays, movement is counted from the start of a round of so many
// bars, where everything stands as it was put, so a take is the same live, exported, and after a jump: a jump goes back to
// the last place kept (sixteen a round) and lets the time between go by unheard. With the song stopped it just goes on.
#pragma once
#include "Reckon.h"
#include "table/World.h"
#include "table/Room.h"
#include <atomic>
#include <memory>
#include <string>
#include <vector>

namespace s88 {
struct FxCtx;
struct Clock;

namespace tabletop {

struct String { int from = 0, fromEnd = 0, to = 0, toEnd = 0; float level = 1; bool back = false, belt = false; };
// a dial moved by hand while the song played: [sixteenths from the start of the song, where it was put, 0..100], in order
struct Lane { int thing = 0, dial = 0; std::vector<std::pair<double, float>> at; };
struct Hand { int thing = -1, dial = 0; }; // which dial one of the track's own knobs moves
constexpr int HANDS = 8;
constexpr int MOST_ALSO = 2048;

// A thing keeps its place in every list here, its slot, for as long as it stands on the table: ui/os/core/tabletop.js
// gives it one when it is put there. So there are gaps

struct Spec {
    int things = 0;                  // the highest slot there is, and one
    Put put[MOST_THINGS];
    bool track[MOST_THINGS] = {}, direct = false;
    float raw[MOST_THINGS][MOST_DIALS] = {}; // the dials, 0..100
    std::vector<String> strings;     // sound first, in the order they are played; belts after
    std::vector<Lane> lanes;         // one for a dial at the most
    int16_t lane[MOST_THINGS][MOST_DIALS]; // which of those each dial has, -1 none
    Hand hand[HANDS];
    int order[MOST_THINGS] = {}, many = 0; // the slots in the order they sound in
    int chosen = -1;                 // whose keys the track's notes are
    RoomIs room;                     // the walls, where it stands in a room (docs/ROOM.md)
    int deck = -1;                   // the four loops, heard together here
    bool multipleDecks = false;       // an ambiguous THROUGH destination in an imported table
    int tape = -1;                   // the tape machine, where it stands on this table
    bool taped = false;              // a string goes to it: that is what it records
    bool tied[MOST_THINGS] = {};     // its string goes to Way out, bypassing the microphones
    std::vector<Hole> holes[MOST_THINGS];    // each thing's roll and its wear (Put points into them)
    std::vector<Put::Worn> worn[MOST_THINGS];
    Vec mic[2];
    struct Lies { int what = 0; Pose at; bool operator==(const Lies& o) const { return !std::memcmp(this, &o, sizeof o); } };
    std::vector<Lies> thrown;        // what was thrown and lies about (Thrown.h), as it lies
    std::vector<Shard> broken;       // what broke, each in its own thing's place
    // What the song itself throws: when in the round, what, from where, how fast. It belongs to the round, as every blow does
    struct Fling { double at = 0; int what = 0; Pose from; Vec v, spin; bool operator==(const Fling& o) const { static_assert(sizeof o == 64); return !std::memcmp(this, &o, sizeof o); } };
    std::vector<Fling> flings;       // in the order in which they go
    uint64_t rest = 0;               // all of the text but those, as one number: is it only they that are other ones
    std::vector<std::pair<double, Vec>> walk[2]; // where each microphone is carried, and when it is there
    float pourX = 0, pourY = 0, grams = 0;
    float level = 1, knocks = 1, cloth = 0, bars = 4;
    int key = 0; uint32_t scale = 0xAB5;
    uint32_t seed = 1;
    uint32_t serial = 0;             // (each one read is another)
};
std::shared_ptr<const Spec> read(const std::string& text); // (never null)
bool goes(const Spec& s);                                  // does anything go about on it: then it has bodies, and their memory (Bodies::make)

struct Report {
    bool on = false;
    int things = 0;
    float damage[MOST_THINGS][6] = {}; // level, peak work (J), four thresholds (J)
    float told[MOST_THINGS][MOST_TOLD] = {}, loud[MOST_THINGS] = {}, wind[MOST_THINGS][2] = {};
    float loose[MOST_LOOSE][6] = {}; // from (-1 none), x, y, z, r, how far it has rolled
    float body[MOST_BODIES][15] = {}; // the bodies that things are made of (Bodies.h): number (-1 none), slot, which of its forms (-1 a ball, -3 a collapsed stand, -2 a launched slot with support + 1 and joules at 13 and 14), x, y, z, which way it lies (x, y, z, w), how fast it goes (x, y, z), r
    float thump = 0, out = 0;
    double pos16 = 0;
    int whose = -1, many = 0;        // the first thing that has more to tell, and that (Thing::more)
    uint8_t more[MOST_MORE] = {};
    int others = 0;                  // and the same of the rest, one after another: whose, how many, and those
    uint16_t also[MOST_ALSO] = {};
};

class Unit {
public:
    Unit(); ~Unit();
    void provision(const Spec& s, double sr); // off the audio thread: the things that are new to it are made here
    // (hands: the slot's first eight numbers, 50 the middle, which the song's lanes move)
    void process(const Spec& s, const float* hands, float* L, float* R, int n, const Clock& clk, const FxCtx& c);
    void report(Report& r) const;
    void reset();
    float knob(int slot) const; // how far a rod has turned the knob of the rack that stands there, -1..1. On the audio thread
    Need lacks(const Spec& s, double sr) const; // what `provision` would still take
    bool moves() const;              // is there something on it already in which bodies go about (Bodies::make)
    std::vector<float> worn(int slot) const; // how worn that thing is now, in threes
    // what of a thing on it is broken by now, twelves: which form of it, its parts, its broken bonds (two halves), whether it lies about, and how (x, y, z; x, y, z, w)
    std::vector<double> broken(int slot) const;
    void hand(const Spec& s, int slot, int what, int key, float at, float how); // on the audio thread, between blocks
    // What is thrown, off the audio thread: from where, how fast, and how it turns. one: it lay there already, as that one of the song's. Its number, 0 where
    // too much is in the air. And how it is by now: it flies, it lies (at, and on whom: a slot, -1 the table), or it is gone
    uint32_t toss(int what, Pose at, Vec v, Vec spin, int one);
    struct Lain { enum { NONE, ASKED, FLIES, LIES, GONE } is = NONE; Pose at; int on = -1; };
    Lain lain(uint32_t toss) const;
    struct State;
private:
    struct Reader;
    mutable std::atomic<unsigned> readers { 0 };
    std::atomic<State*> state { nullptr };
    std::vector<std::unique_ptr<State>> kept; // (one that sounds is not taken away under the audio thread)
};

// the hits of thing `which` between two places of the song, by the same movement with nobody listening: for printing
struct Hit { double at; int note; float how; };
std::vector<Hit> hits(const Spec& s, int which, double from16, double to16, double bpm, double sr, int note, bool held);

} // namespace tabletop
} // namespace s88
