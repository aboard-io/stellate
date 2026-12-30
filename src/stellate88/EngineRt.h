// The engine's internals for the sequencer, the live path, perform and the mix (Sequencer.cpp, Live.cpp,
// Perform.cpp, Process.cpp): the runtime (EngineImpl.h, shared with the voices) and the pending events.
#pragma once
#include "EngineImpl.h"

namespace s88 {

// pending events (pos16) and live events (samples); EV_STEP carries the lane's destination in the high bits
namespace ev { enum : uint8_t { ON, OFF, STEP, BEAT, MIDI, MUTE, HR }; } // HR: a driver's hard restart (section 24)
inline int rtmod(long a, int b) { const long r = a % b; return int(r < 0 ? r + b : r); }
void installAudioBridges();

} // namespace s88
