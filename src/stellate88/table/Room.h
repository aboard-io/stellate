// The room about the Table (docs/ROOM.md): who plays in it, and what it is like. Band.h makes the sound of it.
#pragma once
#include <algorithm>

namespace s88 {
struct StruckNotes;
struct Pattern;
namespace tabletop {

// Borrowed only for the duration of the block.
struct Lyrics { const Pattern* pattern = nullptr; double origin = 0, length = 0; };

// one player: the track's notes, and where its near microphone's sound goes (added to it)
struct Stand {
    Lyrics lyrics;
    int slot = -1;
    const StruckNotes* notes = nullptr;
    float pedal = 0, soft = 0, bend = 0, breath = -1; // breath: -1, as the thing has it
    bool sostenuto = false, mute = false;
    float *L = nullptr, *R = nullptr;
};

// what the walls give back of a sound, and over how many hertz they swallow it
struct Wall { const char* id; float back, dull; };
constexpr Wall WALLS[] = {
#include "Walls.inc"
};
struct RoomIs {
    bool on = false;
    float w = 800, d = 600, h = 300; // cm: across, from front to back, and high. The middle of the floor is the Table's 0, 0
    int walls = 1;
    float mix = 50;                  // 0 the near microphones alone, 50 all, 100 the pair alone
    float near() const { return std::min(1.f, (100 - mix) * 0.02f); }
    float pair() const { return std::min(1.f, mix * 0.02f); }
};

} // namespace tabletop
} // namespace s88
