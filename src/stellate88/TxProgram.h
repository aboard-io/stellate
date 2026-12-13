#pragma once
#include <cstdint>
namespace s88 {
// Value-owned by the section and the running pad. Playback can outlive a song edit.
struct TxStep { int8_t op; uint8_t parts; };
struct TxProgram { int count = 0, total = 0; TxStep steps[16]{}; };
struct TxOp { const char* name; int8_t code; };
}
