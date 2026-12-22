// The mix's constants that the engine and SMART MIX's model both use (docs/archive/2026-12-12/ENGINE-REVIEW.md 2.2, change 3): one home,
// so a change to the engine's sound changes the model's arithmetic with it instead of leaving it to drift. Doubles,
// for the model; the engine takes float() of each, the same floats it always had (its goldens say so).
#pragma once

namespace s88 {
constexpr double RETURN_GAIN = 1.4;   // a send slot's RETURN at 100 (Process.cpp: the returns into the master)
constexpr double MASTER_GAIN = 1.3;   // the MASTER fader at 100 (Process.cpp; tools/level_presets.cpp sets 100 / 1.3)
constexpr double ECHO_FB_SCALE = 0.85; // ECHO's and PING PONG's FEEDBACK at 100 (Reverb.cpp)
constexpr double TAPE_FB_SCALE = 0.95; // TAPE ECHO's (Reverb.cpp)
} // namespace s88
