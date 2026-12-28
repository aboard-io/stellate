// RIVETER (docs/RIVETER.md). The order in a song, as in effects/delay/riveter.spl.
#pragma once
#include "FxLib.h"

namespace s88::riveter {
enum { LENGTH, GRID, SWING, ORDER, MOVE, FROM, FEEDBACK, TONE, DRIVE, DIFFUSION, DUCK, WIDTH, FIRST };
enum { TIME, LEVEL, PAN, FILTER, PITCH, PLAY, EACH };
constexpr int TAPS = 16;
static_assert(FIRST + EACH * TAPS == count && count <= insertCapacity);
size_t bytes(double sr);
}
