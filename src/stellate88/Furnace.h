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
enum { SOFT, TAPE, VALVE, DIODE, HARD, FOLD, HALF, FULL, POLY, BITS, NOISE, GLASS, FRACTAL, CURVES };
// one curve, still: out for in at an amount (dB) and a lean (-1..1), its rest taken away. For the picture's test
double shape(int curve, double amountDb, double lean, double x);
} // namespace furnace
} // namespace s88
