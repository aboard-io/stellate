// The room about the Table (docs/ROOM.md): who plays in it, and what it is like. Band.h makes the sound of it.
#pragma once
#include <algorithm>
#include <cstdint>
#include "../Maths.h"

namespace s88 {
struct StruckNotes;
struct Pattern;
namespace tabletop {

// Borrowed only for the duration of the block.
struct Lyrics {
    const Pattern* pattern = nullptr;
    double origin = 0, length = 0;
    const Pattern* following = nullptr;
};

// A phone sounding during the current block, with block-relative times in seconds.
struct PhoneSpan {
    uint8_t sound = 0;    // singer::SoundName (0 = PAU, 1..39 ARPAbet)
    uint8_t flags = 0;    // bit 0: breath intake, bit 1: stressed, bit 2: voiced
    float t0 = 0, t1 = 0; // seconds from block start
};
struct VoiceCues {
    static constexpr int MOST = 8;
    PhoneSpan span[MOST] = {};
    int n = 0;
    bool active = false;
};

// one player: the track's notes, and where its near microphone's sound goes (added to it)
struct Stand {
    Lyrics lyrics;
    VoiceCues cues;
    int slot = -1;
    const StruckNotes* notes = nullptr;
    float pedal = 0, soft = 0, bend = 0, breath = -1; // breath: -1, as the thing has it
    bool sostenuto = false, mute = false;
    float fader = 1; // balance of this player in the air
    bool track = false; // the strip already has the song's instrument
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
    float mix = 50;                  // song strips add ambience from 0 to 100. Physical-only players crossfade to the pair
    float near() const { return std::min(1.f, (100 - mix) * 0.02f); }
    float pair() const { return std::min(1.f, mix * 0.02f); }
    // Subtle, physically grounded distance attenuation by seat depth behind the front/mic plane (cm).
    // Capped at 0.85 dB so back-row seats sit measurably quieter while staying inside room-steady bounds.
    float seatGain(float cm) const {
        if (!on) return 1.f;
        const float excess = std::max(0.f, cm - 200.f);
        const float db = std::min(0.85f, excess * 0.0012f);
        return float(s88m::pow(10.0, -double(db) / 20.0));
    }
};

} // namespace tabletop
} // namespace s88
