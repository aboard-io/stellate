// THE TAPE TABLE's motion (docs/TAPE-TABLE.md): what makes the tape on it run late or early for a while. The motor draws the
// tape round at its own speed; between, it is light and it gives. Whatever takes hold of it (a marble that rolls into it, a
// lump on a wheel, a hammer, honey) carries the tape there a little back or on, and its stretch draws it home again, so it
// swings to and fro and comes to rest. What was held back lies slack before that place, and runs through after it.
//   shift(at): how far on the tape at a place of the path is of where the motor has it, in centimetres. It is a sum of tents,
//   each one source's and round its own place, so the loop always closes, and every one is drawn back to nothing: the tape is
//   never early or late for good. Two heads in two places hear two speeds.
// A marble rolls on the floor by its own weight: it leans with the table, circles in its dish, bounces off posts, logs, heads,
// other marbles and the tape, is slowed by the floor, and the tape it rests on carries it along.
// All of it is a sum of its past alone: the table, the seed, the flicks and the time the tape has run. No clock, no page.
// Pure, no allocation; stepped every 16 samples by TapeTable.
#pragma once
#include "TapeHeads.h"
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace s88 {

constexpr int tapeHeads = 4, tapeThings = 48, tapeLines = 128, tapeMore = 32, tapeRubs = 32, tapeHung = 24, tapeFlicks = 64, tapeKnocks = 10;

enum TapeHeadKind { TH_OFF, TH_PLAY, TH_REC, TH_ERASE, TH_LOSS };
// what stands there: a post; what wears it (TT_PINE..TT_HONEY are round and turn), a magnet; what moves it
enum TapeThingKind { TT_NONE, TT_POST, TT_PINE, TT_BIRCH, TT_OAK, TT_SAND, TT_STONE, TT_GLASS, TT_FELT, TT_IRON, TT_TIN, TT_ICE, TT_HONEY,
    TT_MAGNET, TT_MARBLE, TT_CAM, TT_HAMMER, TT_ARM, TT_ROLLER, TT_PINCH, TT_HOOK, TT_PULLEY, TT_WEIGHT };
inline bool tapeLog(int kind) { return kind >= TT_PINE && kind <= TT_HONEY; }
inline bool tapeHangs(int kind) { return kind >= TT_HOOK; } // (from the ceiling: the tape goes over it)
inline bool tapeTakes(int kind) { return kind == TT_ARM || kind == TT_WEIGHT; } // (it gives with the tape, and takes up what is slack)
inline bool tapeWraps(int kind) { return tapeHangs(kind) || kind == TT_POST || tapeLog(kind) || kind == TT_CAM || kind == TT_ARM || kind == TT_ROLLER; } // (the tape goes round it)
inline bool tapeMoves(int kind) { return (kind >= TT_MARBLE && kind <= TT_PINCH) || kind == TT_WEIGHT || kind == TT_HONEY || kind == TT_STONE; }

struct TapeHead {
    int kind = TH_OFF;
    double at = 0;
    float level = 1, pan = 0; // at: how far round the path, 0..1
    TapeHeadSet set;          // what is wrong with it, and its bias
};
struct TapeThing {
    int kind = TT_NONE;
    double at = 0;
    float press = 0.5f, rough = 0.5f; // bark: how hard it leans on the tape, how sharp it is. A mover: how strong
    float turn = 0, spin = 0;         // which side of the log faces the tape (turns), and its motor (turns a minute)
    float strength = 0.5f, dist = 1, period = 4, swing = 3; // a magnet: its pull, cm from the tape, seconds a swing, cm each way
    float z = 5.3f;                   // how high it holds the tape, cm over the floor
    bool off = false;                 // it stands by itself: the tape does not come to it
    float every = 0;                  // a tap, a turn or a swing: every so many sixteenths of the song (0: by `period` or `spin`)
    float x = 0, y = 0, r = 2, side = 1, vx = 0, vy = 0; // where it stands, how thick; a marble's first push, cm a second
};
// The path in straights and rounds, for what rolls among them. As ui/os/core/tape-path.js finds it
struct TapePath {
    struct Line { float x0, y0, x1, y1, len; double at0, at1; float z0, z1; } line[tapeLines];
    struct Disc { float x, y, r; int thing; } disc[tapeThings + tapeHeads];
    struct More { int k; double at; } more[tapeMore]; // a log the tape meets a second time
    struct Rub { int k; double at, on; float len, press; int dir, face; } rub[tapeRubs]; // the tape lying on itself: S88TapePath.rubs says what each is
    struct Hung { double at; float len, sag, nx, ny; bool low; } hung[tapeHung]; // a free length in the air: its middle, how long it is, how far it sags, which way it faces. After those that hang, the long ones that run along the table (low), which only a wind moves
    int lines = 0, discs = 0, mores = 0, rubs = 0, hungs = 0;
    float pull = 1; // how tight the tape is, against a table's with no weight in it
    bool over[tapeThings] = {}; // the tape there lies on other tape, not against the thing itself
    float length = 0, cx = 0, cy = 0;
    // way: how the tape is threaded, every bend in its order (song.tapeTable.way), and where on the first of them the loop
    // begins. Without one: round each thing once, in the order of their places. (Off the audio thread)
    void make(const TapeThing* things, const TapeHead* heads, const int* way = nullptr, int ways = 0, double start = 0);
};
struct TapeFlick { int k = 0; double lap = 0; float vx = 0, vy = 0; };
struct TapeFloor { float tilt = 0, lean = 0, rock = 0, dish = 0, rocks = 0; }; // degrees; which way, in turns; seconds for the lean to go round (0: still); 0..1; or how many sixteenths of the song it takes (0: by its seconds)

struct TapeMotion {
    static constexpr int numbers = 12; // of each thing, to be saved
    static constexpr double reachMost = 150; // cm
    struct Of { // a thing's own state
        float x = 0, y = 0, vx = 0, vy = 0; // a marble
        float d = 0, v = 0, a = 0, b = 0;   // the tape there: how far on it is, and how fast; what it takes up, and how fast
        float phase = 0, mode = 0, t = 0, count = 0;
    } of[tapeThings];
    struct Knock { double at = 0; float d = 0, v = 0, a = 0, hz = 8; bool on = false; } knock[tapeKnocks];
    struct Chafe { float d = 0, v = 0, t = 0, count = 0; bool held = false; } chafe[tapeRubs]; // where the tape lies on itself: each stretch is held back by the other, and let go
    struct Sway { float d = 0, v = 0; } sway[tapeHung]; // how far a free length is off where it hangs, cm
    float melt[tapeThings] = {}; // how much of a log of ice is gone, 0..1
    double flicked = 0; // how many of the flicks have been
    double time = 0;    // seconds it has run
    double leans = 0;   // which way the table leans now, in turns
    // what the step before heard: thumps for the heads
    float thump = 0, tick = 0;
    struct Crumple { int k = -1; float cm = 0, press = 0; uint32_t seed = 0; } crumple; // (one made in this step, for the tape to keep)

    void start(const TapeThing* t); // as it was put down
    struct Step { double dt, cm, laps, song, sixteenth; bool playing, rests; uint32_t seed; const TapeFlick* flick; int flicks; float wind[2] = {}, knock = 0; }; // cm: the tape's speed. song: where it is, in sixteenths; sixteenth: how long one is. rests: held
    void step(const Step& s, const TapeThing* t, const TapePath& p, const TapeFloor& f);
    double shift(double at, const TapeThing* t, const TapePath& p, float* slack = nullptr) const; // cm
    bool fresh = true;  // not begun yet: the first step puts everything where it starts
    // Which way the tape runs, 1 or -1. d and v are the tape's as it runs: held back is less than nothing whichever way it goes,
    // and slack lies on the side it comes from. Turned about, what was held back is ahead
    float way = 1;
    void turn(float to) { if (to == way) return; way = to; for (auto& q : of) { q.d = -q.d; q.v = -q.v; } for (auto& q : knock) { q.d = -q.d; q.v = -q.v; } for (auto& q : chafe) { q.d = -q.d; q.v = -q.v; } }
    bool still = true; // nothing moves the tape, and nothing has lately
private:
    struct Rt { float homeX = 1e9f, homeY = 1e9f, clear = 0; uint64_t side[2] = {}; int knock = -1; float held = 0; } rt[tapeThings];
    float ty = 0, tv = 0, cy = 0, cv = 0, hit = 0, chip = 0;
    int take(double at, float hz);
    void placed(int k, const TapeThing* t, const TapePath& p);
    void roll(int k, const Step& s, const TapeThing* t, const TapePath& p, const TapeFloor& f);
};

} // namespace s88
