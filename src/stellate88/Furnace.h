// FURNACE: up to three stages of saturation, joined seven ways, with a loop round all of it (docs/FURNACE.md).
// Its settings, 0..100 each as the slot keeps them (ui/spl/effects/drive/furnace.spl says them in words), and what they mean.
#pragma once
#include "FxLib.h"
#include "Simd.h"
#include <memory>

namespace s88 {
struct Near;
namespace furnace {
// how loud music is, in sixteen equal parts of its time, against its own RMS: tools/furnace_lab.cpp, dist
constexpr double LOUD[16] = { 0.026, 0.069, 0.115, 0.163, 0.215, 0.273, 0.339, 0.413, 0.499, 0.597, 0.712, 0.856, 1.051, 1.308, 1.702, 2.830 };
constexpr double USUAL = 0.1; // the RMS it is expected at, -20 dBFS

void bendSteps(simd::f4* v,int times,double* previous,int curve,double amount,double lean);
double nearBend(Near&, int curve, double amount, double lean, double x);
enum { DRIVE, TONE, PIVOT, UNDO, JOIN, ORDER, BALANCE, LOW, HIGH, STAGES }; // (then three stages of these)
enum { ON, CURVE, AMOUNT, LEAN, LEVEL, FILTER, WHERE, FREQ, RES, MORPH, BELL, EACH };
enum { FEED = STAGES + 3 * EACH, CLOCK, MS, LENGTH, NOTE, LOOPLOW, LOOPHIGH, FLIP, HUSH, FLOOR, DIE, HOLD, // the loop
       MOVEAMOUNT, MOVEFILTER, EARATTACK, EARRELEASE, EARLOW, EARHIGH,                                     // the follower
       THRESHOLD, RATIO, ATTACK, RELEASE, KEYLOW, OUTPUT, CLIP, EVEN, COUNT };                              // the end
enum { ONE, ROW, SIDE, BANDS, MIDSIDE, ROUND, LATE, JOINS };
enum { SOFT, TAPE, VALVE, DIODE, HARD, FOLD, HALF, FULL, POLY, BITS, NOISE, GLASS, FRACTAL, CURVES };
enum { NONE, LP, BP, HP, NOTCH, PEAK, MORPHING, COMB, RATE, SMEAR, FILTERS };
constexpr int METERS = 16; // a stage's lowest and highest in, lowest and highest out, three times; the loop, its gate, the reduction, the peak

float unset(int q);                 // where a setting starts
bool steps(int q);                  // it is a list or a switch
int choice(float p, int many);      // a list's place, from 0..100
int cost(const float* p);           // cycles a sample, by what is on (Model.cpp, INS_COST)
int late(double sr);                // samples
int used(const float* p, int* out); // the stages that sound, in the order they stand: how many, and which
// one curve, still: out for in at an amount (dB) and a lean (-1..1), its rest taken away. For the picture's test
double shape(int curve, double amountDb, double lean, double x);
} // namespace furnace
namespace fxl { std::unique_ptr<Fx> makeFurnace(); }
} // namespace s88
