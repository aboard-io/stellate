// SAWMILL: the last bar of what it hears, cut in time with the song and played again (docs/SAWMILL.md).
// Its settings, 0..100 each as the slot keeps them (ui/spl/effects/modulation/sawmill.spl says them in words), and what they mean.
#pragma once
#include "FxLib.h"
#include <memory>

namespace s88 {
namespace sawmill {
enum { PLAYS, HOLD, SIZE, CHANGE, AFTER, UNTIL, EVERY, OFFSET, LENGTH, CHANCE, VARY, SEED, // when, and how long a piece is
       PITCH, FILTER, FALL, STOP, PAN, GATE, TURN,                                         // what becomes of each repeat
       HEARD, LEVEL, EDGE, FIND, LETGO, START, CUT, DICE, STEPS };                         // the rest; then 32 steps of these
enum { SLICE, HIGH, LOUD, OPEN, EACH };
constexpr int MOST = 32, COUNT = STEPS + MOST * EACH;
enum { REPEATS, SLICES };
enum { SAME, HALVES, DOUBLES, FASTER, SLOWER, CHANGES };
enum { INPLACE, OVER, ONLY };
constexpr int SIZES = 19, EVERIES = 10, LENGTHS = 8, STARTS = 6;
// what its picture shows: the place in the bar, the place read (-1: as it comes), what sounds (0 as it comes, 1 a repeat, 2 a
// slice, 3 nothing), how long the piece is (sixteenths), where it was cut from, which repeat; the newest of 128 parts of the
// bar, the peaks of it and the seven before; the step
constexpr int METERS = 16, PARTS = 128;

float unset(int q);            // where a setting starts
bool steps(int q);             // it is a list or a switch
int cost(const float* p);      // cycles a sample
double size(float p, double bar = 16);   // a list's place, as sixteenths. bar: the song's, in sixteenths (SongGrid::bar)
double every(float p, double bar = 16);  // 0 never
double length(float p, double bar = 16);
double offset(float p, double every, double length); // where in that time a run begins. Past its end: the last place where it fits
int slices(float p, double bar, double* len = nullptr); // how many a bar is cut into, at most 32, and how long each is
int slice(float p);            // 0 nothing, 1..32, below 0 backwards
float sliceAt(int slice);      // and back
double longest(double sr);     // the longest piece it holds, seconds

// how long each repeat is, one after another. span: how long all of it lasts, or 0 while a hand holds it
struct Sizes {
    void begin(const float* p, double first, double span, double bar = 16);
    double now() const { return len * scale; }
    void next();
private:
    int change = 0, after = 1, stage = 0, left = 1;
    double len = 1, until = 1, scale = 1;
    void go();
};
} // namespace sawmill
namespace fxl { std::unique_ptr<Fx> makeSawmill(); }
} // namespace s88
