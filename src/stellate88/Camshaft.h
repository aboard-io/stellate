// CAMSHAFT: a row of small effects on one grid of steps, each switched and turned step by step (docs/CAMSHAFT.md).
// Its settings, 0..100 each as the slot keeps them (ui/spl/effects/modulation/camshaft.spl says them in words), and its rows of steps.
#pragma once
#include "FxLib.h"
#include <array>
#include <memory>
#include <string>

namespace s88 {
namespace camshaft {
enum { LEVEL, FILTER, CRUSH, PITCH, PAN, ECHO, ROOM, LANES };
enum { ON, LENGTH, AMOUNT, EACH };
enum { GRID, SWING, SEED, AGAIN, LANE,                             // (then seven lanes of three)
       LONG = LANE + LANES * EACH, RISE, FALL,                      // a step of the level: how long, its edges
       KIND, CUTOFF, EDGE, SLIDE, RATE, BITS, TUNE,                 // the filter; the crush; how the pitch goes
       TIME, BACK, TONE, WIDE, SIZE, DAMP, OUTPUT, COUNT };         // the echo; the room
constexpr int STEPS = 32, GRIDS = 6, AGAINS = 5, KINDS = 4, TUNES = 3, LEAST = 2;
constexpr int METERS = 16; // the step that plays and how far in, what each lane does, a bit for each that the dice left out, in, out, echo, room

// a step: how much (0..100; the pitch -24..24, the pan -100..100), how likely, held on into the next, or gliding to it
struct Step { float much = 0; uint8_t likely = 100; bool tied = false, glides = false; };
struct Rows {
    std::array<std::array<Step, STEPS>, LANES> at {};
    bool has(int lane, int steps = STEPS) const { for (int k = 0; k < steps; ++k) if (const float x = at[size_t(lane)][size_t(k)].much; x > 0 || x < 0) return true; return false; } // (among its first steps)
};
// a row as the song has it: steps apart by spaces, "80", "." for none, "60?50" half the time, "80_" held on, "20/" gliding
void readRow(const std::string& text, int lane, std::array<Step, STEPS>& out);
std::shared_ptr<const Rows> startRows(); // what it starts with
const char* startText(int lane);

float unset(int q);
bool steps(int q);
int cost(const float* p, const Rows* rows); // cycles a sample, by the lanes that are in use
size_t bytes(const Rows* rows, double sr);  // what the lanes that have steps are made with
double sixteenths(float grid);              // a step's length
int length(float p);                        // a lane's, in steps
bool falls(int seed, int lane, long step, int likely); // the dice
} // namespace camshaft
namespace fxl { std::unique_ptr<Fx> makeCamshaft(); }
} // namespace s88
