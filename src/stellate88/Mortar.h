// MORTAR: one effect for a whole kit: drive, punch, crunch, a low tone under the kick, and glue (docs/MORTAR.md).
// Its settings, 0..100 each as the slot keeps them (ui/spl/effects/dynamics/mortar.spl says them in words), in the order that the sound flows.
#pragma once
#include "FxLib.h"
#include <memory>

namespace s88 {
namespace mortar {
enum { KIND, DRIVE, ATTACK, SUSTAIN, CRUNCH, DAMP, UNDER, NOTE, KEY, RING, GLUE, THRESHOLD, OUTPUT, COUNT };
enum { VALVE, TAPE, CLIP, KINDS };

float unset(int q);                 // where a setting starts
bool steps(int q);                  // it is a list or a switch
int late(double sr);                // samples
double shape(int kind, double x);   // one curve, still, its rest taken away: for the tests
} // namespace mortar
namespace fxl { std::unique_ptr<Fx> makeMortar(); }
} // namespace s88
